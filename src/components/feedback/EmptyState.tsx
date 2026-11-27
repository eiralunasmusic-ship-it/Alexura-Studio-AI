import { Button } from '../buttons/Button';
import { cn } from '../../utils/cn';

export interface EmptyStateProps {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon = 'folder_off',
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      role="status"
      className={cn(
        'p-12 rounded-2xl bg-surface-container-low border border-outline-variant/20 text-center space-y-3',
        className
      )}
    >
      <span
        className="material-symbols-outlined text-[40px] text-on-surface-variant"
        aria-hidden="true"
      >
        {icon}
      </span>
      <h3 className="font-headline-md text-on-surface">{title}</h3>
      <p className="font-body-sm text-on-surface-variant max-w-md mx-auto">
        {description}
      </p>
      {actionLabel && onAction && (
        <div className="pt-1">
          <Button variant="primary" size="md" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
