import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProjectGrid } from '../../modules/projects/ProjectGrid';
import { ProjectList } from '../../modules/projects/ProjectList';
import type { StudioProject } from '../../types/studio';
import { ProjectCard } from './ProjectCard';

const SAMPLE_PROJECTS: StudioProject[] = [
  {
    id: 'proj-1',
    title: 'Neon Horizon',
    guid: 'AX-101',
    slug: 'neon-horizon',
    description: 'Cyberpunk rain visual',
    language: 'en',
    interface_locale: 'en',
    song_language: 'en',
    lyrics_language: 'en',
    output_subtitle_language: 'en',
    paradigm: 'Music Video',
    formatTag: '4K HDR',
    aspectRatio: '2.39:1',
    resolution: '3840 × 1606',
    fps: '23.976 FPS',
    colorSpace: 'ACEScct 16-bit HDR',
    bpm: 128,
    duration: '03:48',
    audioTrack: 'Neon_Master.wav',
    status: 'Active',
    sizeGb: 42.5,
    updatedAt: 'Today',
    thumbnail: '/test.jpg',
    scenesCount: 14,
    autoArchiveDaysRemaining: 4,
  },
  {
    id: 'proj-2',
    title: 'Archived Echoes',
    guid: 'AX-102',
    slug: 'archived-echoes',
    description: 'Vault master',
    language: 'fr',
    interface_locale: 'fr',
    song_language: 'fr',
    lyrics_language: 'fr',
    output_subtitle_language: 'en',
    paradigm: 'Audio Visualizer',
    formatTag: 'Dolby Vision',
    aspectRatio: '16:9',
    resolution: '3840 × 2160',
    fps: '24.000 FPS',
    colorSpace: 'ACEScct 16-bit HDR',
    bpm: 112,
    duration: '04:10',
    audioTrack: 'Echoes.flac',
    status: 'Archived',
    sizeGb: 18.0,
    updatedAt: '30d ago',
    thumbnail: '/test2.jpg',
    scenesCount: 8,
    archiveReason: 'Completed tour cycle',
  },
];

const CARD_LABELS = {
  renameAction: 'Rename',
  duplicateAction: 'Duplicate',
  archiveAction: 'Archive',
  restoreAction: 'Restore',
  deleteAction: 'Delete',
};

describe('ProjectCard, ProjectGrid, and ProjectList', () => {
  it('renders active ProjectCard actions and handles menu click callbacks', () => {
    const onRename = vi.fn();
    const onKeepActive = vi.fn();
    render(
      <ProjectCard
        project={SAMPLE_PROJECTS[0]}
        selected={false}
        menuOpen
        labels={CARD_LABELS}
        onToggleSelect={vi.fn()}
        onToggleMenu={vi.fn()}
        onOpenCopilot={vi.fn()}
        onOpenTimeline={vi.fn()}
        onRename={onRename}
        onDuplicate={vi.fn()}
        onKeepActive={onKeepActive}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText('Auto-Archive in 4d')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: /Rename/i }));
    expect(onRename).toHaveBeenCalledWith(SAMPLE_PROJECTS[0]);

    fireEvent.click(screen.getByRole('button', { name: 'Keep Active' }));
    expect(onKeepActive).toHaveBeenCalledWith('proj-1');
  });

  it('shows EmptyState in ProjectGrid and resets filters on click', () => {
    const onReset = vi.fn();
    render(
      <ProjectGrid
        projects={[]}
        selectedIds={[]}
        openMenuId={null}
        emptyTitle="No matching projects"
        emptyBody="Try clearing filters."
        resetLabel="Reset Filters"
        cardLabels={CARD_LABELS}
        onResetFilters={onReset}
        onToggleSelect={vi.fn()}
        onToggleMenu={vi.fn()}
        onOpenCopilot={vi.fn()}
        onOpenTimeline={vi.fn()}
        onRename={vi.fn()}
        onDuplicate={vi.fn()}
        onKeepActive={vi.fn()}
        onArchive={vi.fn()}
        onRestore={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('renders ProjectList rows for active and archived items', () => {
    const onRestore = vi.fn();
    const onOpenCopilot = vi.fn();
    render(
      <ProjectList
        projects={SAMPLE_PROJECTS}
        selectedIds={['proj-1']}
        emptyTitle="None"
        emptyBody="Empty"
        resetLabel="Reset"
        onResetFilters={vi.fn()}
        onToggleSelect={vi.fn()}
        onOpenCopilot={onOpenCopilot}
        onRename={vi.fn()}
        onRestore={onRestore}
        onDelete={vi.fn()}
      />
    );

    expect(screen.getByText('Neon Horizon')).toBeInTheDocument();
    expect(screen.getByText('Archived Echoes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(onOpenCopilot).toHaveBeenCalledWith('proj-1');

    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(onRestore).toHaveBeenCalledWith(SAMPLE_PROJECTS[1]);
  });
});
