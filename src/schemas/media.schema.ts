import { en } from '../i18n/en';
import type { TranslationBundle } from '../i18n/types';
import { formatMessage } from '../utils/format';

export const MAX_AUDIO_FILE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_MEDIA_FILE_BYTES = 250 * 1024 * 1024; // 250 MB

export const CUSTOM_LUT_PROFILES = [
  'Alexura_CyanNoir_v2.cube',
  'Kodak_2383_D65_Print.cube',
  'ACES_Rec709_Bypass.cube',
  'ARRI_LogC4_to_Rec709.cube',
  'Sony_SLog3_CineEI.cube',
] as const;

export const TRANSCODE_TARGET_CODECS = [
  'ProRes 4444 XQ • ACEScct',
  'ProRes 422 HQ • Rec.709',
  'H.265 HEVC 10-bit 4:2:2',
  'DNxHR HQX 12-bit',
] as const;

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  'wav',
  'wave',
  'bwf',
  'mp3',
  'mpga',
  'mp2',
  'flac',
  'aiff',
  'aif',
  'aifc',
  'm4a',
  'm4b',
  'm4r',
  'alac',
  'aac',
  'adts',
  'ogg',
  'oga',
  'opus',
  'spx',
  'wma',
  'weba',
  'webm',
  'mp4',
  'caf',
  'amr',
  'ac3',
  'mid',
  'midi',
]);

export const ALLOWED_MEDIA_EXTENSIONS = new Set([
  ...ALLOWED_AUDIO_EXTENSIONS,
  'mov',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'tif',
  'tiff',
  'exr',
  'obj',
  'usdz',
]);

export const AUDIO_FILE_INPUT_ACCEPT =
  'audio/*,.wav,.wave,.bwf,.mp3,.mpga,.mp2,.flac,.aiff,.aif,.aifc,.m4a,.m4b,.m4r,.alac,.aac,.adts,.ogg,.oga,.opus,.spx,.wma,.weba,.webm,.mp4,.caf,.amr,.ac3,.mid,.midi';

const AUDIO_MIME_EXTRAS = new Set([
  'application/ogg',
  'application/x-ogg',
  'video/mp4',
  'video/webm',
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
  const base = filename.split(/[\\/]/).pop() || filename;
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === base.length - 1) return '';
  return base.slice(dotIdx + 1).toLowerCase();
}

export function isSupportedAudioMime(mimeType?: string): boolean {
  const normalized = (mimeType || '').trim().toLowerCase().split(';')[0];
  if (!normalized) return false;
  return normalized.startsWith('audio/') || AUDIO_MIME_EXTRAS.has(normalized);
}

export function isSupportedGeneralMediaMime(mimeType?: string): boolean {
  const normalized = (mimeType || '').trim().toLowerCase().split(';')[0];
  if (!normalized) return false;
  return (
    normalized.startsWith('audio/') ||
    normalized.startsWith('video/') ||
    normalized.startsWith('image/') ||
    normalized === 'application/ogg' ||
    normalized === 'application/x-ogg'
  );
}

export function validateMediaFile(
  file: Pick<File, 'name' | 'size'> & { type?: string },
  options?: { audioOnly?: boolean; maxBytes?: number; messages?: MediaValidationMessages }
): MediaFileValidationResult {
  const ext = extractFileExtension(file.name);
  const allowedSet = options?.audioOnly ? ALLOWED_AUDIO_EXTENSIONS : ALLOWED_MEDIA_EXTENSIONS;
  const maxBytes =
    options?.maxBytes ?? (options?.audioOnly ? MAX_AUDIO_FILE_BYTES : MAX_MEDIA_FILE_BYTES);
  const messages = options?.messages ?? en.validation;

  const hasAllowedExtension = ext !== '' && allowedSet.has(ext);
  const hasAllowedMime = options?.audioOnly
    ? isSupportedAudioMime(file.type)
    : isSupportedGeneralMediaMime(file.type);

  if (!hasAllowedExtension && !hasAllowedMime) {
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

  return { valid: true, extension: ext || 'audio' };
}

export function formatAudioDurationSeconds(seconds: number): string | null {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export async function probeAudioDurationLabel(file: File): Promise<string | null> {
  if (
    typeof window === 'undefined' ||
    (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function' ||
    typeof Audio === 'undefined'
  ) {
    return null;
  }

  let objectUrl = '';
  try {
    objectUrl = URL.createObjectURL(file);
  } catch {
    return null;
  }

  return new Promise<string | null>((resolve) => {
    const audio = new Audio();
    let settled = false;

    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      try {
        audio.src = '';
      } catch {
        // ignore cleanup error
      }
      if (objectUrl) {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // ignore revoke error
        }
      }
      resolve(value);
    };

    const timer = window.setTimeout(() => finish(null), 500);
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(formatAudioDurationSeconds(audio.duration));
    audio.onerror = () => finish(null);
    audio.src = objectUrl;
  });
}
