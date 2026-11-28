import { ProjectCard, type ProjectCardLabels } from '../../components/cards/ProjectCard';
import { EmptyState } from '../../components/feedback/EmptyState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { en } from '../../i18n/en';
import type { StudioProject, SupportedLanguage } from '../../types/studio';

export interface ProjectGridProps {
  projects: StudioProject[];
  selectedIds: string[];
  openMenuId: string | null;
  loading?: boolean;
  loadingLabel?: string;
  emptyTitle: string;
  emptyBody: string;
  resetLabel: string;
  cardLabels: ProjectCardLabels;
  locale?: SupportedLanguage;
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
  loadingLabel = en.library.loadingProjectsLabel,
  emptyTitle,
  emptyBody,
  resetLabel,
  cardLabels,
  locale = 'en',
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
    return <LoadingState variant="skeleton" rows={3} label={loadingLabel} />;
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
          locale={locale}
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
