import type { ButtonSize, ButtonVariant, CardVariant, StatusTone } from '../types/components';

export const BUTTON_VARIANT_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary hover:bg-primary-container text-on-primary shadow-[0_0_20px_rgba(171,199,255,0.22)] border border-transparent',
  secondary:
    'bg-surface-container-high hover:bg-surface-container-highest text-on-surface border border-outline-variant/30',
  softPrimary:
    'bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30',
  softSecondary:
    'bg-secondary/15 hover:bg-secondary/25 text-secondary border border-secondary/35',
  success:
    'bg-tertiary hover:bg-tertiary-container text-on-tertiary border border-transparent',
  softSuccess:
    'bg-tertiary/15 hover:bg-tertiary/25 text-tertiary border border-tertiary/30',
  danger:
    'bg-error hover:bg-error/90 text-on-error border border-transparent',
  softDanger:
    'bg-error-container/30 hover:bg-error-container/50 text-error border border-error/35',
  ghost:
    'bg-transparent hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-transparent',
  outline:
    'bg-surface-container-low hover:bg-surface-container text-on-surface border border-outline-variant/25',
};

export const BUTTON_SIZE_STYLES: Record<ButtonSize, string> = {
  xs: 'px-2.5 py-1 rounded-lg text-[11.5px]',
  sm: 'px-3 py-1.5 rounded-lg text-[12px]',
  md: 'px-4 py-2 rounded-xl text-[13px]',
  lg: 'px-5 py-2.5 rounded-xl text-[13.5px]',
};

export const CARD_VARIANT_STYLES: Record<CardVariant, string> = {
  default: 'rounded-2xl bg-surface-container-low border border-outline-variant/25',
  elevated: 'rounded-2xl bg-surface-container border border-outline-variant/30 shadow-[0_16px_40px_rgba(0,0,0,0.45)]',
  interactive:
    'rounded-2xl bg-surface-container-low border border-outline-variant/25 hover:border-primary/40 transition-colors',
  selected:
    'rounded-2xl bg-surface-container-low border border-primary shadow-[0_0_0_1px_rgba(171,199,255,0.4)]',
  muted: 'rounded-2xl bg-surface-container-low border border-secondary/30 opacity-90',
};

export const TONE_BORDER_TEXT_STYLES: Record<StatusTone, string> = {
  info: 'border-primary/40 text-primary',
  success: 'border-tertiary/50 text-tertiary',
  warning: 'border-secondary/50 text-secondary',
  error: 'border-error/50 text-error',
};

export const TONE_BADGE_STYLES: Record<StatusTone, string> = {
  info: 'bg-primary/15 text-primary border-primary/35',
  success: 'bg-tertiary/15 text-tertiary border-tertiary/35',
  warning: 'bg-secondary/15 text-secondary border-secondary/35',
  error: 'bg-error-container/35 text-error border-error/40',
};

export const INPUT_BASE_CLASSES =
  'w-full px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/30 text-[13px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus:border-primary transition-colors disabled:opacity-50';
