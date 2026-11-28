import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fromCanonicalSettingsPatch,
  toCanonicalProject,
  toCanonicalProjectSettings,
} from '../types/canonical';
import { INITIAL_PROJECTS } from '../data/studioMockData';
import {
  formatDate,
  formatDecimal,
  formatLocalizedTimestamp,
  formatMessage,
  formatNumber,
  formatPercent,
  getIntlLocale,
} from '../utils/format';
import {
  DEFAULT_LOCALE,
  detectBrowserLocale,
  en,
  fr,
  getTranslations,
  LANGUAGE_LABELS,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  persistLocale,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  zhCN,
} from './translations';

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{(\w+)\}/g) ?? [];
  return [...new Set(matches)].sort();
}

function collectKeyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value === 'string') {
    return [prefix];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, idx) => collectKeyPaths(item, `${prefix}[${idx}]`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
      collectKeyPaths(v, prefix ? `${prefix}.${k}` : k)
    );
  }
  return [];
}

function getValueAtPath(root: unknown, path: string): unknown {
  const segments = path.replace(/\[(\d+)\]/g, '.$1').split('.');
  let current: unknown = root;
  for (const seg of segments) {
    if (current == null) return undefined;
    current = (current as Record<string, unknown>)[seg];
  }
  return current;
}

describe('Trilingual i18n bundles & parity', () => {
  it('supports French (fr), English (en), and Simplified Chinese (zh-CN)', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['en', 'fr', 'zh-CN']);
    expect(LANGUAGE_LABELS.en.code).toBe('EN');
    expect(LANGUAGE_LABELS.fr.code).toBe('FR');
    expect(LANGUAGE_LABELS['zh-CN'].code).toBe('中文');
  });

  it('has 100% recursive key parity, non-empty strings, and matching placeholders across en, fr, and zh-CN', () => {
    const enPaths = collectKeyPaths(en);
    const frPaths = collectKeyPaths(fr);
    const zhPaths = collectKeyPaths(zhCN);

    expect(frPaths).toEqual(enPaths);
    expect(zhPaths).toEqual(enPaths);

    for (const path of enPaths) {
      const enVal = getValueAtPath(en, path);
      const frVal = getValueAtPath(fr, path);
      const zhVal = getValueAtPath(zhCN, path);

      expect(typeof enVal, `en.${path}`).toBe('string');
      expect(typeof frVal, `fr.${path}`).toBe('string');
      expect(typeof zhVal, `zh-CN.${path}`).toBe('string');

      expect((enVal as string).trim().length, `en.${path} empty`).toBeGreaterThan(0);
      expect((frVal as string).trim().length, `fr.${path} empty`).toBeGreaterThan(0);
      expect((zhVal as string).trim().length, `zh-CN.${path} empty`).toBeGreaterThan(0);

      const expectedVars = extractPlaceholders(enVal as string);
      expect(extractPlaceholders(frVal as string), `fr.${path} placeholders`).toEqual(expectedVars);
      expect(extractPlaceholders(zhVal as string), `zh-CN.${path} placeholders`).toEqual(expectedVars);
    }
  });

  it('matches exact required trilingual navigation labels', () => {
    expect(TRANSLATIONS.fr.nav.dashboard).toBe('Tableau de bord');
    expect(TRANSLATIONS.en.nav.dashboard).toBe('Dashboard');
    expect(TRANSLATIONS['zh-CN'].nav.dashboard).toBe('仪表盘');

    expect(TRANSLATIONS.fr.nav['new-project']).toBe('Nouveau projet');
    expect(TRANSLATIONS.en.nav['new-project']).toBe('New Project');
    expect(TRANSLATIONS['zh-CN'].nav['new-project']).toBe('新建项目');

    expect(TRANSLATIONS.fr.nav.library).toBe('Mes projets');
    expect(TRANSLATIONS.en.nav.library).toBe('My Projects');
    expect(TRANSLATIONS['zh-CN'].nav.library).toBe('我的项目');

    expect(TRANSLATIONS.fr.nav['music-analyzer']).toBe('Analyse musicale');
    expect(TRANSLATIONS.en.nav['music-analyzer']).toBe('Music Analyzer');
    expect(TRANSLATIONS['zh-CN'].nav['music-analyzer']).toBe('音乐分析');

    expect(TRANSLATIONS.fr.nav['lyrics-studio']).toBe('Studio des paroles');
    expect(TRANSLATIONS.en.nav['lyrics-studio']).toBe('Lyrics Studio');
    expect(TRANSLATIONS['zh-CN'].nav['lyrics-studio']).toBe('歌词工作室');

    expect(TRANSLATIONS.fr.nav['ai-director']).toBe('Réalisateur IA');
    expect(TRANSLATIONS.en.nav['ai-director']).toBe('AI Director');
    expect(TRANSLATIONS['zh-CN'].nav['ai-director']).toBe('AI导演');
  });
});

