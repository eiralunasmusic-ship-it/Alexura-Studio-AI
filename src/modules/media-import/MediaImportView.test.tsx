import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { en } from '../../i18n/en';
import type { MediaAsset } from '../../types/studio';
import { MediaImportView } from './MediaImportView';

const mockBatchTranscode = vi.fn();
const mockPushToast = vi.fn();

const SAMPLE_ASSETS: MediaAsset[] = [
  {
    id: 'vid-1',
    name: 'CamA_Neon_Alley.mov',
    category: 'Video Plates',
    codec: 'ProRes 422 HQ',
    durationOrRes: '3840 × 1606 • 23.976p',
    sampleRateOrBitdepth: 'ACEScct 16-bit',
    sizeLabel: '142.00 MB',
    status: 'Synced',
    md5: '111aaa',
    createdAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'vid-2',
    name: 'CamB_Rooftop_Drone.mp4',
    category: 'Video Plates',
    codec: 'H.265 10-bit',
    durationOrRes: '3840 × 2160 • 24p',
    sampleRateOrBitdepth: 'ACEScct 16-bit',
    sizeLabel: '98.50 MB',
    status: 'Synced',
    md5: '222bbb',
    createdAt: '2026-12-01T10:05:00Z',
  },
  {
    id: 'aud-1',
    name: 'Master_Vocal_Stem.wav',
    category: 'Audio Stems',
    codec: 'PCM 24-bit',
    durationOrRes: '03:18',
    sampleRateOrBitdepth: '96 kHz',
    sizeLabel: '44.20 MB',
    status: 'Synced',
    md5: '333ccc',
    createdAt: '2026-12-01T10:10:00Z',
  },
];

vi.mock('../../hooks/useStudio', () => ({
  useStudio: () => ({
    activeProject: { id: 'proj-1', title: 'Neon Horizon' },
    mediaAssets: SAMPLE_ASSETS,
    loadingBootstrap: false,
    uploadMediaFile: vi.fn(),
    replaceMediaFile: vi.fn(),
    analyzeMediaAsset: vi.fn(),
    batchTranscodeMediaAssets: mockBatchTranscode,
    fixTranscodeAsset: vi.fn(),
    deleteMediaAsset: vi.fn(),
    resolveMediaUrl: (u?: string) => u,
    setScreen: vi.fn(),
    pushToast: mockPushToast,
    language: 'en',
    t: en,
  }),
}));

describe('MediaImportView batch LUT transcode', () => {
  it('selects multiple video plates simultaneously and applies a custom LUT profile', async () => {
    mockBatchTranscode.mockResolvedValueOnce([
      { ...SAMPLE_ASSETS[0], lutProfile: 'Custom_Noir_D65.cube' },
      { ...SAMPLE_ASSETS[1], lutProfile: 'Custom_Noir_D65.cube' },
    ]);

    render(<MediaImportView />);

    // Only video plates have batch selection checkboxes (2 rows, not the audio stem)
    const videoCheckboxes = screen.getAllByRole('checkbox', {
      name: /Select Video Plates:/i,
    });
    expect(videoCheckboxes).toHaveLength(2);

    // Select all video plates at once
    fireEvent.click(screen.getByRole('button', { name: /Select All Videos \(2\)/i }));
    expect(screen.getByText('2 video plates selected')).toBeInTheDocument();

    // Switch LUT preset selector to custom .cube / .3dl input
    const lutSelect = screen.getByLabelText('Custom LUT Profile');
    fireEvent.change(lutSelect, { target: { value: '__custom__' } });

    const customInput = screen.getByLabelText('e.g. Custom_Kodak_Neon_v3.cube');
    fireEvent.change(customInput, { target: { value: 'Custom_Noir_D65.cube' } });

    const codecSelect = screen.getByLabelText('Target Transcode Codec');
    fireEvent.change(codecSelect, { target: { value: 'ProRes 422 HQ • Rec.709' } });

    fireEvent.click(screen.getByRole('button', { name: /Batch Transcode \(2\)/i }));

    await waitFor(() => {
      expect(mockBatchTranscode).toHaveBeenCalledWith({
        assetIds: ['vid-1', 'vid-2'],
        lutProfile: 'Custom_Noir_D65.cube',
        targetCodec: 'ProRes 422 HQ • Rec.709',
        projectId: 'proj-1',
      });
    });
  });
});
