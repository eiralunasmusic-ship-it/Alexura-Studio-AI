import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { StudioProvider, useStudio } from '../../context/StudioContext';
import { GlobalShortcutManager } from './GlobalShortcutManager';
import { KeyboardShortcutsModal } from '../dialogs/KeyboardShortcutsModal';
import { ShortcutHudToast } from '../feedback/ShortcutHudToast';
import { TimelineEditorView } from '../../views/TimelineEditorView';
import { WelcomeAuthView } from '../../views/WelcomeAuthView';
import { AppShell } from '../../app/AppShell';
import { en } from '../../i18n/en';
import {
  SHORTCUTS_ENABLED_KEY,
  SHORTCUTS_STORAGE_KEY,
} from '../../services/shortcuts/shortcutRegistry';

function StudioTestHarness({ includeAuthGate = false }: { includeAuthGate?: boolean }) {
  const { setScreen } = useStudio();
  return (
    <>
      <GlobalShortcutManager />
      <KeyboardShortcutsModal />
      <ShortcutHudToast />
      {includeAuthGate ? (
        <WelcomeAuthView />
      ) : (
        <AppShell>
          <button type="button" onClick={() => setScreen('timeline')}>
            Go Timeline
          </button>
          <TimelineEditorView />
        </AppShell>
      )}
    </>
  );
}

describe('GlobalShortcutManager & KeyboardShortcutsModal', () => {
  beforeEach(() => {
    window.localStorage.removeItem(SHORTCUTS_STORAGE_KEY);
    window.localStorage.removeItem(SHORTCUTS_ENABLED_KEY);
  });

  it('triggers play/pause, frame stepping, loop, jump start/end, and timeline marker creation globally', () => {
    render(
      <StudioProvider>
        <StudioTestHarness />
      </StudioProvider>
    );

    const playButton = screen.getByRole('button', { name: en.timeline.playBtn });
    expect(playButton).toBeInTheDocument();

    // Space starts playback + shows HUD
    fireEvent.keyDown(window, { key: ' ' });
    expect(screen.getByRole('button', { name: en.timeline.pauseBtn })).toBeInTheDocument();
    expect(screen.getByText(en.shortcuts.playHudLabel)).toBeInTheDocument();

    // Repeating Space keydown does not strobe/double-toggle playback
    fireEvent.keyDown(window, { key: ' ', repeat: true });
    expect(screen.getByRole('button', { name: en.timeline.pauseBtn })).toBeInTheDocument();

    // ArrowRight pauses playback and advances +1 frame
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('button', { name: en.timeline.playBtn })).toBeInTheDocument();
    expect(screen.getByText('+1F Frame Step')).toBeInTheDocument();

    // Shift+ArrowLeft steps -10 frames
    fireEvent.keyDown(window, { key: 'ArrowLeft', shiftKey: true });
    expect(screen.getByText('-10F Frame Step')).toBeInTheDocument();

    // Home jumps to 00:00:00:00
    fireEvent.keyDown(window, { key: 'Home' });
    expect(screen.getAllByText('00:00:00:00').length).toBeGreaterThan(0);

    // L toggles loop off
    fireEvent.keyDown(window, { key: 'l' });
    expect(screen.getByText(en.shortcuts.loopOffHudLabel)).toBeInTheDocument();

    // M creates a new timeline marker at playhead and renders it on the ruler
    const initialMarkers = screen.getAllByRole('button', {
      name: new RegExp(`^${en.timeline.markersRulerLabel}:`),
    });
    fireEvent.keyDown(window, { key: 'm' });
    const updatedMarkers = screen.getAllByRole('button', {
      name: new RegExp(`^${en.timeline.markersRulerLabel}:`),
    });
    expect(updatedMarkers.length).toBe(initialMarkers.length + 1);
    expect(screen.getByText(en.shortcuts.markerCreatedTitle)).toBeInTheDocument();

    // ] jumps forward to next marker
    fireEvent.keyDown(window, { key: ']' });
    expect(screen.getByText(en.shortcuts.markerJumpedTitle)).toBeInTheDocument();
  });

  it('ignores shortcuts while typing in inputs/textareas or on the auth screen', () => {
    const { unmount } = render(
      <StudioProvider>
        <StudioTestHarness />
      </StudioProvider>
    );

    const promptInput = screen.getByLabelText(en.timeline.regenPromptAria);
    promptInput.focus();
    fireEvent.keyDown(promptInput, { key: ' ' });
    expect(screen.getByRole('button', { name: en.timeline.playBtn })).toBeInTheDocument();

    fireEvent.keyDown(promptInput, { key: 'm' });
    expect(screen.queryByText(en.shortcuts.markerCreatedTitle)).not.toBeInTheDocument();

    unmount();

    // On auth gate, global studio shortcuts stay disabled
    render(
      <StudioProvider>
        <StudioTestHarness includeAuthGate />
      </StudioProvider>
    );
    fireEvent.keyDown(window, { key: '?' });
    expect(screen.queryByRole('dialog', { name: en.shortcuts.modalTitle })).not.toBeInTheDocument();
  });

  it('opens KeyboardShortcutsModal via ? or Topbar, detects conflicts, rebinds, and resets defaults', () => {
    render(
      <StudioProvider>
        <StudioTestHarness />
      </StudioProvider>
    );

    // Open via Topbar shortcuts button
    const topbarBtn = screen.getByRole('button', { name: en.topbar.shortcutsAria });
    fireEvent.click(topbarBtn);

    const dialog = screen.getByRole('dialog', { name: en.shortcuts.modalTitle });
    expect(dialog).toBeInTheDocument();

    // Rebind "Create Timeline Marker"
    const rebindButtons = within(dialog).getAllByRole('button', {
      name: en.shortcuts.rebindBtn,
    });
    // Index 8 corresponds to timeline.addMarker
    fireEvent.click(rebindButtons[8]);
    expect(within(dialog).getByText(en.shortcuts.listeningPrompt)).toBeInTheDocument();

    // Trying to bind Space triggers a conflict alert
    fireEvent.keyDown(window, { key: ' ' });
    expect(within(dialog).getByRole('alert')).toBeInTheDocument();

    // Binding 'k' succeeds cleanly and persists
    fireEvent.keyDown(window, { key: 'k' });
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();

    // Close modal with Escape and verify new 'k' binding creates marker
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: en.shortcuts.modalTitle })).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.getByText(en.shortcuts.markerCreatedTitle)).toBeInTheDocument();

    // Re-open with '?' and reset defaults
    fireEvent.keyDown(window, { key: '?', shiftKey: true });
    const reopenedDialog = screen.getByRole('dialog', { name: en.shortcuts.modalTitle });
    fireEvent.click(
      within(reopenedDialog).getByRole('button', { name: en.shortcuts.resetDefaultsBtn })
    );
    const saved = window.localStorage.getItem(SHORTCUTS_STORAGE_KEY);
    expect(saved).toBe('{}');
  });
});