describe('Locale detection, normalization, and safe fallback', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('normalizes language variants and falls back safely to English', () => {
    expect(normalizeLocale('fr-CA')).toBe('fr');
    expect(normalizeLocale('FR')).toBe('fr');
    expect(normalizeLocale('zh-Hans')).toBe('zh-CN');
    expect(normalizeLocale('zh-CN')).toBe('zh-CN');
    expect(normalizeLocale('zh_SG')).toBe('zh-CN');
    expect(normalizeLocale('en-GB')).toBe('en');
    expect(normalizeLocale('pt-BR')).toBe(DEFAULT_LOCALE);
    expect(normalizeLocale(undefined)).toBe(DEFAULT_LOCALE);
    expect(getTranslations('invalid-locale')).toBe(TRANSLATIONS.en);
  });

  it('detects browser language on first visit and respects stored override afterwards', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fr-FR', 'en-US']);
    expect(detectBrowserLocale()).toBe('fr');

    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['zh-CN', 'en']);
    expect(detectBrowserLocale()).toBe('zh-CN');

    persistLocale('en');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(detectBrowserLocale()).toBe('en');
  });
});

describe('Locale-aware formatting & canonical language independence', () => {
  it('formats messages, numbers, percentages, and dates according to Intl locale', () => {
    expect(getIntlLocale('en')).toBe('en-US');
    expect(getIntlLocale('fr')).toBe('fr-FR');
    expect(getIntlLocale('zh-CN')).toBe('zh-CN');

    expect(formatMessage('{title} ({count})', { title: 'Test', count: 3 })).toBe('Test (3)');
    expect(formatNumber(13500, 'en')).toBe('13,500');
    expect(formatDecimal(14.2, 'fr', 1)).toContain('14,2');
    expect(formatPercent(68, 'zh-CN')).toContain('68');

    const dateEn = formatDate('2026-05-15T12:00:00Z', 'en');
    const dateFr = formatDate('2026-05-15T12:00:00Z', 'fr');
    const dateZh = formatDate('2026-05-15T12:00:00Z', 'zh-CN');
    expect(dateEn).toBeTruthy();
    expect(dateFr).toBeTruthy();
    expect(dateZh).toBeTruthy();
    expect(dateZh).not.toBe(dateEn);

    const relFr = formatLocalizedTimestamp('2d ago', 'fr');
    const relZh = formatLocalizedTimestamp('2d ago', 'zh-CN');
    expect(relFr).not.toBe(relZh);
  });

  it('keeps interfaceLocale strictly independent from songLanguage, lyricsLanguage, and outputSubtitleLanguage', () => {
    const project = INITIAL_PROJECTS[0];
    const canonical = toCanonicalProject(project, {
      projectId: project.id,
      language: 'fr',
      interface_locale: 'fr',
      song_language: 'ja',
      lyrics_language: 'ja',
      output_subtitle_language: 'zh-CN',
      aspectRatio: '16:9',
      resolution: '3840 × 2160',
      fps: '60.000 FPS',
      colorSpace: 'ACEScct (HDR10)',
      viewingLut: 'Alexura Neon LUT',
      autoArchiveDays: 30,
      warningLeadDays: 7,
      slackChannel: '#alexura',
      defaultExportFormat: 'MP4',
      autosaveEnabled: true,
      autosaveIntervalSec: 60,
    });

    expect(canonical.settings.interfaceLocale).toBe('fr');
    expect(canonical.settings.songLanguage).toBe('ja');
    expect(canonical.settings.lyricsLanguage).toBe('ja');
    expect(canonical.settings.outputSubtitleLanguage).toBe('zh-CN');

    const normalizedOnlySettings = toCanonicalProjectSettings({
      interface_locale: 'zh-CN',
      song_language: 'ko',
      lyrics_language: 'ko',
      output_subtitle_language: 'en',
    });
    expect(normalizedOnlySettings.interfaceLocale).toBe('zh-CN');
    expect(normalizedOnlySettings.songLanguage).toBe('ko');

    const patched = fromCanonicalSettingsPatch({
      interfaceLocale: 'en',
      songLanguage: 'es',
    });
    expect(patched.interface_locale).toBe('en');
    expect(patched.language).toBe('en');
    expect(patched.song_language).toBe('es');
  });
});
