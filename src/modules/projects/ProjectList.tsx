import { EmptyState } from '../../components/feedback/EmptyState';
import { LoadingState } from '../../components/feedback/LoadingState';
import type { StudioProject } from '../../types/studio';

export interface ProjectListProps {
  projects: StudioProject[];
  selectedIds: string[];
  loading?: boolean;
  emptyTitle: string;
  emptyBody: string;
  resetLabel: string;
  onResetFilters: () => void;
  onToggleSelect: (id: string) => void;
  onOpenCopilot: (id: string) => void;
  onRename: (project: StudioProject) => void;
  onRestore: (project: StudioProject) => void;
  onDelete: (project: StudioProject) => void;
}

export function ProjectList({
  projects,
  selectedIds,
  loading = false,
  emptyTitle,
  emptyBody,
  resetLabel,
  onResetFilters,
  onToggleSelect,
  onOpenCopilot,
  onRename,
  onRestore,
  onDelete,
}: ProjectListProps) {
  if (loading) {
    return <LoadingState variant="skeleton" rows={4} label="Loading project list..." />;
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
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/25 overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-outline-variant/20 font-label-caps text-[10px] text-on-surface-variant bg-surface-container">
            <th className="p-3.5 w-10">Sel</th>
            <th className="p-3.5">Production</th>
            <th className="p-3.5">Format</th>
            <th className="p-3.5">Status</th>
            <th className="p-3.5">Size</th>
            <th className="p-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-outline-variant/15 text-[13px]">
          {projects.map((proj) => (
            <tr key={proj.id} className="hover:bg-surface-container/60">
              <td className="p-3.5">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(proj.id)}
                  onChange={() => onToggleSelect(proj.id)}
                  aria-label={`Select ${proj.title}`}
                  className="accent-primary cursor-pointer"
                />
              </td>
              <td className="p-3.5">
                <div className="font-semibold text-on-surface">{proj.title}</div>
                <div className="font-label-code-sm text-[11px] text-on-surface-variant">
                  {proj.guid} • {proj.audioTrack}
                </div>
              </td>
              <td className="p-3.5 font-label-code-sm text-[11.5px]">
                {proj.formatTag} ({proj.aspectRatio})
              </td>
              <td className="p-3.5 font-label-code-sm text-[11.5px] text-primary">
                {proj.status}
              </td>
              <td className="p-3.5 font-label-code-sm tabular-nums text-[12px]">
                {proj.sizeGb.toFixed(1)} GB
              </td>
              <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                {proj.status === 'Archived' ? (
                  <button
                    type="button"
                    onClick={() => onRestore(proj)}
                    className="px-3 py-1 rounded-lg bg-tertiary/15 text-tertiary text-[12px] font-medium cursor-pointer"
                  >
                    Restore
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenCopilot(proj.id)}
                    className="px-3 py-1 rounded-lg bg-primary/15 text-primary text-[12px] font-medium cursor-pointer"
                  >
                    Open
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRename(proj)}
                  className="px-3 py-1 rounded-lg bg-surface-container-high text-on-surface text-[12px] cursor-pointer"
                >
                  Rename
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(proj)}
                  className="px-3 py-1 rounded-lg bg-error-container/25 text-error text-[12px] cursor-pointer"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
