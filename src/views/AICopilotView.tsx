import { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { CopilotPanel } from '../components/copilot/CopilotPanel';
import { PageHeader } from '../components/layout/PageHeader';
import { STUDIO_IMAGES } from '../data/studioMockData';
import { useStudio } from '../hooks/useStudio';
import { formatMessage, formatNumber, formatTime } from '../utils/format';
import { AI_ENGINE_REGISTRY } from '../services/aiEngineContracts';
import type { CopilotMessage, ScreenId } from '../types/studio';
import { cn } from '../utils/cn';

const ENGINE_NAME_KEYS: Partial<
  Record<ScreenId, keyof ReturnType<typeof useStudio>['t']['copilot']['engineModules']>
> = {
  'music-analyzer': 'musicAnalyzer',
  'lyrics-studio': 'lyricsStudio',
  'ai-director': 'aiDirector',
  'character-studio': 'characterStudio',
  'environment-studio': 'environmentStudio',
  'motion-studio': 'motionStudio',
  'visualizer-studio': 'visualizerStudio',
  'montage-studio': 'montageStudio',
};

export function AICopilotView() {
  const {
    currentUser,
    activeProject,
    timelineCues,
    copilotMessages,
    appendCopilotMessage,
    setProposalDecision,
    pushToast,
    authToken,
    setAiUsage,
    setScreen,
    language,
    t,
    transportPlaying: isPlaying,
    setTransportPlaying: setIsPlaying,
    transportPlayheadPct: playheadPercent,
    setTransportPlayheadPct: setPlayheadPercent,
    activeTimecode: contextTimecode,
    stepTransportFrames,
    createTimelineMarkerAtPlayhead,
  } = useStudio();

  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showTarget, setShowTarget] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeTimecode =
    timelineCues.find((c) => Math.abs(c.positionPercent - playheadPercent) < 2)
      ?.timecode || contextTimecode;

  const sendPrompt = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    setErrorMsg(null);
    const userMessage: CopilotMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: formatTime(new Date(), language),
    };
    appendCopilotMessage(userMessage);
    setSending(true);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: clean,
          projectTitle: activeProject.title,
          playheadTimecode: activeTimecode,
          bpm: activeProject.bpm,
          colorSpace: activeProject.colorSpace,
          history: copilotMessages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t.copilot.errorTitle);
      }
      if (data.aiUsage) {
        setAiUsage(data.aiUsage);
      }

      const aiMessage: CopilotMessage = {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        text: data.reply,
        timestamp: formatTime(new Date(), language),
        proposal: data.proposal || null,
        proposalState: data.proposal ? 'pending' : undefined,
      };
      appendCopilotMessage(aiMessage);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t.copilot.errorTitle;
      setErrorMsg(msg);
      pushToast(t.copilot.errorTitle, msg, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      <PageHeader
        eyebrow={`${t.copilot.eyebrow} • ${activeProject.title}`}
        eyebrowTone="secondary"
        title={t.copilot.title}
        actions={
          <>
            <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/25 font-label-code-sm text-[11px] text-tertiary">
              {formatMessage(t.copilot.bpmBeatLock, {
                bpm: formatNumber(activeProject.bpm, language),
              })}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/25 font-label-code-sm text-[11px] text-primary">
              {activeProject.colorSpace}
            </span>
          </>
        }
      />

      {/* Typed Engine Service Architecture Strip */}
      <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
        <span className="font-label-caps text-[10px] text-on-surface-variant">
          {t.copilot.serviceStatusTitle}:
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {AI_ENGINE_REGISTRY.slice(0, 5).map((eng) => {
            const nameKey = ENGINE_NAME_KEYS[eng.id];
            const engLabel = nameKey ? t.copilot.engineModules[nameKey] : t.nav[eng.id] || eng.name;
            return (
              <button
                key={eng.id}
                type="button"
                onClick={() => setScreen(eng.id)}
                title={`${eng.capabilitySummary} (${eng.providerLabel})`}
                className={cn(
                  'px-2 py-1 rounded-md font-label-code-sm text-[10px] border cursor-pointer transition-colors',
                  eng.status === 'live'
                    ? 'bg-tertiary/15 border-tertiary/40 text-tertiary'
                    : 'bg-surface-container border-outline-variant/25 text-on-surface-variant hover:text-on-surface'
                )}
              >
                {engLabel}: {eng.status === 'live' ? t.copilot.liveBadge : t.copilot.contractBadge}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Console */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <section className={cn(isFullscreen ? 'xl:col-span-12' : 'xl:col-span-7', 'space-y-4')}>
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden shadow-[0_20px_56px_rgba(0,0,0,0.65)]">
            <div className="px-4 py-2.5 bg-surface-container border-b border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-label-code-sm text-[11px]">
                <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                <span className="text-on-surface font-semibold">{t.copilot.previewHeader}</span>
                <span className="text-on-surface-variant">({activeProject.aspectRatio})</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-label-code-sm text-[10.5px] cursor-pointer transition-colors',
                    showGrid
                      ? 'bg-primary/20 text-primary'
                      : 'bg-surface-container-high text-on-surface-variant'
                  )}
                >
                  {t.copilot.ruleOfThirds}
                </button>
                <button
                  type="button"
                  onClick={() => setShowTarget((v) => !v)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg font-label-code-sm text-[10.5px] cursor-pointer transition-colors',
                    showTarget
                      ? 'bg-secondary/20 text-secondary'
                      : 'bg-surface-container-high text-on-surface-variant'
                  )}
                >
                  {t.copilot.dollyTarget}
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen((v) => !v)}
                  className="p-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
                  title={t.copilot.toggleFullscreenAria}
                  aria-label={t.copilot.toggleFullscreenAria}
                >
                  <span className="material-symbols-outlined text-[17px]">
                    {isFullscreen ? 'close_fullscreen' : 'open_in_full'}
                  </span>
                </button>
              </div>
            </div>

            <div className="aspect-video relative bg-surface-container-lowest overflow-hidden">
              <StudioImage
                src={STUDIO_IMAGES.copilotViewport}
                alt={t.copilot.previewHeader}
                className="w-full h-full object-cover"
                fallbackLabel={t.copilot.previewHeader}
              />

              {showGrid && (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="border border-on-surface/10" />
                  ))}
                </div>
              )}

              {showTarget && (
                <div className="pointer-events-none absolute left-[46%] top-[44%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
                  <div className="w-16 h-16 rounded-full border-2 border-primary/80 shadow-[0_0_18px_rgba(171,199,255,0.45)] flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-tertiary" />
                  </div>
                  <span className="px-2 py-0.5 rounded bg-surface-container-lowest/85 backdrop-blur-md font-label-code-sm text-[10px] text-primary border border-primary/30">
                    {t.copilot.dollyFocusBadge}
                  </span>
                </div>
              )}

              <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[12px] text-primary tabular-nums">
                {activeTimecode}
              </div>
            </div>

            <div className="p-4 space-y-3 bg-surface-container-low">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepTransportFrames(-1)}
                    className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer"
                    title={t.timeline.stepBackFrameTitle}
                    aria-label={t.copilot.stepBack}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      skip_previous
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="w-10 h-10 rounded-full bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center cursor-pointer transition-colors"
                    title={isPlaying ? t.copilot.pausePreview : t.copilot.playPreview}
                    aria-label={isPlaying ? t.copilot.pausePreview : t.copilot.playPreview}
                  >
                    <span className="material-symbols-outlined text-[22px]">
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepTransportFrames(1)}
                    className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer"
                    title={t.timeline.stepForwardFrameTitle}
                    aria-label={t.copilot.stepForward}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      skip_next
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => createTimelineMarkerAtPlayhead()}
                    className="ml-1 px-2.5 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high border border-outline-variant/25 text-tertiary font-label-code-sm text-[11px] flex items-center gap-1 cursor-pointer"
                    title={t.shortcuts.actions['timeline-addMarker'].desc}
                  >
                    <span className="material-symbols-outlined text-[14px]">bookmark_add</span>
                    <span>{t.timeline.addMarkerBtn}</span>
                  </button>
                </div>

                <div className="font-label-code-sm text-[12px] text-on-surface-variant">
                  TC <span className="text-primary font-semibold">{activeTimecode}</span> /{' '}
                  {activeProject.duration}
                </div>
              </div>

              <div className="space-y-2">
                <div className="relative pt-3">
                  <div className="relative h-7 rounded-lg bg-surface-container border border-outline-variant/20 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-primary/15"
                      style={{ width: `${playheadPercent}%` }}
                    />
                    {timelineCues.map((cue) => (
                      <button
                        key={cue.id}
                        type="button"
                        onClick={() => setPlayheadPercent(cue.positionPercent)}
                        style={{ left: `${cue.positionPercent}%` }}
                        title={`${cue.label} (${cue.timecode})`}
                        aria-label={formatMessage(t.copilot.jumpToCueAria, {
                          label: cue.label,
                          timecode: cue.timecode,
                        })}
                        className={cn(
                          'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border cursor-pointer transition-transform hover:scale-125',
                          cue.approved
                            ? 'bg-tertiary border-surface-container-lowest'
                            : 'bg-secondary border-surface-container-lowest'
                        )}
                      />
                    ))}
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={playheadPercent}
                    onChange={(e) => setPlayheadPercent(Number(e.target.value))}
                    className="w-full mt-1.5 accent-primary cursor-pointer"
                    aria-label={t.copilot.timelinePlayheadAria}
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {timelineCues.map((cue) => (
                    <button
                      key={cue.id}
                      type="button"
                      onClick={() => setPlayheadPercent(cue.positionPercent)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg border font-label-code-sm text-[10.5px] cursor-pointer transition-colors',
                        Math.abs(cue.positionPercent - playheadPercent) < 5
                          ? 'bg-primary/15 border-primary/40 text-primary'
                          : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                      )}
                    >
                      {cue.timecode} • {cue.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className={cn(isFullscreen ? 'xl:col-span-12' : 'xl:col-span-5')}>
          <CopilotPanel
            messages={copilotMessages}
            activeTimecode={activeTimecode}
            lockedCuesCount={timelineCues.filter((c) => c.approved).length}
            sending={sending}
            errorMsg={errorMsg}
            userName={currentUser.name}
            locale={language}
            labels={t.copilot}
            onSendPrompt={(prompt) => void sendPrompt(prompt)}
            onApproveProposal={(id) => setProposalDecision(id, 'approved')}
            onDeclineProposal={(id) => setProposalDecision(id, 'declined')}
            onDismissError={() => setErrorMsg(null)}
          />
        </section>
      </div>
    </div>
  );
}
