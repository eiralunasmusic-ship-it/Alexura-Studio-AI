import React, { useState } from 'react';
import { StudioImage } from '../components/StudioImage';
import { useStudio } from '../context/StudioContext';
import { STUDIO_IMAGES } from '../data/studioMockData';
import type { CopilotMessage } from '../types/studio';

const QUICK_PROMPTS = [
  'Tighten 35mm dolly on snare transient at 01:02:14',
  'Shift volumetric rain fog to Cyan #4DC9E8',
  'Add whip-pan transition on sub-808 drop',
  'Balance neon speculars and keep skin highlights neutral',
];

export function AICopilotView() {
  const {
    activeProject,
    timelineCues,
    copilotMessages,
    appendCopilotMessage,
    setProposalDecision,
    pushToast,
  } = useStudio();

  const [promptInput, setPromptInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadPercent, setPlayheadPercent] = useState(48);
  const [showGrid, setShowGrid] = useState(true);
  const [showTarget, setShowTarget] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeTimecode =
    timelineCues.find((c) => Math.abs(c.positionPercent - playheadPercent) < 6)
      ?.timecode ||
    `01:02:${String(Math.floor((playheadPercent / 100) * 59)).padStart(2, '0')}:09`;

  const sendPrompt = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    setErrorMsg(null);
    const userMessage: CopilotMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    appendCopilotMessage(userMessage);
    setPromptInput('');
    setSending(true);

    try {
      const response = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        throw new Error(data.error || 'Gemini Copilot request failed.');
      }

      const aiMessage: CopilotMessage = {
        id: `msg-${Date.now()}-ai`,
        role: 'assistant',
        text: data.reply,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        proposal: data.proposal || null,
        proposalState: data.proposal ? 'pending' : undefined,
      };
      appendCopilotMessage(aiMessage);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to reach AI Copilot backend.';
      setErrorMsg(msg);
      pushToast('AI Copilot Error', msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendPrompt(promptInput);
  };

  return (
    <div className="p-4 sm:p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="font-label-caps text-[10px] text-secondary mb-0.5">
            Gemini 4 Directorial Intelligence • {activeProject.title}
          </div>
          <h1 className="font-headline-lg text-on-surface">
            AI Copilot & 4K Director Viewport
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/25 font-label-code-sm text-[11px] text-tertiary">
            {activeProject.bpm} BPM Beat Lock
          </span>
          <span className="px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/25 font-label-code-sm text-[11px] text-primary">
            {activeProject.colorSpace}
          </span>
        </div>
      </div>

      {/* Main Split Console */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: 4K Viewport + Transport + Cue Scrubber */}
        <section
          className={`${
            isFullscreen ? 'xl:col-span-12' : 'xl:col-span-7'
          } space-y-4`}
        >
          <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-hidden shadow-[0_20px_56px_rgba(0,0,0,0.65)]">
            {/* Viewport Toolbar */}
            <div className="px-4 py-2.5 bg-surface-container border-b border-outline-variant/20 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-label-code-sm text-[11px]">
                <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
                <span className="text-on-surface font-semibold">
                  4K MASTER PREVIEW
                </span>
                <span className="text-on-surface-variant">
                  ({activeProject.aspectRatio})
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg font-label-code-sm text-[10.5px] cursor-pointer transition-colors ${
                    showGrid
                      ? 'bg-primary/20 text-primary'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  Rule of 3rds
                </button>
                <button
                  type="button"
                  onClick={() => setShowTarget((v) => !v)}
                  className={`px-2.5 py-1 rounded-lg font-label-code-sm text-[10.5px] cursor-pointer transition-colors ${
                    showTarget
                      ? 'bg-secondary/20 text-secondary'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  Dolly Target
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen((v) => !v)}
                  className="p-1 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
                  title="Toggle wide viewport"
                >
                  <span className="material-symbols-outlined text-[17px]">
                    {isFullscreen ? 'close_fullscreen' : 'open_in_full'}
                  </span>
                </button>
              </div>
            </div>

            {/* Viewport Image Canvas */}
            <div className="aspect-video relative bg-surface-container-lowest overflow-hidden">
              <StudioImage
                src={STUDIO_IMAGES.copilotViewport}
                alt="4K Master Preview Viewport"
                className="w-full h-full object-cover"
                fallbackLabel="4K MASTER VIEWPORT"
              />

              {/* Rule-of-Thirds Grid Overlay */}
              {showGrid && (
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="border border-on-surface/10"
                    />
                  ))}
                </div>
              )}

              {/* Dolly Target Reticle */}
              {showTarget && (
                <div className="pointer-events-none absolute left-[46%] top-[44%] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1">
                  <div className="w-16 h-16 rounded-full border-2 border-primary/80 shadow-[0_0_18px_rgba(171,199,255,0.45)] flex items-center justify-center">
                    <div className="w-2 h-2 rounded-full bg-tertiary" />
                  </div>
                  <span className="px-2 py-0.5 rounded bg-surface-container-lowest/85 backdrop-blur-md font-label-code-sm text-[10px] text-primary border border-primary/30">
                    35mm Dolly Focus • Wet Neon
                  </span>
                </div>
              )}

              {/* Top-Right Timecode HUD */}
              <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-surface-container-lowest/85 backdrop-blur-md border border-outline-variant/30 font-label-code-sm text-[12px] text-primary tabular-nums">
                {activeTimecode}
              </div>
            </div>

            {/* Transport & Mini Cue Timeline */}
            <div className="p-4 space-y-3 bg-surface-container-low">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPlayheadPercent((p) => Math.max(0, p - 4))}
                    className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer"
                    title="Step back"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      skip_previous
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="w-10 h-10 rounded-full bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center cursor-pointer transition-colors"
                    title={isPlaying ? 'Pause' : 'Play'}
                  >
                    <span className="material-symbols-outlined text-[22px]">
                      {isPlaying ? 'pause' : 'play_arrow'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayheadPercent((p) => Math.min(100, p + 4))}
                    className="p-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface cursor-pointer"
                    title="Step forward"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      skip_next
                    </span>
                  </button>
                </div>

                <div className="font-label-code-sm text-[12px] text-on-surface-variant">
                  TC <span className="text-primary font-semibold">{activeTimecode}</span>{' '}
                  / {activeProject.duration}
                </div>
              </div>

              {/* Scrubber & Cue Pins */}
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
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border cursor-pointer transition-transform hover:scale-125 ${
                          cue.approved
                            ? 'bg-tertiary border-surface-container-lowest'
                            : 'bg-secondary border-surface-container-lowest'
                        }`}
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
                    aria-label="Timeline playhead"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {timelineCues.map((cue) => (
                    <button
                      key={cue.id}
                      type="button"
                      onClick={() => setPlayheadPercent(cue.positionPercent)}
                      className={`px-2.5 py-1 rounded-lg border font-label-code-sm text-[10.5px] cursor-pointer transition-colors ${
                        Math.abs(cue.positionPercent - playheadPercent) < 5
                          ? 'bg-primary/15 border-primary/40 text-primary'
                          : 'bg-surface-container border-outline-variant/20 text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {cue.timecode} • {cue.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right 5 Cols: Alexura Copilot Chat & Action Approval Cards */}
        <section
          className={`${
            isFullscreen ? 'xl:col-span-12' : 'xl:col-span-5'
          } rounded-2xl bg-surface-container-low border border-outline-variant/25 flex flex-col h-[640px] overflow-hidden`}
        >
          <div className="px-4 py-3 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[20px]">
                auto_awesome
              </span>
              <div>
                <h2 className="font-headline-sm text-[14px] text-on-surface">
                  Alexura Copilot
                </h2>
                <div className="font-label-code-sm text-[10px] text-tertiary">
                  Gemini 4 Hydrogen • Timeline Aware
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm text-[10px]">
              {timelineCues.filter((c) => c.approved).length} Cues Locked
            </span>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {copilotMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-primary/15 border border-primary/30 text-on-surface'
                      : 'bg-surface-container border border-outline-variant/25 text-on-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-1 font-label-code-sm text-[10px] text-on-surface-variant">
                    <span>
                      {msg.role === 'user' ? 'Elena Rostova' : 'Alexura Copilot'}
                    </span>
                    <span>{msg.timestamp}</span>
                  </div>
                  <p>{msg.text}</p>
                </div>

                {/* Directorial Action Approval Card */}
                {msg.proposal && (
                  <div className="w-full rounded-xl bg-surface-container-high border border-secondary/35 p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-label-caps text-[9.5px] text-secondary">
                          Proposed Timeline Cue • {msg.proposal.timecode}
                        </div>
                        <div className="font-headline-sm text-[13.5px] text-on-surface mt-0.5">
                          {msg.proposal.title}
                        </div>
                      </div>
                      {msg.proposalState === 'approved' && (
                        <span className="px-2 py-0.5 rounded bg-tertiary/20 text-tertiary font-label-code-sm text-[10px] font-bold">
                          APPLIED ✓
                        </span>
                      )}
                      {msg.proposalState === 'declined' && (
                        <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-code-sm text-[10px]">
                          DECLINED
                        </span>
                      )}
                    </div>

                    <p className="font-body-sm text-on-surface-variant">
                      {msg.proposal.summary}
                    </p>

                    <div className="flex flex-wrap gap-1.5 font-label-code-sm text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-primary">
                        {msg.proposal.cameraSpec}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-surface-container-lowest text-tertiary">
                        {msg.proposal.audioTrigger}
                      </span>
                    </div>

                    {msg.proposalState === 'pending' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setProposalDecision(msg.id, 'approved')}
                          className="flex-1 py-2 px-3 rounded-lg bg-tertiary hover:bg-tertiary-container text-on-tertiary font-semibold text-[12px] cursor-pointer transition-colors"
                        >
                          Approve & Apply to Timeline
                        </button>
                        <button
                          type="button"
                          onClick={() => setProposalDecision(msg.id, 'declined')}
                          className="py-2 px-3 rounded-lg bg-surface-container hover:bg-surface-container-highest text-on-surface-variant text-[12px] cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-surface-container border border-secondary/30 text-[12.5px] text-secondary">
                <span className="material-symbols-outlined text-[17px] animate-spin">
                  sync
                </span>
                <span>Analyzing beat transients & camera kinematics...</span>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-error-container/25 border border-error/40 text-[12px] text-error">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Suggested Quick Actions + Input */}
          <div className="p-3.5 border-t border-outline-variant/20 bg-surface-container space-y-2.5 shrink-0">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => sendPrompt(qp)}
                  disabled={sending}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-high hover:bg-surface-container-highest border border-outline-variant/25 text-[11px] text-on-surface-variant hover:text-primary whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {qp}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder={`Direct timeline at ${activeTimecode}...`}
                disabled={sending}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={sending || !promptInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-semibold text-[13px] disabled:opacity-45 cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">send</span>
                <span>Direct</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
