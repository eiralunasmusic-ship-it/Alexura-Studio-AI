import { useEffect, useState } from 'react';
import { LANGUAGE_LABELS } from '../i18n/translations';
import { useStudio } from '../context/StudioContext';
import type { SupportedLanguage } from '../types/studio';

export function PreferencesModal() {
  const {
    preferencesOpen,
    setPreferencesOpen,
    userPreferences,
    saveUserPreferences,
    pushToast,
    t,
  } = useStudio();

  const [language, setLanguage] = useState<SupportedLanguage>(userPreferences.language);
  const [gpuAcceleration, setGpuAcceleration] = useState(userPreferences.gpuAcceleration);
  const [proxyResolution, setProxyResolution] = useState(userPreferences.proxyResolution);
  const [audioBuffer, setAudioBuffer] = useState(userPreferences.audioBuffer);
  const [timecodeFormat, setTimecodeFormat] = useState(userPreferences.timecodeFormat);
  const [autosaveDefault, setAutosaveDefault] = useState(userPreferences.autosaveDefault);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!preferencesOpen) return;
    setLanguage(userPreferences.language);
    setGpuAcceleration(userPreferences.gpuAcceleration);
    setProxyResolution(userPreferences.proxyResolution);
    setAudioBuffer(userPreferences.audioBuffer);
    setTimecodeFormat(userPreferences.timecodeFormat);
    setAutosaveDefault(userPreferences.autosaveDefault);
  }, [preferencesOpen]);

  useEffect(() => {
    if (!preferencesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreferencesOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preferencesOpen, setPreferencesOpen]);

  if (!preferencesOpen) return null;

  const handleApply = async () => {
    setSaving(true);
    try {
      await saveUserPreferences({
        language,
        gpuAcceleration,
        proxyResolution,
        audioBuffer,
        timecodeFormat,
        autosaveDefault,
      });
      setPreferencesOpen(false);
      pushToast(
        t.toasts.preferencesSavedTitle,
        `${LANGUAGE_LABELS[language].name} • ${proxyResolution}`,
        'success'
      );
    } catch (err) {
      pushToast(t.toasts.settingsErrorTitle, err instanceof Error ? err.message : t.feedback.retryLabel, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-container-lowest/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.preferences.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) setPreferencesOpen(false);
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-surface-container-low border border-outline-variant/35 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/20 bg-surface-container gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-primary text-[22px] shrink-0">
              tune
            </span>
            <div className="min-w-0">
              <h2 className="font-headline-sm text-on-surface truncate">
                {t.preferences.title}
              </h2>
              <p className="font-label-code-sm text-[11px] text-on-surface-variant truncate">
                {t.preferences.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreferencesOpen(false)}
            className="p-1.5 rounded-lg hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
            aria-label={t.preferences.closeBtn}
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              {t.preferences.languageLabel}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['en', 'fr', 'zh-CN'] as SupportedLanguage[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`py-2 px-3 rounded-lg border text-[12.5px] font-medium cursor-pointer transition-colors ${
                    language === lang
                      ? 'bg-primary/15 border-primary/50 text-primary'
                      : 'bg-surface-container border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {LANGUAGE_LABELS[lang].name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface-container border border-outline-variant/20">
            <div className="min-w-0">
              <div className="font-body-medium text-on-surface">
                {t.preferences.gpuAcceleration}
              </div>
              <div className="font-body-sm text-on-surface-variant">
                {t.preferences.gpuDesc}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setGpuAcceleration((v) => !v)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                gpuAcceleration ? 'bg-tertiary' : 'bg-surface-container-highest'
              }`}
              aria-pressed={gpuAcceleration}
              aria-label={t.preferences.gpuAcceleration}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-surface-container-lowest transition-transform ${
                  gpuAcceleration ? 'left-5.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface-container border border-outline-variant/20">
            <div className="min-w-0">
              <div className="font-body-medium text-on-surface">
                {t.preferences.autosaveDefault}
              </div>
              <div className="font-body-sm text-on-surface-variant">
                {t.preferences.autosaveDesc}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAutosaveDefault((v) => !v)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                autosaveDefault ? 'bg-primary' : 'bg-surface-container-highest'
              }`}
              aria-pressed={autosaveDefault}
              aria-label={t.preferences.autosaveDefault}
            >
              <span
                className={`absolute top-0.5 w-5 h-5 rounded-full bg-surface-container-lowest transition-transform ${
                  autosaveDefault ? 'left-5.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              {t.preferences.proxyResolution}
            </label>
            <select
              value={proxyResolution}
              onChange={(e) => setProxyResolution(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-primary"
            >
              <option>Full Master (3840 × 1606)</option>
              <option>Half (1920 × 803)</option>
              <option>Quarter Draft (960 × 401)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="font-label-caps text-[10px] text-on-surface-variant">
                {t.preferences.audioBuffer}
              </label>
              <select
                value={audioBuffer}
                onChange={(e) => setAudioBuffer(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[12.5px] text-on-surface focus:outline-none focus:border-primary"
              >
                <option>128 Samples (Ultra Low)</option>
                <option>256 Samples (Low Latency)</option>
                <option>512 Samples (Render Safe)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="font-label-caps text-[10px] text-on-surface-variant">
                {t.preferences.timecodeFormat}
              </label>
              <select
                value={timecodeFormat}
                onChange={(e) => setTimecodeFormat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-surface-container border border-outline-variant/30 text-[12.5px] text-on-surface focus:outline-none focus:border-primary"
              >
                <option>SMPTE Non-Drop (23.976)</option>
                <option>SMPTE Drop-Frame (29.97)</option>
                <option>Film 24.000 True</option>
              </select>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-surface-container border-t border-outline-variant/20 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setPreferencesOpen(false)}
            className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface text-[13px] font-medium cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleApply}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container text-[13px] font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? t.common.saving : t.preferences.saveBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
