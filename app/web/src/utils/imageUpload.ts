export const MAX_UPLOAD_IMAGE_BYTES = 3 * 1024 * 1024; // 3 MB

const ACCEPTED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export interface PrepareImageOptions {
  maxDimension?: number;
  quality?: number;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Não foi possível ler a imagem selecionada.'));
    };

    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Redimensiona e comprime a imagem para WebP no navegador antes do upload,
 * reduzindo fotos pesadas de celular (~6 MB) para ~100-200 KB com ótima nitidez.
 */
export async function prepareImageForUpload(
  file: File,
  options: PrepareImageOptions = {},
): Promise<File> {
  const { maxDimension = 1000, quality = 0.84 } = options;

  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      'Formato inválido. Selecione uma imagem JPG, PNG ou WebP.',
    );
  }

  const img = await loadImageElement(file);
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    if (file.size <= MAX_UPLOAD_IMAGE_BYTES) {
      return file;
    }
    throw new Error('A imagem excede o limite máximo de 3 MB.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let targetMime: 'image/webp' | 'image/jpeg' | 'image/png' = 'image/webp';
  let blob = await canvasToBlob(canvas, 'image/webp', quality);

  // Fallback caso o navegador não suporte codificação WebP
  if (!blob || blob.type !== 'image/webp') {
    targetMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    blob = await canvasToBlob(canvas, targetMime, quality);
  }

  // Segunda tentativa mais compacta caso ainda passe de 3 MB
  if (blob && blob.size > MAX_UPLOAD_IMAGE_BYTES) {
    targetMime = 'image/jpeg';
    blob = await canvasToBlob(canvas, targetMime, 0.72);
  }

  if (!blob) {
    throw new Error('Não foi possível processar a imagem para envio.');
  }

  if (blob.size > MAX_UPLOAD_IMAGE_BYTES) {
    throw new Error(
      'A imagem continua acima de 3 MB mesmo após compressão. Escolha uma imagem menor.',
    );
  }

  const extension =
    targetMime === 'image/webp'
      ? 'webp'
      : targetMime === 'image/png'
        ? 'png'
        : 'jpg';
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'imagem';

  return new File([blob], `${baseName}.${extension}`, {
    type: targetMime,
    lastModified: Date.now(),
  });
}

export interface CloudinaryOptimizeOptions {
  width?: number;
  height?: number;
  crop?: 'fill' | 'limit';
}

/**
 * Aplica transformações leves da Cloudinary (f_auto, q_auto e tamanho)
 * sem modificar URLs de outros provedores.
 */
export function getOptimizedCloudinaryUrl(
  url: string | null | undefined,
  options: CloudinaryOptimizeOptions = {},
): string | null {
  if (!url) return null;

  const marker = '/image/upload/';
  const markerIndex = url.indexOf(marker);
  if (markerIndex === -1 || !url.includes('res.cloudinary.com')) {
    return url;
  }

  const afterMarker = url.slice(markerIndex + marker.length);
  if (afterMarker.startsWith('f_auto')) {
    return url;
  }

  const transforms: string[] = ['f_auto', 'q_auto'];
  if (options.width) transforms.push(`w_${options.width}`);
  if (options.height) transforms.push(`h_${options.height}`);
  if (options.crop) transforms.push(`c_${options.crop}`);

  const prefix = url.slice(0, markerIndex + marker.length);
  return `${prefix}${transforms.join(',')}/${afterMarker}`;
}
