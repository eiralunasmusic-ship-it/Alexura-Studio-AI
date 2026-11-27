import { en } from '../i18n/en';
import type { TranslationBundle } from '../i18n/types';
import { formatMessage } from '../utils/format';

export const MAX_MEDIA_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  'wav',
  'mp3',
  'flac',
  'aiff',
  'm4a',
  'ogg',
]);

export const ALLOWED_MEDIA_EXTENSIONS = new Set([
  'wav',
  'mp3',
  'flac',
  'aiff',
  'm4a',
  'ogg',
  'mp4',
  'mov',
  'webm',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'tif',
  'exr',
  'obj',
  'usdz',
]);

export interface MediaFileValidationResult {
  valid: boolean;
  extension: string;
  error?: string;
}

export type MediaValidationMessages = Pick<
  TranslationBundle['validation'],
  'mediaUnsupported' | 'mediaEmpty' | 'mediaTooLarge'
>;

export function extractFileExtension(filename: string): string {
  return filename.split('.').pop()?.toLowerCase() || '';
}

export function validateMediaFile(
  file: Pick<File, 'name' | 'size'>,
  options?: { audioOnly?: boolean; maxBytes?: number; messages?: MediaValidationMessages }
): MediaFileValidationResult {
  const ext = extractFileExtension(file.name);
  const allowedSet = options?.audioOnly ? ALLOWED_AUDIO_EXTENSIONS : ALLOWED_MEDIA_EXTENSIONS;
  const maxBytes = options?.maxBytes ?? MAX_MEDIA_FILE_BYTES;
  const messages = options?.messages ?? en.validation;

  if (!allowedSet.has(ext)) {
    return {
      valid: false,
      extension: ext,
      error: formatMessage(messages.mediaUnsupported, {
        name: file.name,
        ext: ext || 'none',
      }),
    };
  }

  if (file.size === 0) {
    return {
      valid: false,
      extension: ext,
      error: formatMessage(messages.mediaEmpty, { name: file.name }),
    };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      valid: false,
      extension: ext,
      error: formatMessage(messages.mediaTooLarge, { name: file.name, maxMb }),
    };
  }

  return { valid: true, extension: ext };
}
