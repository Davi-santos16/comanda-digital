import type {
  AllowedImageExtension,
  AllowedImageMimeType,
} from './image-validator';
import { CloudinaryStorageProvider } from './cloudinary.provider';

export type ImageFolder = 'logo' | 'banner' | 'products';

export interface UploadImageInput {
  companyId: string;
  folder: ImageFolder;
  buffer: Buffer;
  mimeType: AllowedImageMimeType;
  extension: AllowedImageExtension;
}

export interface UploadedImageResult {
  url: string;
  key: string;
}

export interface ImageStorageProvider {
  isConfigured(): boolean;
  uploadImage(input: UploadImageInput): Promise<UploadedImageResult>;
  deleteImage(key: string): Promise<void>;
}

export const imageStorage: ImageStorageProvider =
  new CloudinaryStorageProvider();
