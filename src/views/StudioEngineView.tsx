import { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { formatMessage } from '../i18n/translations';
import type { ScreenId } from '../types/studio';
import { formatNumber } from '../utils/format';

type StudioEngineScreenId = Exclude<
  ScreenId,
  | 'welcome'
  | 'onboarding'
  | 'dashboard'
  | 'library'
  | 'new-project'
  | 'media'
  | 'copilot'
  | 'settings'
  | 'timeline'
  | 'music-analyzer'
  | 'lyrics-studio'
  | 'fx-beats'
  | 'export-studio'
>;

const ENGINE_ICONS: Record<StudioEngineScreenId, string> = {
  'ai-director': 'psychology',
  'character-studio': 'face_retouching_natural',
  'environment-studio': 'landscape',
  'motion-studio': 'animation',
  'visualizer-studio': 'waves',
  'montage-studio': 'auto_fix_high',
};

export function StudioEngineView({
  engineId,
}: {
  engineId: StudioEngineScreenId;
}) {
  const {
    activeProject,
    timelineCues,
    setScreen,
    pushToast,
    t,
    language,
  } = useStudio();

  const meta = t.engines.catalog[engineId];
  const icon = ENGINE_ICONS[engineId];

  // Store numeric option indices per engine so switching interface language updates labels immediately
  const [controlSelectionByEngine, setControlSelectionByEngine] = useState<
    Record<string, [number, number]>
  >({});

  const [opt0Idx, opt1Idx] = controlSelectionByEngine[engineId] ?? [0, 0];
  const selectedControl0 =
    meta.controls[0]?.options[opt0Idx] ?? meta.controls[0]?.options[0] ?? '';
  const selectedControl1 =
    meta.controls[1]?.options[opt1Idx] ?? meta.controls[1]?.options[0] ?? '';

  const setControlIndex = (slot: 0 | 1, idx: number) => {
    setControlSelectionByEngine((prev) => {
      const current = prev[engineId] ?? [0, 0];
      return {
        ...prev,
        [engineId]: slot === 0 ? [idx, current[1]] : [current[0], idx],
      };
    });
  };

  const handlePrimaryAction = () => {
    if (engineId === 'ai-director') {
      setScreen('copilot');
      return;
    }
    pushToast(
      formatMessage(t.engines.appliedToastTitle, { title: meta.title }),
      formatMessage(t.engines.appliedToastSub, {
        control0: selectedControl0,
        control1: selectedControl1,
        project: activeProject.title,
      }),
      'success'
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="font-label-caps text-[10px] text-secondary mb-1 truncate">
            {meta.badge} • {activeProject.title}
          </div>
          <h1 className="font-headline-lg text-on-surface flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-[26px] shrink-0">
              {icon}
            </span>
            <span className="truncate">{meta.title}</span>
          </h1>
          <p className="font-body-sm text-on-surface-variant mt-1 max-w-2xl">
            {meta.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setScreen('copilot')}
            className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/25 text-on-surface text-[13px] font-medium cursor-pointer"
          >
            {t.engines.openCopilotShort}
          </button>
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13px] cursor-pointer shadow-[0_0_20px_rgba(171,199,255,0.25)]"
          >
            {meta.primaryCta}
          </button>
        </div>
      </div>

      {/* Telemetry Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {meta.metrics.map((m) => (
          <div
            key={m.label}
            className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 min-w-0"
          >
            <div className="font-label-caps text-[10px] text-on-surface-variant truncate">
              {m.label}
            </div>
            <div className="font-headline-md text-primary mt-1 tabular-nums truncate">
              {m.value}
            </div>
          </div>
        ))}
      </div>

      {/* Stage & Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden">
          <div className="aspect-video relative bg-surface-container-lowest">
            <StudioImage
              src={activeProject.thumbnail}
              alt={activeProject.title}
              className="w-full h-full object-cover"
              fallbackLabel={meta.title}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-transparent to-surface-container-lowest/30" />
            <div className="absolute top-4 left-4 px-3 py-1 rounded-lg bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-primary">
              {activeProject.guid} • {activeProject.aspectRatio} • {activeProject.fps}
            </div>
            <div className="absolute bottom-4 left-4 right-4 p-3 rounded-xl bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/25 flex flex-wrap items-center justify-between gap-2 font-label-code-sm text-[11px]">
              <span className="text-tertiary truncate">
                {t.engines.activeConfigPrefix} {selectedControl0} • {selectedControl1}
              </span>
              <span className="text-on-surface-variant shrink-0">
                {formatMessage(t.engines.cuesSynchronized, {
                  count: formatNumber(timelineCues.length, language),
                })}
              </span>
            </div>
          </div>

          {/* Multi-Track Strip */}
          <div className="p-4 space-y-2.5 border-t border-outline-variant/20">
            <div className="font-label-caps text-[10px] text-on-surface-variant">
              {t.engines.synchronizedTracksTitle}
            </div>
            <div className="space-y-1.5 font-label-code-sm text-[11px]">
              <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between gap-2">
                <span className="text-primary shrink-0">{t.engines.v1MasterPlate}</span>
                <div className="flex-1 mx-3 h-2.5 rounded bg-primary/25 overflow-hidden">
                  <div className="h-full w-4/5 bg-primary rounded" />
                </div>
                <span className="text-on-surface-variant shrink-0 tabular-nums">
                  {activeProject.duration}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between gap-2">
                <span className="text-secondary shrink-0">{t.engines.fxCopilotCues}</span>
                <div className="flex-1 mx-3 flex gap-1.5 overflow-hidden">
                  {timelineCues.map((cue) => (
                    <span
                      key={cue.id}
                      className="px-2 py-0.5 rounded bg-secondary/20 text-secondary text-[10px] truncate"
                    >
                      {cue.timecode}
                    </span>
                  ))}
                </div>
                <span className="text-tertiary shrink-0">{t.engines.lockedBadge}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between gap-2">
                <span className="text-tertiary shrink-0">{t.engines.a1AudioStem}</span>
                <div className="flex-1 mx-3 h-2.5 rounded bg-tertiary/20 overflow-hidden">
                  <div className="h-full w-full bg-tertiary/75 rounded" />
                </div>
                <span className="text-on-surface-variant shrink-0 tabular-nums">
                  {formatNumber(activeProject.bpm, language)} BPM
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Parameter Controls */}
        <aside className="xl:col-span-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 p-5 space-y-5">
          <h2 className="font-headline-sm text-on-surface border-b border-outline-variant/20 pb-3">
            {t.engines.parametersHeading}
          </h2>

          {meta.controls[0] && (
            <div className="space-y-2">
              <label className="font-label-caps text-[10px] text-on-surface-variant block">
                {meta.controls[0].name}
              </label>
              <div className="space-y-1.5">
                {meta.controls[0].options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setControlIndex(0, idx)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-[12.5px] font-medium cursor-pointer transition-colors ${
                      opt0Idx === idx
                        ? 'bg-primary/15 border-primary/45 text-primary'
                        : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {meta.controls[1] && (
            <div className="space-y-2">
              <label className="font-label-caps text-[10px] text-on-surface-variant block">
                {meta.controls[1].name}
              </label>
              <div className="space-y-1.5">
                {meta.controls[1].options.map((opt, idx) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setControlIndex(1, idx)}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-[12.5px] font-medium cursor-pointer transition-colors ${
                      opt1Idx === idx
                        ? 'bg-secondary/15 border-secondary/45 text-secondary'
                        : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
