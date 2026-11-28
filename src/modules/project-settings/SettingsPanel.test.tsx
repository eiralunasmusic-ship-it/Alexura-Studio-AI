import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ProjectSettings, UserPreferences } from '../../types/studio';
import { SettingsPanel } from './SettingsPanel';

const SAMPLE_SETTINGS: ProjectSettings = {
  projectId: 'proj-1',
  language: 'en',
  interface_locale: 'en',
  song_language: 'en',
  lyrics_language: 'en',
  output_subtitle_language: 'fr',
  resolution: '3840 × 1606',
  aspectRatio: '2.39:1',
  fps: '23.976 FPS',
  colorSpace: 'ACEScct 16-bit HDR',
  viewingLut: 'Alexura_CyanNoir_v2.cube',
  defaultExportFormat: 'ProRes 4444 XQ • 4K HDR',
  autosaveEnabled: true,
  autosaveIntervalSec: 30,
  autoArchiveDays: 30,
  warningLeadDays: 7,
  slackChannel: '#studio-alerts',
};

const SAMPLE_PREFS: UserPreferences = {
  language: 'en',
  gpuAcceleration: true,
  proxyResolution: 'Half (1920 × 803)',
  audioBuffer: '256 Samples (Low Latency)',
  timecodeFormat: 'SMPTE Non-Drop (23.976)',
  autosaveDefault: true,
};

const LABELS = {
  languageLabel: 'Studio & Project Language',
  aspectRatioLabel: 'Canvas Aspect Ratio',
  resolutionLabel: 'Master Output Resolution',
  fpsLabel: 'Frame Rate (FPS)',
  defaultExportLabel: 'Default Export Format',
  autosaveEnabled: 'Persistent Autosave',
  autosaveInterval: 'Autosave Cadence (Seconds)',
  userPreferencesTab: 'User Preferences',
};

describe('SettingsPanel', () => {
  it('updates title and project language in identity category', () => {
    const onChangeTitle = vi.fn();
    const onChangeSettings = vi.fn();

    render(
      <SettingsPanel
        category="identity"
        projectTitle="Neon Horizon"
        projectGuid="AX-2026"
        settings={SAMPLE_SETTINGS}
        preferences={SAMPLE_PREFS}
        collaborators={[]}
        hardwareKeys={[]}
        labels={LABELS}
        onChangeTitle={onChangeTitle}
        onChangeSettings={onChangeSettings}
        onChangePreferences={vi.fn()}
        onEditOverride={vi.fn()}
        onOpenExportLedger={vi.fn()}
        onOpenEmergencyFailover={vi.fn()}
        onOpenGpgVerify={vi.fn()}
        onOpenRegisterKey={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText('Master Project Title'), {
      target: { value: 'Neon Horizon v2' },
    });
    expect(onChangeTitle).toHaveBeenCalledWith('Neon Horizon v2');

    fireEvent.change(screen.getByLabelText('Studio & Project Language'), {
      target: { value: 'fr' },
    });
    expect(onChangeSettings).toHaveBeenCalledWith({ language: 'fr' });
  });

  it('toggles autosave switch and renders validation error alert in lifecycle category', () => {
    const onChangeSettings = vi.fn();
    render(
      <SettingsPanel
        category="lifecycle"
        projectTitle="Neon Horizon"
        projectGuid="AX-2026"
        settings={SAMPLE_SETTINGS}
        preferences={SAMPLE_PREFS}
        collaborators={[]}
        hardwareKeys={[]}
        labels={LABELS}
        validationErrors={{
          autosaveIntervalSec: 'Autosave interval must be between 15 and 600 seconds.',
        }}
        onChangeTitle={vi.fn()}
        onChangeSettings={onChangeSettings}
        onChangePreferences={vi.fn()}
        onEditOverride={vi.fn()}
        onOpenExportLedger={vi.fn()}
        onOpenEmergencyFailover={vi.fn()}
        onOpenGpgVerify={vi.fn()}
        onOpenRegisterKey={vi.fn()}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Autosave interval must be between 15 and 600 seconds.'
    );

    const toggle = screen.getByRole('switch', { name: 'Persistent Autosave' });
    fireEvent.click(toggle);
    expect(onChangeSettings).toHaveBeenCalledWith({ autosaveEnabled: false });
  });
});
