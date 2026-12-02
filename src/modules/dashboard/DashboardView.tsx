import { useEffect, useRef, useState } from 'react';
import { StudioImage } from '../../components/StudioImage';
import { Button } from '../../components/buttons/Button';
import { StatCard } from '../../components/cards/StatCard';
import { EmptyState } from '../../components/feedback/EmptyState';
import { PageHeader } from '../../components/layout/PageHeader';
import { STUDIO_IMAGES } from '../../data/studioMockData';
import { useStudio } from '../../hooks/useStudio';
import { formatMessage } from '../../i18n/translations';
import type { ScreenId } from '../../types/studio';
import { cn } from '../../utils/cn';
import {
  formatDecimal,
  formatNumber,
  formatPercent,
  formatStorageUsagePercent,
} from '../../utils/format';

export function DashboardView() {
  const {
    currentUser,
    workspace,
    aiUsage,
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
    language,
    t,
  } = useStudio();

  const [audioPlaying, setAudioPlaying] = useState(false);
  const [feedStep, setFeedStep] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!audioPlaying) return;
    const intervalMs = Math.max(180, Math.round(60000 / Math.max(60, activeProject.bpm || 128) / 2));
    const timer = window.setInterval(() => {
      setFeedStep((s) => (s + 1) % 30);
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
        osc.frequency.setValueAtTime(110 + ((feedStep % 4) * 55), ctx.currentTime);
        gain.gain.setValueAtTime(0.015, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.09);
      } catch {
        // Ignore Web Audio restrictions in headless/test environments
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [audioPlaying, activeProject.bpm, feedStep]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const nonArchivedProjects = projects.filter((p) => p.status !== 'Archived');
  const storagePct = formatStorageUsagePercent(
    workspace.storageLimitGb,
    workspace.storageUsedGb
  );
  const thumbnailMap: Record<string, string> = {
    'proj-neon-horizon': STUDIO_IMAGES.dashNeonHorizon,
    'proj-subterfuge-teaser': STUDIO_IMAGES.dashSubterfuge,
    'proj-midnight-mirage': STUDIO_IMAGES.dashEchoesVoid,
  };
  const recentCards = nonArchivedProjects.slice(0, 3).map((project) => ({
    project,
    image: thumbnailMap[project.id] || project.thumbnail || STUDIO_IMAGES.dashNeonHorizon,
  }));

  const activeRenderCount = renderJobs.filter((j) => j.status === 'Rendering').length;

  const quickWorkflows: {
    title: string;
    subtitle: string;
    icon: string;
    tag: string;
    target: ScreenId;
    tone: string;
  }[] = [
    {
      title: t.dashboard.workflowCards.musicAnalyzerTitle,
      subtitle: t.dashboard.workflowCards.musicAnalyzerDesc,
      icon: 'graphic_eq',
      tag: '96 kHz',
      target: 'music-analyzer',
      tone: 'text-tertiary',
    },
    {
      title: t.dashboard.workflowCards.aiDirectorTitle,
      subtitle: t.dashboard.workflowCards.aiDirectorDesc,
      icon: 'auto_awesome',
      tag: 'Gemini 4',
      target: 'copilot',
      tone: 'text-secondary',
    },
    {
      title: t.dashboard.workflowCards.mediaIngestTitle,
      subtitle: t.dashboard.workflowCards.mediaIngestDesc,
      icon: 'perm_media',
      tag: '250 MB',
      target: 'media',
      tone: 'text-primary',
    },
    {
      title: t.dashboard.workflowCards.exportMasterTitle,
      subtitle: t.dashboard.workflowCards.exportMasterDesc,
      icon: 'movie_edit',
      tag: 'ProRes',
      target: 'export-studio',
      tone: 'text-primary',
    },
    {
      title: t.nav['lyrics-studio'],
      subtitle: t.engines.catalog['lyrics-studio'].subtitle,
      icon: 'lyrics',
      tag: 'SRT/LRC',
      target: 'lyrics-studio',
      tone: 'text-secondary',
    },
    {
      title: t.nav['fx-beats'],
      subtitle: t.engines.catalog['fx-beats'].subtitle,
      icon: 'equalizer',
      tag: `${activeProject.bpm} BPM`,
      target: 'fx-beats',
      tone: 'text-tertiary',
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-7">
      <PageHeader
        eyebrow={`${t.dashboard.eyebrow} • ${activeProject.guid}`}
        title={`${t.dashboard.welcomePrefix}, ${currentUser.name}`}
        subtitle={t.dashboard.subtitle}
        actions={
          <>
            <Button
              variant="secondary"
              size="md"
              leftIcon="auto_awesome"
              onClick={() => setScreen('copilot')}
            >
              {t.dashboard.openCopilot}
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon="add"
              onClick={() => setScreen('new-project')}
            >
              {t.dashboard.newProject}
            </Button>
          </>
        }
      />

      {/* 4 Telemetry KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label={t.dashboard.kpiProjects}
          value={formatNumber(nonArchivedProjects.length, language)}
          detail={formatMessage(t.dashboard.kpiProjectsDetail, {
            total: formatNumber(projects.length, language),
          })}
          icon="folder_special"
          accent="primary"
        />
        <StatCard
          label={t.dashboard.kpiRenderQueue}
          value={formatNumber(activeRenderCount, language)}
          detail={formatMessage(t.dashboard.kpiRenderQueueDetail, {
            active: formatNumber(activeRenderCount, language),
            total: formatNumber(renderJobs.length, language),
          })}
          icon="memory"
          accent="secondary"
        />
        <StatCard
          label={t.dashboard.kpiStorage}
          value={`${formatDecimal(workspace.storageUsedGb, language, 1)} GB`}
          detail={`${formatMessage(t.dashboard.kpiStorageDetail, {
            used: formatDecimal(workspace.storageUsedGb, language, 1),
            limit: formatNumber(workspace.storageLimitGb, language),
          })} (${formatPercent(storagePct, language)})`}
          icon="hard_drive"
          accent="tertiary"
          progressPercent={storagePct}
        />
        <StatCard
          label={t.dashboard.kpiCredits}
          value={formatNumber(neuralCredits, language)}
          detail={formatMessage(t.dashboard.kpiCreditsDetail, {
            used: formatNumber(aiUsage.creditsUsedMonthly, language),
          })}
          icon="bolt"
          accent="primary"
        />
      </section>

      {/* Quick Neural Workflows */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline-md text-on-surface">{t.dashboard.quickWorkflows}</h2>
          <button
            type="button"
            onClick={() => setScreen('library')}
            className="font-label-code-sm text-[11.5px] text-primary hover:underline cursor-pointer shrink-0"
          >
            {t.dashboard.viewAllTemplates}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {quickWorkflows.map((wf) => (
            <button
              key={wf.target}
              type="button"
              onClick={() => setScreen(wf.target)}
              className="group p-4 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/20 hover:border-primary/40 text-left transition-all cursor-pointer flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn('material-symbols-outlined text-[22px] shrink-0', wf.tone)} aria-hidden="true">
                  {wf.icon}
                </span>
                <span className="px-2 py-0.5 rounded bg-surface-container-highest font-label-code-sm text-[10px] text-on-surface-variant shrink-0">
                  {wf.tag}
                </span>
              </div>
              <div className="min-w-0">
                <div className="font-headline-sm text-[13.5px] text-on-surface group-hover:text-primary transition-colors truncate">
                  {wf.title}
                </div>
                <div className="font-body-sm text-on-surface-variant mt-0.5 line-clamp-2">
                  {wf.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Studio Master Projects */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline-md text-on-surface">
            {t.dashboard.recentProjects}
          </h2>
          <button
            type="button"
            onClick={() => setScreen('library')}
            className="font-label-code-sm text-[11.5px] text-primary hover:underline cursor-pointer shrink-0"
          >
            {t.dashboard.openLibrary} ({formatNumber(projects.length, language)}) →
          </button>
        </div>

        {recentCards.length === 0 ? (
          <EmptyState
            icon="movie_edit"
            title={t.library.emptyTitle}
            description={t.library.emptyBody}
            actionLabel={t.dashboard.newProject}
            onAction={() => setScreen('new-project')}
          />
        ) : (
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
                <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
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
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-headline-sm text-on-surface truncate">
                      {project.title}
                    </h3>
                    <span className="font-label-code-sm text-[10.5px] text-tertiary shrink-0">
                      {t.common.statusLabels[project.status]}
                    </span>
                  </div>
                  <p className="font-label-code-sm text-[11px] text-on-surface-variant mt-1 truncate">
                    {project.audioTrack}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2 font-label-code-sm text-[10px] text-on-surface-variant">
                    <span className="px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant/20 truncate max-w-[140px]">
                      {t.library.songLangShort}:{' '}
                      {t.creativeLanguages[project.song_language as keyof typeof t.creativeLanguages] ||
                        project.song_language}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant/20 truncate max-w-[140px]">
                      {t.library.subLangShort}:{' '}
                      {t.creativeLanguages[
                        project.output_subtitle_language as keyof typeof t.creativeLanguages
                      ] || project.output_subtitle_language}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between pt-2 border-t border-outline-variant/15 gap-2">
                  <Button
                    variant="secondary"
                    size="xs"
                    onClick={() => {
                      setActiveProjectId(project.id);
                      setScreen('timeline');
                    }}
                  >
                    {t.dashboard.openTimeline}
                  </Button>
                  <Button
                    variant="softPrimary"
                    size="xs"
                    onClick={() => {
                      setActiveProjectId(project.id);
                      setScreen('copilot');
                    }}
                  >
                    {t.nav.copilot}
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
        )}
      </section>

      {/* Bottom Split: Acoustic Master Feed + Render Pipeline Queue */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 rounded-xl bg-surface-container-low border border-outline-variant/20 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-label-caps text-[10px] text-tertiary">
                {t.dashboard.acousticFeed}
              </div>
              <h3 className="font-headline-sm text-on-surface mt-0.5 truncate">
                {activeProject.audioTrack}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setAudioPlaying((p) => !p)}
              className="w-10 h-10 rounded-full bg-primary text-on-primary hover:bg-primary-container flex items-center justify-center cursor-pointer transition-colors shrink-0"
              aria-label={audioPlaying ? t.timeline.pauseBtn : t.timeline.playBtn}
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
              ].map((h, idx) => {
                const animatedH = audioPlaying
                  ? Math.max(18, Math.min(98, h + (((idx + feedStep) % 5) - 2) * 9))
                  : h;
                return (
                <div
                  key={idx}
                  className={cn(
                    'flex-1 rounded-sm transition-all duration-150',
                    audioPlaying && idx === feedStep
                      ? 'bg-tertiary'
                      : audioPlaying && idx < feedStep
                        ? 'bg-primary'
                        : !audioPlaying && idx < 18
                          ? 'bg-primary'
                          : 'bg-surface-container-highest'
                  )}
                  style={{ height: `${animatedH}%` }}
                />
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 font-label-code-sm text-[11px] text-on-surface-variant">
            <span>{formatNumber(activeProject.bpm, language)} BPM • 24-bit / 96 kHz</span>
            <span className="text-tertiary">-11.4 LUFS</span>
            <button
              type="button"
              onClick={() => setScreen('music-analyzer')}
              className="text-primary hover:underline cursor-pointer"
            >
              {t.nav['music-analyzer']} →
            </button>
          </div>
        </div>

        <div className="xl:col-span-7 rounded-xl bg-surface-container-low border border-outline-variant/20 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-label-caps text-[10px] text-secondary">
                {t.dashboard.renderPipeline}
              </div>
              <h3 className="font-headline-sm text-on-surface mt-0.5">
                Metal 3 • {t.dashboard.kpiRenderQueue}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button variant="softPrimary" size="xs" onClick={() => setRenderModalOpen(true)}>
                {t.dashboard.liveMonitor}
              </Button>
              <Button
                variant="secondary"
                size="xs"
                onClick={() =>
                  enqueueRenderJob(
                    activeProject.title,
                    t.dashboard.renderPipeline,
                    'ProRes 4444 XQ • 4K'
                  )
                }
              >
                {t.dashboard.queueActiveReel}
              </Button>
            </div>
          </div>

          {renderJobs.length === 0 ? (
            <div className="p-6 text-center font-body-sm text-on-surface-variant">
              {t.dashboard.noRenderJobs}
            </div>
          ) : (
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
                        className={cn(
                          'px-2 py-0.5 rounded font-label-code-sm text-[10px] font-semibold',
                          job.status === 'Completed'
                            ? 'bg-tertiary/15 text-tertiary'
                            : job.status === 'Paused'
                              ? 'bg-error/15 text-error'
                              : 'bg-primary/15 text-primary'
                        )}
                      >
                        {t.common.renderStatuses[job.status]} • {job.eta}
                      </span>

                      {job.status === 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => {
                            try {
                              const manifest = JSON.stringify(
                                {
                                  id: job.id,
                                  projectTitle: job.projectTitle,
                                  sequence: job.sequence,
                                  codec: job.codec,
                                  fpsSpeed: job.fpsSpeed,
                                  status: job.status,
                                  exportedAt: new Date().toISOString(),
                                },
                                null,
                                2
                              );
                              const blob = new Blob([manifest], { type: 'application/json' });
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = `${job.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-render-manifest.json`;
                              document.body.appendChild(a);
                              a.click();
                              a.remove();
                              URL.revokeObjectURL(url);
                            } catch {
                              // ignore in non-DOM test environments
                            }
                            pushToast(
                              t.renderModal.saveToastTitle,
                              `${job.projectTitle} (${job.codec})`,
                              'success'
                            );
                          }}
                          className="p-1.5 rounded-lg bg-tertiary/15 text-tertiary hover:bg-tertiary/25 cursor-pointer"
                          aria-label={t.common.exportAction}
                        >
                          <span className="material-symbols-outlined text-[16px]">download</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleRenderJobPause(job.id)}
                          className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface cursor-pointer"
                          aria-label={
                            job.status === 'Paused'
                              ? t.renderExport.resumeBtn
                              : t.renderExport.pauseBtn
                          }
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
                      className={cn(
                        'h-full rounded-full transition-all',
                        job.status === 'Completed'
                          ? 'bg-tertiary'
                          : job.status === 'Paused'
                            ? 'bg-outline'
                            : 'bg-gradient-to-r from-primary to-secondary'
                      )}
                      style={{ width: `${job.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
