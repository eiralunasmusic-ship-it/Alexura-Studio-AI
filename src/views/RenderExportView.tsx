import { useEffect, useRef, useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { WorkstationTabBar } from '../components/WorkstationTabBar';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import { formatMessage } from '../i18n/translations';
import { formatDecimal, formatNumber } from '../utils/format';

type ExportPresetId = 'prores' | 'youtube' | 'vertical' | 'dci';

interface ExportPresetSpec {
  id: ExportPresetId;
  icon: string;
  sizeGb: number;
  bitrateMbps: number;
  estSec: number;
  codecLabel: string;
}

const PRESET_SPECS: ExportPresetSpec[] = [
  {
    id: 'prores',
    icon: 'movie',
    sizeGb: 2.84,
    bitrateMbps: 85.0,
    estSec: 53.4,
    codecLabel: '4K ProRes 4444 XQ • 00:03:45 • 2.84 GB',
  },
  {
    id: 'youtube',
    icon: 'smart_display',
    sizeGb: 1.68,
    bitrateMbps: 60.0,
    estSec: 31.2,
    codecLabel: 'H.265 Main 10 • 00:03:45 • 1.68 GB',
  },
  {
    id: 'vertical',
    icon: 'stay_current_portrait',
    sizeGb: 0.42,
    bitrateMbps: 22.0,
    estSec: 14.8,
    codecLabel: 'H.265 9:16 Vertical • 00:03:45 • 420 MB',
  },
  {
    id: 'dci',
    icon: 'theaters',
    sizeGb: 3.12,
    bitrateMbps: 110.0,
    estSec: 61.0,
    codecLabel: 'DCI 4K AV1 12-Bit • 00:03:45 • 3.12 GB',
  },
];

export function RenderExportView() {
  const {
    activeProject,
    enqueueRenderJob,
    openRenderQueueWithJob,
    setPreviewSheetOpen,
    pushToast,
    t,
    language,
  } = useStudio();

  const [selectedPresetId, setSelectedPresetId] = useState<ExportPresetId>('prores');
  const [stemMode, setStemMode] = useState<'embedded' | 'separate'>('embedded');
  const [burnLyrics, setBurnLyrics] = useState(true);
  const [includeSidecars, setIncludeSidecars] = useState(true);
  const [frameInterp, setFrameInterp] = useState(true);
  const [spatialMixdown, setSpatialMixdown] = useState(true);
  const [dolbyVisionMeta, setDolbyVisionMeta] = useState(false);

  const selectedSpec =
    PRESET_SPECS.find((p) => p.id === selectedPresetId) || PRESET_SPECS[0];
  const selectedCopy = t.renderExport.presets[selectedSpec.id];

  const handleStartRender = () => {
    enqueueRenderJob(
      activeProject.title,
      selectedCopy.title,
      selectedSpec.codecLabel
    );
    openRenderQueueWithJob(
      `${activeProject.title} - 4K`,
      `${selectedCopy.title} • ${selectedCopy.subtitle}`,
      selectedSpec.codecLabel
    );
  };

  const startRenderRef = useRef(handleStartRender);
  startRenderRef.current = handleStartRender;

  // Support Alt + Shift + R render trigger without overriding browser Cmd/Ctrl + R reload
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        startRenderRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const escapeXml = (val: string) =>
    val
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const handleExportXml = () => {
    const fcpxml = `<?xml version="1.0" encoding="UTF-8"?>
<fcpxml version="1.10">
  <project name="${escapeXml(activeProject.title)}">
    <sequence duration="225s" format="${escapeXml(selectedCopy.title)}">
      <spine>
        <asset-clip name="${escapeXml(activeProject.audioTrack)}" bpm="${activeProject.bpm}" />
      </spine>
    </sequence>
  </project>
</fcpxml>`;
    const blob = new Blob([fcpxml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.slug || 'neon-horizon'}-master.fcpxml`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast(t.renderExport.edlToastTitle, t.renderExport.edlToastSub, 'success');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <WorkstationTabBar />

      {/* Section 1: Telemetry HUD Header Strip */}
      <div className="bg-surface-container-low rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-2 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-36 h-36 bg-gradient-to-br from-primary/10 via-secondary-container/10 to-transparent rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-tertiary/10 text-tertiary font-label-caps tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed animate-ping" />
              {t.renderExport.proresReadyBadge}
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-secondary-container/40 text-on-secondary-container font-label-caps tracking-wider">
              {t.renderExport.metalNeuralBadge}
            </span>
          </div>
          <div className="flex items-center gap-1 text-on-surface-variant font-label-code-sm">
            <span className="material-symbols-outlined text-[14px] text-tertiary">bolt</span>
            <span className="text-tertiary font-medium">{t.renderExport.realtimeBadge}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between pt-1 text-on-surface-variant font-label-code-sm gap-y-1">
          <div className="flex items-center gap-2">
            <span className="text-on-surface font-semibold tracking-wide">
              3840×2160 DCI
            </span>
            <span className="opacity-30">•</span>
            <span className="text-primary font-medium">60 FPS</span>
            <span className="opacity-30">•</span>
            <span>10-BIT HDR</span>
          </div>
          <div className="flex items-center gap-2 text-primary font-medium tracking-tight tabular-nums">
            <span>
              {formatMessage(t.renderExport.bpmSyncBadge, {
                bpm: formatNumber(activeProject.bpm, language),
              })}
            </span>
            <span className="opacity-30">•</span>
            <span className="text-on-surface">00:03:45:00</span>
          </div>
        </div>
      </div>

      {/* Main Responsive Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Master Preview Bento Card + Audio Stem Matrix */}
        <div className="xl:col-span-6 space-y-5">
          {/* Master Preview & Compression Inspector */}
          <div className="bg-surface-container rounded-2xl overflow-hidden border border-outline-variant/25 shadow-lg flex flex-col">
            <div
              onClick={() => setPreviewSheetOpen(true)}
              className="relative w-full aspect-video bg-surface-container-lowest overflow-hidden cursor-pointer group"
            >
              <StudioImage
                src={STUDIO_IMAGES.renderMasterPreview}
                alt={t.renderModal.previewHeaderTitle}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                fallbackLabel={t.renderModal.previewHeaderTitle}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-transparent to-surface-container-lowest/40 pointer-events-none" />

              <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md text-on-surface font-label-caps truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-error animate-pulse shrink-0" />
                  <span className="truncate">{t.renderExport.masterStemConform}</span>
                </div>
                <div className="px-2.5 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md text-primary font-label-code-sm font-medium shrink-0">
                  HDR10 • DOLBY VISION PQ
                </div>
              </div>

              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-12 h-12 rounded-full bg-surface-container-lowest/75 backdrop-blur-sm border border-white/15 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <span
                    className="material-symbols-outlined text-primary text-[24px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    play_arrow
                  </span>
                </div>
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-surface-container-lowest/90 backdrop-blur-md text-on-surface font-label-code-base shadow-sm">
                  <span className="material-symbols-outlined text-primary text-[15px]">
                    videocam
                  </span>
                  <span className="font-semibold tracking-wider">00:03:45:00</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewSheetOpen(true);
                  }}
                  className="px-2.5 py-1 rounded bg-surface-container-lowest/90 backdrop-blur-md flex items-center gap-1 text-on-surface hover:text-primary font-label-code-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">
                    fullscreen
                  </span>
                  <span>{t.renderExport.openAtmosSheetBtn}</span>
                </button>
              </div>
            </div>

            <div className="p-4 grid grid-cols-3 gap-3 bg-surface-container-high/40">
              <div className="flex flex-col min-w-0">
                <span className="font-label-caps text-on-surface-variant uppercase truncate">
                  {t.renderExport.estSizeLabel}
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-label-code-lg text-primary font-semibold tabular-nums">
                    {formatDecimal(selectedSpec.sizeGb, language, 2)}
                  </span>
                  <span className="font-label-code-sm text-on-surface-variant font-medium">
                    GB
                  </span>
                </div>
                <span className="font-label-code-sm text-tertiary flex items-center gap-0.5 mt-0.5 truncate">
                  <span className="material-symbols-outlined text-[12px] shrink-0">
                    check_circle
                  </span>
                  <span className="truncate">{t.renderExport.losslessLabel}</span>
                </span>
              </div>

              <div className="flex flex-col min-w-0">
                <span className="font-label-caps text-on-surface-variant uppercase truncate">
                  {t.renderExport.bitrateLabel}
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-label-code-lg text-on-surface font-semibold tabular-nums">
                    {formatDecimal(selectedSpec.bitrateMbps, language, 1)}
                  </span>
                  <span className="font-label-code-sm text-on-surface-variant font-medium">
                    Mbps
                  </span>
                </div>
                <span className="font-label-code-sm text-on-surface-variant mt-0.5 truncate">
                  {t.renderExport.cbrMasterLabel}
                </span>
              </div>

              <div className="flex flex-col min-w-0">
                <span className="font-label-caps text-on-surface-variant uppercase truncate">
                  {t.renderExport.estDurationLabel}
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-label-code-lg text-secondary font-semibold tabular-nums">
                    {formatDecimal(selectedSpec.estSec, language, 1)}
                  </span>
                  <span className="font-label-code-sm text-on-surface-variant font-medium">
                    s
                  </span>
                </div>
                <span className="font-label-code-sm text-on-surface-variant mt-0.5 truncate">
                  M3 Max Ultra
                </span>
              </div>
            </div>
          </div>

          {/* Audio Stem Matrix & Mastering */}
          <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-secondary text-[18px] shrink-0">
                  equalizer
                </span>
                <h3 className="font-headline-sm text-on-surface truncate">
                  {t.renderExport.audioStemMasteringTitle}
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-label-caps shrink-0">
                AES-EBU
              </span>
            </div>

            <div className="grid grid-cols-2 p-1 bg-surface-container-lowest rounded-lg text-center gap-1">
              <button
                type="button"
                onClick={() => setStemMode('embedded')}
                className={`py-1.5 px-2 rounded font-label-code-sm transition-all cursor-pointer truncate ${
                  stemMode === 'embedded'
                    ? 'font-semibold bg-surface-container-high text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.renderExport.embeddedQuicktimeBtn}
              </button>
              <button
                type="button"
                onClick={() => setStemMode('separate')}
                className={`py-1.5 px-2 rounded font-label-code-sm transition-all cursor-pointer truncate ${
                  stemMode === 'separate'
                    ? 'font-semibold bg-surface-container-high text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.renderExport.separateWavBtn}
              </button>
            </div>

            <div className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-on-surface-variant font-label-code-sm">
                <span className="text-on-surface font-medium">
                  {t.renderExport.streamingLoudness}
                </span>
                <span className="text-tertiary font-semibold">
                  {t.renderExport.lufsIntegrated}
                </span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex">
                <div className="w-[72%] bg-gradient-to-r from-primary via-tertiary to-tertiary-fixed h-full rounded-full" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-on-surface-variant font-label-code-sm pt-0.5">
                <span>
                  {t.renderExport.truePeakCeiling}{' '}
                  <strong className="text-on-surface">-1.0 dBTP</strong>
                </span>
                <span>
                  LRA: <strong className="text-on-surface">6.8 LU</strong>
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2 text-on-surface py-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  <span className="font-body-base truncate">
                    {t.renderExport.burnSubtitlesLabel}
                  </span>
                </div>
                <button
                  type="button"
                  aria-pressed={burnLyrics}
                  aria-label={t.renderExport.burnSubtitlesLabel}
                  onClick={() => setBurnLyrics((b) => !b)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                    burnLyrics ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform translate-y-0.5 rounded-full transition ${
                      burnLyrics
                        ? 'translate-x-4 bg-on-primary'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-on-surface py-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-secondary shrink-0" />
                  <span className="font-body-base truncate">
                    {t.renderExport.sidecarSrtLabel}
                  </span>
                </div>
                <button
                  type="button"
                  aria-pressed={includeSidecars}
                  aria-label={t.renderExport.sidecarSrtLabel}
                  onClick={() => setIncludeSidecars((s) => !s)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                    includeSidecars ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform translate-y-0.5 rounded-full transition ${
                      includeSidecars
                        ? 'translate-x-4 bg-on-primary'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Export Presets + Neural Post-Processing + Primary Render Action */}
        <div className="xl:col-span-6 space-y-5">
          {/* Export Presets */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                  tune
                </span>
                <h2 className="font-headline-sm text-on-surface tracking-tight truncate">
                  {t.renderExport.presetHeading}
                </h2>
              </div>
              <span className="font-label-code-sm text-on-surface-variant shrink-0">
                {t.renderExport.tapToConfigure}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {PRESET_SPECS.map((spec) => {
                const active = spec.id === selectedPresetId;
                const copy = t.renderExport.presets[spec.id];
                const tags = spec.id === 'prores' ? t.renderExport.presets.prores.tags : undefined;

                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setSelectedPresetId(spec.id)}
                    className={`rounded-xl p-3.5 text-left transition-all cursor-pointer border ${
                      active
                        ? 'bg-gradient-to-r from-surface-container-high via-surface-container to-surface-container-high border-primary/40 shadow-[0_0_16px_rgba(120,169,255,0.12)]'
                        : 'bg-surface-container border-outline-variant/20 hover:bg-surface-container-high'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-primary/15 text-primary'
                              : 'bg-surface-container-highest text-on-surface-variant'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[19px]">
                            {spec.icon}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-headline-sm text-on-surface">
                              {copy.title}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-label-caps text-[9px] font-bold ${
                                active
                                  ? 'bg-primary text-on-primary'
                                  : spec.id === 'vertical'
                                    ? 'bg-secondary-container/30 text-secondary'
                                    : 'bg-surface-container-highest text-on-surface-variant'
                              }`}
                            >
                              {active ? t.common.active.toUpperCase() : copy.badge}
                            </span>
                          </div>
                          <p className="font-body-sm text-on-surface-variant mt-0.5 truncate">
                            {copy.subtitle}
                          </p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                          active ? 'bg-primary' : 'bg-surface-container-highest'
                        }`}
                      >
                        {active ? (
                          <span
                            className="material-symbols-outlined text-[14px] text-on-primary"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            check
                          </span>
                        ) : (
                          <div className="w-2 h-2 rounded-full bg-surface-variant" />
                        )}
                      </div>
                    </div>

                    {tags && active && (
                      <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-white/5 text-on-surface-variant font-label-code-sm">
                        <span className="text-tertiary">{tags[0]}</span>
                        <span className="opacity-30">•</span>
                        <span>{tags[1]}</span>
                        <span className="opacity-30">•</span>
                        <span className="text-primary font-medium">{tags[2]}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Neural Post-Processing */}
          <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="material-symbols-outlined text-tertiary text-[18px] shrink-0">
                  auto_awesome
                </span>
                <h3 className="font-headline-sm text-on-surface truncate">
                  {t.renderExport.neuralPostHeading}
                </h3>
              </div>
              <span className="font-label-code-sm text-tertiary shrink-0">
                {t.renderExport.gen4Accelerated}
              </span>
            </div>

            <div className="divide-y divide-surface-container-high/40 flex flex-col">
              <div className="flex items-center justify-between py-2 gap-2">
                <div className="flex flex-col pr-2 min-w-0">
                  <span className="font-body-base text-on-surface font-medium truncate">
                    {t.renderExport.frameInterpTitle}
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    {t.renderExport.frameInterpDesc}
                  </span>
                </div>
                <button
                  type="button"
                  aria-pressed={frameInterp}
                  aria-label={t.renderExport.frameInterpTitle}
                  onClick={() => setFrameInterp((f) => !f)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                    frameInterp ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform translate-y-0.5 rounded-full transition ${
                      frameInterp
                        ? 'translate-x-4 bg-on-primary'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between py-2 gap-2">
                <div className="flex flex-col pr-2 min-w-0">
                  <span className="font-body-base text-on-surface font-medium truncate">
                    {t.renderExport.spatialMixdownTitle}
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    {t.renderExport.spatialMixdownDesc}
                  </span>
                </div>
                <button
                  type="button"
                  aria-pressed={spatialMixdown}
                  aria-label={t.renderExport.spatialMixdownTitle}
                  onClick={() => setSpatialMixdown((s) => !s)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                    spatialMixdown ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform translate-y-0.5 rounded-full transition ${
                      spatialMixdown
                        ? 'translate-x-4 bg-on-primary'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between py-2 gap-2">
                <div className="flex flex-col pr-2 min-w-0">
                  <span className="font-body-base text-on-surface font-medium truncate">
                    {t.renderExport.dolbyVisionTitle}
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    {t.renderExport.dolbyVisionDesc}
                  </span>
                </div>
                <button
                  type="button"
                  aria-pressed={dolbyVisionMeta}
                  aria-label={t.renderExport.dolbyVisionTitle}
                  onClick={() => setDolbyVisionMeta((d) => !d)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                    dolbyVisionMeta ? 'bg-primary' : 'bg-surface-container-highest'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform translate-y-0.5 rounded-full transition ${
                      dolbyVisionMeta
                        ? 'translate-x-4 bg-on-primary'
                        : 'translate-x-1 bg-on-surface-variant'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Primary Actions & Render Queue HUD */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleStartRender}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-primary via-primary-container to-secondary text-on-primary font-headline-sm flex items-center justify-center gap-2 active:scale-[0.99] transition-all shadow-[0_0_24px_rgba(120,169,255,0.35)] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] font-bold animate-pulse shrink-0">
                offline_bolt
              </span>
              <span className="font-bold tracking-tight truncate">
                {t.renderExport.startPriorityRenderBtn}
              </span>
              <span className="font-label-code-sm px-1.5 py-0.5 rounded bg-on-primary/20 text-on-primary ml-1 shrink-0">
                ⌥⇧R
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  enqueueRenderJob(
                    activeProject.title,
                    `${selectedCopy.title} (${t.renderExport.cloudClusterBtn})`,
                    selectedSpec.codecLabel
                  );
                  openRenderQueueWithJob(
                    `${activeProject.title} - ${t.renderExport.cloudClusterBtn}`,
                    `${selectedCopy.title} • ${t.renderExport.cloudClusterBtn}`,
                    selectedSpec.codecLabel
                  );
                }}
                className="h-10 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-body-medium flex items-center justify-center gap-1.5 transition-all border border-outline-variant/20 cursor-pointer"
              >
                <span className="material-symbols-outlined text-primary text-[17px] shrink-0">
                  cloud_upload
                </span>
                <span className="truncate">{t.renderExport.cloudClusterBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleExportXml}
                className="h-10 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-body-medium flex items-center justify-center gap-1.5 transition-all border border-outline-variant/20 cursor-pointer"
              >
                <span className="material-symbols-outlined text-tertiary text-[17px] shrink-0">
                  data_object
                </span>
                <span className="truncate">{t.renderExport.exportEdlXmlBtn}</span>
              </button>
            </div>

            <div className="bg-surface-container-lowest rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-on-surface-variant font-label-code-sm border border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-tertiary-fixed shrink-0" />
                <span>
                  {t.renderExport.localGpuLabel}{' '}
                  <span className="text-on-surface">{t.renderExport.neuralEngineValue}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => openRenderQueueWithJob()}
                className="flex items-center gap-1 text-primary hover:underline cursor-pointer"
              >
                <span>{t.renderExport.inspectQueueBtn}</span>
                <span className="material-symbols-outlined text-[14px]">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
