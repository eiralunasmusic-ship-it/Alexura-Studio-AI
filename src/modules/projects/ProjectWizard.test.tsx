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
});
