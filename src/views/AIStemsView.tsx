import { useEffect, useRef, useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { WorkstationTabBar } from '../components/WorkstationTabBar';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import { formatMessage } from '../i18n/translations';
import { formatDecimal, formatNumber, formatPercent } from '../utils/format';

type StemKey = 'vocals' | 'drums' | 'bass' | 'synths' | 'fx';

interface StemLayout {
  id: StemKey;
  isoPct: number;
  icon: string;
  accent: 'secondary' | 'primary' | 'primary-fixed' | 'tertiary' | 'secondary-fixed';
  defaultVol: number;
  svgPath: string;
  stroke: string;
  dashed?: boolean;
}

const INITIAL_STEM_LAYOUTS: StemLayout[] = [
  {
    id: 'vocals',
    isoPct: 99.4,
    icon: 'record_voice_over',
    accent: 'secondary',
    defaultVol: 82,
    svgPath:
      'M0 12 L5 12 L10 7 L15 17 L20 12 L25 12 L30 5 L35 19 L40 9 L45 15 L50 4 L55 20 L60 8 L65 16 L70 3 L75 21 L80 12 L85 12 L90 6 L95 18 L100 8 L105 16 L110 5 L115 19 L120 7 L125 17 L130 12 L135 12 L140 3 L145 21 L150 7 L155 17 L160 5 L165 19 L170 12 L175 12 L180 8 L185 16 L190 4 L195 20 L200 9 L205 15 L210 12 L215 12 L220 5 L225 19 L230 7 L235 17 L240 12 L245 12 L250 4 L255 20 L260 9 L265 15 L270 12 L275 12 L280 6 L285 18 L290 12 L295 12 L300 12',
    stroke: '#cdbdff',
  },
  {
    id: 'drums',
    isoPct: 98.9,
    icon: 'album',
    accent: 'primary',
    defaultVol: 88,
    svgPath:
      'M0 12 L10 12 L12 2 L14 22 L16 8 L18 16 L20 12 L40 12 L42 2 L44 22 L46 9 L48 15 L50 12 L70 12 L72 3 L74 21 L76 7 L78 17 L80 12 L100 12 L102 2 L104 22 L106 8 L108 16 L110 12 L130 12 L132 2 L134 22 L136 7 L138 17 L140 12 L160 12 L162 3 L164 21 L166 9 L168 15 L170 12 L190 12 L192 2 L194 22 L196 8 L198 16 L200 12 L220 12 L222 2 L224 22 L226 7 L228 17 L230 12 L250 12 L252 2 L254 22 L256 8 L258 16 L260 12 L280 12 L282 3 L284 21 L286 9 L288 15 L290 12 L300 12',
    stroke: '#78A9FF',
  },
  {
    id: 'bass',
    isoPct: 97.8,
    icon: 'graphic_eq',
    accent: 'primary-fixed',
    defaultVol: 76,
    svgPath:
      'M0 12 Q 15 2 30 12 T 60 12 T 90 12 T 120 12 T 150 12 T 180 12 T 210 12 T 240 12 T 270 12 T 300 12',
    stroke: '#abc7ff',
  },
  {
    id: 'synths',
    isoPct: 98.1,
    icon: 'piano',
    accent: 'tertiary',
    defaultVol: 70,
    svgPath:
      'M0 12 C 10 7, 20 17, 30 12 C 40 5, 50 19, 60 12 C 70 8, 80 16, 90 12 C 100 4, 110 20, 120 12 C 130 9, 140 15, 150 12 C 160 5, 170 19, 180 12 C 190 7, 200 17, 210 12 C 220 3, 230 21, 240 12 C 250 8, 260 16, 270 12 C 280 6, 290 18, 300 12',
    stroke: '#64dcab',
  },
  {
    id: 'fx',
    isoPct: 96.5,
    icon: 'auto_fix_high',
    accent: 'secondary-fixed',
    defaultVol: 64,
    svgPath:
      'M0 12 L20 12 L40 11 L60 13 L80 10 L100 14 L120 9 L140 15 L160 8 L180 16 L200 6 L220 18 L240 4 L260 20 L270 3 L280 22 L290 2 L300 12',
    stroke: '#e7deff',
    dashed: true,
  },
];

export function AIStemsView() {
  const {
    activeProject,
    setScreen,
    pushToast,
    t,
    language,
    transportPlaying: isPlaying,
    setTransportPlaying: setIsPlaying,
    transportPlayheadPct: playheadPct,
    setTransportPlayheadPct: setPlayheadPct,
    activeTimecode,
  } = useStudio();
  const [bleedSuppress, setBleedSuppress] = useState(true);
  const [phaseInvert, setPhaseInvert] = useState(true);
  const [reanalyzing, setReanalyzing] = useState(false);

  const [volumes, setVolumes] = useState<Record<string, number>>(() =>
    Object.fromEntries(INITIAL_STEM_LAYOUTS.map((s) => [s.id, s.defaultVol]))
  );
  const [solos, setSolos] = useState<Set<string>>(() => new Set());
  const [mutes, setMutes] = useState<Set<string>>(() => new Set());
  const reanalyzeTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const hasSolos = solos.size > 0;
  const audibleStems = INITIAL_STEM_LAYOUTS.filter(
    (stem) => (!hasSolos || solos.has(stem.id)) && !mutes.has(stem.id)
  );
  const avgAudibleVol =
    audibleStems.length > 0
      ? audibleStems.reduce((acc, s) => acc + (volumes[s.id] ?? s.defaultVol), 0) /
        audibleStems.length
      : 0;
  const masterDbValue =
    audibleStems.length === 0 || avgAudibleVol <= 0 ? null : (avgAudibleVol - 86) * 0.16;

  useEffect(() => {
    if (!isPlaying || audibleStems.length === 0 || avgAudibleVol <= 0) return;
    const pulseTimer = window.setInterval(() => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(196 + audibleStems.length * 24, ctx.currentTime);
        gain.gain.setValueAtTime(Math.max(0.002, (avgAudibleVol / 100) * 0.025), ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
      } catch {
        // Ignore in headless test environments
      }
    }, 450);
    return () => window.clearInterval(pulseTimer);
  }, [isPlaying, audibleStems.length, avgAudibleVol]);

  useEffect(() => {
    return () => {
      if (reanalyzeTimerRef.current) window.clearTimeout(reanalyzeTimerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const toggleSolo = (id: string) => {
    setSolos((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMute = (id: string) => {
    setMutes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleReanalyze = () => {
    if (reanalyzeTimerRef.current) window.clearTimeout(reanalyzeTimerRef.current);
    setReanalyzing(true);
    reanalyzeTimerRef.current = window.setTimeout(() => {
      setReanalyzing(false);
      pushToast(
        t.stems.reanalyzeToastTitle,
        t.stems.reanalyzeToastSub,
        'success'
      );
    }, 750);
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <WorkstationTabBar />

      {/* Telemetry Bar */}
      <div className="px-4 py-3 bg-surface-container-lowest rounded-2xl border border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-md">
        <div className="flex items-center gap-2 overflow-hidden flex-wrap">
          <span className="w-2 h-2 rounded-full bg-tertiary-fixed animate-ping" />
          <span className="font-label-code-base text-on-surface font-semibold tabular-nums">
            {formatNumber(activeProject.bpm, language)} BPM
          </span>
          <span className="text-outline-variant font-label-code-sm">•</span>
          <span className="font-label-code-base text-tertiary-fixed">F# MIN</span>
          <span className="text-outline-variant font-label-code-sm">•</span>
          <span className="font-label-code-sm text-on-surface-variant truncate">
            44.1kHz / 24-bit • {activeProject.audioTrack}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5 text-on-surface-variant font-label-code-sm">
            <span className="material-symbols-outlined text-[14px] text-tertiary">
              check_circle
            </span>
            <span>{t.stems.rigActive}</span>
          </div>
          <span className="text-primary font-label-code-sm font-semibold tabular-nums">
            {t.stems.isoConf}
          </span>
          <div className="flex items-center gap-1 bg-surface-container-high px-2 py-0.5 rounded">
            <span className="material-symbols-outlined text-[12px] text-secondary">
              memory
            </span>
            <span className="font-label-code-sm text-secondary-fixed">DEMUCS v4.2</span>
          </div>
        </div>
      </div>

      {/* Top Row: Master Mini Transport + Separation Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Master Mini Transport & Audio Waveform */}
        <div className="lg:col-span-7 p-4 bg-surface-container-low rounded-2xl border border-outline-variant/20 shadow-lg flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? t.timeline.pauseBtn : t.timeline.playBtn}
                className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center active:scale-90 transition-transform shadow-[0_0_12px_rgba(120,169,255,0.4)] cursor-pointer"
              >
                <span
                  className="material-symbols-outlined text-[20px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadPct(0);
                }}
                aria-label={t.lyrics.stopAria}
                className="w-8 h-8 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface flex items-center justify-center active:scale-95 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">stop</span>
              </button>
              <div className="flex flex-col">
                <span className="font-label-code-base text-primary font-semibold tracking-wider tabular-nums">
                  {activeTimecode}
                </span>
                <span className="font-label-code-sm text-outline">{activeProject.duration}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-surface-container-highest font-label-caps text-on-surface-variant tracking-wider">
                {t.stems.masterBus}
              </span>
              <span className="font-label-code-sm text-tertiary-fixed font-medium tabular-nums">
                {masterDbValue === null
                  ? '-∞ dB'
                  : `${masterDbValue >= 0 ? `+${formatDecimal(masterDbValue, language, 1)}` : formatDecimal(masterDbValue, language, 1)} dB`}
              </span>
            </div>
          </div>

          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(
                0,
                Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
              );
              setPlayheadPct(pct);
            }}
            className="relative w-full h-12 bg-surface-container-lowest rounded-lg overflow-hidden flex items-center px-1 cursor-ew-resize"
          >
            <svg
              className="w-full h-9 opacity-85"
              fill="none"
              preserveAspectRatio="none"
              viewBox="0 0 320 28"
            >
              <defs>
                <linearGradient
                  gradientUnits="userSpaceOnUse"
                  id="stemsMasterGrad"
                  x1="0"
                  x2="0"
                  y1="0"
                  y2="28"
                >
                  <stop stopColor="#78A9FF" />
                  <stop offset="1" stopColor="#78A9FF" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 14 L6 10 L12 18 L18 8 L24 20 L30 12 L36 16 L42 4 L48 24 L54 11 L60 17 L66 6 L72 22 L78 13 L84 15 L90 5 L96 23 L102 12 L108 16 L114 8 L120 20 L126 10 L132 18 L138 2 L144 26 L150 14 L156 14 L162 7 L168 21 L174 9 L180 19 L186 11 L192 17 L198 4 L204 24 L210 13 L216 15 L222 7 L228 21 L234 10 L240 18 L246 8 L252 20 L258 11 L264 17 L270 3 L276 25 L282 12 L288 16 L294 6 L300 22 L306 10 L312 18 L320 14"
                stroke="#78A9FF"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
              />
              <path
                d="M0 14 L6 10 L12 18 L18 8 L24 20 L30 12 L36 16 L42 4 L48 24 L54 11 L60 17 L66 6 L72 22 L78 13 L84 15 L90 5 L96 23 L102 12 L108 16 L114 8 L120 20 L126 10 L132 18 L138 2 L144 26 L150 14 L156 14 L162 7 L168 21 L174 9 L180 19 L186 11 L192 17 L198 4 L204 24 L210 13 L216 15 L222 7 L228 21 L234 10 L240 18 L246 8 L252 20 L258 11 L264 17 L270 3 L276 25 L282 12 L288 16 L294 6 L300 22 L306 10 L312 18 L320 14 L320 28 L0 28 Z"
                fill="url(#stemsMasterGrad)"
                opacity="0.25"
              />
            </svg>
            <div
              className="absolute top-0 bottom-0 w-[2px] bg-primary-container shadow-[0_0_8px_#78A9FF] flex flex-col items-center pointer-events-none"
              style={{ left: `${playheadPct}%` }}
            >
              <div className="w-2 h-2 -mt-0.5 rotate-45 bg-primary" />
            </div>
          </div>
        </div>

        {/* Neural Separation Pipeline */}
        <div className="lg:col-span-5 p-4 bg-surface-container rounded-2xl border border-outline-variant/20 shadow-sm flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-[18px] text-secondary shrink-0">
                tune
              </span>
              <span className="font-headline-sm text-on-surface truncate">
                {t.stems.pipelineTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={handleReanalyze}
              className="px-2.5 py-1 rounded bg-surface-container-highest text-secondary-fixed font-label-code-sm flex items-center gap-1 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <span
                className={`material-symbols-outlined text-[13px] text-secondary-fixed ${
                  reanalyzing ? 'animate-spin' : ''
                }`}
              >
                refresh
              </span>
              <span>{reanalyzing ? t.stems.analyzingBtn : t.stems.reanalyzeBtn}</span>
            </button>
          </div>

          <div className="flex items-center justify-between bg-surface-container-lowest px-3 py-2 rounded-lg gap-2">
            <div className="flex flex-col min-w-0">
              <span className="font-label-caps text-on-surface-variant">
                {t.stems.modelProfileLabel}
              </span>
              <span className="font-body-medium text-on-surface truncate">
                {t.stems.modelProfileValue}
              </span>
            </div>
            <span className="font-label-code-sm text-tertiary-fixed bg-tertiary/10 px-2 py-0.5 rounded font-semibold shrink-0">
              {t.stems.bitDepthBadge}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setBleedSuppress((b) => !b)}
              className="p-2.5 bg-surface-container-low rounded-lg flex items-center justify-between text-left cursor-pointer gap-2"
            >
              <div className="flex flex-col min-w-0">
                <span className="font-label-code-sm text-on-surface font-medium truncate">
                  {t.stems.bleedSuppress}
                </span>
                <span className="font-label-code-sm text-outline truncate">
                  {bleedSuppress ? t.stems.bleedOn : t.stems.bleedOff}
                </span>
              </div>
              <div
                className={`w-8 h-4 rounded-full flex items-center px-0.5 transition-colors shrink-0 ${
                  bleedSuppress ? 'bg-secondary-container justify-end' : 'bg-surface-container-highest justify-start'
                }`}
              >
                <div
                  className={`w-3 h-3 rounded-full shadow-sm ${
                    bleedSuppress ? 'bg-secondary' : 'bg-outline'
                  }`}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPhaseInvert((p) => !p)}
              className="p-2.5 bg-surface-container-low rounded-lg flex items-center justify-between text-left cursor-pointer gap-2"
            >
              <div className="flex flex-col min-w-0">
                <span className="font-label-code-sm text-on-surface font-medium truncate">
                  {t.stems.phaseInvert}
                </span>
                <span className="font-label-code-sm text-tertiary truncate">
                  {phaseInvert ? t.stems.phaseOn : t.stems.phaseOff}
                </span>
              </div>
              <div
                className={`w-8 h-4 rounded-full flex items-center px-0.5 transition-colors shrink-0 ${
                  phaseInvert ? 'bg-tertiary-container justify-end' : 'bg-surface-container-highest justify-start'
                }`}
              >
                <div
                  className={`w-3 h-3 rounded-full shadow-sm ${
                    phaseInvert ? 'bg-surface-container-lowest' : 'bg-outline'
                  }`}
                />
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: 5 Isolated Stems Left, Vocal Trajectory & Audio-Visual Motion Link Right */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* 5 Isolated Audio Stem Cards */}
        <div className="xl:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-headline-sm text-on-surface tracking-tight">
                {t.stems.isolatedHeading}
              </span>
              <span className="w-5 h-5 rounded-full bg-surface-container-high text-on-surface-variant font-label-code-sm flex items-center justify-center font-bold tabular-nums">
                {formatNumber(5, language)}
              </span>
            </div>
            <span className="font-label-code-sm text-on-surface-variant">
              {t.stems.faderHint}
            </span>
          </div>

          <div className="space-y-2.5">
            {INITIAL_STEM_LAYOUTS.map((stem) => {
              const isSolo = solos.has(stem.id);
              const isMute = mutes.has(stem.id);
              const isAudible = (!hasSolos || isSolo) && !isMute;
              const vol = volumes[stem.id] ?? stem.defaultVol;
              const computedDbNum = (vol - 85) * 0.16;
              const stemName = t.stems.stemsList[stem.id];
              const stemDetail = t.stems.stemDetails[stem.id];

              return (
                <div
                  key={stem.id}
                  className={`p-3 bg-surface-container-low rounded-xl border border-outline-variant/20 flex flex-col gap-2 shadow-md transition-opacity ${
                    isAudible ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded bg-surface-container-high flex items-center justify-center text-primary shrink-0">
                        <span className="material-symbols-outlined text-[17px]">
                          {stem.icon}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-body-medium text-on-surface font-semibold truncate">
                            {stemName}
                          </span>
                          <span className="font-label-code-sm text-secondary-fixed bg-secondary-container/30 px-1.5 rounded shrink-0 tabular-nums">
                            {formatPercent(stem.isoPct, language)} ISO
                          </span>
                        </div>
                        <span className="font-label-code-sm text-on-surface-variant truncate block">
                          {stemDetail.sub}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleSolo(stem.id)}
                        aria-label={formatMessage(t.stems.soloAria, { name: stemName })}
                        className={`px-2 h-7 rounded font-label-code-sm font-bold flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
                          isSolo
                            ? 'bg-primary text-on-primary shadow-[0_0_8px_#78A9FF]'
                            : 'bg-surface-container-high text-outline hover:text-on-surface'
                        }`}
                      >
                        {t.stems.soloBtn}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleMute(stem.id)}
                        aria-label={formatMessage(t.stems.muteAria, { name: stemName })}
                        className={`px-2 h-7 rounded font-label-code-sm font-bold flex items-center justify-center active:scale-90 transition-all cursor-pointer ${
                          isMute
                            ? 'bg-error text-on-error shadow-[0_0_8px_#ffb4ab]'
                            : 'bg-surface-container-high text-outline hover:text-on-surface'
                        }`}
                      >
                        {t.stems.muteBtn}
                      </button>
                    </div>
                  </div>

                  {/* Waveform Strip */}
                  <div className="w-full h-8 bg-surface-container-lowest rounded-md overflow-hidden relative flex items-center px-1">
                    <svg
                      className="w-full h-6"
                      fill="none"
                      preserveAspectRatio="none"
                      viewBox="0 0 300 24"
                    >
                      <path
                        d={stem.svgPath}
                        stroke={stem.stroke}
                        strokeDasharray={stem.dashed ? '3 2' : undefined}
                        strokeLinecap="round"
                        strokeWidth="1.9"
                      />
                    </svg>
                    <div
                      className="absolute top-0 bottom-0 w-[1.5px] bg-primary shadow-[0_0_6px_#78A9FF]"
                      style={{ left: `${playheadPct}%` }}
                    />
                  </div>

                  {/* Volume Fader & Motion Link Badge */}
                  <div className="flex items-center justify-between gap-3 pt-0.5">
                    <div className="flex items-center gap-2 flex-1">
                      <span className="font-label-code-sm text-outline">{t.stems.volLabel}</span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={vol}
                        aria-label={`${stemName} ${t.stems.volLabel}`}
                        onChange={(e) =>
                          setVolumes((prev) => ({
                            ...prev,
                            [stem.id]: Number(e.target.value),
                          }))
                        }
                        className="flex-1 h-1.5 bg-surface-container-high rounded-full appearance-none cursor-pointer accent-primary"
                      />
                      <span className="font-label-code-sm text-on-surface font-medium min-w-[48px] text-right tabular-nums">
                        {computedDbNum >= 0 ? `+${formatDecimal(computedDbNum, language, 1)}` : formatDecimal(computedDbNum, language, 1)} dB
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScreen('fx-beats')}
                      className="flex items-center gap-1 bg-surface-container px-2 py-0.5 rounded shadow-sm hover:bg-surface-container-high cursor-pointer shrink-0"
                    >
                      <span className="material-symbols-outlined text-[13px] text-secondary">
                        movie_creation
                      </span>
                      <span className="font-label-code-sm text-secondary-fixed">
                        {stemDetail.link}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Neural Vocal Trajectory + Motion Link + Actions */}
        <div className="xl:col-span-5 space-y-4">
          <div className="p-4 bg-surface-container-low rounded-2xl border border-outline-variant/20 shadow-lg flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2 h-2 rounded-full bg-tertiary-fixed shrink-0" />
                <span className="font-headline-sm text-on-surface truncate">
                  {t.stems.pitchCardTitle}
                </span>
              </div>
              <span className="font-label-code-sm text-tertiary-fixed bg-tertiary/10 px-2 py-0.5 rounded font-mono shrink-0">
                {t.stems.phonemesBadge}
              </span>
            </div>

            <div className="relative w-full h-28 bg-surface-container-lowest rounded-xl p-2.5 flex flex-col justify-between overflow-hidden">
              <div className="flex justify-between font-label-code-sm text-outline z-10">
                <span>G4 [392 Hz]</span>
                <span className="text-tertiary font-semibold">{t.stems.tunedMode}</span>
                <span>C3 [130 Hz]</span>
              </div>

              <svg
                className="w-full h-14 z-10"
                fill="none"
                preserveAspectRatio="none"
                viewBox="0 0 300 48"
              >
                <path
                  d="M0 38 Q 25 38 40 28 T 80 18 T 120 30 T 160 14 T 200 22 T 240 8 T 270 26 T 300 32"
                  stroke="#64dcab"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
                <circle cx="80" cy="18" fill="#82f9c6" r="3" />
                <circle cx="160" cy="14" fill="#82f9c6" r="3" />
                <circle cx="240" cy="8" fill="#82f9c6" r="3" />
              </svg>

              <div className="flex items-center justify-between text-on-surface-variant font-label-code-sm z-10 gap-2">
                <div className="flex gap-1.5">
                  <span className="text-secondary-fixed bg-secondary-container/30 px-1.5 rounded">
                    /naɪt/
                  </span>
                  <span className="text-secondary-fixed bg-secondary-container/30 px-1.5 rounded">
                    /skwaɪ/
                  </span>
                  <span className="text-secondary-fixed bg-secondary-container/30 px-1.5 rounded">
                    /gloʊ/
                  </span>
                </div>
                <span className="text-primary font-mono truncate">{t.stems.autotuneSpeed}</span>
              </div>
            </div>

            <div className="flex items-center justify-between bg-surface-container px-3 py-2 rounded-lg gap-2">
              <div className="flex flex-col min-w-0">
                <span className="font-body-medium text-on-surface font-semibold truncate">
                  {t.stems.purityTitle}
                </span>
                <span className="font-label-code-sm text-outline truncate">
                  {t.stems.purityDetail}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="font-headline-sm text-tertiary-fixed font-bold font-mono tabular-nums">
                  {formatPercent(99.2, language)}
                </span>
                <span className="material-symbols-outlined text-[18px] text-tertiary-fixed">
                  verified
                </span>
              </div>
            </div>
          </div>

          {/* Audio-Visual Motion Link Card */}
          <div className="p-3.5 bg-surface-container rounded-2xl border border-outline-variant/20 flex items-center gap-3 shadow-md">
            <div className="w-16 h-16 rounded-xl bg-surface-container-highest overflow-hidden relative shrink-0">
              <StudioImage
                src={STUDIO_IMAGES.stemsMotionLink}
                alt={t.stems.motionLinkTitle}
                className="w-full h-full object-cover"
                fallbackLabel={t.stems.motionLinkTitle}
              />
              <span className="absolute bottom-1 right-1 material-symbols-outlined text-[13px] text-primary">
                play_circle
              </span>
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-headline-sm text-on-surface truncate">
                  {t.stems.motionLinkTitle}
                </span>
                <span className="font-label-caps text-primary bg-primary/10 px-1.5 py-0.5 rounded shrink-0">
                  {t.stems.syncOnBadge}
                </span>
              </div>
              <span className="font-body-sm text-on-surface-variant">
                {t.stems.motionLinkDesc}
              </span>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed" />
                <span className="font-label-code-sm text-tertiary-fixed font-medium">
                  {t.stems.readyToRender}
                </span>
              </div>
            </div>
          </div>

          {/* Action Shelf */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                pushToast(
                  t.stems.syncToastTitle,
                  t.stems.syncToastSub,
                  'success'
                );
                setScreen('timeline');
              }}
              className="h-11 px-3 rounded-xl bg-primary text-on-primary font-headline-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all shadow-[0_0_16px_rgba(120,169,255,0.3)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0">sync_alt</span>
              <span className="truncate">{t.stems.syncTimelineBtn}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                pushToast(
                  t.stems.exportToastTitle,
                  t.stems.exportToastSub,
                  'success'
                )
              }
              className="h-11 px-3 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-headline-sm flex items-center justify-center gap-1.5 active:scale-95 transition-all border border-outline-variant/25 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary shrink-0">
                file_download
              </span>
              <span className="truncate">{t.stems.exportWavBtn}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                pushToast(t.stems.reverbToastTitle, t.stems.reverbToastSub, 'info')
              }
              className="flex-1 py-2 px-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-code-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px] text-tertiary shrink-0">
                spatial_audio
              </span>
              <span className="truncate">{t.stems.batchReverbBtn}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                pushToast(t.stems.deHarshToastTitle, t.stems.deHarshToastSub, 'success')
              }
              className="flex-1 py-2 px-2 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-code-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px] text-secondary shrink-0">
                auto_fix
              </span>
              <span className="truncate">{t.stems.deHarshBtn}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
