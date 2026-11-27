import React from 'react';
import { BUTTON_SIZE_STYLES, BUTTON_VARIANT_STYLES } from '../../styles/variants';
import type { ButtonSize, ButtonVariant } from '../../types/components';
import { cn } from '../../utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: string;
  rightIcon?: string;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  fullWidth = false,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 disabled:opacity-45 disabled:cursor-not-allowed',
        BUTTON_VARIANT_STYLES[variant],
        BUTTON_SIZE_STYLES[size],
        fullWidth && 'w-full',
        className
      )}
      {...rest}
    >
      {loading ? (
        <span className="material-symbols-outlined text-[16px] animate-spin" aria-hidden="true">
          sync
        </span>
      ) : (
        leftIcon && (
          <span className="material-symbols-outlined text-[17px] shrink-0" aria-hidden="true">
            {leftIcon}
          </span>
        )
      )}
      <span>{children}</span>
      {!loading && rightIcon && (
        <span className="material-symbols-outlined text-[17px] shrink-0" aria-hidden="true">
          {rightIcon}
        </span>
      )}
    </button>
  );
}
