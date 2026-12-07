import type { MultipartFile } from '@fastify/multipart';
import { AppError } from '@/shared/errors/app-error';

export const MAX_IMAGE_FILE_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

export type AllowedImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';
export type AllowedImageExtension = 'jpg' | 'png' | 'webp';

export interface ValidatedImageFile {
  buffer: Buffer;
  mimeType: AllowedImageMimeType;
  extension: AllowedImageExtension;
}

function detectImageFormat(
  buffer: Buffer,
): { mimeType: AllowedImageMimeType; extension: AllowedImageExtension } | null {
  // JPEG: FF D8 FF
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }

  return null;
}

export async function validateUploadedImage(
  file: MultipartFile | undefined,
): Promise<ValidatedImageFile> {
  if (!file) {
    throw new AppError('Nenhuma imagem foi enviada.', 400);
  }

  const buffer = await file.toBuffer();

  if (file.file.truncated || buffer.length > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new AppError('A imagem excede o limite máximo de 3 MB.', 413);
  }

  if (buffer.length === 0) {
    throw new AppError('O arquivo de imagem enviado está vazio.', 400);
  }

  const detected = detectImageFormat(buffer);
  if (!detected) {
    throw new AppError(
      'Formato de imagem inválido. Envie apenas JPG, PNG ou WebP.',
      400,
    );
  }

  return {
    buffer,
    mimeType: detected.mimeType,
    extension: detected.extension,
  };
}
