import { ProjectCard, type ProjectCardLabels } from '../../components/cards/ProjectCard';
import { EmptyState } from '../../components/feedback/EmptyState';
import { LoadingState } from '../../components/feedback/LoadingState';
import type { StudioProject } from '../../types/studio';

export interface ProjectGridProps {
  projects: StudioProject[];
  selectedIds: string[];
  openMenuId: string | null;
  loading?: boolean;
  emptyTitle: string;
  emptyBody: string;
  resetLabel: string;
  cardLabels: ProjectCardLabels;
  onResetFilters: () => void;
  onToggleSelect: (id: string) => void;
  onToggleMenu: (id: string) => void;
  onOpenCopilot: (id: string) => void;
  onOpenTimeline: (id: string) => void;
  onRename: (project: StudioProject) => void;
  onDuplicate: (id: string) => void;
  onKeepActive: (id: string) => void;
  onArchive: (project: StudioProject) => void;
  onRestore: (project: StudioProject) => void;
  onDelete: (project: StudioProject) => void;
}

export function ProjectGrid({
  projects,
  selectedIds,
  openMenuId,
  loading = false,
  emptyTitle,
  emptyBody,
  resetLabel,
  cardLabels,
  onResetFilters,
  onToggleSelect,
  onToggleMenu,
  onOpenCopilot,
  onOpenTimeline,
  onRename,
  onDuplicate,
  onKeepActive,
  onArchive,
  onRestore,
  onDelete,
}: ProjectGridProps) {
  if (loading) {
    return <LoadingState variant="skeleton" rows={3} label="Loading projects..." />;
  }

  if (projects.length === 0) {
    return (
      <EmptyState
        icon="folder_off"
        title={emptyTitle}
        description={emptyBody}
        actionLabel={resetLabel}
        onAction={onResetFilters}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      {projects.map((proj) => (
        <ProjectCard
          key={proj.id}
          project={proj}
          selected={selectedIds.includes(proj.id)}
          menuOpen={openMenuId === proj.id}
          labels={cardLabels}
          onToggleSelect={onToggleSelect}
          onToggleMenu={onToggleMenu}
          onOpenCopilot={onOpenCopilot}
          onOpenTimeline={onOpenTimeline}
          onRename={onRename}
          onDuplicate={onDuplicate}
          onKeepActive={onKeepActive}
          onArchive={onArchive}
          onRestore={onRestore}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
