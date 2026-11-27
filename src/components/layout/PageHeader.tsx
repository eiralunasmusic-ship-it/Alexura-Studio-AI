import React from 'react';
import { cn } from '../../utils/cn';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  eyebrowTone?: 'primary' | 'secondary' | 'tertiary';
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  eyebrowTone = 'primary',
  actions,
  className,
}: PageHeaderProps) {
  const toneClass =
    eyebrowTone === 'secondary'
      ? 'text-secondary'
      : eyebrowTone === 'tertiary'
        ? 'text-tertiary'
        : 'text-primary';

  return (
    <header
      className={cn(
        'flex flex-col md:flex-row md:items-center justify-between gap-4',
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && (
          <div className={cn('font-label-caps text-[10px] mb-1', toneClass)}>
            {eyebrow}
          </div>
        )}
        <h1 className="font-headline-lg text-on-surface">{title}</h1>
        {subtitle && (
          <p className="font-body-sm text-on-surface-variant mt-0.5">{subtitle}</p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </header>
  );
}
