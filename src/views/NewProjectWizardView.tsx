import React, { useState } from 'react';
import { useStudio } from '../context/StudioContext';
import type { StudioProject } from '../types/studio';

const PARADIGMS: {
  id: StudioProject['paradigm'];
  title: string;
  desc: string;
  icon: string;
}[] = [
  {
    id: 'Music Video',
    title: 'Music Video',
    desc: 'Beat-locked narrative & performance reels synced to stem transients',
    icon: 'music_video',
  },
  {
    id: 'Narrative Short',
    title: 'Narrative Short',
    desc: 'Scene-by-scene continuity with anamorphic camera & character lock',
    icon: 'theaters',
  },
  {
    id: 'Audio Visualizer',
    title: 'Audio Visualizer',
    desc: 'Reactive 3D shaders driven directly by sub-bass & vocal envelopes',
    icon: 'waves',
  },
  {
    id: 'Live Concert Visuals',
    title: 'Live Concert Visuals',
    desc: 'Ultra-wide LED stage loops calibrated to FOH timecode',
    icon: 'stadium',
  },
];

const ASPECT_RATIOS = [
  { ratio: '2.39:1', label: 'Anamorphic Scope', dims: '3840 × 1606' },
  { ratio: '16:9', label: '4K UHD Widescreen', dims: '3840 × 2160' },
  { ratio: '9:16', label: 'Social Vertical', dims: '2160 × 3840' },
  { ratio: '1:1', label: 'Album Canvas', dims: '2160 × 2160' },
  { ratio: '4:3', label: 'Academy Classic', dims: '2880 × 2160' },
  { ratio: '21:9', label: 'LED Stage Wide', dims: '5120 × 2160' },
];

const PRESET_STEMS = [
  { name: 'Cyberpunk_Overture_Master.wav', bpm: 128, duration: '03:48' },
  { name: 'Neon_Horizon_Master_24bit.wav', bpm: 124, duration: '04:02' },
  { name: 'Subterfuge_Club_Cut.wav', bpm: 140, duration: '02:56' },
];

function slugify(val: string) {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled-master';
}

