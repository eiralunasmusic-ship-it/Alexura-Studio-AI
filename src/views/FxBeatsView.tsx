import { useEffect, useState } from 'react';
import { WorkstationTabBar } from '../components/WorkstationTabBar';
import { useStudio } from '../context/StudioContext';
import { formatMessage } from '../i18n/translations';
import { formatDecimal, formatNumber } from '../utils/format';

type NodeKind = 'optical' | 'shifter' | 'glitch' | 'bloom' | 'flare';
type CurvePresetKey = 'punchy' | 'smooth' | 'strobe' | 'cyber';

interface FxNodeState {
  id: string;
  kind: NodeKind;
  accent: 'primary' | 'secondary' | 'tertiary';
  active: boolean;
  paramA?: { value: number; min: number; max: number; suffix: string };
  paramB?: { value: number; min: number; max: number; suffix: string };
}

const INITIAL_FX_NODES: FxNodeState[] = [
  {
    id: 'fx-optical',
    kind: 'optical',
    accent: 'primary',
    active: true,
    paramA: { value: 84, min: 0, max: 100, suffix: '%' },
    paramB: { value: 40, min: 0, max: 100, suffix: '%' },
  },
  {
    id: 'fx-shifter',
    kind: 'shifter',
    accent: 'secondary',
    active: true,
    paramA: { value: -6, min: -24, max: 0, suffix: ' dB' },
  },
  {
    id: 'fx-glitch',
    kind: 'glitch',
    accent: 'tertiary',
    active: true,
    paramB: { value: 12, min: 0, max: 32, suffix: 'px' },
  },
  {
    id: 'fx-bloom',
    kind: 'bloom',
    accent: 'primary',
    active: false,
    paramA: { value: 65, min: 0, max: 100, suffix: '%' },
  },
];

const CAMERA_CURVES: Record<
  CurvePresetKey,
  { path: string; dots: [number, number][] }
> = {
  punchy: {
    path: 'M0,70 C30,70 50,18 80,18 C110,18 130,64 160,44 C190,24 210,12 240,26 C270,40 290,68 320,68',
    dots: [
      [80, 18],
      [160, 44],
      [240, 26],
    ],
  },
  smooth: {
    path: 'M0,58 C55,58 75,32 120,30 C165,28 195,52 240,42 C275,34 295,48 320,46',
    dots: [
      [80, 38],
      [160, 38],
      [240, 42],
    ],
  },
  strobe: {
    path: 'M0,72 L40,72 L42,16 L80,16 L82,66 L160,66 L162,14 L240,14 L242,68 L320,68',
    dots: [
      [80, 16],
      [160, 66],
      [240, 14],
    ],
  },
  cyber: {
    path: 'M0,66 Q40,12 80,44 T160,22 T240,56 T320,28',
    dots: [
      [80, 44],
      [160, 22],
      [240, 56],
    ],
  },
};

