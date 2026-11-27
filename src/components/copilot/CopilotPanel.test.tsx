import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CopilotMessage } from '../../types/studio';
import { CopilotPanel } from './CopilotPanel';

const MESSAGES: CopilotMessage[] = [
  {
    id: 'msg-1',
    role: 'assistant',
    text: 'Detected snare transient at 01:02:14.',
    timestamp: '14:00:00',
    proposalState: 'pending',
    proposal: {
      title: '35mm Dolly Push Cue',
      timecode: '01:02:14',
      summary: 'Tighten focal pull on beat drop.',
      cameraSpec: '35mm Anamorphic',
      audioTrigger: 'Snare Transient',
    },
  },
];

describe('CopilotPanel', () => {
  it('submits user prompt and clears input', () => {
    const onSendPrompt = vi.fn();
    render(
      <CopilotPanel
        messages={MESSAGES}
        activeTimecode="01:02:14:09"
        lockedCuesCount={2}
        sending={false}
        errorMsg={null}
        userName="Elena Rostova"
        onSendPrompt={onSendPrompt}
        onApproveProposal={vi.fn()}
        onDeclineProposal={vi.fn()}
      />
    );

    const input = screen.getByLabelText('Copilot directorial prompt') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Add neon rain rim light' } });
    fireEvent.click(screen.getByRole('button', { name: /Direct/i }));

    expect(onSendPrompt).toHaveBeenCalledWith('Add neon rain rim light');
    expect(input.value).toBe('');
  });

  it('triggers approve and decline proposal callbacks', () => {
    const onApproveProposal = vi.fn();
    const onDeclineProposal = vi.fn();

    render(
      <CopilotPanel
        messages={MESSAGES}
        activeTimecode="01:02:14:09"
        lockedCuesCount={2}
        sending={false}
        errorMsg={null}
        userName="Elena Rostova"
        onSendPrompt={vi.fn()}
        onApproveProposal={onApproveProposal}
        onDeclineProposal={onDeclineProposal}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Approve & Apply to Timeline' }));
    expect(onApproveProposal).toHaveBeenCalledWith('msg-1');

    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(onDeclineProposal).toHaveBeenCalledWith('msg-1');
  });

  it('shows busy indicator when sending and ErrorState when errorMsg is present', () => {
    const onDismissError = vi.fn();
    render(
      <CopilotPanel
        messages={[]}
        activeTimecode="00:00:00:00"
        lockedCuesCount={0}
        sending
        errorMsg="Rate limit exceeded"
        userName="Elena Rostova"
        onSendPrompt={vi.fn()}
        onApproveProposal={vi.fn()}
        onDeclineProposal={vi.fn()}
        onDismissError={onDismissError}
      />
    );

    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Rate limit exceeded');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(onDismissError).toHaveBeenCalledTimes(1);
  });
});
