import { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import type { ScreenId } from '../types/studio';

const QUICK_WORKFLOWS: {
  title: string;
  subtitle: string;
  icon: string;
  tag: string;
  target: ScreenId;
  tone: string;
}[] = [
  {
    title: 'Beat-Locked Music Video',
    subtitle: 'Full stem-to-scene timeline',
    icon: 'movie_creation',
    tag: 'Veo-4',
    target: 'new-project',
    tone: 'text-primary',
  },
  {
    title: 'AI Scene Director',
    subtitle: 'Natural language camera rigs',
    icon: 'auto_awesome',
    tag: 'Gemini 4',
    target: 'copilot',
    tone: 'text-secondary',
  },
  {
    title: 'Acoustic Stem Analyzer',
    subtitle: 'BPM, LUFS & transient lock',
    icon: 'graphic_eq',
    tag: '96 kHz',
    target: 'music-analyzer',
    tone: 'text-tertiary',
  },
  {
    title: 'Lyric Kinetic Stage',
    subtitle: 'Beat-timed 3D typography',
    icon: 'lyrics',
    tag: 'SMPTE',
    target: 'lyrics-studio',
    tone: 'text-primary',
  },
  {
    title: 'Auto-Edit Montage',
    subtitle: 'Multi-plate cut assembly',
    icon: 'auto_fix_high',
    tag: 'Metal 3',
    target: 'montage-studio',
    tone: 'text-secondary',
  },
  {
    title: 'FX & Beat Matrix',
    subtitle: 'Beat-locked shaders & dolly curves',
    icon: 'equalizer',
    tag: 'Beat Lock',
    target: 'fx-beats',
    tone: 'text-tertiary',
  },
];

export function DashboardView() {
  const {
    projects,
    setActiveProjectId,
    setScreen,
    renderJobs,
    toggleRenderJobPause,
    enqueueRenderJob,
    activeProject,
    neuralCredits,
    pushToast,
    setRenderModalOpen,
  } = useStudio();

  const [audioPlaying, setAudioPlaying] = useState(false);

  const nonArchivedProjects = projects.filter((p) => p.status !== 'Archived');
  const recentCards = [
    {
      project: nonArchivedProjects[0] || projects[0],
      image: STUDIO_IMAGES.dashNeonHorizon,
    },
    {
      project:
        nonArchivedProjects.find((p) => p.id === 'proj-subterfuge-teaser') ||
        nonArchivedProjects[1] ||
        projects[1],
      image: STUDIO_IMAGES.dashSubterfuge,
    },
    {
      project:
        nonArchivedProjects.find((p) => p.id === 'proj-midnight-mirage') ||
        nonArchivedProjects[2] ||
        projects[2],
      image: STUDIO_IMAGES.dashEchoesVoid,
    },
  ];

  const activeRenderCount = renderJobs.filter((j) => j.status === 'Rendering').length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-7">
      {/* Command Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="font-label-caps text-[10px] text-primary mb-1">
            Studio Command Console • {activeProject.guid}
          </div>
          <h1 className="font-headline-lg text-on-surface">
            Welcome back, Elena Rostova
          </h1>
          <p className="font-body-sm text-on-surface-variant mt-0.5">
            Metal 3 neural node synchronized — {nonArchivedProjects.length} active productions ready for 4K HDR mastering.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setScreen('copilot')}
            className="px-4 py-2.5 rounded-xl bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/30 text-on-surface font-body-medium text-[13px] flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-secondary text-[18px]">
              auto_awesome
            </span>
            <span>Open AI Copilot</span>
          </button>
          <button
            type="button"
            onClick={() => setScreen('new-project')}
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-headline-sm text-[13px] flex items-center gap-2 shadow-[0_0_20px_rgba(171,199,255,0.25)] cursor-pointer transition-all whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* 4 Telemetry KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              Active Productions
            </span>
            <span className="material-symbols-outlined text-primary text-[20px]">
              folder_special
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-on-surface">
              {nonArchivedProjects.length}
            </span>
            <span className="font-label-code-sm text-[11px] text-tertiary">
              +2 This Week
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              Render Queue
            </span>
            <span className="material-symbols-outlined text-secondary text-[20px]">
              memory
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-on-surface">
              {activeRenderCount} Active
            </span>
            <span className="font-label-code-sm text-[11px] text-secondary">
              18.4 FPS Peak
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              Beat Transient Lock
            </span>
            <span className="material-symbols-outlined text-tertiary text-[20px]">
              graphic_eq
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-tertiary">
              99.4%
            </span>
            <span className="font-label-code-sm text-[11px] text-on-surface-variant">
              ±2.1 ms Drift
            </span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="font-label-caps text-[10px] text-on-surface-variant">
              Neural Compute Credits
            </span>
            <span className="material-symbols-outlined text-primary text-[20px]">
              bolt
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-primary">
              {neuralCredits.toLocaleString()}
            </span>
            <span className="font-label-code-sm text-[11px] text-on-surface-variant">
              Tier: Studio Pro
            </span>
          </div>
        </div>
      </section>

      {/* Quick Neural Workflows */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-md text-on-surface">Quick Neural Workflows</h2>
          <button
            type="button"
            onClick={() => setScreen('library')}
            className="font-label-code-sm text-[11.5px] text-primary hover:underline cursor-pointer"
          >
            View All Templates →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {QUICK_WORKFLOWS.map((wf) => (
            <button
              key={wf.title}
              type="button"
              onClick={() => setScreen(wf.target)}
              className="group p-4 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/20 hover:border-primary/40 text-left transition-all cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className={`material-symbols-outlined text-[22px] ${wf.tone}`}>
                  {wf.icon}
                </span>
                <span className="px-2 py-0.5 rounded bg-surface-container-highest font-label-code-sm text-[10px] text-on-surface-variant">
                  {wf.tag}
                </span>
              </div>
              <div>
                <div className="font-headline-sm text-[13.5px] text-on-surface group-hover:text-primary transition-colors">
                  {wf.title}
                </div>
                <div className="font-body-sm text-on-surface-variant mt-0.5">
                  {wf.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Studio Master Projects */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline-md text-on-surface">
            Recent Studio Master Projects
          </h2>
          <button
            type="button"
            onClick={() => setScreen('library')}
            className="font-label-code-sm text-[11.5px] text-primary hover:underline cursor-pointer"
          >
            Open Project Library ({projects.length}) →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {recentCards.map(({ project, image }) => (
            <article
              key={project.id}
              className="group rounded-xl bg-surface-container-low border border-outline-variant/20 hover:border-primary/40 overflow-hidden transition-all flex flex-col"
            >
              <div
                onClick={() => {
                  setActiveProjectId(project.id);
                  setScreen('copilot');
                }}
                className="aspect-video relative overflow-hidden cursor-pointer"
              >
                <StudioImage
                  src={image}
                  alt={project.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  fallbackLabel={project.title}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-surface-container-lowest/90 via-transparent to-transparent" />
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-surface-container-lowest/85 backdrop-blur-md font-label-code-sm text-[10px] text-primary border border-primary/30">
                    {project.formatTag}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-surface-container-lowest/85 backdrop-blur-md font-label-code-sm text-[10px] text-on-surface">
                    {project.aspectRatio}
                  </span>
                </div>
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between font-label-code-sm text-[11px] text-on-surface">
                  <span>{project.bpm} BPM</span>
                  <span>{project.duration}</span>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline-sm text-on-surface truncate">
                      {project.title}
                    </h3>
                    <span className="font-label-code-sm text-[10.5px] text-tertiary shrink-0">
                      {project.status}
                    </span>
                  </div>
                  <p className="font-label-code-sm text-[11px] text-on-surface-variant mt-1 truncate">
                    {project.audioTrack}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-outline-variant/15 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProjectId(project.id);
                      setScreen('timeline');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-medium cursor-pointer transition-colors"
                  >
                    Open Timeline
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveProjectId(project.id);
                      setScreen('copilot');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[12px] font-medium cursor-pointer transition-colors"
                  >
                    AI Copilot
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom Split: Acoustic Master Feed + Render Pipeline Queue */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Acoustic Master Feed */}
        <div className="xl:col-span-5 rounded-xl bg-surface-container-low border border-outline-variant/20 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-label-caps text-[10px] text-tertiary">
                Active Acoustic Master Feed
              </div>
              <h3 className="font-headline-sm text-on-surface mt-0.5 truncate">
                {activeProject.audioTrack}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setAudioPlaying((p) => !p)}
              className="w-10 h-10 rounded-full bg-primary text-on-primary hover:bg-primary-container flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label={audioPlaying ? 'Pause master feed' : 'Play master feed'}
            >
              <span className="material-symbols-outlined text-[22px]">
                {audioPlaying ? 'pause' : 'play_arrow'}
              </span>
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20">
            <div className="flex items-end gap-1 h-16">
              {[
                30, 52, 74, 86, 48, 66, 94, 78, 56, 40, 84, 92, 62, 50, 72, 88, 96, 60,
                44, 78, 86, 54, 68, 90, 72, 46, 64, 82, 58, 36,
              ].map((h, idx) => (
                <div
                  key={idx}
                  className={`flex-1 rounded-sm transition-all ${
                    audioPlaying && idx % 3 === 0
                      ? 'bg-tertiary'
                      : idx < 18
                        ? 'bg-primary'
                        : 'bg-surface-container-highest'
                  }`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 font-label-code-sm text-[11px] text-on-surface-variant">
            <span>{activeProject.bpm} BPM • 24-bit / 96 kHz</span>
            <span className="text-tertiary">-11.4 LUFS Integrated</span>
            <button
              type="button"
              onClick={() => setScreen('music-analyzer')}
              className="text-primary hover:underline cursor-pointer"
            >
              Inspect Stems →
            </button>
          </div>
        </div>

        {/* Render Pipeline Queue */}
        <div className="xl:col-span-7 rounded-xl bg-surface-container-low border border-outline-variant/20 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="font-label-caps text-[10px] text-secondary">
                Render Pipeline Queue
              </div>
              <h3 className="font-headline-sm text-on-surface mt-0.5">
                Metal 3 Distributed Node Jobs
              </h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setRenderModalOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 text-[12px] font-medium text-primary cursor-pointer transition-colors"
              >
                Live Monitor
              </button>
              <button
                type="button"
                onClick={() =>
                  enqueueRenderJob(
                    activeProject.title,
                    'Master Timeline Pass',
                    'ProRes 4444 XQ • 4K'
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/25 text-[12px] font-medium text-primary cursor-pointer transition-colors"
              >
                + Queue Active Reel
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {renderJobs.map((job) => (
              <div
                key={job.id}
                className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-on-surface truncate">
                      {job.projectTitle}{' '}
                      <span className="text-on-surface-variant font-normal">
                        — {job.sequence}
                      </span>
                    </div>
                    <div className="font-label-code-sm text-[10.5px] text-on-surface-variant">
                      {job.codec} • {job.fpsSpeed}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold ${
                        job.status === 'Completed'
                          ? 'bg-tertiary/15 text-tertiary'
                          : job.status === 'Paused'
                            ? 'bg-error/15 text-error'
                            : 'bg-primary/15 text-primary'
                      }`}
                    >
                      {job.status} • {job.eta}
                    </span>

                    {job.status === 'Completed' ? (
                      <button
                        type="button"
                        onClick={() =>
                          pushToast(
                            'Master File Ready',
                            `${job.projectTitle} (${job.codec}) saved to ~/Movies/Alexura`,
                            'success'
                          )
                        }
                        className="p-1.5 rounded-lg bg-tertiary/15 text-tertiary hover:bg-tertiary/25 cursor-pointer"
                        title="Save master output"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          download
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleRenderJobPause(job.id)}
                        className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface cursor-pointer"
                        title={job.status === 'Paused' ? 'Resume render' : 'Pause render'}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {job.status === 'Paused' ? 'play_arrow' : 'pause'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      job.status === 'Completed'
                        ? 'bg-tertiary'
                        : job.status === 'Paused'
                          ? 'bg-outline'
                          : 'bg-gradient-to-r from-primary to-secondary'
                    }`}
                    style={{ width: `${job.progress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
