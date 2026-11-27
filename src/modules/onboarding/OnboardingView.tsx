import { useState } from 'react';
import { StudioImage } from '../../components/StudioImage';
import { Button } from '../../components/buttons/Button';
import { LanguageSwitcher } from '../../components/navigation/LanguageSwitcher';
import { STUDIO_IMAGES } from '../../data/studioMockData';
import { useStudio } from '../../hooks/useStudio';
import { formatMessage } from '../../i18n/translations';
import { cn } from '../../utils/cn';
import { formatNumber } from '../../utils/format';

export function OnboardingView() {
  const { setScreen, pushToast, activeProject, language, setLanguage, t } = useStudio();
  const [phase, setPhase] = useState(1);
  const [scrubPercent, setScrubPercent] = useState(42);
  const [isolatedStems, setIsolatedStems] = useState<Record<string, boolean>>({
    vocals: true,
    drums: true,
    bass: true,
    synths: false,
  });
  const [selectedCodec, setSelectedCodec] = useState('ProRes 4444 XQ • 4K HDR');

  const phases = [
    {
      step: 1,
      code: '01',
      title: t.onboarding.phases.musicTitle,
      heading: t.onboarding.phases.musicSubtitle,
      description: t.onboarding.phases.musicDetail,
      metric: t.onboarding.phases.musicMetric,
      icon: 'graphic_eq',
    },
    {
      step: 2,
      code: '02',
      title: t.onboarding.phases.directorTitle,
      heading: t.onboarding.phases.directorSubtitle,
      description: t.onboarding.phases.directorDetail,
      metric: t.onboarding.phases.directorMetric,
      icon: 'auto_awesome',
    },
    {
      step: 3,
      code: '03',
      title: t.onboarding.phases.masterTitle,
      heading: t.onboarding.phases.masterSubtitle,
      description: t.onboarding.phases.masterDetail,
      metric: t.onboarding.phases.masterMetric,
      icon: 'movie_edit',
    },
  ];

  const activePhase = phases[phase - 1];

  const toggleStem = (stem: string) => {
    setIsolatedStems((prev) => ({ ...prev, [stem]: !prev[stem] }));
  };

  const finishOnboarding = () => {
    setScreen('dashboard');
    pushToast(
      t.toasts.onboardingCompletedTitle,
      activeProject.title,
      'success'
    );
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <header className="h-16 px-4 sm:px-6 bg-surface-container-low border-b border-outline-variant/20 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              movie_filter
            </span>
          </div>
          <span className="font-extrabold tracking-[0.14em] text-[14px] shrink-0">
            {t.appBrand}
          </span>
          <span className="hidden sm:inline font-label-code-sm text-[10.5px] text-on-surface-variant ml-2 truncate">
            {t.onboarding.eyebrow}
          </span>
        </div>

        <nav className="hidden lg:flex items-center gap-2" aria-label={t.onboarding.eyebrow}>
          {phases.map((p) => {
            const isCurrent = p.step === phase;
            const isDone = p.step < phase;
            return (
              <button
                key={p.step}
                type="button"
                onClick={() => setPhase(p.step)}
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-lg font-label-code-sm text-[11px] transition-all cursor-pointer max-w-[200px]',
                  isCurrent
                    ? 'bg-primary/15 text-primary border border-primary/40'
                    : isDone
                      ? 'bg-tertiary/10 text-tertiary border border-tertiary/30'
                      : 'bg-surface-container text-on-surface-variant border border-transparent hover:text-on-surface'
                )}
              >
                <span className="shrink-0">{isDone ? '✓' : p.code}</span>
                <span className="truncate">{p.title}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <LanguageSwitcher
            language={language}
            onChange={(lang) => void setLanguage(lang)}
            label={t.topbar.languageLabel}
          />
          <Button variant="secondary" size="sm" onClick={finishOnboarding}>
            {t.onboarding.skipToDashboard}
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/30 font-label-code-sm text-[11px] text-primary">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              {activePhase.icon}
            </span>
            <span>
              {formatMessage(t.onboarding.stepOf, {
                current: formatNumber(activePhase.step, language),
                total: formatNumber(phases.length, language),
              })}
            </span>
          </div>

          <h1 className="font-display-hero text-on-surface">{activePhase.title}</h1>
          <p className="font-body-base text-on-surface-variant leading-relaxed">
            {activePhase.heading}
          </p>
          <p className="font-body-sm text-on-surface-variant leading-relaxed">
            {activePhase.description}
          </p>

          <div className="space-y-2.5 pt-1">
            {phases.map((p) => (
              <button
                key={p.step}
                type="button"
                onClick={() => setPhase(p.step)}
                className={cn(
                  'w-full flex items-center justify-between gap-2 p-3.5 rounded-xl border text-left transition-all cursor-pointer',
                  p.step === phase
                    ? 'bg-surface-container-high border-primary/40 shadow-[0_8px_24px_rgba(0,0,0,0.4)]'
                    : 'bg-surface-container-low border-outline-variant/20 hover:bg-surface-container'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={cn(
                      'w-7 h-7 rounded-lg flex items-center justify-center font-label-code-sm text-[11px] font-bold shrink-0',
                      p.step <= phase
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-highest text-on-surface-variant'
                    )}
                  >
                    {p.code}
                  </span>
                  <div className="min-w-0">
                    <div className="font-body-medium text-on-surface truncate">{p.title}</div>
                    <div className="font-body-sm text-on-surface-variant text-[11px] truncate">
                      {p.metric}
                    </div>
                  </div>
                </div>
                <span
                  className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between pt-3 gap-3">
            <Button
              variant="secondary"
              size="md"
              disabled={phase === 1}
              onClick={() => setPhase((p) => Math.max(1, p - 1))}
            >
              {t.onboarding.previousBtn}
            </Button>

            {phase < phases.length ? (
              <Button
                variant="primary"
                size="md"
                rightIcon="arrow_forward"
                onClick={() => setPhase((p) => Math.min(phases.length, p + 1))}
              >
                {t.onboarding.nextBtn}
              </Button>
            ) : (
              <Button
                variant="success"
                size="md"
                rightIcon="rocket_launch"
                onClick={finishOnboarding}
              >
                {t.onboarding.completeBtn}
              </Button>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 bg-surface-container-low border border-outline-variant/25 rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="aspect-[16/9] relative overflow-hidden bg-surface-container-lowest">
            <StudioImage
              src={
                phase === 2
                  ? STUDIO_IMAGES.copilotViewport
                  : phase === 3
                    ? STUDIO_IMAGES.libNeonHorizon
                    : STUDIO_IMAGES.dashNeonHorizon
              }
              alt={t.onboarding.telemetryPreviewTitle}
              className="w-full h-full object-cover"
              fallbackLabel={t.onboarding.telemetryPreviewTitle}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-transparent to-surface-container-lowest/40" />

            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-tertiary truncate">
                {activeProject.audioTrack}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-primary shrink-0">
                {activeProject.bpm} BPM • 96 kHz
              </span>
            </div>

            {phase === 2 && (
              <div className="absolute bottom-4 left-4 right-4 p-3 rounded-xl bg-surface-container-lowest/90 backdrop-blur-md border border-primary/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-primary text-[20px] shrink-0" aria-hidden="true">
                    auto_awesome
                  </span>
                  <div className="text-[12px] min-w-0">
                    <div className="font-semibold text-on-surface truncate">
                      {t.onboarding.phases.directorMetric}
                    </div>
                    <div className="font-label-code-sm text-[10.5px] text-on-surface-variant truncate">
                      01:02:14:09
                    </div>
                  </div>
                </div>
                <span className="px-2 py-1 rounded bg-tertiary/20 text-tertiary font-label-code-sm text-[10px] font-bold shrink-0">
                  {t.copilot.approvedBadge}
                </span>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between font-label-code-sm text-[11px] text-on-surface-variant">
                <span>{t.onboarding.telemetryPreviewTitle}</span>
                <span className="text-primary tabular-nums">
                  01:{String(Math.floor((scrubPercent / 100) * 58)).padStart(2, '0')}:12
                </span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2.5">
                <div className="flex items-end gap-1 h-12">
                  {[
                    24, 48, 72, 56, 88, 94, 40, 62, 82, 95, 70, 44, 78, 90, 66, 52, 84,
                    92, 60, 46, 88, 74, 58, 96, 70, 50, 82, 64, 42, 76, 86, 54,
                  ].map((val, idx) => {
                    const barPct = (idx / 31) * 100;
                    const active = barPct <= scrubPercent;
                    return (
                      <div
                        key={idx}
                        onClick={() => setScrubPercent(Math.round(barPct))}
                        className={cn(
                          'flex-1 rounded-sm cursor-pointer transition-colors',
                          active ? 'bg-primary' : 'bg-surface-container-highest'
                        )}
                        style={{ height: `${val}%` }}
                      />
                    );
                  })}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={scrubPercent}
                  onChange={(e) => setScrubPercent(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                  aria-label={t.renderModal.waveformLabel}
                />
              </div>
            </div>

            {phase === 1 ? (
              <div className="space-y-2">
                <div className="font-label-caps text-[10px] text-on-surface-variant">
                  {t.stems.title}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['vocals', 'drums', 'bass', 'synths'] as const).map((stemKey) => {
                    const enabled = isolatedStems[stemKey];
                    return (
                      <button
                        key={stemKey}
                        type="button"
                        onClick={() => toggleStem(stemKey)}
                        className={cn(
                          'px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer',
                          enabled
                            ? 'bg-primary/15 border-primary/40 text-on-surface'
                            : 'bg-surface-container border-outline-variant/20 text-on-surface-variant'
                        )}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[12px] font-medium truncate">
                            {t.stems.stemsList[stemKey]}
                          </span>
                          <span
                            className={cn(
                              'w-2 h-2 rounded-full shrink-0',
                              enabled ? 'bg-tertiary' : 'bg-outline'
                            )}
                          />
                        </div>
                        <div className="font-label-code-sm text-[10px] text-on-surface-variant mt-1">
                          {enabled ? t.common.active : t.stems.muteBtn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : phase === 2 ? (
              <div className="grid grid-cols-3 gap-2.5 font-label-code-sm text-[11px]">
                <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">{t.copilot.cameraRigLabel}</div>
                  <div className="text-primary font-semibold mt-1">35mm Anamorphic</div>
                </div>
                <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">{t.renderModal.colorSpaceLabel}</div>
                  <div className="text-secondary font-semibold mt-1">ACEScct HDR</div>
                </div>
                <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">{t.stems.bpmBadge}</div>
                  <div className="text-tertiary font-semibold mt-1">128 BPM</div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="font-label-caps text-[10px] text-on-surface-variant">
                  {t.renderExport.presetHeading}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    'ProRes 4444 XQ • 4K HDR',
                    'Dolby Vision Mezzanine',
                    'Social 9:16 H.265 10-bit',
                  ].map((codec) => (
                    <button
                      key={codec}
                      type="button"
                      onClick={() => setSelectedCodec(codec)}
                      className={cn(
                        'p-2.5 rounded-xl border text-[12px] font-medium text-left cursor-pointer transition-all',
                        selectedCodec === codec
                          ? 'bg-tertiary/15 border-tertiary/45 text-tertiary'
                          : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                      )}
                    >
                      {codec}
                    </button>
                  ))}
                </div>
                <div className="flex justify-end pt-1">
                  <Button variant="softPrimary" size="sm" onClick={() => setScreen('new-project')}>
                    {t.onboarding.launchWizardBtn}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