export function NewProjectWizardView() {
  const { createProject, setScreen, pushToast } = useStudio();

  const [title, setTitle] = useState('Chromatica Nocturne');
  const [customSlug, setCustomSlug] = useState('');
  const [language, setLanguage] = useState('English (US)');
  const [seed, setSeed] = useState(84920411);
  const [selectedStem, setSelectedStem] = useState(PRESET_STEMS[0]);
  const [paradigm, setParadigm] = useState<StudioProject['paradigm']>('Music Video');
  const [aspectRatio, setAspectRatio] = useState('2.39:1');
  const [resolution, setResolution] = useState('4K HDR (3840 × 1606)');
  const [fps, setFps] = useState('23.976 FPS');

  const computedSlug = customSlug || slugify(title);

  const handleAudioFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedStem({
      name: file.name,
      bpm: 126,
      duration: '03:34',
    });
    pushToast(
      'Audio Stem Mounted',
      `${file.name} analyzed (126 BPM • 24-bit WAV)`,
      'success'
    );
  };

  const handleInitialize = (e: React.FormEvent) => {
    e.preventDefault();
    createProject({
      title,
      slug: computedSlug,
      language,
      seed,
      audioTrack: selectedStem.name,
      bpm: selectedStem.bpm,
      duration: selectedStem.duration,
      paradigm,
      aspectRatio,
      resolution,
      fps,
    });
    setScreen('copilot');
  };

  return (
    <form
      onSubmit={handleInitialize}
      className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="font-label-caps text-[10px] text-primary mb-1">
            Project Initialization Wizard
          </div>
          <h1 className="font-headline-lg text-on-surface">
            Configure New Master Production
          </h1>
          <p className="font-label-code-sm text-[11.5px] text-tertiary mt-1">
            alexura://studio/projects/{computedSlug}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setScreen('library')}
          className="px-4 py-2 rounded-xl bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-on-surface-variant hover:text-on-surface text-[13px] cursor-pointer self-start sm:self-auto"
        >
          Cancel to Library
        </button>
      </div>

      {/* Section 1: Identity & Deterministic Seed */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
        <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-3">
          <span className="material-symbols-outlined text-primary text-[20px]">
            badge
          </span>
          <h2 className="font-headline-sm text-on-surface">
            1. Production Identity & Deterministic Seed
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Project Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13.5px] text-on-surface focus:outline-none focus:border-primary"
              placeholder="e.g. Neon Horizon - Director's Cut"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Workspace URI Slug
            </label>
            <input
              type="text"
              value={computedSlug}
              onChange={(e) => setCustomSlug(slugify(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-primary focus:outline-none focus:border-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Primary Lyric / Dialogue Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13.5px] text-on-surface focus:outline-none focus:border-primary"
            >
              <option>English (US)</option>
              <option>Japanese</option>
              <option>Korean</option>
              <option>Spanish</option>
              <option>Instrumental / Visual Only</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Generative Camera & Diffusion Seed
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value))}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 font-label-code-sm text-[13px] text-on-surface focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setSeed(Math.floor(10000000 + Math.random() * 89999999))}
                className="px-3.5 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/30 text-primary text-[12.5px] font-medium flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[17px]">casino</span>
                <span>Reroll</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Acoustic Master Stem */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/20 pb-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-tertiary text-[20px]">
              graphic_eq
            </span>
            <h2 className="font-headline-sm text-on-surface">
              2. Acoustic Master Stem & Beat Grid
            </h2>
          </div>

          <label className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/30 text-[12px] font-medium text-primary cursor-pointer flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px]">upload_file</span>
            <span>Mount Local WAV / FLAC</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleAudioFileUpload}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {PRESET_STEMS.map((stem) => (
            <button
              key={stem.name}
              type="button"
              onClick={() => setSelectedStem(stem)}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                selectedStem.name === stem.name
                  ? 'bg-tertiary/10 border-tertiary/45 text-on-surface'
                  : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <div className="font-label-code-sm text-[12px] font-semibold truncate">
                {stem.name}
              </div>
              <div className="font-label-code-sm text-[10.5px] text-tertiary mt-1">
                {stem.bpm} BPM • {stem.duration} • 96kHz
              </div>
            </button>
          ))}
        </div>

        <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-end gap-1 h-10 flex-1">
            {[
              28, 56, 82, 64, 92, 74, 48, 84, 95, 68, 52, 78, 88, 60, 44, 72, 90, 66,
              54, 80, 94, 62, 48, 76,
            ].map((val, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm bg-gradient-to-t from-primary to-tertiary"
                style={{ height: `${val}%` }}
              />
            ))}
          </div>
          <div className="font-label-code-sm text-[11px] text-on-surface-variant shrink-0">
            Mounted: <span className="text-primary">{selectedStem.name}</span> ({selectedStem.bpm} BPM)
          </div>
        </div>
      </section>

      {/* Section 3: Generation Paradigm */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-4">
        <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-3">
          <span className="material-symbols-outlined text-secondary text-[20px]">
            psychology
          </span>
          <h2 className="font-headline-sm text-on-surface">
            3. Directorial Generation Paradigm
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PARADIGMS.map((p) => {
            const selected = paradigm === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setParadigm(p.id)}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2.5 ${
                  selected
                    ? 'bg-secondary/15 border-secondary/50 shadow-[0_0_20px_rgba(205,189,255,0.12)]'
                    : 'bg-surface-container border-outline-variant/20 hover:bg-surface-container-high'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[24px] ${
                    selected ? 'text-secondary' : 'text-on-surface-variant'
                  }`}
                >
                  {p.icon}
                </span>
                <div>
                  <div className="font-headline-sm text-[13.5px] text-on-surface">
                    {p.title}
                  </div>
                  <p className="font-body-sm text-on-surface-variant mt-1 leading-snug">
                    {p.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Canvas Aspect Ratio, Resolution & SMPTE FPS */}
      <section className="p-5 sm:p-6 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-5">
        <div className="flex items-center gap-2 border-b border-outline-variant/20 pb-3">
          <span className="material-symbols-outlined text-primary text-[20px]">
            aspect_ratio
          </span>
          <h2 className="font-headline-sm text-on-surface">
            4. Canvas Geometry & SMPTE Delivery Frame Rate
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {ASPECT_RATIOS.map((ar) => {
            const selected = aspectRatio === ar.ratio;
            return (
              <button
                key={ar.ratio}
                type="button"
                onClick={() => {
                  setAspectRatio(ar.ratio);
                  setResolution(`4K (${ar.dims})`);
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  selected
                    ? 'bg-primary/15 border-primary/50 text-on-surface'
                    : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <div className="font-label-code-sm text-[14px] font-bold text-primary">
                  {ar.ratio}
                </div>
                <div className="text-[12px] font-medium text-on-surface mt-1">
                  {ar.label}
                </div>
                <div className="font-label-code-sm text-[10px] text-on-surface-variant mt-0.5">
                  {ar.dims}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="space-y-2">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              Master Resolution
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                '4K HDR (3840 × 1606)',
                '4K UHD (3840 × 2160)',
                '2K DCI (2048 × 1080)',
                '1080p Proxy Master',
              ].map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setResolution(res)}
                  className={`px-3 py-2 rounded-lg border font-label-code-sm text-[11.5px] cursor-pointer transition-colors ${
                    resolution === res
                      ? 'bg-primary text-on-primary border-primary font-semibold'
                      : 'bg-surface-container border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {res}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="font-label-caps text-[10px] text-on-surface-variant">
              SMPTE Timebase
            </label>
            <div className="grid grid-cols-2 gap-2">
              {['23.976 FPS', '24.000 FPS', '30.000 FPS', '60.000 FPS'].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setFps(rate)}
                  className={`px-3 py-2 rounded-lg border font-label-code-sm text-[11.5px] cursor-pointer transition-colors ${
                    fps === rate
                      ? 'bg-tertiary text-on-tertiary border-tertiary font-semibold'
                      : 'bg-surface-container border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {rate}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Launch Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-surface-container-high border border-primary/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="font-label-code-sm text-[12px] text-on-surface-variant">
          <span className="text-on-surface font-semibold">{title || 'Untitled'}</span> •{' '}
          <span className="text-primary">{paradigm}</span> • {aspectRatio} • {fps} •
          Estimated Init: <span className="text-tertiary">45 CR</span>
        </div>

        <button
          type="submit"
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[14px] flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(171,199,255,0.3)] cursor-pointer transition-all"
        >
          <span className="material-symbols-outlined text-[19px]">rocket_launch</span>
          <span>Initialize & Open AI Copilot</span>
        </button>
      </div>
    </form>
  );
}
