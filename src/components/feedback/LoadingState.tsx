import { cn } from '../../utils/cn';

export interface LoadingStateProps {
  label?: string;
  variant?: 'spinner' | 'skeleton';
  rows?: number;
  className?: string;
}

export function LoadingState({
  label = 'Loading workspace...',
  variant = 'spinner',
  rows = 3,
  className,
}: LoadingStateProps) {
  if (variant === 'skeleton') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={cn('space-y-3', className)}
      >
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-16 rounded-xl bg-surface-container-low border border-outline-variant/15 animate-pulse px-4 flex items-center justify-between gap-4"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3 w-1/3 rounded bg-surface-container-high" />
              <div className="h-2.5 w-1/2 rounded bg-surface-container" />
            </div>
            <div className="h-6 w-20 rounded-lg bg-surface-container-high" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        'p-8 rounded-2xl bg-surface-container-low border border-outline-variant/20 flex flex-col items-center justify-center gap-3 text-center',
        className
      )}
    >
      <span
        className="material-symbols-outlined text-[28px] text-primary animate-spin"
        aria-hidden="true"
      >
        sync
      </span>
      <span className="font-body-medium text-on-surface-variant">{label}</span>
    </div>
  );
}
