import React, { useEffect, useRef, useState } from 'react';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import {
  ATMOS_CHANNELS,
  calculate3DSpatialCoordinates,
  HEADPHONE_PROFILES,
  playDetentMechanicalClick,
  RAMP_SENSITIVITIES,
  TONE_PRESETS,
  triggerHapticVibrate,
  type AtmosBinauralMode,
  type AtmosChannelId,
  type HeadphoneProfileKey,
  type RampSensitivityKey,
  type SpatialMonitoringMode,
  type TonePresetKey,
  type WaveformZoomLevel,
} from '../utils/spatialDetentAudio';
import { StudioImage } from './StudioImage';
import { formatDecimal, formatMessage, formatNumber, formatPercent } from '../utils/format';

type PendingQueueKind = 'vertical' | 'wav' | 'youtube';

const ZOOM_LEVELS: WaveformZoomLevel[] = ['1x', '2x', '4x', '8x'];
const ZOOM_RANGES: Record<WaveformZoomLevel, string> = {
  '1x': '00:00:00 - 00:03:45',
  '2x': '00:00:45 - 00:02:15',
  '4x': '00:01:08 - 00:01:16',
  '8x': '00:01:10 - 00:01:14',
};
const MINIMAP_BOUNDS: Record<WaveformZoomLevel, { left: string; width: string }> = {
  '1x': { left: '5%', width: '90%' },
  '2x': { left: '22%', width: '55%' },
  '4x': { left: '35%', width: '30%' },
  '8x': { left: '42%', width: '15%' },
};

const WAVEFORM_BARS = [
  16, 24, 36, 20, 28, 40, 32, 12, 24, 36, 40, 28, 16, 32, 40, 24,
  20, 36, 40, 28, 16, 24, 32, 40, 28, 20, 32, 24, 16, 28, 36, 20,
];

const SWEEP_ORDER: AtmosChannelId[] = [
  'L',
  'C',
  'R',
  'Rss',
  'Rsr',
  'Lsr',
  'Lss',
  'Ltf',
  'Rtf',
  'Rtr',
  'Ltr',
  'LFE',
];

const BINAURAL_MODES: AtmosBinauralMode[] = ['Near-Field', 'Mid-Room', 'Far-Hall'];

const SPEAKER_POSITIONS: Record<AtmosChannelId, string> = {
  L: 'top-1 left-3',
  C: 'top-1 left-1/2 -translate-x-1/2',
  R: 'top-1 right-3',
  LFE: 'top-1.5 right-12',
  Ltf: 'top-8 left-10',
  Rtf: 'top-8 right-10',
  Lss: 'top-1/2 -translate-y-1/2 left-1.5',
  Rss: 'top-1/2 -translate-y-1/2 right-1.5',
  Ltr: 'bottom-8 left-10',
  Rtr: 'bottom-8 right-10',
  Lsr: 'bottom-1 left-5',
  Rsr: 'bottom-1 right-5',
};

function formatTimecodeFromNorm(norm: number) {
  const totalSeconds = 225;
  const curSec = Math.floor(norm * totalSeconds);
  const m = Math.floor(curSec / 60)
    .toString()
    .padStart(2, '0');
  const s = (curSec % 60).toString().padStart(2, '0');
  const f = Math.floor((norm * totalSeconds * 24) % 24)
    .toString()
    .padStart(2, '0');
  return `00:${m}:${s}:${f}`;
}

