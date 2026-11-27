import type { SupportedLanguage } from '../types/studio';

export const DEFAULT_LOCALE: SupportedLanguage = 'en';

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['en', 'fr', 'zh-CN'];

export const LOCALE_STORAGE_KEY = 'alexura.interface_locale';

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return value === 'en' || value === 'fr' || value === 'zh-CN';
}

export function normalizeLocale(raw?: string | null): SupportedLanguage {
  if (!raw || typeof raw !== 'string') return DEFAULT_LOCALE;
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'fr' || trimmed.startsWith('fr-') || trimmed.startsWith('fr_')) {
    return 'fr';
  }
  if (
    trimmed === 'zh' ||
    trimmed === 'zh-cn' ||
    trimmed === 'zh_cn' ||
    trimmed === 'zh-hans' ||
    trimmed.startsWith('zh-hans') ||
    trimmed.startsWith('zh-sg') ||
    trimmed.startsWith('zh')
  ) {
    return 'zh-CN';
  }
  if (trimmed === 'en' || trimmed.startsWith('en-') || trimmed.startsWith('en_')) {
    return 'en';
  }
  return DEFAULT_LOCALE;
}

export function getStoredLocale(): SupportedLanguage | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (!saved) return null;
    if (isSupportedLanguage(saved)) return saved;
    return normalizeLocale(saved);
  } catch {
    return null;
  }
}

export function persistLocale(lang: SupportedLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota or private-mode access errors
  }
}

export function detectBrowserLocale(): SupportedLanguage {
  const stored = getStoredLocale();
  if (stored) return stored;

  if (typeof navigator !== 'undefined') {
    const candidates: string[] = [];
    if (Array.isArray(navigator.languages)) {
      candidates.push(...navigator.languages);
    }
    if (navigator.language) {
      candidates.push(navigator.language);
    }

    for (const candidate of candidates) {
      const lower = candidate.trim().toLowerCase();
      if (lower.startsWith('fr')) return 'fr';
      if (lower.startsWith('zh')) return 'zh-CN';
      if (lower.startsWith('en')) return 'en';
    }
  }

  return DEFAULT_LOCALE;
}
