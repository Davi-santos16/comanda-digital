import { createHash, randomUUID } from 'node:crypto';
import { env } from '@/config/env';
import { AppError } from '@/shared/errors/app-error';
import type {
  ImageStorageProvider,
  UploadedImageResult,
  UploadImageInput,
} from './storage.provider';

interface CloudinaryUploadResponse {
  secure_url?: string;
  public_id?: string;
  error?: {
    message?: string;
  };
}

interface CloudinaryDestroyResponse {
  result?: string;
  error?: {
    message?: string;
  };
}

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '');
}

function signCloudinaryParams(
  params: Record<string, string>,
  apiSecret: string,
): string {
  const serialized = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join('&');

  return createHash('sha1')
    .update(`${serialized}${apiSecret}`)
    .digest('hex');
}

export class CloudinaryStorageProvider implements ImageStorageProvider {
  isConfigured(): boolean {
    return Boolean(
      env.CLOUDINARY_CLOUD_NAME &&
        env.CLOUDINARY_API_KEY &&
        env.CLOUDINARY_API_SECRET,
    );
  }

  private getCredentials(): {
    cloudName: string;
    apiKey: string;
    apiSecret: string;
    baseFolder: string;
  } {
    if (
      !env.CLOUDINARY_CLOUD_NAME ||
      !env.CLOUDINARY_API_KEY ||
      !env.CLOUDINARY_API_SECRET
    ) {
      throw new AppError(
        'Armazenamento de imagens (Cloudinary) não configurado no servidor. Defina CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET.',
        503,
      );
    }

    return {
      cloudName: env.CLOUDINARY_CLOUD_NAME,
      apiKey: env.CLOUDINARY_API_KEY,
      apiSecret: env.CLOUDINARY_API_SECRET,
      baseFolder: sanitizeSegment(env.CLOUDINARY_FOLDER) || 'tavola',
    };
  }

  async uploadImage(input: UploadImageInput): Promise<UploadedImageResult> {
    const { cloudName, apiKey, apiSecret, baseFolder } = this.getCredentials();
    const companySegment = sanitizeSegment(input.companyId);
    const folderSegment = sanitizeSegment(input.folder);
    const publicId = `${baseFolder}/${companySegment}/${folderSegment}/${randomUUID()}`;
    const timestamp = String(Math.floor(Date.now() / 1000));

    const signature = signCloudinaryParams(
      {
        overwrite: 'true',
        public_id: publicId,
        timestamp,
      },
      apiSecret,
    );

    const formData = new FormData();
    const blob = new Blob([new Uint8Array(input.buffer)], {
      type: input.mimeType,
    });
    formData.append('file', blob, `upload.${input.extension}`);
    formData.append('api_key', apiKey);
    formData.append('timestamp', timestamp);
    formData.append('public_id', publicId);
    formData.append('overwrite', 'true');
    formData.append('signature', signature);

    let response: Response;
    try {
      response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(20_000),
        },
      );
    } catch {
      throw new AppError(
        'Não foi possível conectar ao serviço de imagens. Tente novamente em instantes.',
        502,
      );
    }

    const payload = (await response
      .json()
      .catch(() => ({}))) as CloudinaryUploadResponse;

    if (!response.ok || !payload.secure_url || !payload.public_id) {
      if (env.NODE_ENV === 'development') {
        console.error('Cloudinary upload error:', payload);
      }
      throw new AppError(
        payload.error?.message ||
          'Erro ao enviar a imagem para o servidor de mídia.',
        502,
      );
    }

    return {
      url: payload.secure_url,
      key: payload.public_id,
    };
  }

  async deleteImage(key: string): Promise<void> {
    const trimmedKey = key.trim();
    if (!trimmedKey || !this.isConfigured()) {
      return;
    }

    const { cloudName, apiKey, apiSecret } = this.getCredentials();
    const timestamp = String(Math.floor(Date.now() / 1000));

    const signature = signCloudinaryParams(
      {
        invalidate: 'true',
        public_id: trimmedKey,
        timestamp,
      },
      apiSecret,
    );

    const body = new URLSearchParams({
      public_id: trimmedKey,
      invalidate: 'true',
      timestamp,
      api_key: apiKey,
      signature,
    });

    try {
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(10_000),
        },
      );

      if (!response.ok && env.NODE_ENV === 'development') {
        const payload = (await response
          .json()
          .catch(() => ({}))) as CloudinaryDestroyResponse;
        console.warn('Cloudinary destroy warning:', payload);
      }
    } catch (error) {
      // Falha ao limpar imagem antiga não deve interromper o fluxo principal do usuário
      if (env.NODE_ENV === 'development') {
        console.warn('Cloudinary destroy network error:', error);
      }
    }
  }
}
