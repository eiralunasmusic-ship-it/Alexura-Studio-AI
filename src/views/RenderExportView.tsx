import { useEffect, useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { WorkstationTabBar } from '../components/WorkstationTabBar';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';

interface ExportPreset {
  id: 'prores' | 'youtube' | 'vertical' | 'dci';
  title: string;
  badge: string;
  subtitle: string;
  icon: string;
  sizeGb: string;
  bitrateMbps: string;
  estSec: string;
  codecLabel: string;
  tags?: string[];
}

const PRESETS: ExportPreset[] = [
  {
    id: 'prores',
    title: 'Cinematic 4K Master',
    badge: 'ACTIVE',
    subtitle: 'Apple ProRes 4444 XQ • Rec.2020 PQ • Lossless Stem Matrix',
    icon: 'movie',
    sizeGb: '2.84',
    bitrateMbps: '85.0',
    estSec: '53.4',
    codecLabel: '4K ProRes 4444 XQ • 00:03:45 • 2.84 GB',
    tags: ['32-bit Float Audio', 'Alpha Channel Enabled', '60.00 FPS'],
  },
  {
    id: 'youtube',
    title: 'YouTube 4K HDR',
    badge: 'HEVC',
    subtitle: 'H.265 Main 10 • 60 Mbps • Loudness Normalized (-14 LUFS)',
    icon: 'smart_display',
    sizeGb: '1.68',
    bitrateMbps: '60.0',
    estSec: '31.2',
    codecLabel: 'H.265 Main 10 • 00:03:45 • 1.68 GB',
  },
  {
    id: 'vertical',
    title: 'TikTok & Reels 9:16',
    badge: 'AI AUTO-CROP',
    subtitle: '1080×1920 Smart Reframe • Syllable Lyric Burn-in',
    icon: 'stay_current_portrait',
    sizeGb: '0.42',
    bitrateMbps: '22.0',
    estSec: '14.8',
    codecLabel: 'H.265 9:16 Vertical • 00:03:45 • 420 MB',
  },
  {
    id: 'dci',
    title: 'Music Video DCI Cinema',
    badge: 'AV1 12-BIT',
    subtitle: 'DCI 4K 4096×2160 • 24.00 fps Film Cadence • DCI-P3',
    icon: 'theaters',
    sizeGb: '3.12',
    bitrateMbps: '110.0',
    estSec: '61.0',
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
  } = useStudio();

  const [selectedPresetId, setSelectedPresetId] = useState<ExportPreset['id']>('prores');
  const [stemMode, setStemMode] = useState<'embedded' | 'separate'>('embedded');
  const [burnLyrics, setBurnLyrics] = useState(true);
  const [includeSidecars, setIncludeSidecars] = useState(true);
  const [frameInterp, setFrameInterp] = useState(true);
  const [spatialMixdown, setSpatialMixdown] = useState(true);
  const [dolbyVisionMeta, setDolbyVisionMeta] = useState(false);

  const selectedPreset = PRESETS.find((p) => p.id === selectedPresetId) || PRESETS[0];

  const handleStartRender = () => {
    enqueueRenderJob(
      activeProject.title,
      selectedPreset.title,
      selectedPreset.codecLabel
    );
    openRenderQueueWithJob(
      `${activeProject.title} - 4K Master`,
      `${selectedPreset.title} • ${selectedPreset.subtitle}`,
      selectedPreset.codecLabel
    );
  };

  // Support Cmd/Ctrl + R render trigger while viewing Render & Export
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleStartRender();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleExportXml = () => {
    const fcpxml = `<?xml version="1.0" encoding="UTF-8"?>
<fcpxml version="1.10">
  <project name="${activeProject.title}">
    <sequence duration="225s" format="${selectedPreset.title}">
      <spine>
        <asset-clip name="${activeProject.audioTrack}" bpm="${activeProject.bpm}" />
      </spine>
    </sequence>
  </project>
</fcpxml>`;
    const blob = new Blob([fcpxml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.slug || 'neon-horizon'}-master.fcpxml`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('FCPXML / EDL Exported', 'DaVinci Resolve & Final Cut Pro interchange ready', 'success');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-5">
      <WorkstationTabBar />

      {/* Section 1: Telemetry HUD Header Strip */}
      <div className="bg-surface-container-low rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-2 relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-36 h-36 bg-gradient-to-br from-primary/10 via-secondary-container/10 to-transparent rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-tertiary/10 text-tertiary font-label-caps tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed animate-ping" />
              PRORES 4444 XQ READY
            </span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded bg-secondary-container/40 text-on-secondary-container font-label-caps tracking-wider">
              METAL 3 NEURAL
            </span>
          </div>
          <div className="flex items-center gap-1 text-on-surface-variant font-label-code-sm">
            <span className="material-symbols-outlined text-[14px] text-tertiary">bolt</span>
            <span className="text-tertiary font-medium">4.2× REALTIME</span>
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
          <div className="flex items-center gap-2 text-primary font-medium tracking-tight">
            <span>{activeProject.bpm} BPM SYNC</span>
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
                alt="Neon Horizon Master Preview"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                fallbackLabel="4K Master Preview"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-transparent to-surface-container-lowest/40 pointer-events-none" />

              <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md text-on-surface font-label-caps">
                  <span className="w-1.5 h-1.5 rounded-full bg-error animate-pulse" />
                  MASTER STEM CONFORM
                </div>
                <div className="px-2.5 py-0.5 rounded bg-surface-container-lowest/80 backdrop-blur-md text-primary font-label-code-sm font-medium">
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

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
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
                  <span>4K &amp; Atmos Sheet</span>
                </button>
              </div>
            </div>

            <div className="p-4 grid grid-cols-3 gap-3 bg-surface-container-high/40">
              <div className="flex flex-col">
                <span className="font-label-caps text-on-surface-variant uppercase">
                  Estimated Size
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-label-code-lg text-primary font-semibold tabular-nums">
                    {selectedPreset.sizeGb}
                  </span>
                  <span className="font-label-code-sm text-on-surface-variant font-medium">
                    GB
                  </span>
                </div>
                <span className="font-label-code-sm text-tertiary flex items-center gap-0.5 mt-0.5">
                  <span className="material-symbols-outlined text-[12px]">
                    check_circle
                  </span>
                  Lossless
                </span>
              </div>

              <div className="flex flex-col">
                <span className="font-label-caps text-on-surface-variant uppercase">
                  Bitrate
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-label-code-lg text-on-surface font-semibold tabular-nums">
                    {selectedPreset.bitrateMbps}
                  </span>
                  <span className="font-label-code-sm text-on-surface-variant font-medium">
                    Mbps
                  </span>
                </div>
                <span className="font-label-code-sm text-on-surface-variant mt-0.5">
                  CBR Master
                </span>
              </div>

              <div className="flex flex-col">
                <span className="font-label-caps text-on-surface-variant uppercase">
                  Est. Duration
                </span>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="font-label-code-lg text-secondary font-semibold tabular-nums">
                    {selectedPreset.estSec}
                  </span>
                  <span className="font-label-code-sm text-on-surface-variant font-medium">
                    sec
                  </span>
                </div>
                <span className="font-label-code-sm text-on-surface-variant mt-0.5">
                  M3 Max Ultra
                </span>
              </div>
            </div>
          </div>

          {/* Audio Stem Matrix & Mastering */}
          <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[18px]">
                  equalizer
                </span>
                <h3 className="font-headline-sm text-on-surface">
                  Audio Stem Matrix &amp; Mastering
                </h3>
              </div>
              <span className="px-2 py-0.5 rounded bg-surface-container-highest text-on-surface-variant font-label-caps">
                AES-EBU
              </span>
            </div>

            <div className="grid grid-cols-2 p-1 bg-surface-container-lowest rounded-lg text-center gap-1">
              <button
                type="button"
                onClick={() => setStemMode('embedded')}
                className={`py-1.5 rounded font-label-code-sm transition-all cursor-pointer ${
                  stemMode === 'embedded'
                    ? 'font-semibold bg-surface-container-high text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Embedded QuickTime (8-Ch)
              </button>
              <button
                type="button"
                onClick={() => setStemMode('separate')}
                className={`py-1.5 rounded font-label-code-sm transition-all cursor-pointer ${
                  stemMode === 'separate'
                    ? 'font-semibold bg-surface-container-high text-primary shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Separate .WAV Stems (32-Bit)
              </button>
            </div>

            <div className="bg-surface-container-low rounded-xl p-3 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-on-surface-variant font-label-code-sm">
                <span className="text-on-surface font-medium">
                  Streaming Loudness Target
                </span>
                <span className="text-tertiary font-semibold">
                  -14.0 LUFS (Integrated)
                </span>
              </div>
              <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden flex">
                <div className="w-[72%] bg-gradient-to-r from-primary via-tertiary to-tertiary-fixed h-full rounded-full" />
              </div>
              <div className="flex items-center justify-between text-on-surface-variant font-label-code-sm pt-0.5">
                <span>
                  True Peak Ceiling:{' '}
                  <strong className="text-on-surface">-1.0 dBTP</strong>
                </span>
                <span>
                  LRA: <strong className="text-on-surface">6.8 LU</strong>
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between text-on-surface py-1">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <span className="font-body-base">Burn Syllable Glow Lyrics</span>
                </div>
                <button
                  type="button"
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

              <div className="flex items-center justify-between text-on-surface py-1">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-secondary" />
                  <span className="font-body-base">Include .SRT / .LRC Sidecars</span>
                </div>
                <button
                  type="button"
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
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[18px]">
                  tune
                </span>
                <h2 className="font-headline-sm text-on-surface tracking-tight">
                  Export Preset
                </h2>
              </div>
              <span className="font-label-code-sm text-on-surface-variant">
                Tap to configure
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {PRESETS.map((preset) => {
                const active = preset.id === selectedPresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetId(preset.id)}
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
                            {preset.icon}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-headline-sm text-on-surface">
                              {preset.title}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded font-label-caps text-[9px] font-bold ${
                                active
                                  ? 'bg-primary text-on-primary'
                                  : preset.id === 'vertical'
                                    ? 'bg-secondary-container/30 text-secondary'
                                    : 'bg-surface-container-highest text-on-surface-variant'
                              }`}
                            >
                              {active ? 'ACTIVE' : preset.badge}
                            </span>
                          </div>
                          <p className="font-body-sm text-on-surface-variant mt-0.5 truncate">
                            {preset.subtitle}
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

                    {preset.tags && active && (
                      <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2 border-t border-white/5 text-on-surface-variant font-label-code-sm">
                        <span className="text-tertiary">{preset.tags[0]}</span>
                        <span className="opacity-30">•</span>
                        <span>{preset.tags[1]}</span>
                        <span className="opacity-30">•</span>
                        <span className="text-primary font-medium">{preset.tags[2]}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Neural Post-Processing */}
          <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/20 shadow-md flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-tertiary text-[18px]">
                  auto_awesome
                </span>
                <h3 className="font-headline-sm text-on-surface">
                  Neural Post-Processing
                </h3>
              </div>
              <span className="font-label-code-sm text-tertiary">GEN-4 ACCELERATED</span>
            </div>

            <div className="divide-y divide-surface-container-high/40 flex flex-col">
              <div className="flex items-center justify-between py-2">
                <div className="flex flex-col pr-2">
                  <span className="font-body-base text-on-surface font-medium">
                    Neural Frame Interpolation
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    Optical flow AI upsampling to smooth 60fps
                  </span>
                </div>
                <button
                  type="button"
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

              <div className="flex items-center justify-between py-2">
                <div className="flex flex-col pr-2">
                  <span className="font-body-base text-on-surface font-medium">
                    Spatial Audio Binaural Mixdown
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    HRTF head-tracking &amp; Atmos 7.1.4 surround virtualizer
                  </span>
                </div>
                <button
                  type="button"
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

              <div className="flex items-center justify-between py-2">
                <div className="flex flex-col pr-2">
                  <span className="font-body-base text-on-surface font-medium">
                    Dolby Vision Dynamic Metadata
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    XML Profile 8.4 shot-by-shot luminance grading
                  </span>
                </div>
                <button
                  type="button"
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
              <span className="material-symbols-outlined text-[20px] font-bold animate-pulse">
                offline_bolt
              </span>
              <span className="font-bold tracking-tight">
                Start High-Priority Render
              </span>
              <span className="font-label-code-sm px-1.5 py-0.5 rounded bg-on-primary/20 text-on-primary ml-1">
                ⌘R
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  enqueueRenderJob(
                    activeProject.title,
                    `${selectedPreset.title} (Cloud Cluster)`,
                    selectedPreset.codecLabel
                  );
                  openRenderQueueWithJob(
                    `${activeProject.title} - Cloud Node`,
                    `${selectedPreset.title} • Remote Cluster`,
                    selectedPreset.codecLabel
                  );
                }}
                className="h-10 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-body-medium flex items-center justify-center gap-1.5 transition-all border border-outline-variant/20 cursor-pointer"
              >
                <span className="material-symbols-outlined text-primary text-[17px]">
                  cloud_upload
                </span>
                <span>Cloud Cluster</span>
              </button>
              <button
                type="button"
                onClick={handleExportXml}
                className="h-10 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-body-medium flex items-center justify-center gap-1.5 transition-all border border-outline-variant/20 cursor-pointer"
              >
                <span className="material-symbols-outlined text-tertiary text-[17px]">
                  data_object
                </span>
                <span>Export EDLs / XML</span>
              </button>
            </div>

            <div className="bg-surface-container-lowest rounded-xl p-3 flex items-center justify-between text-on-surface-variant font-label-code-sm border border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-tertiary-fixed" />
                <span>
                  Local GPU:{' '}
                  <span className="text-on-surface">24-Core Neural Engine</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => openRenderQueueWithJob()}
                className="flex items-center gap-1 text-primary hover:underline cursor-pointer"
              >
                <span>Inspect Render Queue</span>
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
