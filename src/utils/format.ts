import type { SupportedLanguage } from '../types/studio';

export function slugifyTitle(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'untitled-master'
  );
}

export function getIntlLocale(locale: SupportedLanguage = 'en'): string {
  switch (locale) {
    case 'fr':
      return 'fr-FR';
    case 'zh-CN':
      return 'zh-CN';
    default:
      return 'en-US';
  }
}

export function formatMessage(
  template: string,
  values?: Record<string, string | number | undefined>
): string {
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (_match, key) => {
    const val = values[key];
    return val !== undefined ? String(val) : `{${key}}`;
  });
}

export function formatNumber(
  value: number,
  locale: SupportedLanguage = 'en',
  options?: Intl.NumberFormatOptions
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), options).format(value);
}

export function formatDecimal(
  value: number,
  locale: SupportedLanguage = 'en',
  fractionDigits = 1
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatPercent(
  value: number,
  locale: SupportedLanguage = 'en'
): string {
  return new Intl.NumberFormat(getIntlLocale(locale), {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(value / 100);
}

export function formatStorageFreeTb(
  limitGb: number,
  usedGb: number,
  locale: SupportedLanguage = 'en'
): string {
  const freeGb = Math.max(0, limitGb - usedGb);
  const formatted = formatDecimal(freeGb / 1000, locale, 2);
  return `${formatted} TB`;
}

export function formatStorageGb(
  gb: number,
  locale: SupportedLanguage = 'en',
  digits = 1
): string {
  const formatted = formatDecimal(gb, locale, digits);
  return `${formatted} GB`;
}

export function formatStorageUsagePercent(limitGb: number, usedGb: number): number {
  return Math.min(100, Math.round((usedGb / Math.max(1, limitGb)) * 100));
}

export function formatDate(
  input: Date | string | number,
  locale: SupportedLanguage = 'en',
  options?: Intl.DateTimeFormatOptions
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return typeof input === 'string' ? input : '';
  }
  return new Intl.DateTimeFormat(
    getIntlLocale(locale),
    options ?? { dateStyle: 'medium' }
  ).format(date);
}

export function formatDateTime(
  input: Date | string | number,
  locale: SupportedLanguage = 'en',
  options?: Intl.DateTimeFormatOptions
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return typeof input === 'string' ? input : '';
  }
  return new Intl.DateTimeFormat(
    getIntlLocale(locale),
    options ?? { dateStyle: 'medium', timeStyle: 'short' }
  ).format(date);
}

export function formatTime(
  input: Date | string | number,
  locale: SupportedLanguage = 'en'
): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    return typeof input === 'string' ? input : '';
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function formatRelativeTime(
  value: number,
  unit: Intl.RelativeTimeFormatUnit,
  locale: SupportedLanguage = 'en'
): string {
  const rtf = new Intl.RelativeTimeFormat(getIntlLocale(locale), {
    numeric: 'auto',
    style: 'short',
  });
  return rtf.format(value, unit);
}

/**
 * Formats an ISO timestamp, Date, or legacy relative string ("12m ago", "4h ago", "2d ago", "Just now", "Sep 14, 2025")
 * into a localized relative or medium date string using Intl.RelativeTimeFormat / Intl.DateTimeFormat.
 */
export function formatLocalizedTimestamp(
  raw: string | undefined,
  locale: SupportedLanguage = 'en',
  isoFallback?: string
): string {
  const candidate = isoFallback || raw;
  if (!candidate) return '';

  const lower = candidate.trim().toLowerCase();
  if (
    lower === 'just now' ||
    lower === 'saved just now' ||
    lower === 'restored just now' ||
    lower === 'replaced just now' ||
    lower === 'today'
  ) {
    return formatRelativeTime(0, 'second', locale);
  }

  const relMatch = /^(\d+)\s*(s|m|h|d|w)\s*ago$/i.exec(candidate.trim());
  if (relMatch) {
    const amount = -Number(relMatch[1]);
    const unitChar = relMatch[2].toLowerCase();
    const unitMap: Record<string, Intl.RelativeTimeFormatUnit> = {
      s: 'second',
      m: 'minute',
      h: 'hour',
      d: 'day',
      w: 'week',
    };
    return formatRelativeTime(amount, unitMap[unitChar] || 'day', locale);
  }

  const parsed = new Date(candidate);
  if (!Number.isNaN(parsed.getTime())) {
    const diffSec = Math.round((parsed.getTime() - Date.now()) / 1000);
    const absSec = Math.abs(diffSec);
    if (absSec < 45) return formatRelativeTime(0, 'second', locale);
    if (absSec < 3600) return formatRelativeTime(Math.round(diffSec / 60), 'minute', locale);
    if (absSec < 86_400) return formatRelativeTime(Math.round(diffSec / 3600), 'hour', locale);
    if (absSec < 86_400 * 30) return formatRelativeTime(Math.round(diffSec / 86_400), 'day', locale);
    return formatDate(parsed, locale, { dateStyle: 'medium' });
  }

  return candidate;
}

export function formatTimecodeFromPercent(percent: number): string {
  const clamped = Math.max(0, Math.min(100, percent));
  const seconds = Math.floor((clamped / 100) * 59);
  return `01:02:${String(seconds).padStart(2, '0')}:09`;
}