export function RenderQueueAndPreviewModal() {
  const {
    renderModalOpen,
    setRenderModalOpen,
    previewSheetOpen,
    setPreviewSheetOpen,
    activeRenderSpec,
    activeProject,
    renderJobs,
    toggleRenderJobPause,
    cancelRenderJob,
    enqueueRenderJob,
    pushToast,
    t,
    language,
    transportPlaying: isPlaying,
    setTransportPlaying: setIsPlaying,
    transportPlayheadPct,
    setTransportPlayheadPct,
  } = useStudio();

  const activeQueueJob =
    renderJobs.find((j) => j.status === 'Rendering' || j.status === 'Paused') ||
    renderJobs[0] ||
    null;

  // Render queue state (synced with activeQueueJob when present)
  const [localProgress, setLocalProgress] = useState<number>(68);
  const [localPaused, setLocalPaused] = useState<boolean>(false);
  const progress = activeQueueJob ? activeQueueJob.progress : localProgress;
  const paused = activeQueueJob ? activeQueueJob.status === 'Paused' : localPaused;
  const [showCompleteBanner, setShowCompleteBanner] = useState<boolean>(true);
  const [pendingQueue, setPendingQueue] = useState<
    Array<{
      id: string;
      kind: PendingQueueKind;
      badge: string;
      icon: string;
      tone: 'secondary' | 'tertiary';
    }>
  >([
    {
      id: 'q1',
      kind: 'vertical',
      badge: '1080×1920',
      icon: 'stay_current_portrait',
      tone: 'secondary',
    },
    {
      id: 'q2',
      kind: 'wav',
      badge: '32-BIT',
      icon: 'audio_file',
      tone: 'tertiary',
    },
  ]);

  // 4K Preview Sheet state synced with StudioContext transport
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(false);
  const [logMode, setLogMode] = useState<boolean>(false);
  const playheadNorm = transportPlayheadPct / 100;
  const setPlayheadNorm = (updater: number | ((prev: number) => number)) => {
    setTransportPlayheadPct((prevPct) => {
      const prevNorm = prevPct / 100;
      const nextNorm = typeof updater === 'function' ? updater(prevNorm) : updater;
      return Math.max(0, Math.min(100, nextNorm * 100));
    });
  };
  const [zoomLevel, setZoomLevel] = useState<WaveformZoomLevel>('4x');
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(true);
  const [detentAudioEnabled, setDetentAudioEnabled] = useState<boolean>(true);
  const [calibratorOpen, setCalibratorOpen] = useState<boolean>(true);

  // Spatial Audio & Calibrator state
  const [volumePercent, setVolumePercent] = useState<number>(75);
  const [tonePreset, setTonePreset] = useState<TonePresetKey>('studio');
  const [spatialMode, setSpatialMode] = useState<SpatialMonitoringMode>('atmos');
  const [headphoneProfile, setHeadphoneProfile] =
    useState<HeadphoneProfileKey>('airpods');
  const [pinnaCrossfeed, setPinnaCrossfeed] = useState<number>(85);
  const [stereoWidth, setStereoWidth] = useState<number>(1.0);
  const [rampSensitivity, setRampSensitivity] =
    useState<RampSensitivityKey>('high');
  const [heightBleed, setHeightBleed] = useState<number>(45);
  const [lfeCrossover, setLfeCrossover] = useState<'80 Hz THX' | '120 Hz'>('80 Hz THX');
  const [binauralModeIndex, setBinauralModeIndex] = useState<number>(0);

  // Atmos 7.1.4 Solo / Mute & Sweeps
  const [soloedChannels, setSoloedChannels] = useState<Set<AtmosChannelId>>(
    () => new Set()
  );
  const [mutedChannels, setMutedChannels] = useState<Set<AtmosChannelId>>(
    () => new Set()
  );
  const [sweepActiveChannel, setSweepActiveChannel] =
    useState<AtmosChannelId | null>(null);
  const [orbitActive, setOrbitActive] = useState<boolean>(false);

  // Dynamic visual feedback state
  const [hudText, setHudText] = useState<string>('');
  const [hudPitchBadge, setHudPitchBadge] = useState<string>('');
  const [velocityRate, setVelocityRate] = useState<number>(0);
  const [dynamicRampHz, setDynamicRampHz] = useState<number>(0);
  const [lastClickFreq, setLastClickFreq] = useState<number>(2400);
  const [meterSpikeTick, setMeterSpikeTick] = useState<number>(0);
  const [isScrubbing, setIsScrubbing] = useState<boolean>(false);

  const hudTimerRef = useRef<number | null>(null);
  const lastZoomTsRef = useRef<number>(Date.now());
  const touchDistRef = useRef<number | null>(null);
  const lastStepTsRef = useRef<number>(0);
  const orbitTimerRef = useRef<number | null>(null);
  const sweepTimerRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // Simulate local progression only if there is no context render job driving state
  useEffect(() => {
    if (activeQueueJob || !renderModalOpen || localPaused || localProgress >= 100) return;
    const timer = window.setInterval(() => {
      setLocalProgress((p) => (p >= 100 ? 100 : Math.min(100, p + 1)));
    }, 850);
    return () => window.clearInterval(timer);
  }, [activeQueueJob, renderModalOpen, localPaused, localProgress]);

  useEffect(() => {
    if (!renderModalOpen && !previewSheetOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewSheetOpen) setPreviewSheetOpen(false);
        else setRenderModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [renderModalOpen, previewSheetOpen, setPreviewSheetOpen, setRenderModalOpen]);

  // Cleanup intervals on close
  useEffect(() => {
    return () => {
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      if (orbitTimerRef.current) window.clearInterval(orbitTimerRef.current);
      if (sweepTimerRef.current) window.clearInterval(sweepTimerRef.current);
    };
  }, []);

  if (!renderModalOpen && !previewSheetOpen) return null;

  const showHudFeedback = (text: string, pitchLabel = '') => {
    setHudText(text);
    setHudPitchBadge(pitchLabel);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => {
      setHudText('');
      setHudPitchBadge('');
    }, 850);
  };

  const fireDetentAudio = (
    direction: number,
    velocity = 1.0,
    customZoom?: WaveformZoomLevel,
    customNorm?: number,
    overrideCoords?: { x: number; y: number; z: number },
    isLfePulse?: boolean
  ) => {
    const res = playDetentMechanicalClick({
      enabled: detentAudioEnabled && !isAudioMuted,
      direction,
      zoomLevel: customZoom ?? zoomLevel,
      velocity,
      volumePercent,
      tone: tonePreset,
      rampSensitivity,
      spatialMode,
      headphoneProfile,
      pinnaCrossfeed,
      stereoWidth,
      normalizedPos: customNorm ?? playheadNorm,
      heightBleedPercent: heightBleed,
      overrideCoords,
      isLfePulse,
    });
    setLastClickFreq(res.startFreq);
    setDynamicRampHz(res.pitchRampHz);
    setVelocityRate(Number(velocity.toFixed(1)));
    setMeterSpikeTick((t) => t + 1);
    return res;
  };

  const applyZoom = (nextZoom: WaveformZoomLevel, feedbackPrefix?: string) => {
    const prevIdx = ZOOM_LEVELS.indexOf(zoomLevel);
    const nextIdx = ZOOM_LEVELS.indexOf(nextZoom);
    const dir = nextIdx >= prevIdx ? 1 : -1;

    const now = Date.now();
    const dt = Math.max(0.05, (now - lastZoomTsRef.current) / 1000);
    lastZoomTsRef.current = now;
    const vel = Math.min(4.8, Math.max(0.8, 0.35 / dt));

    setZoomLevel(nextZoom);
    triggerHapticVibrate(nextZoom, hapticsEnabled);
    const res = fireDetentAudio(dir, vel, nextZoom);
    const rampSuffix =
      res.pitchRampHz > 0 ? `+${res.pitchRampHz}Hz` : '';
    showHudFeedback(
      feedbackPrefix
        ? `${feedbackPrefix} • ${nextZoom.toUpperCase()}`
        : `Zoom ${nextZoom.toUpperCase()}`,
      rampSuffix
    );
  };

  const stepZoom = (delta: number) => {
    const now = Date.now();
    if (now - lastStepTsRef.current < 220) return;
    lastStepTsRef.current = now;
    const idx = ZOOM_LEVELS.indexOf(zoomLevel);
    const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx + delta));
    if (nextIdx !== idx) {
      applyZoom(ZOOM_LEVELS[nextIdx], delta > 0 ? 'Expanded' : 'Contracted');
    }
  };

  const stepFrame = (delta: number) => {
    const currentFrame = Math.round(playheadNorm * 13500);
    const nextFrame = Math.max(0, Math.min(13500, currentFrame + delta));
    const nextNorm = nextFrame / 13500;
    setPlayheadNorm(nextNorm);
    triggerHapticVibrate(zoomLevel, hapticsEnabled);
    fireDetentAudio(delta >= 0 ? 1 : -1, 0.9, zoomLevel, nextNorm);
  };

  const handleScrubAtClientX = (clientX: number, rect: DOMRect, triggerAudio: boolean) => {
    const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    setPlayheadNorm(pct);
    if (triggerAudio) {
      fireDetentAudio(1, 1.2, zoomLevel, pct);
    }
  };

  const toggleChannelSolo = (ch: AtmosChannelId) => {
    setSoloedChannels((prev) => {
      const next = new Set(prev);
      if (next.has(ch)) {
        next.delete(ch);
      } else {
        next.add(ch);
      }
      return next;
    });
    const def = ATMOS_CHANNELS.find((c) => c.id === ch);
    if (def) {
      fireDetentAudio(1, 1.0, zoomLevel, playheadNorm, def.coords, def.isLfe);
      showHudFeedback(`Channel ${ch} Solo Toggle`);
    }
  };

  const toggleChannelMute = (ch: AtmosChannelId) => {
    setMutedChannels((prev) => {
      const next = new Set(prev);
      if (next.has(ch)) next.delete(ch);
      else next.add(ch);
      return next;
    });
  };

  const triggerAtmos714Sweep = () => {
    if (sweepTimerRef.current) window.clearInterval(sweepTimerRef.current);
    setSpatialMode('atmos');
    let idx = 0;
    const runStep = () => {
      if (idx >= SWEEP_ORDER.length) {
        if (sweepTimerRef.current) window.clearInterval(sweepTimerRef.current);
        setSweepActiveChannel(null);
        showHudFeedback('7.1.4 Bed Sweep Complete');
        return;
      }
      const chId = SWEEP_ORDER[idx];
      const def = ATMOS_CHANNELS.find((c) => c.id === chId);
      setSweepActiveChannel(chId);
      if (def) {
        fireDetentAudio(1, 1.3, zoomLevel, playheadNorm, def.coords, def.isLfe);
        showHudFeedback(`Atmos Ch: ${chId} (${def.role})`);
      }
      idx++;
    };
    runStep();
    sweepTimerRef.current = window.setInterval(runStep, 220);
  };

  const triggerBinaural360Orbit = () => {
    if (orbitTimerRef.current) window.clearInterval(orbitTimerRef.current);
    const initialPos = playheadNorm;
    let step = 0;
    const totalSteps = 18;
    setOrbitActive(true);
    showHudFeedback('Auditioning 360° Binaural Orbit...');

    orbitTimerRef.current = window.setInterval(() => {
      const angle = (step * 20) % 360;
      const rad = (angle * Math.PI) / 180;
      const simNormalized = (Math.sin(rad) + 1) / 2;
      setPlayheadNorm(simNormalized);
      fireDetentAudio(1, 1.4, zoomLevel, simNormalized);
      step++;
      if (step >= totalSteps) {
        if (orbitTimerRef.current) window.clearInterval(orbitTimerRef.current);
        setOrbitActive(false);
        setPlayheadNorm(initialPos);
        showHudFeedback('360° Binaural Orbit Complete');
      }
    }, 115);
  };

  const coords = calculate3DSpatialCoordinates(
    playheadNorm,
    zoomLevel,
    stereoWidth,
    heightBleed
  );
  const panPct = Math.round(coords.rawPan * 100);
  const panDescriptor =
    panPct < -2
      ? formatMessage(t.renderModal.panSideLabel, {
          side: 'L',
          pct: Math.abs(panPct),
          val: coords.rawPan.toFixed(2),
        })
      : panPct > 2
        ? formatMessage(t.renderModal.panSideLabel, {
            side: 'R',
            pct: panPct,
            val: `+${coords.rawPan.toFixed(2)}`,
          })
        : t.renderModal.panCenterLabel;
  const microBadgeText =
    panPct < -2
      ? `${spatialMode === 'stereo' ? 'STEREO' : spatialMode === 'hrtf' ? 'HRTF 3D' : 'ATMOS'}: L ${Math.abs(panPct)}%`
      : panPct > 2
        ? `${spatialMode === 'stereo' ? 'STEREO' : spatialMode === 'hrtf' ? 'HRTF 3D' : 'ATMOS'}: R ${panPct}%`
        : `${spatialMode === 'stereo' ? 'STEREO' : 'ATMOS'}: C 0%`;

  const radarLeft = Math.max(
    8,
    Math.min(92, 50 + (coords.azimuthDeg / 90) * 38)
  );
  const distNorm = (coords.distanceMeters - 0.8) / (2.5 - 0.8);
  const radarTop = Math.max(
    10,
    Math.min(
      88,
      50 - Math.cos((coords.azimuthDeg * Math.PI) / 180) * (20 + distNorm * 22)
    )
  );

  const currentFrame = Math.round(playheadNorm * 13500);
  const totalFrames = 3240;
  const renderedFrames = Math.round((progress / 100) * totalFrames);
  const elapsedSeconds = Math.max(0, Math.round(progress * 0.42));
  const estSecondsLeft = Math.max(0, Math.round((100 - progress) * 0.78));
  const peakGainDisplay = formatDecimal((volumePercent / 100) * 0.466, language, 2);
  const hasSolos = soloedChannels.size > 0;
  const activeChannelCount = ATMOS_CHANNELS.filter(
    (ch) => (!hasSolos || soloedChannels.has(ch.id)) && !mutedChannels.has(ch.id)
  ).length;

  const binauralLabels = [
    t.renderModal.binauralModes.nearField,
    t.renderModal.binauralModes.midRoom,
    t.renderModal.binauralModes.farHall,
  ];
  const pendingItemText: Record<PendingQueueKind, { title: string; subtitle: string }> = {
    vertical: {
      title: t.renderModal.pendingItems.verticalTitle,
      subtitle: t.renderModal.pendingItems.verticalSubtitle,
    },
    wav: {
      title: t.renderModal.pendingItems.wavTitle,
      subtitle: t.renderModal.pendingItems.wavSubtitle,
    },
    youtube: {
      title: t.renderModal.pendingItems.youtubeTitle,
      subtitle: t.renderModal.pendingItems.youtubeSubtitle,
    },
  };

  const stages = [
    {
      num: t.renderModal.stage1,
      status:
        progress >= 28
          ? t.renderModal.stageDone
          : formatMessage(t.renderModal.stageActiveSuffix, {
              pct: Math.round((progress / 28) * 100),
            }),
      done: progress >= 28,
      active: progress < 28,
    },
    {
      num: t.renderModal.stage2,
      status:
        progress >= 78
          ? t.renderModal.stageDone
          : progress >= 28
            ? formatMessage(t.renderModal.stageActiveSuffix, {
                pct: Math.round(((progress - 28) / 50) * 100),
              })
            : t.renderModal.stageQueued,
      done: progress >= 78,
      active: progress >= 28 && progress < 78,
    },
    {
      num: t.renderModal.stage3,
      status:
        progress >= 92
          ? t.renderModal.stageDone
          : progress >= 78
            ? formatMessage(t.renderModal.stageActiveSuffix, {
                pct: Math.round(((progress - 78) / 14) * 100),
              })
            : t.renderModal.stageQueued,
      done: progress >= 92,
      active: progress >= 78 && progress < 92,
    },
    {
      num: t.renderModal.stage4,
      status:
        progress >= 100
          ? t.renderModal.stageDone
          : progress >= 92
            ? formatMessage(t.renderModal.stageActiveSuffix, {
                pct: Math.round(((progress - 92) / 8) * 100),
              })
            : t.renderModal.stageQueued,
      done: progress >= 100,
      active: progress >= 92 && progress < 100,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (previewSheetOpen) setPreviewSheetOpen(false);
          else setRenderModalOpen(false);
        }
      }}
    >
      {/* Main Render Queue Modal */}
      {renderModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.renderModal.modalTitle}
          className="w-full max-w-2xl bg-[#15161b] border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden text-on-surface"
        >
          <div className="flex justify-center pt-3 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>

          <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between shrink-0 gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-headline-sm text-on-surface font-semibold tracking-tight truncate">
                  {t.renderModal.modalTitle}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-tertiary/10 text-tertiary font-label-caps text-[10px] tracking-wider border border-tertiary/20 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse" />
                  {progress >= 100
                    ? t.renderModal.passComplete
                    : paused
                      ? t.renderModal.passPaused
                      : t.renderModal.passActive}
                </span>
              </div>
              <p className="font-label-code-sm text-on-surface-variant mt-0.5 truncate">
                {t.renderModal.pipelineSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRenderModalOpen(false)}
              className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors shrink-0 cursor-pointer"
              aria-label={t.renderModal.closeBtn}
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-5 flex-1">
            {/* Export Complete Banner */}
            {showCompleteBanner && (
              <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-surface-container-high/90 via-surface-container/95 to-surface-container-high/90 border border-tertiary/40 backdrop-blur-xl p-4 shadow-[0_0_24px_rgba(100,220,171,0.18)]">
                <div className="absolute -right-8 -top-8 w-28 h-28 bg-tertiary/10 rounded-full blur-xl pointer-events-none" />
                <div className="flex items-start justify-between gap-3 relative z-10">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-xl bg-tertiary/15 border border-tertiary/30 flex items-center justify-center text-tertiary shrink-0 shadow-[0_0_12px_rgba(100,220,171,0.25)]">
                      <span
                        className="material-symbols-outlined text-[22px]"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        check_circle
                      </span>
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-headline-sm text-on-surface font-semibold truncate">
                          {t.renderModal.exportCompletePrefix} • {activeProject.title}
                        </h3>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-caps text-[9px] border border-tertiary/30 shrink-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                          {t.renderModal.renderedBadge}
                        </span>
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-surface-container-highest text-primary font-label-caps text-[9px] border border-white/5 shrink-0">
                          {t.renderModal.losslessMasterBadge}
                        </span>
                      </div>
                      <p className="font-label-code-sm text-on-surface-variant mt-1">
                        {activeRenderSpec.codec}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCompleteBanner(false)}
                    className="w-7 h-7 rounded-full bg-surface-container-highest/60 hover:bg-surface-variant text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    aria-label={t.common.dismissItem}
                    title={t.common.dismissItem}
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-white/5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setPreviewSheetOpen(true)}
                    className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-tertiary text-on-tertiary font-body-medium font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-[0_0_12px_rgba(100,220,171,0.3)] cursor-pointer"
                  >
                    <span
                      className="material-symbols-outlined text-[18px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      play_arrow
                    </span>
                    <span className="truncate">{t.renderModal.previewAtmosBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      pushToast(
                        t.renderModal.airdropShareToastTitle,
                        formatMessage(t.renderModal.airdropShareToastSub, {
                          title: activeProject.title,
                        }),
                        'success'
                      )
                    }
                    className="flex-1 min-w-[140px] h-9 px-3 rounded-lg bg-surface-container-highest hover:bg-surface-variant text-on-surface font-body-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all border border-white/5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px] text-primary">
                      ios_share
                    </span>
                    <span className="truncate">{t.renderModal.shareBtn}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Active Render Pass Card */}
            <div className="bg-surface-container-low rounded-xl p-4 border border-white/5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <span className="material-symbols-outlined text-[22px]">movie</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-headline-sm text-on-surface font-semibold truncate">
                        {activeRenderSpec.title}
                      </h3>
                      <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary font-label-caps text-[9px] font-bold border border-primary/30 shrink-0">
                        {progress >= 100
                          ? t.renderModal.doneBadge
                          : paused
                            ? t.renderModal.passPaused
                            : t.renderModal.activeBadge}
                      </span>
                    </div>
                    <p className="font-body-sm text-on-surface-variant mt-0.5 truncate">
                      {activeRenderSpec.presetLabel}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-label-code-lg text-primary font-bold tabular-nums">
                    {formatPercent(progress, language)}
                  </span>
                  <div className="font-label-code-sm text-tertiary font-medium">
                    {t.renderModal.neuralSpeedBadge}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="w-full bg-surface-container-lowest h-3 rounded-full overflow-hidden p-0.5 border border-white/5 relative">
                  <div
                    className="h-full bg-gradient-to-r from-primary via-tertiary to-[#cdbdff] rounded-full transition-all duration-300 relative shadow-[0_0_12px_rgba(120,169,255,0.4)]"
                    style={{ width: `${progress}%` }}
                  >
                    {!paused && progress < 100 && (
                      <div className="absolute inset-0 bg-white/20 animate-pulse rounded-full" />
                    )}
                  </div>
                </div>
                <div className="flex justify-between items-center text-on-surface-variant font-label-code-sm px-0.5 flex-wrap gap-1">
                  <span>
                    {t.renderModal.elapsedLabel}{' '}
                    <strong className="text-on-surface font-semibold tabular-nums">
                      00:00:{elapsedSeconds.toString().padStart(2, '0')}
                    </strong>
                  </span>
                  <span className="text-primary font-medium tabular-nums">
                    {formatMessage(t.renderModal.frameProgressLabel, {
                      rendered: formatNumber(renderedFrames, language),
                      total: formatNumber(totalFrames, language),
                    })}
                  </span>
                  <span>
                    {t.renderModal.estLeftLabel}{' '}
                    <strong className="text-on-surface font-semibold tabular-nums">
                      00:00:{estSecondsLeft.toString().padStart(2, '0')}
                    </strong>
                  </span>
                </div>
              </div>

              {/* 4 Neural Synthesis Stages */}
              <div className="space-y-2 pt-1 border-t border-white/5">
                <span className="font-label-caps text-on-surface-variant tracking-wider uppercase">
                  {t.renderModal.stagesHeading}
                </span>
                <div className="space-y-1.5">
                  {stages.map((st) => (
                    <div
                      key={st.num}
                      className={`flex items-center justify-between text-body-sm p-2 rounded border ${
                        st.active
                          ? 'bg-primary/10 border-primary/20'
                          : st.done
                            ? 'bg-surface-container/60 border-white/5'
                            : 'bg-surface-container/40 border-white/5 opacity-70'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`material-symbols-outlined text-[16px] ${
                            st.done
                              ? 'text-tertiary'
                              : st.active
                                ? 'text-primary animate-spin'
                                : 'text-on-surface-variant'
                          }`}
                        >
                          {st.done ? 'check_circle' : st.active ? 'sync' : 'hourglass_empty'}
                        </span>
                        <span
                          className={
                            st.active
                              ? 'text-on-surface font-medium'
                              : st.done
                                ? 'text-on-surface'
                                : 'text-on-surface-variant'
                          }
                        >
                          {st.num}
                        </span>
                      </div>
                      <span
                        className={`font-label-code-sm font-medium ${
                          st.done
                            ? 'text-tertiary'
                            : st.active
                              ? 'text-primary'
                              : 'text-on-surface-variant'
                        }`}
                      >
                        {st.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hardware Load Strip */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-surface-container-lowest text-center font-label-code-sm border border-white/5">
                <div className="flex flex-col">
                  <span className="text-on-surface-variant text-[10px] uppercase">
                    {t.renderModal.gpuLoadLabel}
                  </span>
                  <span className="text-tertiary font-semibold">
                    {paused ? t.renderModal.gpuIdle : t.renderModal.gpuBusy}
                  </span>
                </div>
                <div className="flex flex-col border-x border-white/5">
                  <span className="text-on-surface-variant text-[10px] uppercase">
                    {t.renderModal.vramLabel}
                  </span>
                  <span className="text-primary font-semibold">14.2 / 16 GB</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-on-surface-variant text-[10px] uppercase">
                    {t.renderModal.thermalLabel}
                  </span>
                  <span className="text-on-surface font-semibold">
                    {t.renderModal.thermalCool}
                  </span>
                </div>
              </div>
            </div>

            {/* Export Queue List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="material-symbols-outlined text-primary text-[16px] shrink-0">
                    queue
                  </span>
                  <span className="font-headline-sm text-on-surface font-medium truncate">
                    {formatMessage(t.renderModal.exportQueueCount, {
                      count: pendingQueue.length,
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const id = `q-${Date.now()}`;
                    setPendingQueue((prev) => [
                      ...prev,
                      {
                        id,
                        kind: 'youtube',
                        badge: 'HEVC 10-BIT',
                        icon: 'smart_display',
                        tone: 'secondary',
                      },
                    ]);
                    enqueueRenderJob(
                      activeProject.title,
                      t.renderModal.pendingItems.youtubeTitle,
                      'H.265 Main 10'
                    );
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-surface-container-high hover:bg-surface-variant text-primary font-label-code-sm transition-colors shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">add</span>
                  <span>{t.renderModal.addPresetBtn}</span>
                </button>
              </div>

              <div className="space-y-2">
                {pendingQueue.map((item) => {
                  const text = pendingItemText[item.kind];
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-surface-container flex items-center justify-between gap-2 border border-white/5 hover:bg-surface-container-high transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            item.tone === 'secondary'
                              ? 'bg-secondary-container/30 text-secondary'
                              : 'bg-surface-container-highest text-tertiary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {item.icon}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-body-medium text-on-surface font-medium truncate">
                              {text.title}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface-variant text-[9px] font-label-caps shrink-0">
                              {item.badge}
                            </span>
                          </div>
                          <p className="font-body-sm text-on-surface-variant truncate">
                            {text.subtitle}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-label-code-sm">
                          {t.renderModal.inQueueBadge}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="p-4 border-t border-white/5 bg-surface-container-low shrink-0 space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeQueueJob) {
                    toggleRenderJobPause(activeQueueJob.id);
                  } else {
                    setLocalPaused((p) => !p);
                  }
                }}
                className="flex-1 h-11 px-3 rounded-xl bg-surface-container-high hover:bg-surface-variant text-on-surface font-body-medium flex items-center justify-center gap-1.5 transition-colors border border-white/5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {paused ? 'play_arrow' : 'pause'}
                </span>
                <span className="truncate">
                  {paused ? t.renderModal.resumeRenderBtn : t.renderModal.pauseRenderBtn}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  pushToast(
                    t.renderModal.cloudToastTitle,
                    t.renderModal.cloudToastSub,
                    'success'
                  );
                }}
                className="flex-1 h-11 px-3 rounded-xl bg-surface-container-high hover:bg-surface-variant text-primary font-body-medium flex items-center justify-center gap-1.5 transition-colors border border-white/5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">cloud_upload</span>
                <span className="truncate">{t.renderModal.sendCloudBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeQueueJob) {
                    cancelRenderJob(activeQueueJob.id);
                  }
                  setRenderModalOpen(false);
                  pushToast(
                    t.renderModal.cancelToastTitle,
                    t.renderModal.cancelToastSub,
                    'warning'
                  );
                }}
                className="w-11 h-11 rounded-xl bg-error/10 hover:bg-error/20 text-error flex items-center justify-center transition-colors border border-error/20 shrink-0 cursor-pointer"
                title={t.renderModal.cancelRenderTitle}
                aria-label={t.renderModal.cancelRenderTitle}
              >
                <span className="material-symbols-outlined text-[20px]">cancel</span>
              </button>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-on-surface-variant font-label-code-sm text-center pt-1">
              <span className="material-symbols-outlined text-[13px] text-tertiary">check</span>
              <span>{t.renderModal.autoSaveFooter}</span>
            </div>
          </div>
        </div>
      )}

      {/* Nested 4K Master Preview & Dolby Atmos 7.1.4 Spatial Calibrator Sheet */}
      {previewSheetOpen && (
        <div
          data-preview-sheet="true"
          role="dialog"
          aria-modal="true"
          aria-label={t.renderModal.previewHeaderTitle}
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewSheetOpen(false);
          }}
        >
          <div className="w-full max-w-2xl bg-[#15161b]/95 border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden text-on-surface backdrop-blur-xl">
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>

            <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <h2 className="font-headline-sm text-on-surface font-semibold tracking-tight truncate">
                  {t.renderModal.previewHeaderTitle} • {activeProject.title}
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="px-1.5 py-0.5 rounded bg-primary/15 text-primary font-label-caps text-[9px] border border-primary/25">
                    ProRes 4444 XQ
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-label-caps text-[9px] border border-white/5">
                    60 FPS
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-caps text-[9px] border border-tertiary/25">
                    HDR10
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-variant transition-colors shrink-0 cursor-pointer"
                title={t.renderModal.closePreviewTitle}
                aria-label={t.renderModal.closePreviewTitle}
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              {/* 16:9 Master Frame */}
              <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-surface-container-lowest border border-white/10 shadow-[0_0_24px_rgba(0,0,0,0.6)]">
                <StudioImage
                  src={STUDIO_IMAGES.renderMasterPreview}
                  alt={t.renderModal.previewHeaderTitle}
                  className="w-full h-full object-cover transition-all duration-300"
                  fallbackLabel={t.renderModal.previewHeaderTitle}
                  style={{
                    filter: logMode
                      ? 'saturate(0.45) contrast(0.78) brightness(1.08)'
                      : 'none',
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="w-12 h-12 rounded-full bg-surface-container-lowest/80 backdrop-blur-md border border-white/15 flex items-center justify-center text-primary hover:scale-105 active:scale-95 transition-all shadow-[0_0_20px_rgba(120,169,255,0.3)] cursor-pointer"
                    aria-label={isPlaying ? t.renderModal.pauseJob : t.renderModal.resumeJob}
                  >
                    <span
                      className="material-symbols-outlined text-[26px]"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                </div>

                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
                  <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-on-surface font-label-code-sm border border-white/10">
                    3840×2160 • 10-BIT
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/70 backdrop-blur-md text-tertiary font-label-code-sm border border-tertiary/20">
                    REC.2020 PQ
                  </span>
                </div>

                <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLogMode((l) => !l)}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/70 backdrop-blur-md border border-white/15 hover:border-primary/40 active:scale-95 transition-all cursor-pointer"
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        logMode ? 'bg-on-surface-variant' : 'bg-tertiary'
                      }`}
                    />
                    <span className="font-label-code-sm text-on-surface font-medium">
                      Rec.2020 PQ
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-label-caps text-[9px] ${
                        logMode
                          ? 'bg-surface-container-highest text-on-surface-variant'
                          : 'bg-tertiary/20 text-tertiary'
                      }`}
                    >
                      {logMode ? 'LOG' : 'LUT ON'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Waveform, Zoom, Haptic, Click FX & Calibrator Box */}
              <div className="bg-surface-container-low rounded-xl p-3.5 border border-white/5 space-y-2.5">
                {/* Timecode & Audio Mute */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-label-code-base text-primary font-semibold tabular-nums">
                      {formatTimecodeFromNorm(playheadNorm)}
                    </span>
                    <span className="text-on-surface-variant font-label-code-sm">
                      / 00:03:45:00
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary font-label-caps text-[9px] border border-tertiary/20 ml-1">
                      128 BPM
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5 h-4 px-1.5 rounded bg-surface-container-lowest border border-white/5">
                      <span className="w-0.5 h-2 bg-tertiary rounded-full" />
                      <span className="w-0.5 h-3.5 bg-tertiary rounded-full" />
                      <span className="w-0.5 h-2.5 bg-primary rounded-full" />
                      <span className="w-0.5 h-3 bg-primary rounded-full" />
                      <span className="w-0.5 h-1.5 bg-secondary rounded-full" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAudioMuted((m) => !m)}
                      className="w-7 h-7 rounded-lg bg-surface-container-high hover:bg-surface-variant text-on-surface flex items-center justify-center transition-colors border border-white/5 cursor-pointer"
                      title="Toggle Preview Audio"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {isAudioMuted ? 'volume_off' : 'volume_up'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Zoom / Haptic / Click FX / Spatial Calibrator Strip */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        zoom_in
                      </span>
                      <span className="font-label-caps text-on-surface uppercase tracking-wider">
                        Waveform
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary font-label-code-sm font-semibold border border-primary/30">
                        {zoomLevel.toUpperCase()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !hapticsEnabled;
                        setHapticsEnabled(next);
                        if (next) triggerHapticVibrate(zoomLevel, true);
                      }}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-label-code-sm border transition-all cursor-pointer ${
                        hapticsEnabled
                          ? 'bg-surface-container-highest text-tertiary border-tertiary/30'
                          : 'bg-surface-container-highest text-on-surface-variant border-white/5 opacity-70'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[12px]">
                        {hapticsEnabled ? 'vibration' : 'notifications_off'}
                      </span>
                      <span>HAPTIC: {hapticsEnabled ? 'ON' : 'OFF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const next = !detentAudioEnabled;
                        setDetentAudioEnabled(next);
                        if (next) {
                          playDetentMechanicalClick({
                            enabled: true,
                            direction: 1,
                            zoomLevel: '4x',
                            velocity: 1.0,
                            volumePercent,
                            tone: tonePreset,
                            rampSensitivity,
                            spatialMode,
                            headphoneProfile,
                            pinnaCrossfeed,
                            stereoWidth,
                            normalizedPos: playheadNorm,
                            heightBleedPercent: heightBleed,
                          });
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-label-code-sm border transition-all cursor-pointer ${
                        detentAudioEnabled
                          ? 'bg-surface-container-highest text-tertiary border-tertiary/30'
                          : 'bg-surface-container-highest text-on-surface-variant border-white/5 opacity-70'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[12px]">
                        {detentAudioEnabled ? 'volume_up' : 'volume_off'}
                      </span>
                      <span>CLICK FX: {detentAudioEnabled ? 'ON' : 'OFF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCalibratorOpen((o) => !o)}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-[10px] text-primary font-label-code-sm border border-primary/30 transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[12px]">tune</span>
                      <span>
                        VOL: {volumePercent}% • {TONE_PRESETS[tonePreset].text}{' '}
                        [{spatialMode === 'stereo' ? 'STEREO' : spatialMode === 'hrtf' ? 'HRTF:3D' : 'ATMOS:7.1.4'}]
                      </span>
                    </button>

                    <div
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-label-caps border ${
                        spatialMode === 'stereo'
                          ? 'bg-surface-container-highest text-on-surface-variant border-white/5'
                          : 'bg-primary/15 text-primary border-primary/30'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[12px]">
                        surround_sound
                      </span>
                      <span>
                        {spatialMode === 'atmos'
                          ? 'ATMOS 7.1.4 BED ACTIVE'
                          : spatialMode === 'hrtf'
                            ? 'HRTF 3D ACTIVE'
                            : 'STEREO PAN'}
                      </span>
                    </div>
                  </div>

                  {/* Zoom Selector */}
                  <div className="flex items-center p-0.5 bg-surface-container-lowest rounded-lg border border-white/5 gap-0.5">
                    {ZOOM_LEVELS.map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => applyZoom(z)}
                        className={`px-2 py-0.5 rounded font-label-code-sm transition-all cursor-pointer ${
                          zoomLevel === z
                            ? 'font-bold bg-primary text-on-primary shadow-sm'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {z.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Expandable Detent Audio & HRTF 3D / Atmos 7.1.4 Spatial Calibrator */}
                {calibratorOpen && (
                  <div className="rounded-xl bg-surface-container-lowest/90 border border-primary/25 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="material-symbols-outlined text-[15px] text-primary shrink-0">
                          tune
                        </span>
                        <span className="font-label-caps text-primary tracking-wider uppercase truncate">
                          {t.renderModal.audioCalibratorTitle}
                        </span>
                        <span className="w-1.5 h-1.5 rounded-full bg-tertiary animate-pulse shrink-0" />
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-end gap-0.5 h-4 px-1.5 py-0.5 rounded bg-surface-container-high border border-white/5">
                          {[6, 8, 12, 14, 8].map((h, i) => (
                            <div
                              key={`${meterSpikeTick}-${i}`}
                              className={`w-0.5 rounded-full transition-all duration-150 ${
                                i < 2
                                  ? 'bg-primary'
                                  : i < 4
                                    ? 'bg-tertiary'
                                    : 'bg-secondary'
                              } ${meterSpikeTick > 0 ? 'audition-spike' : 'opacity-60'}`}
                              style={{ height: `${h}px` }}
                            />
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            fireDetentAudio(1, 1.1);
                            showHudFeedback(t.renderModal.testClickBtn);
                          }}
                          className="px-2 py-0.5 rounded bg-primary text-on-primary text-[10px] font-label-code-sm font-semibold flex items-center gap-1 active:scale-95 shadow-sm transition-all cursor-pointer"
                        >
                          <span
                            className="material-symbols-outlined text-[12px]"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            play_arrow
                          </span>
                          <span>{t.renderModal.testClickBtn}</span>
                        </button>
                      </div>
                    </div>

                    {/* Volume & Tone Presets */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-label-code-sm">
                      <div className="flex flex-col gap-1 bg-surface-container-high/40 p-2 rounded-lg border border-white/5">
                        <div className="flex items-center justify-between text-on-surface-variant gap-2">
                          <span className="text-on-surface font-medium truncate">
                            {t.renderModal.outputVolumeLabel}
                          </span>
                          <span className="text-primary font-bold shrink-0">
                            {volumePercent}% ({peakGainDisplay})
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={volumePercent}
                          onChange={(e) => setVolumePercent(Number(e.target.value))}
                          className="w-full h-1.5 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-primary"
                          aria-label={t.renderModal.outputVolumeLabel}
                        />
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          {[25, 50, 75, 100].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setVolumePercent(v)}
                              className={`flex-1 py-0.5 rounded text-[10px] cursor-pointer ${
                                volumePercent === v
                                  ? 'bg-primary/30 text-primary border border-primary/40 font-bold'
                                  : 'bg-surface-container-highest hover:bg-surface-variant text-on-surface-variant'
                              }`}
                            >
                              {v}%
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 bg-surface-container-high/40 p-2 rounded-lg border border-white/5">
                        <div className="flex items-center justify-between text-on-surface-variant gap-2">
                          <span className="text-on-surface font-medium truncate">
                            {t.renderModal.freqProfileLabel}
                          </span>
                          <span className="text-tertiary font-bold shrink-0">
                            {TONE_PRESETS[tonePreset].text}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 pt-1">
                          {(Object.keys(TONE_PRESETS) as TonePresetKey[]).map((key) => {
                            const preset = TONE_PRESETS[key];
                            const active = tonePreset === key;
                            const toneLabel =
                              key === 'deep'
                                ? t.renderModal.toneLabels.warm
                                : t.renderModal.toneLabels[key];
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => {
                                  setTonePreset(key);
                                  playDetentMechanicalClick({
                                    enabled: detentAudioEnabled && !isAudioMuted,
                                    direction: 1,
                                    zoomLevel,
                                    velocity: 1.0,
                                    volumePercent,
                                    tone: key,
                                    rampSensitivity,
                                    spatialMode,
                                    headphoneProfile,
                                    pinnaCrossfeed,
                                    stereoWidth,
                                    normalizedPos: playheadNorm,
                                    heightBleedPercent: heightBleed,
                                  });
                                }}
                                className={`py-1 px-1 rounded text-[10px] transition-all flex flex-col items-center cursor-pointer ${
                                  active
                                    ? 'bg-primary text-on-primary font-bold shadow-sm'
                                    : 'bg-surface-container-highest text-on-surface-variant hover:text-on-surface'
                                }`}
                              >
                                <span className="font-semibold">{toneLabel}</span>
                                <span className="text-[9px] opacity-80">{preset.subLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Spatial Audio & Room Bed Engine */}
                    <div className="flex flex-col gap-2.5 bg-surface-container-high/70 p-3 rounded-xl border border-primary/30 text-[11px] font-label-code-sm shadow-md relative overflow-hidden">
                      <div className="absolute -right-8 -top-8 w-28 h-28 bg-primary/10 rounded-full blur-2xl pointer-events-none" />
                      <div className="flex items-center justify-between flex-wrap gap-2 relative z-10">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-md bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-sm shrink-0">
                            <span className="material-symbols-outlined text-[15px]">
                              surround_sound
                            </span>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-on-surface font-semibold text-xs tracking-tight truncate">
                                {t.renderModal.spatialEngineTitle}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary text-[9px] font-bold border border-primary/30 tracking-wider flex items-center gap-1 shrink-0">
                                <span className="w-1 h-1 rounded-full bg-primary animate-ping" />
                                ATMOS 7.1.4
                              </span>
                            </div>
                            <span className="text-[9px] text-tertiary truncate">
                              {t.renderModal.spatialEngineSub}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <div className="inline-flex p-0.5 rounded-lg bg-surface-container-lowest border border-white/10">
                            {(
                              [
                                { id: 'stereo', label: 'STEREO' },
                                { id: 'hrtf', label: 'HRTF 3D' },
                                { id: 'atmos', label: 'ATMOS 7.1.4' },
                              ] as const
                            ).map((m) => (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => {
                                  setSpatialMode(m.id);
                                  fireDetentAudio(1, 1.0);
                                  showHudFeedback(m.label);
                                }}
                                className={`px-2 py-0.5 rounded text-[10px] transition-all cursor-pointer ${
                                  spatialMode === m.id
                                    ? 'bg-primary text-on-primary font-bold shadow-sm'
                                    : 'text-on-surface-variant hover:text-on-surface'
                                }`}
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            onClick={triggerAtmos714Sweep}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-tertiary/15 hover:bg-tertiary/25 text-tertiary text-[10px] font-semibold border border-tertiary/30 transition-all active:scale-95 shadow-sm cursor-pointer"
                          >
                            <span
                              className="material-symbols-outlined text-[13px]"
                              style={{ fontVariationSettings: "'FILL' 1" }}
                            >
                              spatial_audio_off
                            </span>
                            <span>{t.renderModal.auditionSweepBtn}</span>
                          </button>

                          <button
                            type="button"
                            onClick={triggerBinaural360Orbit}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-secondary/15 hover:bg-secondary/25 text-secondary text-[10px] font-semibold border border-secondary/30 transition-all active:scale-95 shadow-sm cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              360
                            </span>
                            <span>{t.renderModal.orbitBtn}</span>
                          </button>
                        </div>
                      </div>

                      {/* Radar Stage + 12-Channel Live VU Matrix */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 relative z-10">
                        {/* Left: Atmos 7.1.4 Virtual Soundstage */}
                        <div className="bg-surface-container-lowest/90 rounded-xl p-2.5 border border-primary/20 flex flex-col gap-2 relative">
                          <div className="flex items-center justify-between text-[10px] gap-1">
                            <span className="text-on-surface font-semibold flex items-center gap-1 truncate">
                              <span className="material-symbols-outlined text-[13px] text-primary shrink-0">
                                meeting_room
                              </span>
                              <span className="truncate">{t.renderModal.virtualStageTitle}</span>
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-primary font-bold border border-primary/25 tabular-nums">
                              X: {coords.x >= 0 ? `+${coords.x}` : coords.x} | Y: +{coords.y} | Z:{' '}
                              {coords.distanceMeters}m
                            </span>
                          </div>

                          <div className="relative w-full h-40 bg-black/40 rounded-lg border border-white/5 flex items-center justify-center overflow-hidden">
                            <div className="absolute inset-2 rounded-xl border border-dashed border-white/10 pointer-events-none" />
                            <div className="absolute inset-6 rounded-lg border border-primary/10 pointer-events-none" />
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <div className="w-full h-px bg-white/5" />
                              <div className="h-full w-px bg-white/5 absolute" />
                            </div>

                            {ATMOS_CHANNELS.map((ch) => {
                              const isSoloed = soloedChannels.has(ch.id);
                              const isMuted = mutedChannels.has(ch.id);
                              const isSweep = sweepActiveChannel === ch.id;
                              return (
                                <button
                                  key={ch.id}
                                  type="button"
                                  onClick={() => toggleChannelSolo(ch.id)}
                                  title={`Tap to Solo / Audition ${ch.id} (${ch.role})`}
                                  className={`absolute ${SPEAKER_POSITIONS[ch.id]} flex flex-col items-center gap-0.5 transition-all duration-150 cursor-pointer`}
                                >
                                  <div
                                    className={`${
                                      ch.isHeight ? 'w-3.5 h-3.5 text-[7px]' : 'w-4 h-4 text-[7.5px]'
                                    } ${
                                      ch.isLfe ? 'rounded-full' : 'rounded'
                                    } flex items-center justify-center font-bold shadow-sm border transition-all ${
                                      isSweep
                                        ? 'bg-tertiary text-on-tertiary border-white ring-2 ring-tertiary scale-125'
                                        : isSoloed
                                          ? 'bg-amber-400 text-black border-amber-300 ring-2 ring-amber-400 scale-110'
                                          : isMuted
                                            ? 'bg-surface-container-high text-outline border-white/10 opacity-40'
                                            : ch.id === 'C'
                                              ? 'bg-primary text-on-primary border-primary/50'
                                              : ch.isHeight || ch.isLfe
                                                ? 'bg-surface-container-highest border-tertiary/50 text-tertiary'
                                                : 'bg-surface-container-high border-primary/40 text-primary'
                                    }`}
                                  >
                                    {ch.display}
                                  </div>
                                  <span
                                    className={`text-[6.5px] ${
                                      ch.isHeight || ch.isLfe
                                        ? 'text-tertiary/80'
                                        : 'text-on-surface-variant'
                                    }`}
                                  >
                                    {ch.role}
                                  </span>
                                </button>
                              );
                            })}

                            {/* Center Listener Head */}
                            <div className="relative z-10 w-8 h-8 rounded-full bg-surface-container-high border-2 border-primary/60 flex items-center justify-center shadow-[0_0_12px_rgba(120,169,255,0.3)]">
                              <span className="material-symbols-outlined text-[16px] text-primary">
                                person
                              </span>
                              <div
                                className={`absolute -left-1.5 top-1/2 -translate-y-1/2 rounded-full transition-all ${
                                  coords.azimuthDeg < -15
                                    ? 'w-2.5 h-2.5 bg-tertiary ring-4 ring-tertiary/40'
                                    : 'w-2 h-2 bg-primary ring-2 ring-primary/40'
                                }`}
                              />
                              <div
                                className={`absolute -right-1.5 top-1/2 -translate-y-1/2 rounded-full transition-all ${
                                  coords.azimuthDeg > 15
                                    ? 'w-2.5 h-2.5 bg-tertiary ring-4 ring-tertiary/40'
                                    : 'w-2 h-2 bg-primary ring-2 ring-primary/40'
                                }`}
                              />
                            </div>

                            {/* Sound Source Marker */}
                            <div
                              className="absolute z-20 w-4 h-4 rounded-full bg-tertiary flex items-center justify-center shadow-[0_0_12px_rgba(100,220,171,1)] transition-all duration-75 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                              style={{ left: `${radarLeft}%`, top: `${radarTop}%` }}
                            >
                              <div className="w-1.5 h-1.5 rounded-full bg-black" />
                              <div className="absolute inset-0 rounded-full border border-tertiary/70 animate-ping" />
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[9px] text-on-surface-variant px-0.5 flex-wrap gap-1">
                            <span>
                              {t.renderModal.bedSummaryLabel}{' '}
                              <strong className="text-primary font-semibold">7.1 ITU-R</strong>
                            </span>
                            <span>
                              {t.renderModal.ceilingSummaryLabel}{' '}
                              <strong className="text-tertiary font-semibold">
                                {t.renderModal.ceilingSummaryVal}
                              </strong>
                            </span>
                            <span>
                              {t.renderModal.binauralSummaryLabel}{' '}
                              <strong className="text-on-surface font-semibold">
                                {binauralLabels[binauralModeIndex]}
                              </strong>
                            </span>
                          </div>
                        </div>

                        {/* Right: 12-Channel Live VU Matrix + Height Bleed */}
                        <div className="flex flex-col gap-2">
                          <div className="bg-surface-container-lowest/90 rounded-xl p-2.5 border border-white/5 space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] gap-1">
                              <span className="text-on-surface font-semibold flex items-center gap-1 truncate">
                                <span className="material-symbols-outlined text-[13px] text-primary shrink-0">
                                  equalizer
                                </span>
                                <span className="truncate">{t.renderModal.liveVuTitle}</span>
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setSoloedChannels(new Set())}
                                  className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-surface-container-highest text-on-surface-variant hover:text-amber-300 transition-all cursor-pointer"
                                >
                                  {t.renderModal.clearSoloBtn}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setMutedChannels(new Set())}
                                  className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-surface-container-highest text-on-surface-variant hover:text-rose-400 transition-all cursor-pointer"
                                >
                                  {t.renderModal.unmuteAllBtn}
                                </button>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                    hasSolos
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                                      : mutedChannels.size > 0
                                        ? 'bg-rose-500/20 text-rose-300 border-rose-400/40'
                                        : 'bg-surface-container-high text-tertiary border-tertiary/20'
                                  }`}
                                >
                                  {hasSolos
                                    ? formatMessage(t.renderModal.channelsSoloCount, {
                                        count: activeChannelCount,
                                      })
                                    : mutedChannels.size > 0
                                      ? formatMessage(t.renderModal.channelsMutedCount, {
                                          count: activeChannelCount,
                                        })
                                      : t.renderModal.channelsAllActive}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-6 gap-1 p-1 bg-surface-container-high/40 rounded border border-white/5">
                              {ATMOS_CHANNELS.map((ch) => {
                                const isMuted = mutedChannels.has(ch.id);
                                const isSoloed = soloedChannels.has(ch.id);
                                const isAudible = (!hasSolos || isSoloed) && !isMuted;
                                const isSweep = sweepActiveChannel === ch.id;
                                const dynamicLevel = ch.isHeight
                                  ? Math.min(
                                      100,
                                      Math.round(ch.defaultLevel * (0.4 + heightBleed / 100))
                                    )
                                  : ch.defaultLevel;

                                return (
                                  <div
                                    key={ch.id}
                                    className="flex flex-col items-center gap-0.5"
                                  >
                                    <div className="w-full h-8 bg-surface-container-lowest rounded overflow-hidden flex flex-col justify-end p-0.5 relative">
                                      <div
                                        className={`w-full rounded-xs transition-all duration-150 ${
                                          ch.isHeight || ch.isLfe
                                            ? 'bg-tertiary'
                                            : 'bg-primary'
                                        }`}
                                        style={{
                                          height: !isAudible
                                            ? '0%'
                                            : isSweep
                                              ? '98%'
                                              : `${dynamicLevel}%`,
                                          opacity: isAudible ? 1 : 0.2,
                                        }}
                                      />
                                      {isMuted && (
                                        <div className="absolute inset-0 bg-black/75 flex items-center justify-center">
                                          <span className="material-symbols-outlined text-[10px] text-error">
                                            volume_off
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                    <div className="w-full flex items-center justify-between gap-0.5 px-0.5">
                                      <button
                                        type="button"
                                        onClick={() => toggleChannelSolo(ch.id)}
                                        className={`w-3 h-3 rounded flex items-center justify-center text-[7px] font-bold cursor-pointer ${
                                          isSoloed
                                            ? 'bg-amber-500 text-black ring-1 ring-amber-400'
                                            : 'bg-surface-container-highest text-on-surface-variant hover:text-amber-300'
                                        }`}
                                        title={`Solo ${ch.id}`}
                                      >
                                        S
                                      </button>
                                      <span
                                        className={`text-[7px] font-semibold ${
                                          ch.isHeight || ch.isLfe
                                            ? 'text-tertiary'
                                            : 'text-on-surface-variant'
                                        }`}
                                      >
                                        {ch.display}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => toggleChannelMute(ch.id)}
                                        className={`w-3 h-3 rounded flex items-center justify-center text-[7px] font-bold cursor-pointer ${
                                          isMuted
                                            ? 'bg-rose-500 text-white ring-1 ring-rose-400'
                                            : 'bg-surface-container-highest text-on-surface-variant hover:text-rose-400'
                                        }`}
                                        title={`Mute ${ch.id}`}
                                      >
                                        M
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Height Bleed & LFE Crossover */}
                          <div className="bg-surface-container-lowest/90 rounded-xl p-2.5 border border-white/5 space-y-1.5">
                            <div className="flex items-center justify-between text-[10px] gap-1">
                              <span className="text-on-surface font-semibold flex items-center gap-1 truncate">
                                <span className="material-symbols-outlined text-[13px] text-tertiary shrink-0">
                                  vertical_align_top
                                </span>
                                <span className="truncate">{t.renderModal.heightDivergenceLabel}</span>
                              </span>
                              <span className="text-primary font-bold shrink-0">
                                {heightBleed}% (+{formatDecimal((heightBleed / 100) * 7.2, language, 1)} dB)
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              step={5}
                              value={heightBleed}
                              onChange={(e) => setHeightBleed(Number(e.target.value))}
                              className="w-full h-1.5 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-tertiary"
                              aria-label={t.renderModal.heightDivergenceLabel}
                            />
                            <div className="flex items-center justify-between gap-1 pt-0.5 flex-wrap">
                              <div className="flex items-center gap-1">
                                <span className="text-on-surface-variant text-[10px]">LFE:</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLfeCrossover((prev) =>
                                      prev === '80 Hz THX' ? '120 Hz' : '80 Hz THX'
                                    )
                                  }
                                  className="px-1.5 py-0.5 rounded text-[9px] bg-primary text-on-primary font-bold shadow-sm cursor-pointer"
                                >
                                  {lfeCrossover}
                                </button>
                              </div>
                              <div className="flex items-center gap-1">
                                <span className="text-on-surface-variant text-[10px]">
                                  {t.renderModal.atmosBinauralLabel}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBinauralModeIndex((i) => (i + 1) % BINAURAL_MODES.length)
                                  }
                                  className="px-1.5 py-0.5 rounded text-[9px] bg-surface-container-highest text-on-surface hover:text-primary transition-all cursor-pointer"
                                >
                                  {binauralLabels[binauralModeIndex]}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Headphone Reference Profiles + Pinna Crossfeed */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 relative z-10">
                        <div className="bg-surface-container-lowest/80 p-2 rounded-lg border border-white/5 space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] gap-1">
                            <span className="text-on-surface font-medium truncate">
                              {t.renderModal.headphoneProfileLabel}
                            </span>
                            <span className="text-primary font-bold shrink-0">
                              {HEADPHONE_PROFILES[headphoneProfile].label}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {(Object.keys(HEADPHONE_PROFILES) as HeadphoneProfileKey[]).map(
                              (key) => {
                                const p = HEADPHONE_PROFILES[key];
                                const active = headphoneProfile === key;
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    onClick={() => {
                                      setHeadphoneProfile(key);
                                      fireDetentAudio(1, 1.0);
                                      showHudFeedback(p.label);
                                    }}
                                    className={`py-1 px-1.5 rounded text-[9.5px] flex items-center justify-between border transition-all cursor-pointer ${
                                      active
                                        ? 'bg-primary text-on-primary font-bold border-primary/30'
                                        : 'bg-surface-container-highest text-on-surface-variant hover:text-on-surface border-transparent'
                                    }`}
                                  >
                                    <span className="truncate">{p.label}</span>
                                    <span className="text-[8px] opacity-75 ml-1">{p.sub}</span>
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>

                        <div className="bg-surface-container-lowest/80 p-2 rounded-lg border border-white/5 flex flex-col justify-between gap-1.5">
                          <div className="flex items-center justify-between text-[10px] gap-1">
                            <span className="text-on-surface font-medium truncate">
                              {t.renderModal.pinnaCompLabel}
                            </span>
                            <span className="text-tertiary font-bold shrink-0">
                              {pinnaCrossfeed}% (
                              {pinnaCrossfeed < 20
                                ? t.renderModal.pinnaStates.bypassed
                                : pinnaCrossfeed < 60
                                  ? t.renderModal.pinnaStates.subtle
                                  : pinnaCrossfeed > 85
                                    ? t.renderModal.pinnaStates.dense
                                    : t.renderModal.pinnaStates.natural}
                              )
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={pinnaCrossfeed}
                            onChange={(e) => setPinnaCrossfeed(Number(e.target.value))}
                            className="w-full h-1.5 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-primary"
                            aria-label={t.renderModal.pinnaCompLabel}
                          />
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-on-surface-variant text-[9.5px]">
                              {t.renderModal.bedWidthLabel}
                            </span>
                            <div className="flex items-center gap-1">
                              {[
                                { w: 0.5, label: '50%' },
                                { w: 1.0, label: '100%' },
                                { w: 1.5, label: '150%' },
                              ].map((opt) => (
                                <button
                                  key={opt.w}
                                  type="button"
                                  onClick={() => {
                                    setStereoWidth(opt.w);
                                    fireDetentAudio(1, 1.0);
                                  }}
                                  className={`py-0.5 px-1.5 rounded text-[9px] cursor-pointer ${
                                    stereoWidth === opt.w
                                      ? 'bg-primary text-on-primary font-bold'
                                      : 'bg-surface-container-highest text-on-surface-variant'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Live Pan Meter Track */}
                      <div className="flex flex-col gap-1 bg-surface-container-lowest/80 p-2 rounded-lg border border-white/5 relative z-10">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-on-surface-variant font-medium">
                            L (-1.0)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-surface-container-high text-primary font-bold border border-primary/30">
                            {panDescriptor}
                          </span>
                          <span className="text-on-surface-variant font-medium">
                            (+1.0) R
                          </span>
                        </div>
                        <div className="relative w-full h-3 bg-surface-container-highest rounded-full overflow-hidden flex items-center px-1">
                          <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/30" />
                          <div
                            className="absolute inset-y-0 bg-primary/20 pointer-events-none rounded-full"
                            style={{
                              left: `${Math.min(50, playheadNorm * 100)}%`,
                              width: `${Math.abs(playheadNorm * 100 - 50)}%`,
                            }}
                          />
                          <div
                            className="absolute top-0.5 bottom-0.5 w-3 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(120,169,255,1)] -translate-x-1.5 transition-all duration-75"
                            style={{
                              left: `${Math.max(4, Math.min(96, playheadNorm * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Velocity Pitch Ramp Controls */}
                    <div className="flex flex-col gap-1.5 bg-surface-container-high/50 p-2 rounded-lg border border-tertiary/20 text-[11px] font-label-code-sm">
                      <div className="flex items-center justify-between flex-wrap gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[14px] text-tertiary">
                            speed
                          </span>
                          <span className="text-on-surface font-medium">
                            {t.renderModal.velocityRampTitle}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary text-[9px] font-bold border border-tertiary/30">
                            {t.renderModal.dynamicGlideBadge}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px]">
                          <span className="px-1.5 py-0.5 rounded bg-surface-container-lowest text-primary border border-white/5 font-semibold">
                            VEL: {formatDecimal(velocityRate, language, 1)}×/s
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-surface-container-lowest text-tertiary border border-white/5 font-semibold">
                            +{dynamicRampHz}Hz ({formatDecimal(lastClickFreq / 1000, language, 1)}kHz)
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        {(Object.keys(RAMP_SENSITIVITIES) as RampSensitivityKey[]).map(
                          (key) => {
                            const item = RAMP_SENSITIVITIES[key];
                            const active = rampSensitivity === key;
                            const labelText =
                              key === 'off'
                                ? t.renderModal.offLabel
                                : key === 'moderate'
                                  ? t.renderModal.rampLabels.subtle
                                  : key === 'high'
                                    ? t.renderModal.rampLabels.standard
                                    : t.renderModal.rampLabels.high;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setRampSensitivity(key)}
                                className={`flex-1 py-1 px-1 rounded text-[10px] transition-all cursor-pointer ${
                                  active
                                    ? 'bg-tertiary text-on-tertiary font-bold shadow-sm'
                                    : 'bg-surface-container-highest text-on-surface-variant hover:text-on-surface'
                                }`}
                                title={item.description}
                              >
                                {labelText}
                              </button>
                            );
                          }
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-on-surface-variant pt-0.5 px-0.5 flex-wrap gap-1">
                        <span className="flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                          <span>{t.renderModal.rampGlideNote}</span>
                        </span>
                        <span className="text-primary font-medium">
                          {RAMP_SENSITIVITIES[rampSensitivity].description}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Interactive Waveform Viewport (Wheel + Pinch + Click/Drag Scrub) */}
                <div
                  ref={viewportRef}
                  onWheel={(e) => {
                    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 12) {
                      e.preventDefault();
                      stepZoom(e.deltaY < 0 ? 1 : -1);
                    }
                  }}
                  onTouchStart={(e) => {
                    if (e.touches.length === 2) {
                      touchDistRef.current = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                      );
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 2 && touchDistRef.current !== null) {
                      const d = Math.hypot(
                        e.touches[0].clientX - e.touches[1].clientX,
                        e.touches[0].clientY - e.touches[1].clientY
                      );
                      if (d - touchDistRef.current > 32) {
                        stepZoom(1);
                        touchDistRef.current = d;
                      } else if (d - touchDistRef.current < -32) {
                        stepZoom(-1);
                        touchDistRef.current = d;
                      }
                    }
                  }}
                  onTouchEnd={() => {
                    touchDistRef.current = null;
                  }}
                  className="rounded-xl bg-surface-container-lowest p-2 border border-white/5 space-y-1.5 relative overflow-hidden select-none"
                >
                  <div className="flex items-center justify-between text-on-surface-variant font-label-code-sm px-1 flex-wrap gap-1">
                    <span>{t.renderModal.chMasterHeader}</span>
                    <span className="text-tertiary">{t.renderModal.peakDbfsLabel}</span>
                    <span>
                      {t.renderModal.zoomViewportPrefix} {ZOOM_RANGES[zoomLevel]}
                    </span>
                  </div>

                  <div
                    onMouseDown={(e) => {
                      setIsScrubbing(true);
                      handleScrubAtClientX(
                        e.clientX,
                        e.currentTarget.getBoundingClientRect(),
                        true
                      );
                    }}
                    onMouseMove={(e) => {
                      if (!isScrubbing) return;
                      handleScrubAtClientX(
                        e.clientX,
                        e.currentTarget.getBoundingClientRect(),
                        false
                      );
                    }}
                    onMouseUp={() => setIsScrubbing(false)}
                    onMouseLeave={() => setIsScrubbing(false)}
                    className="relative w-full h-16 rounded-lg bg-surface-container-high/40 border border-white/5 overflow-hidden flex flex-col justify-center px-1 select-none cursor-ew-resize"
                  >
                    <div className="flex items-center justify-between h-10 w-full gap-0.5 relative z-0 transition-transform duration-150">
                      {WAVEFORM_BARS.map((h, i) => (
                        <div
                          key={i}
                          className={`w-1 rounded-full ${
                            i % 4 === 0
                              ? 'bg-secondary'
                              : i % 2 === 0
                                ? 'bg-primary'
                                : 'bg-tertiary'
                          }`}
                          style={{ height: `${h}px` }}
                        />
                      ))}
                    </div>

                    {/* Playhead + Micro Spatial Badge */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-[0_0_8px_rgba(120,169,255,1)] z-20 pointer-events-none"
                      style={{ left: `${playheadNorm * 100}%` }}
                    >
                      <div className="w-2.5 h-2.5 rounded-full bg-primary -translate-x-1 -translate-y-0.5" />
                      <div className="absolute top-1 left-2 px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-sm text-[8px] font-label-code-sm text-primary border border-primary/30 whitespace-nowrap flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                        <span>{microBadgeText}</span>
                      </div>
                    </div>

                    {hudText && (
                      <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-30">
                        <div className="px-2.5 py-1 rounded-full bg-black/90 backdrop-blur-md border border-primary/30 text-primary font-label-code-sm shadow-xl flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[13px] text-tertiary">
                            headphones
                          </span>
                          <span>{hudText}</span>
                          {hudPitchBadge && (
                            <span className="px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary text-[9px] font-bold border border-tertiary/40">
                              {hudPitchBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Minimap Window */}
                  <div className="relative w-full h-3 bg-surface-container-high/60 rounded border border-white/5 overflow-hidden">
                    <div
                      className="absolute top-0 bottom-0 bg-primary/25 border-x border-primary rounded-sm flex items-center justify-center px-0.5 transition-all duration-150"
                      style={{
                        left: MINIMAP_BOUNDS[zoomLevel].left,
                        width: MINIMAP_BOUNDS[zoomLevel].width,
                      }}
                    >
                      <span className="text-[8px] font-label-code-sm text-primary font-bold">
                        {formatMessage(t.renderModal.zoomSuffix, {
                          zoom: zoomLevel.toUpperCase(),
                        })}
                      </span>
                    </div>
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-white z-10"
                      style={{ left: `${playheadNorm * 100}%` }}
                    />
                  </div>
                </div>

                {/* Main Seek Bar */}
                <div
                  onClick={(e) =>
                    handleScrubAtClientX(
                      e.clientX,
                      e.currentTarget.getBoundingClientRect(),
                      true
                    )
                  }
                  className="w-full h-2 bg-surface-container-lowest rounded-full overflow-hidden cursor-pointer border border-white/5 relative"
                >
                  <div
                    className="h-full bg-gradient-to-r from-primary via-tertiary to-secondary rounded-full transition-all"
                    style={{ width: `${playheadNorm * 100}%` }}
                  />
                </div>

                {/* -1F / Frame Counter / +1F Stepper */}
                <div className="pt-2 border-t border-white/5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => stepFrame(-1)}
                    className="px-2.5 py-1 rounded-lg bg-surface-container-highest hover:bg-surface-variant text-on-surface font-label-code-sm font-semibold border border-white/5 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px] text-primary">
                      chevron_left
                    </span>
                    <span>-1F</span>
                  </button>
                  <span className="font-label-code-sm text-primary font-semibold tracking-wider tabular-nums">
                    {formatMessage(t.renderModal.frameCounter, {
                      current: formatNumber(currentFrame, language),
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepFrame(1)}
                    className="px-2.5 py-1 rounded-lg bg-surface-container-highest hover:bg-surface-variant text-on-surface font-label-code-sm font-semibold border border-white/5 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                  >
                    <span>+1F</span>
                    <span className="material-symbols-outlined text-[14px] text-primary">
                      chevron_right
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-white/5 bg-surface-container-low shrink-0 flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  pushToast(
                    t.renderModal.shareToastTitle,
                    formatMessage(t.renderModal.airdropShareToastSub, {
                      title: `${activeProject.title} (${activeRenderSpec.codec})`,
                    }),
                    'info'
                  )
                }
                className="flex-1 h-11 px-3 rounded-xl bg-surface-container-high hover:bg-surface-variant text-on-surface font-body-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all border border-white/5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                  ios_share
                </span>
                <span className="truncate">{t.renderModal.shareBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  pushToast(
                    t.renderModal.saveToastTitle,
                    `${activeProject.title}_4K_Master.mov`,
                    'success'
                  );
                }}
                className="flex-1 h-11 px-3 rounded-xl bg-tertiary text-on-tertiary font-body-medium font-semibold flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-[0_0_12px_rgba(100,220,171,0.25)] cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0">folder_open</span>
                <span className="truncate">{t.renderModal.saveFilesBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
