import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { en } from '../../i18n/en';
import { ProjectWizard } from './ProjectWizard';

describe('ProjectWizard', () => {
  it('validates empty project title before invoking onCreateProject', async () => {
    const onCreateProject = vi.fn().mockResolvedValue(undefined);
    render(
      <ProjectWizard
        defaultLanguage="en"
        labels={en.wizard}
        onUploadAudio={vi.fn()}
        resolveMediaUrl={(u) => u}
        onCreateProject={onCreateProject}
        onCancel={vi.fn()}
      />
    );

    const titleInput = screen.getByLabelText(en.wizard.projectTitle);
    fireEvent.change(titleInput, { target: { value: 'A' } });
    fireEvent.submit(titleInput.closest('form')!);

    expect(
      await screen.findByText('Project title must be between 2 and 100 characters.')
    ).toBeInTheDocument();
    expect(onCreateProject).not.toHaveBeenCalled();
  });

  it('submits selected paradigm, aspect ratio, and metadata on valid creation', async () => {
    const onCreateProject = vi.fn().mockResolvedValue(undefined);
    render(
      <ProjectWizard
        defaultLanguage="en"
        labels={en.wizard}
        onUploadAudio={vi.fn()}
        resolveMediaUrl={(u) => u}
        onCreateProject={onCreateProject}
        onCancel={vi.fn()}
      />
    );

    const titleInput = screen.getByLabelText(en.wizard.projectTitle);
    fireEvent.change(titleInput, { target: { value: 'Midnight Eclipse' } });

    fireEvent.click(screen.getByRole('button', { name: /Narrative Short/i }));
    fireEvent.click(screen.getByRole('button', { name: /9:16/i }));
    fireEvent.click(
      screen.getByRole('button', { name: new RegExp(en.wizard.createAction, 'i') })
    );

    await waitFor(() => expect(onCreateProject).toHaveBeenCalledTimes(1));
    expect(onCreateProject).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Midnight Eclipse',
        slug: 'midnight-eclipse',
        paradigm: 'Narrative Short',
        aspectRatio: '9:16',
        resolution: '2160 × 3840',
      })
    );
  });

  it('supports importing all audio formats (.aac, .aif, .opus, .wma, MIME audio/*) via picker or drag-and-drop', async () => {
    const onUploadAudio = vi.fn().mockImplementation(async (file: File) => ({
      id: `asset-${file.name}`,
      name: file.name,
      category: 'Audio Stems' as const,
      codec: 'Audio Stream',
      durationOrRes: '03:24',
      sampleRateOrBitdepth: '96 kHz • Verified PCM',
      sizeLabel: '4.20 MB',
      status: 'Synced' as const,
      md5: 'deadbeef',
      bpm: 132,
      storageUrl: `/api/media/asset-${file.name}/file`,
      createdAt: '2026-12-02T12:00:00Z',
    }));

    const { container } = render(
      <ProjectWizard
        defaultLanguage="fr"
        locale="fr"
        labels={en.wizard}
        validationMessages={en.validation}
        validationErrorTitle={en.media.validationErrorTitle}
        onUploadAudio={onUploadAudio}
        resolveMediaUrl={(u) => u}
        onCreateProject={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput.getAttribute('accept')).toContain('audio/*');
    expect(fileInput.getAttribute('accept')).toContain('.aac');
    expect(fileInput.getAttribute('accept')).toContain('.opus');
    expect(fileInput.getAttribute('accept')).toContain('.aif');

    const aacFile = new File(['aac-bytes'], 'Live_Session.aac', { type: 'audio/aac' });
    fireEvent.change(fileInput, { target: { files: [aacFile] } });
    await waitFor(() => expect(onUploadAudio).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Live_Session.aac')).toBeInTheDocument();

    const sectionTwo = container.querySelectorAll('section')[1] as HTMLElement;
    const mimeOnlyAudio = new File(['mp3-bytes'], 'iphone_voice_recording', {
      type: 'audio/mpeg',
    });
    fireEvent.drop(sectionTwo, {
      dataTransfer: { files: [mimeOnlyAudio] },
    });

    await waitFor(() => expect(onUploadAudio).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('iphone_voice_recording')).toBeInTheDocument();
  });

  it('displays formatted error alert title without raw template placeholders when audio upload fails validation', async () => {
    const { container } = render(
      <ProjectWizard
        defaultLanguage="en"
        labels={en.wizard}
        validationMessages={en.validation}
        validationErrorTitle="File Validation Error"
        onUploadAudio={vi.fn()}
        resolveMediaUrl={(u) => u}
        onCreateProject={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const emptyWav = new File([], 'empty_stem.wav', { type: 'audio/wav' });
    fireEvent.change(fileInput, { target: { files: [emptyWav] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('File Validation Error');
    expect(alert).toHaveTextContent('empty_stem.wav: File is empty (0 bytes).');
    expect(alert.textContent).not.toContain('{name}');
    expect(alert.textContent).not.toContain('{ext}');
  });

  it('displays the 100 MB cap on the audio upload control and accepts up to 100 MB across audio formats', async () => {
    const onUploadAudio = vi.fn().mockImplementation(async (file: File) => ({
      id: 'asset-95mb',
      name: file.name,
      category: 'Audio Stems' as const,
      codec: 'FLAC Lossless',
      durationOrRes: '06:10',
      sampleRateOrBitdepth: '96 kHz • Verified PCM',
      sizeLabel: '95.00 MB',
      status: 'Synced' as const,
      md5: 'abc123',
      bpm: 128,
      storageUrl: '/api/media/asset-95mb/file',
      createdAt: '2026-12-02T14:00:00Z',
    }));

    const { container } = render(
      <ProjectWizard
        defaultLanguage="fr"
        locale="fr"
        labels={en.wizard}
        validationMessages={en.validation}
        validationErrorTitle="File Validation Error"
        onUploadAudio={onUploadAudio}
        resolveMediaUrl={(u) => u}
        onCreateProject={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const uploadLabel = container.querySelector('section:nth-of-type(2) label');
    expect(uploadLabel).toHaveTextContent('100 MB');

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;

    const validLargeFlac = new File(['flac-header'], 'Symphony_Master_95MB.flac', {
      type: 'audio/flac',
    });
    Object.defineProperty(validLargeFlac, 'size', { value: 95 * 1024 * 1024 });
    fireEvent.change(fileInput, { target: { files: [validLargeFlac] } });

    await waitFor(() => expect(onUploadAudio).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Symphony_Master_95MB.flac')).toBeInTheDocument();

    const tooLargeWav = new File(['wav-header'], 'TooLarge_101MB.wav', { type: 'audio/wav' });
    Object.defineProperty(tooLargeWav, 'size', { value: 101 * 1024 * 1024 });
    fireEvent.change(fileInput, { target: { files: [tooLargeWav] } });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('TooLarge_101MB.wav: Exceeds 100 MB server limit.');
  });
});
