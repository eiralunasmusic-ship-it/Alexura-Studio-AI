import { CARD_VARIANT_STYLES } from '../../styles/variants';
import { cn } from '../../utils/cn';

export interface StatCardProps {
  label: string;
  value: string | number;
  detail: string;
  icon: string;
  accent?: 'primary' | 'secondary' | 'tertiary';
  progressPercent?: number;
  className?: string;
}

export function StatCard({
  label,
  value,
  detail,
  icon,
  accent = 'primary',
  progressPercent,
  className,
}: StatCardProps) {
  const iconTone =
    accent === 'secondary'
      ? 'text-secondary'
      : accent === 'tertiary'
        ? 'text-tertiary'
        : 'text-primary';

  const valueTone =
    accent === 'tertiary'
      ? 'text-tertiary'
      : accent === 'primary'
        ? 'text-primary'
        : 'text-on-surface';

  return (
    <div
      className={cn(
        CARD_VARIANT_STYLES.default,
        'p-4 rounded-xl border-outline-variant/20 flex flex-col justify-between gap-2.5',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="font-label-caps text-[10px] text-on-surface-variant">
          {label}
        </span>
        <span className={cn('material-symbols-outlined text-[20px]', iconTone)} aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className={cn('text-2xl font-bold tabular-nums', valueTone)}>
          {value}
        </span>
        <span className="font-label-code-sm text-[11px] text-on-surface-variant truncate">
          {detail}
        </span>
      </div>
      {progressPercent !== undefined && (
        <div className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-tertiary"
            style={{ width: `${Math.max(8, Math.min(100, progressPercent))}%` }}
          />
        </div>
      )}
    </div>
  );
}
