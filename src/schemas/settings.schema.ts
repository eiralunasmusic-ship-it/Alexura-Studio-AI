import { en } from '../i18n/en';
import type { TranslationBundle } from '../i18n/types';
import type { ProjectSettings } from '../types/studio';

export const CANONICAL_ASPECT_RATIOS = ['16:9', '9:16', '1:1'] as const;
export const CANONICAL_RESOLUTIONS = ['1080p', '4K'] as const;
export const CANONICAL_FRAME_RATES = [24, 25, 30, 50, 60] as const;

export const RESOLUTION_OPTIONS = [
  '3840 × 1606',
  '3840 × 2160',
  '4096 × 1716',
  '2160 × 3840',
  '1920 × 1080',
  '2048 × 1080',
  '5120 × 2160',
  '1080p',
  '4K',
] as const;

export const EXPORT_FORMAT_OPTIONS = [
  'ProRes 4444 XQ • 4K HDR',
  'ProRes 422 HQ • 4K UHD',
  'H.265 HEVC 10-bit 4:2:2',
  'Dolby Vision Mezzanine Package',
  'Social 9:16 MP4 + Loudness Norm (-14 LUFS)',
  'MP4 (H.264 / AAC Master)',
] as const;

export const COLOR_SPACE_OPTIONS = [
  'ACEScct 16-bit HDR',
  'ACEScg Linear',
  'Rec.2020 PQ',
  'Rec.709 Gamma 2.4',
] as const;

export const VIEWING_LUT_OPTIONS = [
  'Alexura_CyanNoir_v2.cube',
  'Kodak_2383_D65_Print.cube',
  'ACES_Rec709_Bypass.cube',
] as const;

export const CREATIVE_LANGUAGE_CODES = [
  'en',
  'fr',
  'zh-CN',
  'ja',
  'ko',
  'es',
  'de',
  'instrumental',
] as const;

export const OUTPUT_SUBTITLE_LANGUAGE_CODES = [
  'en',
  'fr',
  'zh-CN',
  'ja',
  'ko',
  'es',
  'de',
  'none',
] as const;

export type SettingsValidationMessages = Pick<
  TranslationBundle['validation'],
  'autosaveIntervalRange' | 'autoArchiveDaysRange' | 'warningLeadInvalid'
>;

export function validateProjectSettings(
  settings: ProjectSettings,
  messages: SettingsValidationMessages = en.validation
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  if (settings.autosaveIntervalSec < 15 || settings.autosaveIntervalSec > 600) {
    errors.autosaveIntervalSec = messages.autosaveIntervalRange;
  }
  if (settings.autoArchiveDays < 1 || settings.autoArchiveDays > 365) {
    errors.autoArchiveDays = messages.autoArchiveDaysRange;
  }
  if (settings.warningLeadDays < 1 || settings.warningLeadDays >= settings.autoArchiveDays) {
    errors.warningLeadDays = messages.warningLeadInvalid;
  }
  return { valid: Object.keys(errors).length === 0, errors };
}
