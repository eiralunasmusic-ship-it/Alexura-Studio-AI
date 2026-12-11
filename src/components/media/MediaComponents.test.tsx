import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MediaAsset } from '../../types/studio';
import { MediaPreview } from './MediaPreview';
import { MediaUploader } from './MediaUploader';

const AUDIO_ASSET: MediaAsset = {
  id: 'asset-audio-1',
  name: 'Cyberpunk_Overture.wav',
  category: 'Audio Stems',
  codec: 'PCM 24-bit',
  durationOrRes: '03:48',
  sampleRateOrBitdepth: '96 kHz',
  sizeLabel: '42.4 MB',
  status: 'Synced',
  md5: 'a1b2c3d4e5f6',
  bpm: 128,
  lufs: '-11.4 LUFS',
  storageUrl: '/api/media/asset-audio-1/file',
  createdAt: '2026-11-27T14:00:00Z',
};

describe('MediaUploader & MediaPreview', () => {
  it('renders validation errors, upload progress tasks, and forwards selected files', () => {
    const onFilesSelected = vi.fn();
    const onClearErrors = vi.fn();

    const { container } = render(
      <MediaUploader
        dropzoneTitle="Drop stems here"
        dropzoneSubtitle="WAV, FLAC, MP4 up to 50 MB"
        uploadProgressTitle="Ingest Queue"
        validationErrorTitle="Validation Error"
        validationErrors={['bad.exe: Unsupported format']}
        uploadTasks={[
          { id: 't1', fileName: 'Stem_Drums.wav', progress: 68, status: 'uploading' },
        ]}
        onFilesSelected={onFilesSelected}
        onClearErrors={onClearErrors}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('bad.exe: Unsupported format');
    expect(screen.getByText('Stem_Drums.wav')).toBeInTheDocument();
    expect(screen.getByText('68%')).toBeInTheDocument();

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const testFile = new File(['hello'], 'vocal.wav', { type: 'audio/wav' });
    fireEvent.change(fileInput, { target: { files: [testFile] } });
    expect(onFilesSelected).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(onClearErrors).toHaveBeenCalledTimes(1);
  });

  it('renders EmptyState when no asset is selected in MediaPreview', () => {
    render(
      <MediaPreview
        asset={undefined}
        resolveUrl={(u) => u}
        replaceLabel="Replace"
        removeLabel="Remove"
        onCopyChecksum={vi.fn()}
        onReplaceFile={vi.fn()}
        onDeleteAsset={vi.fn()}
        onNavigateTimeline={vi.fn()}
      />
    );

    expect(screen.getByText('No Asset Selected')).toBeInTheDocument();
  });

  it('renders MediaPreview metadata and triggers checksum copy, delete, and timeline action', () => {
    const onCopyChecksum = vi.fn();
    const onDeleteAsset = vi.fn();
    const onNavigateTimeline = vi.fn();

    render(
      <MediaPreview
        asset={AUDIO_ASSET}
        resolveUrl={(u) => `${u}?token=abc`}
        replaceLabel="Replace"
        removeLabel="Remove"
        onCopyChecksum={onCopyChecksum}
        onReplaceFile={vi.fn()}
        onDeleteAsset={onDeleteAsset}
        onNavigateTimeline={onNavigateTimeline}
      />
    );

    expect(screen.getByText('Cyberpunk_Overture.wav')).toBeInTheDocument();
    expect(screen.getByText('128 BPM')).toBeInTheDocument();
    const audioEl = document.querySelector('audio');
    expect(audioEl).toHaveAttribute('src', '/api/media/asset-audio-1/file?token=abc');

    fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
    expect(onCopyChecksum).toHaveBeenCalledWith('a1b2c3d4e5f6');

    fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    expect(onDeleteAsset).toHaveBeenCalledWith('asset-audio-1');

    fireEvent.click(screen.getByRole('button', { name: /Send Asset to Timeline Editor/i }));
    expect(onNavigateTimeline).toHaveBeenCalledTimes(1);
  });

  it('displays AI-generated descriptive tags, color space metadata, and triggers AI analysis', () => {
    const onAnalyzeAsset = vi.fn();
    const analyzedPlate: MediaAsset = {
      id: 'asset-plate-99',
      name: 'Neon_Alley_4K_Plate.mov',
      category: 'Video Plates',
      codec: 'Apple ProRes 4444',
      durationOrRes: '3840 × 1606',
      sampleRateOrBitdepth: 'ACEScct 16-bit',
      sizeLabel: '18.40 MB',
      status: 'Synced',
      md5: 'cafe1234',
      colorSpace: 'ACEScct 16-bit HDR',
      lutProfile: 'Alexura_CyanNoir_v2.cube',
      tags: ['neon noir', 'anamorphic', 'rain-slicked'],
      aiAnalysisSummary: 'High-contrast cyan/amber city plate matched to ACEScct 16-bit HDR.',
      createdAt: '2026-12-02T14:00:00Z',
    };

    render(
      <MediaPreview
        asset={analyzedPlate}
        resolveUrl={(u) => u}
        replaceLabel="Replace"
        removeLabel="Remove"
        onCopyChecksum={vi.fn()}
        onReplaceFile={vi.fn()}
        onDeleteAsset={vi.fn()}
        onAnalyzeAsset={onAnalyzeAsset}
        onNavigateTimeline={vi.fn()}
      />
    );

    expect(screen.getByText('ACEScct 16-bit HDR')).toBeInTheDocument();
    expect(screen.getByText('Alexura_CyanNoir_v2.cube')).toBeInTheDocument();
    expect(screen.getByText('#neon noir')).toBeInTheDocument();
    expect(screen.getByText('#anamorphic')).toBeInTheDocument();
    expect(screen.getByText('#rain-slicked')).toBeInTheDocument();
    expect(
      screen.getByText('High-contrast cyan/amber city plate matched to ACEScct 16-bit HDR.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Analyze with AI/i }));
    expect(onAnalyzeAsset).toHaveBeenCalledWith('asset-plate-99');
  });
});
