import React, { useState } from 'react';
import { en } from '../../i18n/en';
import type { TranslationBundle } from '../../i18n/types';
import type { CopilotMessage, SupportedLanguage } from '../../types/studio';
import { cn } from '../../utils/cn';
import { formatMessage, formatNumber } from '../../utils/format';
import { Button } from '../buttons/Button';
import { ErrorState } from '../feedback/ErrorState';

export interface CopilotPanelProps {
  messages: CopilotMessage[];
  activeTimecode: string;
  lockedCuesCount: number;
  sending: boolean;
  errorMsg: string | null;
  userName: string;
  locale?: SupportedLanguage;
  labels?: TranslationBundle['copilot'];
  onSendPrompt: (prompt: string) => void;
  onApproveProposal: (messageId: string) => void;
  onDeclineProposal: (messageId: string) => void;
  onDismissError?: () => void;
}

export function CopilotPanel({
  messages,
  activeTimecode,
  lockedCuesCount,
  sending,
  errorMsg,
  userName,
  locale = 'en',
  labels = en.copilot,
  onSendPrompt,
  onApproveProposal,
  onDeclineProposal,
  onDismissError,
}: CopilotPanelProps) {
  const [promptInput, setPromptInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promptInput.trim();
    if (!clean || sending) return;
    setPromptInput('');
    onSendPrompt(clean);
  };

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 flex flex-col h-[640px] overflow-hidden">
      <div className="px-4 py-3 bg-surface-container border-b border-outline-variant/20 flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-secondary text-[20px] shrink-0" aria-hidden="true">
            auto_awesome
          </span>
          <div className="min-w-0">
            <h2 className="font-headline-sm text-[14px] text-on-surface truncate">
              {labels.brandName}
            </h2>
            <div className="font-label-code-sm text-[10px] text-tertiary truncate">
              {labels.modelSubtitle}
            </div>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-label-code-sm text-[10px] tabular-nums shrink-0">
          {formatMessage(labels.cuesLockedCount, {
            count: formatNumber(lockedCuesCount, locale),
          })}
        </span>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              'flex flex-col gap-2',
              msg.role === 'user' ? 'items-end' : 'items-start'
            )}
          >
            <div
              className={cn(
                'max-w-[92%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed',
                msg.role === 'user'
                  ? 'bg-primary/15 border border-primary/30 text-on-surface'
                  : 'bg-surface-container border border-outline-variant/25 text-on-surface'
              )}
            >
              <div className="flex items-center justify-between gap-3 mb-1 font-label-code-sm text-[10px] text-on-surface-variant">
                <span>{msg.role === 'user' ? userName : labels.brandName}</span>
                <span>{msg.timestamp}</span>
              </div>
              <p>{msg.text}</p>
            </div>

            {msg.proposal && (
              <div className="w-full rounded-xl bg-surface-container-high border border-secondary/35 p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-label-caps text-[9.5px] text-secondary">
                      {labels.proposedCuePrefix} • {msg.proposal.timecode}
                    </div>
                    <div className="font-headline-sm text-[13.5px] text-on-surface mt-0.5">
                      {msg.proposal.title}
                    </div>
                  </div>
                  {msg.proposalState === 'approved' && (
                    <span className="px-2 py-0.5 rounded bg-tertiary/20 text-tertiary font-label-code-sm text-[10px] font-bold shrink-0">
                      {labels.approvedBadge} ✓
                    </span>
                  )}
                  {msg.proposalState === 'declined' && (
                    <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-label-code-sm text-[10px] shrink-0">
                      {labels.declinedBadge}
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
                    <Button
                      variant="success"
                      size="sm"
                      className="flex-1"
                      onClick={() => onApproveProposal(msg.id)}
                    >
                      {labels.approveBtn}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onDeclineProposal(msg.id)}
                    >
                      {labels.declineBtn}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div
            role="status"
            aria-busy="true"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-surface-container border border-secondary/30 text-[12.5px] text-secondary"
          >
            <span className="material-symbols-outlined text-[17px] animate-spin" aria-hidden="true">
              sync
            </span>
            <span>{labels.thinkingStatus}</span>
          </div>
        )}

        {errorMsg && (
          <ErrorState
            title={labels.errorTitle}
            message={errorMsg}
            onDismiss={onDismissError}
          />
        )}
      </div>

      {/* Suggested Quick Actions + Input */}
      <div className="p-3.5 border-t border-outline-variant/20 bg-surface-container space-y-2.5 shrink-0">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {labels.quickPromptsList.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => onSendPrompt(qp)}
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
            placeholder={formatMessage(labels.promptAtTimecodePlaceholder, {
              timecode: activeTimecode,
            })}
            aria-label={labels.promptLabel}
            disabled={sending}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 text-[13px] text-on-surface focus:outline-none focus:border-primary"
          />
          <Button
            type="submit"
            variant="primary"
            size="md"
            leftIcon="send"
            disabled={sending || !promptInput.trim()}
          >
            {labels.directBtn}
          </Button>
        </form>
      </div>
    </div>
  );
}
