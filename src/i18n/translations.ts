import type { SupportedLanguage } from '../types/studio';
import { formatMessage } from '../utils/format';
import { en } from './en';
import { fr } from './fr';
import {
  DEFAULT_LOCALE,
  detectBrowserLocale,
  getStoredLocale,
  isSupportedLanguage,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  persistLocale,
  SUPPORTED_LANGUAGES,
} from './locale';
import { LANGUAGE_LABELS, type TranslationBundle } from './types';
import { zhCN } from './zh-CN';

export {
  DEFAULT_LOCALE,
  detectBrowserLocale,
  en,
  formatMessage,
  fr,
  getStoredLocale,
  isSupportedLanguage,
  LANGUAGE_LABELS,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  persistLocale,
  SUPPORTED_LANGUAGES,
  zhCN,
  type TranslationBundle,
};

export const TRANSLATIONS: Record<SupportedLanguage, TranslationBundle> = {
  en,
  fr,
  'zh-CN': zhCN,
};

export function getTranslations(language?: string | null): TranslationBundle {
  const normalized = normalizeLocale(language);
  return TRANSLATIONS[normalized] ?? TRANSLATIONS[DEFAULT_LOCALE];
}
