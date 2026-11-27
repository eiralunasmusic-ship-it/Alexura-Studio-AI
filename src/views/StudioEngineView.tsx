import { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import type { ScreenId } from '../types/studio';

interface EngineMeta {
  title: string;
  eyebrow: string;
  subtitle: string;
  icon: string;
  primaryCta: string;
  metrics: { label: string; value: string }[];
  controls: { name: string; options: string[] }[];
}

const ENGINE_CONFIG: Record<
  Exclude<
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
  >,
  EngineMeta
> = {
  'ai-director': {
    title: 'Autonomous AI Director Rig',
    eyebrow: 'CINEMATOGRAPHY ENGINE',
    subtitle:
      'Translate musical phrasing into lens focal lengths, dolly velocities, and volumetric lighting shifts.',
    icon: 'psychology',
    primaryCta: 'Open Live AI Copilot',
    metrics: [
      { label: 'Lens Package', value: 'Cooke Anamorphic /i' },
      { label: 'Scene Continuity', value: '98.6% Lock' },
      { label: 'Shot List', value: '24 Cues Staged' },
    ],
    controls: [
      {
        name: 'Directorial Temperament',
        options: ['Neo-Noir Kinetic', 'Intimate Handheld', 'Grand Scope Dolly'],
      },
      {
        name: 'Cut Rhythm',
        options: ['Half-Bar Drops', 'Phrase Boundaries', 'Continuous Steadicam'],
      },
    ],
  },
  'character-studio': {
    title: 'Character Identity & Wardrobe Lock',
    eyebrow: 'TALENT CONSISTENCY ENGINE',
    subtitle:
      'Maintain facial geometry, wardrobe textures, and key-light response across every generated camera angle.',
    icon: 'face_retouching_natural',
    primaryCta: 'Lock Character Embeddings',
    metrics: [
      { label: 'Active Talent IDs', value: '3 Principals' },
      { label: 'Identity Drift', value: '< 0.4%' },
      { label: 'Lighting Match', value: 'HDRI Relit' },
    ],
    controls: [
      {
        name: 'Subject Reference',
        options: ['Lead Vocalist (Cyber Coat)', 'Synth Performer', 'Silhouette Crowd'],
      },
      {
        name: 'Expression Sync',
        options: ['Vocal Lip-Sync', 'Ambient Performance', 'Dramatic Still'],
      },
    ],
  },
  'environment-studio': {
    title: '3D Set & Volumetric Environment Builder',
    eyebrow: 'WORLD & ATMOSPHERICS',
    subtitle:
      'Design rain-slicked cyberpunk avenues, brutalist soundstages, and physically accurate fog scattering.',
    icon: 'landscape',
    primaryCta: 'Bake Set Lighting Pass',
    metrics: [
      { label: 'Active Set', value: 'Rain Neon Alley v4' },
      { label: 'Volumetric Density', value: '0.38 Mie Scatter' },
      { label: 'Reflections', value: 'Raytraced Wet Asphalt' },
    ],
    controls: [
      {
        name: 'Atmosphere Preset',
        options: ['Cyan Rain Nocturne', 'Sodium Haze Studio', 'Solar Eclipse Dust'],
      },
      {
        name: 'Camera Fog Clamp',
        options: ['Preserve Highlights', 'Dense Anamorphic Bloom', 'Crisp Dry'],
      },
    ],
  },
  'motion-studio': {
    title: 'Camera Motion & Optical Flow Rig',
    eyebrow: 'KINEMATIC PATH SOLVER',
    subtitle:
      'Keyframed 6-DOF crane, whip-pan, and handheld micro-jitter curves coupled to drum hits.',
    icon: 'animation',
    primaryCta: 'Apply Motion Curve',
    metrics: [
      { label: 'Shutter Angle', value: '180.0° Film Blur' },
      { label: 'Rig Path', value: '35mm Dolly Push' },
      { label: 'Stabilization', value: 'Optical Flow v3' },
    ],
    controls: [
      {
        name: 'Rig Profile',
        options: ['Technocrane Sweep', '16mm Handheld', 'Snare Whip-Pan'],
      },
      {
        name: 'Motion Blur',
        options: ['180° Cinema', '90° Crisp Action', '360° Dream Trail'],
      },
    ],
  },
  'visualizer-studio': {
    title: 'Audio-Reactive Shader & Particle Studio',
    eyebrow: 'REAL-TIME GPU VISUALIZER',
    subtitle:
      'Drive Metal 3 fluid ribbons, spectrogram lattices, and chromatic lens flares from isolated stems.',
    icon: 'waves',
    primaryCta: 'Render Shader Overlay',
    metrics: [
      { label: 'Shader Bus', value: 'Sub-808 + Vocal' },
      { label: 'Particle Count', value: '2.4M GPU Points' },
      { label: 'Frame Rate', value: '60 FPS Real-Time' },
    ],
    controls: [
      {
        name: 'Shader Topology',
        options: ['Liquid Chrome Ribbon', 'Anamorphic Spectrum', 'Volumetric Laser Grid'],
      },
      {
        name: 'Drive Source',
        options: ['Sub-Bass (20–90 Hz)', 'Vocal Formants', 'Full Master RMS'],
      },
    ],
  },
  'montage-studio': {
    title: 'Auto-Edit Montage Assembler',
    eyebrow: 'EDITORIAL ASSEMBLY ENGINE',
    subtitle:
      'Automatically cut imported video plates and generated shots into rhythmically tight music video sequences.',
    icon: 'auto_fix_high',
    primaryCta: 'Assemble Beat-Synced Cut',
    metrics: [
      { label: 'Clip Pool', value: '18 Master Plates' },
      { label: 'Average Shot Len', value: '1.8s (4 Beats)' },
      { label: 'Pacing Arc', value: 'Build → Drop → Release' },
    ],
    controls: [
      {
        name: 'Editorial Pacing',
        options: ['Dynamic Drop Cuts', 'Slow Cinema Dissolves', 'Strobe Flash Cut'],
      },
      {
        name: 'Color Continuity',
        options: ['Auto-Match ACEScct', 'Preserve Native Plates'],
      },
    ],
  },
};

export function StudioEngineView({
  engineId,
}: {
  engineId: keyof typeof ENGINE_CONFIG;
}) {
  const {
    activeProject,
    timelineCues,
    setScreen,
    pushToast,
  } = useStudio();

  const meta = ENGINE_CONFIG[engineId];
  const [selectedControl0, setSelectedControl0] = useState(
    meta.controls[0].options[0]
  );
  const [selectedControl1, setSelectedControl1] = useState(
    meta.controls[1].options[0]
  );

  const handlePrimaryAction = () => {
    if (engineId === 'ai-director') {
      setScreen('copilot');
      return;
    }
    pushToast(
      `${meta.title} Applied`,
      `${selectedControl0} • ${selectedControl1} synced to ${activeProject.title}`,
      'success'
    );
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="font-label-caps text-[10px] text-secondary mb-1">
            {meta.eyebrow} • {activeProject.title}
          </div>
          <h1 className="font-headline-lg text-on-surface flex items-center gap-2.5">
            <span className="material-symbols-outlined text-primary text-[26px]">
              {meta.icon}
            </span>
            <span>{meta.title}</span>
          </h1>
          <p className="font-body-sm text-on-surface-variant mt-1 max-w-2xl">
            {meta.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setScreen('copilot')}
            className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/25 text-on-surface text-[13px] font-medium cursor-pointer"
          >
            AI Copilot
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
            className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20"
          >
            <div className="font-label-caps text-[10px] text-on-surface-variant">
              {m.label}
            </div>
            <div className="font-headline-md text-primary mt-1 tabular-nums">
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
              <span className="text-tertiary">
                ACTIVE CONFIG: {selectedControl0} • {selectedControl1}
              </span>
              <span className="text-on-surface-variant">
                {timelineCues.length} CUES SYNCHRONIZED
              </span>
            </div>
          </div>

          {/* Multi-Track Strip */}
          <div className="p-4 space-y-2.5 border-t border-outline-variant/20">
            <div className="font-label-caps text-[10px] text-on-surface-variant">
              Synchronized Tracks & Beat Cues
            </div>
            <div className="space-y-1.5 font-label-code-sm text-[11px]">
              <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between">
                <span className="text-primary">V1 MASTER PLATE</span>
                <div className="flex-1 mx-4 h-2.5 rounded bg-primary/25 overflow-hidden">
                  <div className="h-full w-4/5 bg-primary rounded" />
                </div>
                <span className="text-on-surface-variant">{activeProject.duration}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between">
                <span className="text-secondary">FX COPILOT CUES</span>
                <div className="flex-1 mx-4 flex gap-1.5">
                  {timelineCues.map((cue) => (
                    <span
                      key={cue.id}
                      className="px-2 py-0.5 rounded bg-secondary/20 text-secondary text-[10px] truncate"
                    >
                      {cue.timecode}
                    </span>
                  ))}
                </div>
                <span className="text-tertiary">LOCKED</span>
              </div>
              <div className="p-2.5 rounded-lg bg-surface-container flex items-center justify-between">
                <span className="text-tertiary">A1 AUDIO STEM</span>
                <div className="flex-1 mx-4 h-2.5 rounded bg-tertiary/20 overflow-hidden">
                  <div className="h-full w-full bg-tertiary/75 rounded" />
                </div>
                <span className="text-on-surface-variant">{activeProject.bpm} BPM</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Parameter Controls */}
        <aside className="xl:col-span-4 rounded-2xl bg-surface-container-low border border-outline-variant/25 p-5 space-y-5">
          <h2 className="font-headline-sm text-on-surface border-b border-outline-variant/20 pb-3">
            Engine Parameters
          </h2>

          <div className="space-y-2">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              {meta.controls[0].name}
            </label>
            <div className="space-y-1.5">
              {meta.controls[0].options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedControl0(opt)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-[12.5px] font-medium cursor-pointer transition-colors ${
                    selectedControl0 === opt
                      ? 'bg-primary/15 border-primary/45 text-primary'
                      : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              {meta.controls[1].name}
            </label>
            <div className="space-y-1.5">
              {meta.controls[1].options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSelectedControl1(opt)}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-[12.5px] font-medium cursor-pointer transition-colors ${
                    selectedControl1 === opt
                      ? 'bg-secondary/15 border-secondary/45 text-secondary'
                      : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