export function FxBeatsView() {
  const {
    activeProject,
    setScreen,
    pushToast,
    t,
    language,
    transportPlaying: isPlaying,
    setTransportPlaying: setIsPlaying,
    transportLoop: loopOn,
    setTransportLoop: setLoopOn,
    transportPlayheadPct: playheadPct,
    setTransportPlayheadPct: setPlayheadPct,
    activeTimecode,
  } = useStudio();

  const [beatLock, setBeatLock] = useState(true);
  const [nodes, setNodes] = useState<FxNodeState[]>(INITIAL_FX_NODES);
  const [curvePreset, setCurvePreset] = useState<CurvePresetKey>('punchy');

  const activeCount = nodes.filter((n) => n.active).length;

  const toggleNode = (id: string) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, active: !n.active } : n))
    );
  };

  const updateParam = (id: string, key: 'paramA' | 'paramB', val: number) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === id && n[key] ? { ...n, [key]: { ...n[key]!, value: val } } : n
      )
    );
  };

  const handleAddFx = () => {
    const newNode: FxNodeState = {
      id: `fx-flare-${Date.now()}`,
      kind: 'flare',
      accent: 'secondary',
      active: true,
      paramA: { value: 72, min: 0, max: 100, suffix: '%' },
    };
    setNodes((prev) => [...prev, newNode]);
    pushToast(t.fxBeats.addFxToastTitle, t.fxBeats.addFxToastSub, 'success');
  };

  const removeNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
  };

  const resolveNodeCopy = (kind: NodeKind) => {
    const items = t.fxBeats.nodeItems;
    switch (kind) {
      case 'optical':
        return {
          name: items.opticalName,
          bus: items.opticalBus,
          paramALabel: items.opticalParamA,
          paramBLabel: items.opticalParamB,
        };
      case 'shifter':
        return {
          name: items.shifterName,
          bus: items.shifterBus,
          paramALabel: items.shifterParamA,
          badgeLabel: items.shifterBadgeLabel,
          badgeVal: items.shifterBadgeVal,
        };
      case 'glitch':
        return {
          name: items.glitchName,
          bus: items.glitchBus,
          badgeLabel: items.glitchBadgeLabel,
          badgeVal: items.glitchBadgeVal,
          paramBLabel: items.glitchParamB,
        };
      case 'bloom':
        return {
          name: items.bloomName,
          bus: items.bloomBus,
          paramALabel: items.bloomParamA,
        };
      case 'flare':
        return {
          name: items.flareName,
          bus: items.flareBus,
          paramALabel: items.flareParamA,
          badgeLabel: items.flareBadgeLabel,
          badgeVal: items.flareBadgeVal,
        };
    }
  };

  const currentCurve = CAMERA_CURVES[curvePreset];
  const presetLabel = t.fxBeats.curvePresets[curvePreset];
  const barNumber = 32 + Math.floor(playheadPct / 25);
  const beatNumber = ((playheadPct % 25) / 25) * 4 + 1;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <WorkstationTabBar />

      {/* 1. Beat & Tempo Telemetry Header */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 bg-surface-container-low rounded-2xl px-4 py-2.5 border border-outline-variant/20 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse shrink-0" />
            <span className="font-label-code-sm text-on-surface-variant truncate">
              {formatMessage(t.fxBeats.beatGridMeta, {
                bpm: formatNumber(activeProject.bpm, language),
              })}{' '}
              • {activeProject.title}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setBeatLock((b) => !b)}
            className={`px-2.5 py-0.5 rounded font-label-code-sm shrink-0 cursor-pointer transition-colors ${
              beatLock
                ? 'bg-tertiary/15 text-tertiary border border-tertiary/30'
                : 'bg-surface-container-highest text-on-surface-variant'
            }`}
          >
            {t.fxBeats.beatLockLabel}: {beatLock ? t.renderModal.onLabel : t.renderModal.offLabel}
          </button>
        </div>

        <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? t.timeline.pauseBtn : t.timeline.playBtn}
                className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center shadow-sm active:scale-95 transition-transform cursor-pointer"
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
                onClick={() => setLoopOn((l) => !l)}
                aria-label={t.lyrics.loopAria}
                className={`w-9 h-9 rounded-lg flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
                  loopOn
                    ? 'bg-surface-container-high text-primary border border-primary/30'
                    : 'bg-surface-container-high text-on-surface-variant'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">repeat</span>
              </button>
            </div>

            <div className="flex flex-col items-end min-w-0">
              <span className="font-label-code-lg text-primary tracking-wider tabular-nums">
                {activeTimecode}
              </span>
              <span className="font-label-code-sm text-on-surface-variant tabular-nums">
                {formatMessage(t.fxBeats.barBeatReadout, {
                  bar: formatNumber(barNumber, language),
                  beat: formatDecimal(beatNumber, language, 1),
                })}
              </span>
            </div>
          </div>

          {/* Live Beat-Grid Waveform Strip */}
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pct = Math.max(
                0,
                Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
              );
              setPlayheadPct(pct);
            }}
            className="relative bg-surface-container-lowest rounded-xl p-3 overflow-hidden cursor-ew-resize"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="px-1.5 py-0.5 rounded bg-primary/20 text-primary font-label-code-sm">
                {t.fxBeats.kickLabel}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-secondary/20 text-secondary font-label-code-sm">
                {t.fxBeats.snareLabel}
              </span>
              <span className="px-1.5 py-0.5 rounded bg-tertiary/20 text-tertiary font-label-code-sm">
                {t.fxBeats.dropLabel}
              </span>
            </div>
            <div className="relative h-14 w-full flex items-center">
              <svg
                aria-hidden="true"
                className="w-full h-full"
                preserveAspectRatio="none"
                viewBox="0 0 320 48"
              >
                {[80, 160, 240].map((x) => (
                  <line
                    key={x}
                    className="text-surface-container-high"
                    stroke="currentColor"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                    x1={x}
                    x2={x}
                    y1="0"
                    y2="48"
                  />
                ))}
                <path
                  className="text-tertiary"
                  d="M0,24 L8,18 L14,32 L22,10 L28,38 L36,20 L44,26 L52,14 L60,34 L68,22 L76,24 L82,6 L88,42 L96,18 L104,28 L112,16 L120,30 L128,22 L136,25 L144,12 L152,36 L160,8 L168,40 L176,18 L184,26 L192,14 L200,32 L208,20 L216,24 L224,10 L232,38 L240,16 L248,30 L256,12 L264,34 L272,22 L280,26 L288,8 L296,40 L304,18 L312,28 L320,24"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.75"
                />
                <circle className="text-primary" cx="22" cy="10" fill="currentColor" r="3" />
                <circle className="text-secondary" cx="160" cy="8" fill="currentColor" r="3" />
                <circle className="text-tertiary" cx="288" cy="8" fill="currentColor" r="3" />
              </svg>
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-primary shadow-md pointer-events-none"
                style={{ left: `${playheadPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: Neural FX Matrix + Camera Dolly & Zoom Envelope */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className="xl:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-label-caps text-on-surface-variant truncate">
                {t.fxBeats.matrixHeading}
              </h2>
              <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm shrink-0 tabular-nums">
                {formatMessage(t.fxBeats.activeNodesCount, {
                  count: formatNumber(activeCount, language),
                })}
              </span>
            </div>
            <button
              type="button"
              onClick={handleAddFx}
              className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-primary font-label-code-sm flex items-center gap-1 active:scale-95 transition-transform shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[14px]">add</span>
              <span>{t.fxBeats.addFxBtn}</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {nodes.map((node) => {
              const copy = resolveNodeCopy(node.kind);
              const dotClass =
                node.accent === 'primary'
                  ? 'bg-primary'
                  : node.accent === 'secondary'
                    ? 'bg-secondary'
                    : 'bg-tertiary';
              const busBadgeClass =
                node.accent === 'primary'
                  ? 'bg-primary/15 text-primary'
                  : node.accent === 'secondary'
                    ? 'bg-secondary/15 text-secondary'
                    : 'bg-tertiary/15 text-tertiary';

              return (
                <div
                  key={node.id}
                  className={`bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-sm flex flex-col gap-3 transition-opacity ${
                    node.active ? 'opacity-100' : 'opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          node.active ? dotClass : 'bg-outline'
                        }`}
                      />
                      <span className="font-headline-sm text-on-surface truncate">
                        {copy.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded font-label-code-sm ${
                          node.active
                            ? busBadgeClass
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {copy.bus}
                      </span>
                      <button
                        type="button"
                        aria-pressed={node.active}
                        aria-label={copy.name}
                        onClick={() => toggleNode(node.id)}
                        className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                          node.active
                            ? `${dotClass} justify-end`
                            : 'bg-surface-container-highest justify-start'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-surface-container-lowest shadow-sm" />
                      </button>
                      {!INITIAL_FX_NODES.some((base) => base.id === node.id) && (
                        <button
                          type="button"
                          onClick={() => removeNode(node.id)}
                          aria-label={t.common.remove}
                          className="p-1 rounded hover:bg-error-container/30 text-on-surface-variant hover:text-error cursor-pointer transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {node.paramA && copy.paramALabel && (
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between font-label-code-sm">
                          <span className="text-on-surface-variant">
                            {copy.paramALabel}
                          </span>
                          <span className="text-primary font-medium tabular-nums">
                            {formatNumber(node.paramA.value, language)}
                            {node.paramA.suffix}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={node.paramA.min}
                          max={node.paramA.max}
                          value={node.paramA.value}
                          aria-label={copy.paramALabel}
                          onChange={(e) =>
                            updateParam(node.id, 'paramA', Number(e.target.value))
                          }
                          className="w-full h-1.5 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-primary"
                        />
                      </div>
                    )}

                    {node.paramB && copy.paramBLabel && (
                      <div className="flex flex-col gap-1">
                        <div className="flex justify-between font-label-code-sm">
                          <span className="text-on-surface-variant">
                            {copy.paramBLabel}
                          </span>
                          <span className="text-tertiary font-medium tabular-nums">
                            {formatNumber(node.paramB.value, language)}
                            {node.paramB.suffix}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={node.paramB.min}
                          max={node.paramB.max}
                          value={node.paramB.value}
                          aria-label={copy.paramBLabel}
                          onChange={(e) =>
                            updateParam(node.id, 'paramB', Number(e.target.value))
                          }
                          className="w-full h-1.5 bg-surface-container-highest rounded-lg appearance-none cursor-pointer accent-tertiary"
                        />
                      </div>
                    )}

                    {copy.badgeLabel && copy.badgeVal && (
                      <div className="flex flex-col gap-1">
                        <span className="font-label-code-sm text-on-surface-variant">
                          {copy.badgeLabel}
                        </span>
                        <span className="px-2 py-1 rounded bg-surface-container-high text-on-surface font-label-code-sm text-center">
                          {copy.badgeVal}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Beat-Synced Camera & Motion Curves + Actions */}
        <div className="xl:col-span-5 space-y-4">
          <section className="bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-label-caps text-on-surface-variant truncate">
                {t.fxBeats.dollyEnvelopeHeading}
              </h2>
              <span className="font-label-code-sm text-primary shrink-0">
                {t.fxBeats.fourBeatCycle}
              </span>
            </div>

            <div className="relative bg-surface-container-lowest rounded-xl p-3">
              <svg
                aria-hidden="true"
                className="w-full h-28"
                preserveAspectRatio="none"
                viewBox="0 0 320 96"
              >
                <defs>
                  <linearGradient id="fxCurveFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                {[80, 160, 240].map((x) => (
                  <line
                    key={x}
                    className="text-surface-container-high"
                    stroke="currentColor"
                    strokeWidth="1"
                    x1={x}
                    x2={x}
                    y1="0"
                    y2="82"
                  />
                ))}
                <path
                  className="text-primary"
                  d={`${currentCurve.path} L320,82 L0,82 Z`}
                  fill="url(#fxCurveFill)"
                />
                <path
                  className="text-primary"
                  d={currentCurve.path}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <line
                  className="text-tertiary"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  x1={Math.round((playheadPct / 100) * 320)}
                  x2={Math.round((playheadPct / 100) * 320)}
                  y1="0"
                  y2="82"
                />
                <circle
                  className="text-primary"
                  cx={currentCurve.dots[0][0]}
                  cy={currentCurve.dots[0][1]}
                  fill="currentColor"
                  r="4"
                />
                <circle
                  className="text-secondary"
                  cx={currentCurve.dots[1][0]}
                  cy={currentCurve.dots[1][1]}
                  fill="currentColor"
                  r="4"
                />
                <circle
                  className="text-tertiary"
                  cx={currentCurve.dots[2][0]}
                  cy={currentCurve.dots[2][1]}
                  fill="currentColor"
                  r="4"
                />
              </svg>
              <div className="flex justify-between px-1 font-label-code-sm text-on-surface-variant">
                {[1, 2, 3, 4].map((step) => (
                  <span key={step}>
                    {formatMessage(t.fxBeats.beatStepLabel, {
                      step: formatNumber(step, language),
                    })}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {(Object.keys(CAMERA_CURVES) as CurvePresetKey[]).map((presetKey) => (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => setCurvePreset(presetKey)}
                  className={`px-3 py-1.5 rounded-full font-label-code-sm transition-colors cursor-pointer ${
                    curvePreset === presetKey
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {t.fxBeats.curvePresets[presetKey]}
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                pushToast(
                  t.fxBeats.applyToastTitle,
                  formatMessage(t.fxBeats.applyToastSub, {
                    count: formatNumber(activeCount, language),
                    preset: presetLabel,
                  }),
                  'success'
                );
                setScreen('timeline');
              }}
              className="flex-1 h-11 px-3 rounded-xl bg-primary text-on-primary font-headline-sm shadow-lg active:scale-95 transition-transform flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] shrink-0">bolt</span>
              <span className="truncate">{t.fxBeats.applyShortBtn}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                pushToast(
                  t.fxBeats.savePresetToastTitle,
                  formatMessage(t.fxBeats.savePresetToastSub, { preset: presetLabel }),
                  'success'
                )
              }
              className="h-11 px-4 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-headline-sm active:scale-95 transition-transform border border-outline-variant/25 cursor-pointer shrink-0"
            >
              {t.fxBeats.savePresetBtn}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
