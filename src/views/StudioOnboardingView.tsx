import { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';

const PHASES = [
  {
    step: 1,
    code: '01',
    title: 'IMPORT AUDIO',
    heading: 'Ingest Lossless Masters & Reference Stems',
    description:
      'Drop 24-bit WAV, FLAC, or multi-track stem archives. Alexura automatically computes sample-accurate BPM grids, true-peak headroom, and LUFS loudness curves.',
    icon: 'audio_file',
    accent: 'text-primary',
  },
  {
    step: 2,
    code: '02',
    title: 'ANALYZE',
    heading: 'Isolate Stems & Map Beat Transients',
    description:
      'Spectral neural separation isolates vocals, sub-808 transients, percussion hits, and harmonic pads so every visual cut lands flush on acoustic energy.',
    icon: 'graphic_eq',
    accent: 'text-secondary',
  },
  {
    step: 3,
    code: '03',
    title: 'GENERATE',
    heading: 'Direct Anamorphic Rigs with AI Copilot',
    description:
      'Use natural cinema direction—35mm dolly pushes, volumetric cyan fog, or whip-pan transitions—and approve timeline cues directly into your active reel.',
    icon: 'auto_awesome',
    accent: 'text-tertiary',
  },
  {
    step: 4,
    code: '04',
    title: 'EXPORT',
    heading: 'Deliver 4K ProRes 4444 & Dolby Vision',
    description:
      'Dispatch Metal 3 accelerated batch renders across theatrical 2.39:1 anamorphic, 16:9 HDR, and 9:16 social masters with cryptographic checksum verification.',
    icon: 'movie_edit',
    accent: 'text-primary',
  },
];

export function StudioOnboardingView() {
  const { setScreen, pushToast } = useStudio();
  const [phase, setPhase] = useState(1);
  const [scrubPercent, setScrubPercent] = useState(42);
  const [isolatedStems, setIsolatedStems] = useState<Record<string, boolean>>({
    Vocals: true,
    Percussion: true,
    'Sub-Bass': true,
    'Synth Atmos': false,
  });
  const [selectedCodec, setSelectedCodec] = useState('ProRes 4444 XQ • 4K HDR');

  const activePhase = PHASES[phase - 1];

  const toggleStem = (stem: string) => {
    setIsolatedStems((prev) => ({ ...prev, [stem]: !prev[stem] }));
  };

  const finishOnboarding = () => {
    setScreen('dashboard');
    pushToast(
      'Studio Calibration Complete',
      'Neon Horizon workspace mounted on Metal 3 pipeline',
      'success'
    );
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      {/* Top Stepper Bar */}
      <header className="h-16 px-6 bg-surface-container-low border-b border-outline-variant/20 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary/15 border border-primary/40 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[18px]">movie_filter</span>
          </div>
          <span className="font-extrabold tracking-[0.14em] text-[14px]">ALEXURA</span>
          <span className="hidden sm:inline font-label-code-sm text-[10.5px] text-on-surface-variant ml-2">
            STUDIO ONBOARDING
          </span>
        </div>

        {/* 4-Phase Stepper */}
        <div className="hidden md:flex items-center gap-2">
          {PHASES.map((p) => {
            const isCurrent = p.step === phase;
            const isDone = p.step < phase;
            return (
              <button
                key={p.step}
                type="button"
                onClick={() => setPhase(p.step)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-label-code-sm text-[11px] transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-primary/15 text-primary border border-primary/40'
                    : isDone
                      ? 'bg-tertiary/10 text-tertiary border border-tertiary/30'
                      : 'bg-surface-container text-on-surface-variant border border-transparent hover:text-on-surface'
                }`}
              >
                <span>{isDone ? '✓' : p.code}</span>
                <span>{p.title}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={finishOnboarding}
          className="px-3.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface font-body-medium text-[12.5px] cursor-pointer transition-colors"
        >
          Skip Tour →
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Narrative Column */}
        <div className="lg:col-span-5 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/30 font-label-code-sm text-[11px] text-primary">
            <span className="material-symbols-outlined text-[16px]">
              {activePhase.icon}
            </span>
            <span>
              PHASE {activePhase.code} OF 04 • {activePhase.title}
            </span>
          </div>

          <h1 className="font-display-hero text-on-surface">{activePhase.heading}</h1>
          <p className="font-body-base text-on-surface-variant leading-relaxed">
            {activePhase.description}
          </p>

          {/* Phase Interactive Checklist */}
          <div className="space-y-2.5 pt-1">
            {PHASES.map((p) => (
              <button
                key={p.step}
                type="button"
                onClick={() => setPhase(p.step)}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  p.step === phase
                    ? 'bg-surface-container-high border-primary/40 shadow-[0_8px_24px_rgba(0,0,0,0.4)]'
                    : 'bg-surface-container-low border-outline-variant/20 hover:bg-surface-container'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-label-code-sm text-[11px] font-bold ${
                      p.step <= phase
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-highest text-on-surface-variant'
                    }`}
                  >
                    {p.code}
                  </span>
                  <div>
                    <div className="font-body-medium text-on-surface">{p.title}</div>
                    <div className="font-body-sm text-on-surface-variant text-[11px]">
                      {p.heading}
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                  chevron_right
                </span>
              </button>
            ))}
          </div>

          {/* Navigation Actions */}
          <div className="flex items-center justify-between pt-3 gap-3">
            <button
              type="button"
              disabled={phase === 1}
              onClick={() => setPhase((p) => Math.max(1, p - 1))}
              className="px-4 py-2.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface disabled:opacity-40 font-body-medium text-[13px] cursor-pointer transition-colors"
            >
              ← Back
            </button>

            {phase < 4 ? (
              <button
                type="button"
                onClick={() => setPhase((p) => Math.min(4, p + 1))}
                className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13.5px] flex items-center gap-2 shadow-[0_0_20px_rgba(171,199,255,0.28)] cursor-pointer transition-all"
              >
                <span>Continue to Phase 0{phase + 1}</span>
                <span className="material-symbols-outlined text-[18px]">
                  arrow_forward
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={finishOnboarding}
                className="px-6 py-2.5 rounded-xl bg-tertiary hover:bg-tertiary-container text-on-tertiary font-headline-sm text-[13.5px] flex items-center gap-2 shadow-[0_0_20px_rgba(100,220,171,0.3)] cursor-pointer transition-all"
              >
                <span>Launch Studio Dashboard</span>
                <span className="material-symbols-outlined text-[18px]">
                  rocket_launch
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Right Interactive Telemetry Stage */}
        <div className="lg:col-span-7 bg-surface-container-low border border-outline-variant/25 rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          {/* Top Preview Visual */}
          <div className="aspect-[16/9] relative overflow-hidden bg-surface-container-lowest">
            <StudioImage
              src={
                phase === 3
                  ? STUDIO_IMAGES.copilotViewport
                  : phase === 4
                    ? STUDIO_IMAGES.libNeonHorizon
                    : STUDIO_IMAGES.dashNeonHorizon
              }
              alt="Alexura Studio Pipeline Inspection"
              className="w-full h-full object-cover"
              fallbackLabel="ALEXURA NEURAL PIPELINE"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest via-transparent to-surface-container-lowest/40" />

            <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-tertiary">
                Cyberpunk_Overture_Master.wav
              </span>
              <span className="px-2.5 py-1 rounded-md bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[11px] text-primary">
                128 BPM • -11.4 LUFS • 96 kHz
              </span>
            </div>

            {phase === 3 && (
              <div className="absolute bottom-4 left-4 right-4 p-3 rounded-xl bg-surface-container-lowest/90 backdrop-blur-md border border-primary/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    auto_awesome
                  </span>
                  <div className="text-[12px]">
                    <div className="font-semibold text-on-surface">
                      Copilot Rig: 35mm Anamorphic Dolly Push
                    </div>
                    <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                      Synced to Snare Peak @ 01:02:14:09
                    </div>
                  </div>
                </div>
                <span className="px-2 py-1 rounded bg-tertiary/20 text-tertiary font-label-code-sm text-[10px] font-bold">
                  KEYFRAME LOCKED
                </span>
              </div>
            )}
          </div>

          {/* Interactive Phase Console */}
          <div className="p-5 sm:p-6 space-y-5">
            {/* Waveform Scrubber */}
            <div className="space-y-2">
              <div className="flex items-center justify-between font-label-code-sm text-[11px] text-on-surface-variant">
                <span>ACOUSTIC MASTER WAVEFORM</span>
                <span className="text-primary tabular-nums">
                  PLAYHEAD: 01:{String(Math.floor((scrubPercent / 100) * 58)).padStart(2, '0')}:12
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
                        className={`flex-1 rounded-sm cursor-pointer transition-colors ${
                          active ? 'bg-primary' : 'bg-surface-container-highest'
                        }`}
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
                  aria-label="Waveform scrub position"
                />
              </div>
            </div>

            {/* Phase-specific Interactive Controls */}
            {phase <= 2 ? (
              <div className="space-y-2">
                <div className="font-label-caps text-[10px] text-on-surface-variant">
                  4-Stem Isolation Preview (Click to Toggle)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {Object.entries(isolatedStems).map(([stem, enabled]) => (
                    <button
                      key={stem}
                      type="button"
                      onClick={() => toggleStem(stem)}
                      className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        enabled
                          ? 'bg-primary/15 border-primary/40 text-on-surface'
                          : 'bg-surface-container border-outline-variant/20 text-on-surface-variant'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-medium">{stem}</span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            enabled ? 'bg-tertiary' : 'bg-outline'
                          }`}
                        />
                      </div>
                      <div className="font-label-code-sm text-[10px] text-on-surface-variant mt-1">
                        {enabled ? 'ISOLATED' : 'MUTED'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : phase === 3 ? (
              <div className="grid grid-cols-3 gap-2.5 font-label-code-sm text-[11px]">
                <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">CAMERA RIG</div>
                  <div className="text-primary font-semibold mt-1">35mm Anamorphic</div>
                </div>
                <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">COLOR PIPELINE</div>
                  <div className="text-secondary font-semibold mt-1">ACEScct HDR</div>
                </div>
                <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20">
                  <div className="text-on-surface-variant text-[10px]">BEAT ACCURACY</div>
                  <div className="text-tertiary font-semibold mt-1">±2.1 ms Lock</div>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="font-label-caps text-[10px] text-on-surface-variant">
                  Select Default Master Delivery Profile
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
                      className={`p-2.5 rounded-xl border text-[12px] font-medium text-left cursor-pointer transition-all ${
                        selectedCodec === codec
                          ? 'bg-tertiary/15 border-tertiary/45 text-tertiary'
                          : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {codec}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
