import { useEffect, useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { WorkstationTabBar } from '../components/WorkstationTabBar';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import { formatMessage } from '../i18n/translations';
import { findActiveCueAtPlayhead } from '../services/subtitles/subtitlesService';
import { formatNumber } from '../utils/format';

const INITIAL_CLIPS = [
  {
    id: 'clip-intro',
    label: 'Intro [00:00-00:32]',
    title: 'Scene 01: Neon Grid Hallway',
    widthPct: 28,
    image: STUDIO_IMAGES.timelineClipIntro,
    prompt: 'Moody violet and blue glowing neon grid hallway with synthwave fog...',
    startNorm: 0.14,
  },
  {
    id: 'clip-warp',
    label: 'Warp [00:32-01:04]',
    title: 'Scene 02: Hyper-Speed Warp Tunnel',
    widthPct: 30,
    image: STUDIO_IMAGES.timelineClipWarp,
    prompt: 'Hyper-speed streaking cyan light trails through volumetric warp tunnel...',
    startNorm: 0.42,
  },
  {
    id: 'clip-chorus',
    label: 'Scene 04 [01:04-01:45]',
    title: 'Scene 04: Cyber Highway (AI Motion Gen)',
    widthPct: 42,
    image: STUDIO_IMAGES.timelineClipChorus,
    prompt: 'Animate camera dolly zoom through neon mist on drop...',
    startNorm: 0.72,
  },
];

const SYLLABLES = ['Run-ning', 'through', 'the', 'e-lec-tric', 'night...'];
const SPEEDS = [
  { label: '1.0x', value: 1.0 },
  { label: '0.5x', value: 0.5 },
  { label: '1.5x', value: 1.5 },
  { label: '2.0x', value: 2.0 },
];
const LUTS = ['Obsidian', 'CyanNoir', 'ACES PQ', 'Kodak 2383'];

export function TimelineEditorView() {
  const {
    activeProject,
    setScreen,
    openRenderQueueWithJob,
    pushToast,
    t,
    language,
    timelineCues,
    activeProjectSubtitles,
    activeProjectDurationSec,
    activeProjectFps,
    setSubtitleSidebarOpen,
    transportPlaying: isPlaying,
    toggleTransportPlay,
    transportLoop: loopEnabled,
    toggleTransportLoop,
    transportPlayheadPct: playheadPct,
    setTransportPlayheadPct: setPlayheadPct,
    transportSpeed,
    setTransportSpeed,
    activeTimecode,
    stepTransportFrames,
    jumpTransportToStart,
    jumpTransportToEnd,
    createTimelineMarkerAtPlayhead,
  } = useStudio();

  const subtitleTargetLang =
    activeProject.output_subtitle_language && activeProject.output_subtitle_language !== 'none'
      ? activeProject.output_subtitle_language
      : activeProject.lyrics_language || 'en';

  const activeMonitorCue = findActiveCueAtPlayhead(
    activeProjectSubtitles,
    playheadPct,
    activeProjectDurationSec,
    activeProjectFps
  );
  const activeMonitorCaption = activeMonitorCue
    ? activeMonitorCue.translations?.[subtitleTargetLang]?.trim() || activeMonitorCue.sourceText
    : '';

  const [snapEnabled, setSnapEnabled] = useState(true);
  const [clips, setClips] = useState(INITIAL_CLIPS);
  const [selectedClipId, setSelectedClipId] = useState('clip-chorus');
  const [activeSyllableIdx, setActiveSyllableIdx] = useState(3);
  const [promptInput, setPromptInput] = useState(
    'Animate camera dolly zoom through neon mist on drop...'
  );
  const [lutIdx, setLutIdx] = useState(0);
  const [duckingOn, setDuckingOn] = useState(false);

  const selectedClip = clips.find((c) => c.id === selectedClipId) || clips[0];
  const speedIdx = Math.max(
    0,
    SPEEDS.findIndex((s) => s.value === transportSpeed)
  );

  useEffect(() => {
    if (!isPlaying) return;
    const idx = Math.min(
      SYLLABLES.length - 1,
      Math.max(0, Math.floor((playheadPct / 100) * SYLLABLES.length))
    );
    setActiveSyllableIdx(idx);
  }, [isPlaying, playheadPct]);

  const normalizeClipWidths = (items: typeof INITIAL_CLIPS) => {
    const sum = items.reduce((acc, item) => acc + item.widthPct, 0) || 100;
    let cursor = 0;
    return items.map((item, idx) => {
      const widthPct =
        idx === items.length - 1
          ? Math.max(8, Number((100 - cursor).toFixed(1)))
          : Math.max(8, Number(((item.widthPct / sum) * 100).toFixed(1)));
      const startNorm = Number(((cursor + widthPct / 2) / 100).toFixed(3));
      cursor += widthPct;
      return { ...item, widthPct, startNorm };
    });
  };

  const handleSplitClip = () => {
    const idx = clips.findIndex((c) => c.id === selectedClip.id);
    if (idx === -1) return;
    if (selectedClip.widthPct >= 14) {
      const firstWidth = Number((selectedClip.widthPct / 2).toFixed(1));
      const secondWidth = Number((selectedClip.widthPct - firstWidth).toFixed(1));
      const splitId = `${selectedClip.id}-b-${Date.now().toString(36).slice(-4)}`;
      const firstHalf = {
        ...selectedClip,
        label: `${selectedClip.label} (A)`,
        widthPct: firstWidth,
      };
      const secondHalf = {
        ...selectedClip,
        id: splitId,
        label: `${selectedClip.label} (B)`,
        title: `${selectedClip.title} (B)`,
        widthPct: secondWidth,
      };
      setClips((prev) =>
        normalizeClipWidths([
          ...prev.slice(0, idx),
          firstHalf,
          secondHalf,
          ...prev.slice(idx + 1),
        ])
      );
      setSelectedClipId(splitId);
    }
    pushToast(
      t.timeline.splitToastTitle,
      formatMessage(t.timeline.splitToastSub, {
        timecode: activeTimecode,
        clip: selectedClip.label,
      }),
      'info'
    );
  };

  const handleTrimClip = () => {
    setClips((prev) =>
      normalizeClipWidths(
        prev.map((c) =>
          c.id === selectedClip.id ? { ...c, widthPct: Math.max(12, c.widthPct - 4) } : c
        )
      )
    );
    pushToast(
      t.timeline.trimToastTitle,
      formatMessage(t.timeline.trimToastSub, {
        bpm: formatNumber(activeProject.bpm, language),
      }),
      'info'
    );
  };

  const handleExtendClip = () => {
    setClips((prev) =>
      normalizeClipWidths(
        prev.map((c) =>
          c.id === selectedClip.id ? { ...c, widthPct: c.widthPct + 8 } : c
        )
      )
    );
    pushToast(
      t.timeline.extendToastTitle,
      formatMessage(t.timeline.extendToastSub, { title: selectedClip.title }),
      'success'
    );
  };

  const handleRegenClip = () => {
    setClips((prev) =>
      prev.map((c) =>
        c.id === selectedClip.id ? { ...c, prompt: promptInput } : c
      )
    );
    pushToast(
      t.timeline.regenToastTitle,
      formatMessage(t.timeline.regenToastSub, { title: selectedClip.title }),
      'success'
    );
  };

  const vuL = isPlaying ? Math.min(92, 64 + Math.round(Math.sin(playheadPct * 0.8) * 18)) : 70;
  const vuR = isPlaying ? Math.min(90, 61 + Math.round(Math.cos(playheadPct * 0.8) * 17)) : 66;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <WorkstationTabBar />

      {/* Top Metadata & Telemetry Sub-Bar */}
      <div className="w-full bg-surface-container-lowest rounded-2xl px-4 py-3 flex flex-col gap-2 border border-outline-variant/20 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-headline-sm text-on-surface truncate">
              {activeProject.title}
            </span>
            <span className="text-outline font-label-code-sm opacity-60">•</span>
            <span className="font-label-code-sm text-on-surface-variant truncate">
              {activeProject.resolution} • {activeProject.fps}
            </span>
            <span className="text-outline font-label-code-sm opacity-60">•</span>
            <span className="font-label-code-sm text-secondary truncate tabular-nums">
              {formatNumber(activeProject.bpm, language)} BPM
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-tertiary/10 text-tertiary">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse" />
              <span className="font-label-caps tracking-wider">{t.timeline.aiSynced}</span>
            </div>
            <button
              type="button"
              onClick={() => openRenderQueueWithJob()}
              className="px-3 py-1 rounded-lg bg-primary text-on-primary font-label-caps text-[10px] hover:bg-primary-container cursor-pointer transition-colors"
            >
              {t.timeline.exportMasterBtn}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-baseline gap-2 font-label-code-lg">
            <span className="text-primary font-semibold tracking-tight tabular-nums">
              {activeTimecode}
            </span>
            <span className="text-outline-variant font-label-code-sm">
              / {activeProject.duration}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepTransportFrames(-1)}
              title={t.timeline.stepBackFrameTitle}
              aria-label={t.timeline.stepBackFrameTitle}
              className="h-7 px-2 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 font-label-code-sm text-[11px] text-on-surface cursor-pointer"
            >
              -1F
            </button>
            <button
              type="button"
              onClick={() => stepTransportFrames(1)}
              title={t.timeline.stepForwardFrameTitle}
              aria-label={t.timeline.stepForwardFrameTitle}
              className="h-7 px-2 rounded bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 font-label-code-sm text-[11px] text-on-surface cursor-pointer"
            >
              +1F
            </button>
            <button
              type="button"
              onClick={() => createTimelineMarkerAtPlayhead()}
              title={t.shortcuts.actions['timeline-addMarker'].desc}
              className="h-7 px-2.5 rounded bg-tertiary/15 hover:bg-tertiary/25 text-tertiary border border-tertiary/30 font-label-caps flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[13px]">bookmark_add</span>
              <span>{t.timeline.addMarkerBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSnapEnabled((s) => !s);
                pushToast(
                  t.timeline.snapUpdatedToast,
                  snapEnabled ? t.timeline.snapFreeDesc : t.timeline.snapBeatDesc,
                  'info'
                );
              }}
              className={`h-7 px-2.5 rounded font-label-caps flex items-center gap-1 transition-all cursor-pointer ${
                snapEnabled
                  ? 'bg-surface-container-high text-primary border border-primary/30'
                  : 'bg-surface-container text-on-surface-variant border border-transparent opacity-70'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">qr_code_2</span>
              <span>{t.timeline.snapLabel}</span>
            </button>
            <button
              type="button"
              onClick={toggleTransportLoop}
              className={`h-7 px-2.5 rounded font-label-caps flex items-center gap-1 transition-all cursor-pointer ${
                loopEnabled
                  ? 'bg-secondary-container text-on-secondary-container border border-secondary/30'
                  : 'bg-surface-container-highest text-on-surface-variant border border-transparent'
              }`}
            >
              <span className="material-symbols-outlined text-[13px]">all_inclusive</span>
              <span>{t.timeline.loopLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Layout Grid: Monitor + AI Prompt on Top / Left, Multi-Track Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-5 space-y-3">
          {/* Cinematic Video Monitor (16:9) */}
          <div className="relative w-full aspect-video rounded-2xl bg-surface-container-lowest overflow-hidden shadow-xl border border-outline-variant/25">
            <StudioImage
              src={
                selectedClipId === 'clip-chorus'
                  ? STUDIO_IMAGES.timelineMonitor
                  : selectedClip.image
              }
              alt={selectedClip.title}
              className="w-full h-full object-cover"
              fallbackLabel={selectedClip.title}
              style={{
                filter:
                  lutIdx === 1
                    ? 'saturate(1.2) hue-rotate(-10deg)'
                    : lutIdx === 2
                      ? 'contrast(1.1) saturate(1.15)'
                      : lutIdx === 3
                        ? 'contrast(1.18) sepia(0.12)'
                        : 'none',
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-surface-container-lowest/60 pointer-events-none" />

            {/* Safe Area HUD */}
            <div className="absolute inset-3 pointer-events-none flex flex-col justify-between p-1">
              <div className="flex items-center justify-between text-on-surface">
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container-lowest/85 backdrop-blur-md border border-white/10">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
                  <span className="font-label-caps text-on-surface truncate max-w-[200px]">
                    {selectedClip.title}
                  </span>
                </div>
                <span className="font-label-code-sm px-1.5 py-0.5 rounded bg-surface-container-lowest/85 text-primary backdrop-blur-md border border-primary/25">
                  16:9 DCI 4K • {LUTS[lutIdx]}
                </span>
              </div>

              {/* Center Crosshair */}
              <div className="self-center flex items-center justify-center opacity-45">
                <svg className="text-on-surface" fill="none" height="24" viewBox="0 0 24 24" width="24">
                  <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1" />
                  <line stroke="currentColor" strokeWidth="1" x1="12" x2="12" y1="2" y2="7" />
                  <line stroke="currentColor" strokeWidth="1" x1="12" x2="12" y1="17" y2="22" />
                  <line stroke="currentColor" strokeWidth="1" x1="2" x2="7" y1="12" y2="12" />
                  <line stroke="currentColor" strokeWidth="1" x1="17" x2="22" y1="12" y2="12" />
                </svg>
              </div>

              <div className="w-full pb-10 space-y-2">
                {activeMonitorCaption && (
                  <div className="mx-auto max-w-[90%] text-center px-3 py-1 rounded-lg bg-surface-container-lowest/85 backdrop-blur-sm border border-outline-variant/25">
                    <div className="text-[12px] font-medium text-on-surface truncate">
                      {activeMonitorCaption}
                    </div>
                  </div>
                )}
                <div className="w-full h-1 bg-surface-container-highest/70 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-100"
                    style={{ width: `${playheadPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Floating Transport Controls */}
            <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-3 z-10">
              <button
                type="button"
                onClick={() => stepTransportFrames(-10)}
                title={t.shortcuts.actions['transport-stepBackwardLarge'].title}
                aria-label={t.shortcuts.actions['transport-stepBackwardLarge'].title}
                className="w-8 h-8 rounded-full bg-surface-container-high/90 backdrop-blur-md text-on-surface flex items-center justify-center hover:bg-surface-bright active:scale-90 transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">fast_rewind</span>
              </button>
              <button
                type="button"
                onClick={jumpTransportToStart}
                title={t.shortcuts.actions['transport-jumpStart'].title}
                aria-label={t.shortcuts.actions['transport-jumpStart'].title}
                className="w-8 h-8 rounded-full bg-surface-container-high/90 backdrop-blur-md text-secondary flex items-center justify-center hover:bg-surface-bright active:scale-90 transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">skip_previous</span>
              </button>
              <button
                type="button"
                onClick={toggleTransportPlay}
                className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-95 transition-all cursor-pointer ${
                  isPlaying
                    ? 'bg-tertiary-container text-on-tertiary-container shadow-[0_0_18px_rgba(100,220,171,0.45)]'
                    : 'bg-primary text-on-primary shadow-[0_0_18px_rgba(120,169,255,0.45)]'
                }`}
                aria-label={isPlaying ? t.timeline.pauseBtn : t.timeline.playBtn}
              >
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <button
                type="button"
                onClick={jumpTransportToEnd}
                title={t.shortcuts.actions['transport-jumpEnd'].title}
                aria-label={t.shortcuts.actions['transport-jumpEnd'].title}
                className="w-8 h-8 rounded-full bg-surface-container-high/90 backdrop-blur-md text-secondary flex items-center justify-center hover:bg-surface-bright active:scale-90 transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">skip_next</span>
              </button>
              <button
                type="button"
                onClick={() => stepTransportFrames(10)}
                title={t.shortcuts.actions['transport-stepForwardLarge'].title}
                aria-label={t.shortcuts.actions['transport-stepForwardLarge'].title}
                className="w-8 h-8 rounded-full bg-surface-container-high/90 backdrop-blur-md text-on-surface flex items-center justify-center hover:bg-surface-bright active:scale-90 transition-all shadow-md cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">fast_forward</span>
              </button>
            </div>
          </div>

          {/* AI Prompt Injection & Re-Synthesis Bar */}
          <div className="p-0.5 rounded-xl bg-gradient-to-r from-primary-container via-secondary-container to-tertiary-container shadow-md">
            <div className="bg-surface-container-lowest rounded-[10px] px-3 py-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="material-symbols-outlined text-secondary text-[16px] shrink-0 animate-pulse">
                  auto_awesome
                </span>
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  className="bg-transparent border-0 focus:outline-none font-body-sm text-on-surface w-full truncate"
                  aria-label={t.timeline.regenPromptAria}
                />
              </div>
              <button
                type="button"
                onClick={handleRegenClip}
                className="px-2.5 py-1.5 rounded bg-secondary-container text-on-secondary-container font-label-caps flex items-center gap-1 shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[13px]">refresh</span>
                <span>{t.timeline.regenBtn}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Multi-Track Runway + Action Toolbar */}
        <div className="xl:col-span-7 space-y-3">
          <div className="w-full bg-surface-container-lowest rounded-2xl border border-outline-variant/25 flex flex-col overflow-hidden">
            {/* Clickable Timecode Ruler Header + Timeline Markers */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(
                  0,
                  Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
                );
                setPlayheadPct(pct);
              }}
              className="relative h-8 w-full bg-surface-container-high px-3 flex items-center justify-between font-label-code-sm text-outline select-none cursor-ew-resize"
            >
              <span className="opacity-70">00:00</span>
              <span className="opacity-70">00:30</span>
              <span className="text-primary font-semibold">01:00</span>
              <span className="opacity-70">01:30</span>
              <span className="opacity-70">02:00</span>
              <span className="opacity-70">02:30</span>
              <div className="absolute inset-0 pointer-events-none opacity-20 flex justify-between px-3 items-end pb-1">
                {Array.from({ length: 17 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`w-px bg-on-surface ${idx % 4 === 0 ? 'h-2' : 'h-1'}`}
                  />
                ))}
              </div>
              {timelineCues.map((cue) => (
                <button
                  key={cue.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPlayheadPct(cue.positionPercent);
                  }}
                  style={{ left: `${cue.positionPercent}%` }}
                  title={`${cue.label} (${cue.timecode})`}
                  aria-label={`${t.timeline.markersRulerLabel}: ${cue.label} (${cue.timecode})`}
                  className="absolute top-1 -translate-x-1/2 z-20 w-2.5 h-2.5 rotate-45 rounded-[1px] bg-tertiary border border-surface-container-lowest shadow-[0_0_6px_rgba(100,220,171,0.75)] hover:scale-125 transition-transform cursor-pointer"
                />
              ))}
            </div>

            {/* Track Runway Container */}
            <div className="relative w-full flex flex-col gap-1.5 p-2 bg-surface-container-low">
              {/* Playhead Needle */}
              <div
                className="absolute top-0 bottom-0 z-30 pointer-events-none flex flex-col items-center transition-all duration-75"
                style={{ left: `${playheadPct}%` }}
              >
                <div className="w-3 h-3 bg-primary -mt-1.5 rotate-45 rounded-[1px] shadow-[0_0_8px_rgba(120,169,255,0.8)]" />
                <div className="w-[1.5px] h-full bg-primary shadow-[0_0_8px_rgba(120,169,255,0.7)]" />
              </div>

              {/* TRACK 1: AI Video Canvas */}
              <div className="w-full bg-surface-container-lowest rounded-lg p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-on-surface-variant px-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="material-symbols-outlined text-[14px] text-primary shrink-0">
                      videocam
                    </span>
                    <span className="font-label-caps uppercase text-on-surface truncate">
                      {t.timeline.tracks.videoCanvas}
                    </span>
                  </div>
                  <span className="font-label-code-sm text-outline shrink-0">4K UHD</span>
                </div>

                <div className="w-full h-14 flex gap-1.5 rounded overflow-hidden">
                  {clips.map((clip) => {
                    const active = clip.id === selectedClipId;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          setSelectedClipId(clip.id);
                          setPromptInput(clip.prompt);
                          setPlayheadPct(clip.startNorm * 100);
                        }}
                        className={`h-full rounded relative overflow-hidden bg-surface-container-high text-left cursor-pointer transition-all ${
                          active
                            ? 'ring-2 ring-primary shadow-[0_0_12px_rgba(120,169,255,0.35)]'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ width: `${clip.widthPct}%` }}
                      >
                        <StudioImage
                          src={clip.image}
                          alt={clip.title}
                          className="w-full h-full object-cover"
                          fallbackLabel={clip.label}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-transparent" />
                        {active && (
                          <div className="absolute top-1 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary text-on-primary font-label-caps text-[8.5px] font-semibold">
                            <span className="w-1 h-1 rounded-full bg-on-primary" />
                            <span>{t.timeline.activeClipBadge}</span>
                          </div>
                        )}
                        <div
                          className={`absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-surface-container-lowest/90 font-label-code-sm truncate max-w-[90%] ${
                            active ? 'text-primary font-medium' : 'text-on-surface'
                          }`}
                        >
                          {clip.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TRACK 2: Vocal Pitch & Lyrics */}
              <div className="w-full bg-surface-container-lowest rounded-lg p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-on-surface-variant px-1 gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="material-symbols-outlined text-[14px] text-secondary shrink-0">
                      mic
                    </span>
                    <span className="font-label-caps uppercase text-secondary truncate">
                      {t.timeline.tracks.vocalPitchLyrics}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSubtitleSidebarOpen(true)}
                      className="font-label-code-sm text-primary hover:underline cursor-pointer shrink-0"
                    >
                      {t.sidebar.subtitleTranslatorBtn} ({activeProjectSubtitles.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('lyrics-studio')}
                      className="font-label-code-sm text-secondary hover:underline cursor-pointer shrink-0"
                    >
                      {t.timeline.autotuneKeyLink}
                    </button>
                  </div>
                </div>

                <div className="w-full h-10 bg-surface-container rounded px-2 py-1 flex items-center relative overflow-hidden">
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none opacity-40 text-secondary"
                    preserveAspectRatio="none"
                    viewBox="0 0 300 36"
                  >
                    <path
                      d="M0,18 Q30,10 60,18 T120,14 T180,24 T240,12 T300,18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <div className="flex items-center gap-2 z-10 w-full overflow-x-auto">
                    {SYLLABLES.map((syl, idx) => {
                      const active = idx === activeSyllableIdx;
                      return (
                        <button
                          key={syl}
                          type="button"
                          onClick={() => setActiveSyllableIdx(idx)}
                          className={`px-2 py-0.5 rounded font-label-code-sm flex items-center gap-1 shrink-0 cursor-pointer transition-all ${
                            active
                              ? 'bg-primary text-on-primary font-semibold shadow-[0_0_8px_rgba(120,169,255,0.4)]'
                              : 'bg-secondary-container text-on-secondary-container'
                          }`}
                        >
                          <span
                            className={`w-1 h-1 rounded-full ${
                              active ? 'bg-on-primary animate-ping' : 'bg-secondary'
                            }`}
                          />
                          <span>{syl}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* TRACK 3: Master Stem Waveform */}
              <div className="w-full bg-surface-container-lowest rounded-lg p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-on-surface-variant px-1 gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="material-symbols-outlined text-[14px] text-tertiary shrink-0">
                      graphic_eq
                    </span>
                    <span className="font-label-caps uppercase text-on-surface truncate">
                      {t.timeline.tracks.masterWaveform}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen('music-analyzer')}
                    className="flex items-center gap-2 font-label-code-sm hover:underline cursor-pointer shrink-0"
                  >
                    <span className="text-primary font-medium">{t.timeline.stemsLinkBass}</span>
                    <span className="text-secondary font-medium">{t.timeline.stemsLinkSynth}</span>
                  </button>
                </div>

                <div className="w-full h-12 bg-surface-container rounded relative overflow-hidden flex items-center px-1">
                  <svg
                    className="w-full h-full"
                    preserveAspectRatio="none"
                    viewBox="0 0 400 44"
                  >
                    {[20, 60, 100, 140, 180, 220, 260, 300, 340, 380].map((x) => (
                      <line
                        key={x}
                        stroke="#424751"
                        strokeDasharray="2,2"
                        strokeWidth="0.8"
                        x1={x}
                        x2={x}
                        y1="0"
                        y2="44"
                      />
                    ))}
                    <path
                      d="M0,22 L10,14 L15,30 L20,6 L25,38 L30,16 L40,22 L50,18 L55,26 L60,4 L65,40 L70,18 L80,22 L90,15 L95,29 L100,5 L105,39 L110,17 L120,22 L130,14 L135,30 L140,2 L145,42 L150,15 L160,22 L170,16 L175,28 L180,4 L185,40 L190,16 L200,22 L210,12 L215,32 L220,1 L225,43 L230,14 L240,22 L250,15 L255,29 L260,3 L265,41 L270,16 L280,22 L290,14 L295,30 L300,5 L305,39 L310,18 L320,22 L330,16 L335,28 L340,3 L345,41 L350,15 L360,22 L370,13 L375,31 L380,2 L385,42 L390,16 L400,22"
                      fill="none"
                      stroke="#78a9ff"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M0,22 Q25,8 50,22 T100,10 T150,34 T200,6 T250,38 T300,8 T350,36 T400,22"
                      fill="none"
                      opacity="0.85"
                      stroke="#cdbdff"
                      strokeWidth="1.2"
                    />
                  </svg>
                  <span className="absolute bottom-0.5 left-5 px-1 rounded bg-primary-container text-on-primary-container font-label-code-sm text-[9px] font-bold">
                    {t.fxBeats.kickLabel}
                  </span>
                  <span className="absolute bottom-0.5 left-[37.4%] px-1 rounded bg-primary text-on-primary font-label-code-sm text-[9px] font-bold shadow-sm">
                    {t.fxBeats.dropLabel}
                  </span>
                  <span className="absolute bottom-0.5 right-12 px-1 rounded bg-primary-container text-on-primary-container font-label-code-sm text-[9px] font-bold">
                    {t.fxBeats.snareLabel}
                  </span>
                </div>
              </div>

              {/* TRACK 4: Neural Modifiers */}
              <div className="w-full bg-surface-container-lowest rounded-lg p-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-on-surface-variant px-1 gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="material-symbols-outlined text-[14px] text-tertiary-container shrink-0">
                      flare
                    </span>
                    <span className="font-label-caps uppercase text-on-surface truncate">
                      {t.timeline.tracks.fxModifiers}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen('fx-beats')}
                    className="font-label-code-sm text-tertiary-fixed-dim hover:underline cursor-pointer shrink-0"
                  >
                    {t.timeline.activeNodesLink}
                  </button>
                </div>

                <div className="w-full h-9 bg-surface-container rounded px-2 flex items-center gap-2 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setScreen('fx-beats')}
                    className="h-6 px-2.5 rounded-full bg-surface-container-high text-on-surface flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <span className="w-2 h-2 rotate-45 bg-primary" />
                    <span className="font-label-code-sm">{t.timeline.modifierOptical}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('fx-beats')}
                    className="h-6 px-2.5 rounded-full bg-secondary-container text-on-secondary-container flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <span className="w-2 h-2 rotate-45 bg-secondary" />
                    <span className="font-label-code-sm font-semibold">
                      {t.timeline.modifierShifter}
                    </span>
                    <span className="material-symbols-outlined text-[11px] text-secondary">
                      tune
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('fx-beats')}
                    className="h-6 px-2.5 rounded-full bg-surface-container-high text-on-surface flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <span className="w-2 h-2 rotate-45 bg-tertiary" />
                    <span className="font-label-code-sm">{t.timeline.modifierGlitch}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Workstation Action Toolbar + Stereo VU Meters */}
          <div className="w-full p-3 bg-surface-container-low rounded-2xl border border-outline-variant/20 flex flex-col gap-3 shadow-md">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              <button
                type="button"
                onClick={handleSplitClip}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface-container hover:bg-surface-container-high active:scale-95 text-on-surface transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">content_cut</span>
                <span className="font-label-caps text-on-surface-variant truncate max-w-full">
                  {t.timeline.splitBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={handleTrimClip}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface-container hover:bg-surface-container-high active:scale-95 text-on-surface transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">transform</span>
                <span className="font-label-caps text-on-surface-variant truncate max-w-full">
                  {t.timeline.trimBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={handleExtendClip}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-secondary-container hover:bg-secondary/30 active:scale-95 text-on-secondary-container transition-all shadow-[0_0_10px_rgba(77,48,161,0.4)] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-secondary">
                  smart_display
                </span>
                <span className="font-label-caps text-secondary truncate max-w-full">
                  {t.timeline.aiExtendBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = SPEEDS[(speedIdx + 1) % SPEEDS.length];
                  setTransportSpeed(next.value);
                }}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface-container hover:bg-surface-container-high active:scale-95 text-on-surface transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">speed</span>
                <span className="font-label-caps text-primary">{SPEEDS[speedIdx].label}</span>
              </button>
              <button
                type="button"
                onClick={() => setDuckingOn((d) => !d)}
                className={`flex flex-col items-center justify-center p-2 rounded-lg active:scale-95 transition-all cursor-pointer ${
                  duckingOn
                    ? 'bg-tertiary/15 text-tertiary border border-tertiary/30'
                    : 'bg-surface-container hover:bg-surface-container-high text-on-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">volume_down</span>
                <span className="font-label-caps truncate max-w-full">
                  {duckingOn ? t.timeline.duckingOnBtn : t.timeline.duckingBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setLutIdx((i) => (i + 1) % LUTS.length)}
                className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface-container hover:bg-surface-container-high active:scale-95 text-primary transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">palette</span>
                <span className="font-label-caps text-primary truncate max-w-full">
                  {LUTS[lutIdx]}
                </span>
              </button>
            </div>

            {/* Stereo VU Meters */}
            <div className="flex items-center justify-between gap-4 px-3 py-2 bg-surface-container-lowest rounded-xl border border-white/5">
              <div className="flex items-center gap-2 font-label-code-sm">
                <span className="text-outline font-semibold">{t.timeline.outputLabel}</span>
                <span className="text-tertiary font-medium tabular-nums">
                  {duckingOn ? `-5.4 dBFS (${t.timeline.duckedSuffix})` : '-3.2 dBFS'}
                </span>
              </div>
              <div className="flex-1 flex flex-col gap-1 max-w-[240px]">
                <div className="flex items-center gap-1.5">
                  <span className="font-label-code-sm text-[9px] text-outline">L</span>
                  <div className="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex gap-0.5">
                    <div
                      className="h-full bg-tertiary rounded-l transition-all duration-100"
                      style={{ width: `${vuL}%` }}
                    />
                    <div className="h-full bg-error" style={{ width: vuL > 86 ? '5%' : '0%' }} />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="font-label-code-sm text-[9px] text-outline">R</span>
                  <div className="flex-1 h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex gap-0.5">
                    <div
                      className="h-full bg-tertiary rounded-l transition-all duration-100"
                      style={{ width: `${vuR}%` }}
                    />
                  </div>
                </div>
              </div>
              <div className="font-label-code-sm text-[10px] text-on-surface-variant hidden sm:block">
                48kHz / 24bit
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
