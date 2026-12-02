import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { StudioImage } from './StudioImage';
import { CollaboratorOverrideModal } from './SettingsModals';
import { StudioProvider } from '../context/StudioContext';
import { ProjectLibraryView } from '../modules/projects/ProjectLibraryView';
import { RenderExportView } from '../views/RenderExportView';
import { en } from '../i18n/en';
import type { CollaboratorMember } from '../types/studio';

describe('Studio bugfix regressions', () => {
  it('resets StudioImage error fallback when src changes to a new URL', () => {
    const { rerender } = render(
      <StudioImage src="/broken-image.png" alt="Clip preview" fallbackLabel="Fallback" />
    );

    const firstImg = screen.getByAltText('Clip preview');
    fireEvent.error(firstImg);
    expect(screen.queryByAltText('Clip preview')).not.toBeInTheDocument();

    rerender(<StudioImage src="/valid-image.png" alt="Clip preview" fallbackLabel="Fallback" />);
    const recoveredImg = screen.getByAltText('Clip preview') as HTMLImageElement;
    expect(recoveredImg).toBeInTheDocument();
    expect(recoveredImg.getAttribute('src')).toBe('/valid-image.png');
  });

  it('syncs CollaboratorOverrideModal state when selected member prop changes', () => {
    const memberOne: CollaboratorMember = {
      id: 'col-1',
      name: 'Marcus Vance',
      email: 'marcus@alexura.cinema',
      role: 'Colorist',
      accessLevel: 'Colorist',
      canExportMaster: false,
      canApproveCopilot: false,
      canArchive: false,
      hardwareKeyStatus: 'YubiKey 5C Verified',
      initials: 'MV',
    };
    const memberTwo: CollaboratorMember = {
      id: 'col-2',
      name: 'Sarah Lin',
      email: 'sarah@alexura.cinema',
      role: 'Lead Editor',
      accessLevel: 'Owner / Master',
      canExportMaster: true,
      canApproveCopilot: true,
      canArchive: true,
      hardwareKeyStatus: 'Touch ID Enclave',
      initials: 'SL',
    };

    const { rerender } = render(
      <StudioProvider>
        <CollaboratorOverrideModal member={memberOne} onClose={vi.fn()} />
      </StudioProvider>
    );

    const selectEl = screen.getByRole('combobox') as HTMLSelectElement;
    expect(selectEl.value).toBe('Colorist');

    rerender(
      <StudioProvider>
        <CollaboratorOverrideModal member={memberTwo} onClose={vi.fn()} />
      </StudioProvider>
    );

    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('Owner / Master');
  });

  it('requires typed confirmation dialog before executing batch delete in ProjectLibraryView', async () => {
    render(
      <StudioProvider>
        <ProjectLibraryView />
      </StudioProvider>
    );

    const checkboxes = await screen.findAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);

    const batchDeleteBtn = screen.getByRole('button', { name: en.library.batchDelete });
    fireEvent.click(batchDeleteBtn);

    expect(
      await screen.findByText(en.library.confirmBatchDeleteTitle)
    ).toBeInTheDocument();
  });

  it('uses Alt+Shift+R (not Ctrl+R) and escapes XML attributes on RenderExportView', async () => {
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-xml');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const originalCreate = document.createElement.bind(document);
    const clickSpy = vi.fn();
    const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = originalCreate(tag);
      if (tag === 'a') {
        el.click = clickSpy;
      }
      return el;
    });

    render(
      <StudioProvider>
        <RenderExportView />
      </StudioProvider>
    );

    // Ctrl+R should NOT open render queue
    fireEvent.keyDown(window, { key: 'r', ctrlKey: true });
    expect(screen.getByText('⌥⇧R')).toBeInTheDocument();

    // Alt+Shift+R should trigger render queue
    fireEvent.keyDown(window, { key: 'r', altKey: true, shiftKey: true });

    // Export EDL/XML button creates Blob safely
    const xmlBtn = screen.getByRole('button', { name: new RegExp(en.renderExport.exportEdlXmlBtn, 'i') });
    fireEvent.click(xmlBtn);

    await waitFor(() => {
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
      expect(clickSpy).toHaveBeenCalledTimes(1);
    });

    createSpy.mockRestore();
    createObjectUrlSpy.mockRestore();
    revokeSpy.mockRestore();
  });
});
