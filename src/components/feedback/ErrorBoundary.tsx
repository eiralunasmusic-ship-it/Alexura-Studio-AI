import React from 'react';
import {
  detectBrowserLocale,
  getStoredLocale,
  getTranslations,
  type TranslationBundle,
} from '../../i18n/translations';
import { cn } from '../../utils/cn';
import { Button } from '../buttons/Button';

export type ErrorBoundaryLabels = TranslationBundle['errorBoundary'];

export interface ErrorBoundaryFallbackProps {
  error: Error;
  componentStack: string | null;
  resetErrorBoundary: () => void;
}

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode | ((props: ErrorBoundaryFallbackProps) => React.ReactNode);
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  onReset?: () => void;
  onReturnHome?: () => void;
  resetKeys?: readonly unknown[];
  labels?: Partial<ErrorBoundaryLabels>;
  variant?: 'fullscreen' | 'inline';
  className?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  componentStack: string | null;
  detailsOpen: boolean;
}

function haveResetKeysChanged(
  prevKeys?: readonly unknown[],
  nextKeys?: readonly unknown[]
): boolean {
  if (prevKeys === nextKeys) return false;
  if (!prevKeys || !nextKeys) return Boolean(prevKeys || nextKeys);
  if (prevKeys.length !== nextKeys.length) return true;
  return prevKeys.some((item, index) => !Object.is(item, nextKeys[index]));
}

function resolveFallbackLabels(overrides?: Partial<ErrorBoundaryLabels>): ErrorBoundaryLabels {
  let base: ErrorBoundaryLabels;
  try {
    const locale = getStoredLocale() ?? detectBrowserLocale();
    base = getTranslations(locale).errorBoundary;
  } catch {
    base = getTranslations('en').errorBoundary;
  }
  return overrides ? { ...base, ...overrides } : base;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    componentStack: null,
    detailsOpen: false,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    this.setState({
      componentStack: errorInfo.componentStack ?? null,
    });

    console.error('[Alexura ErrorBoundary] Runtime UI error caught:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (this.state.hasError && haveResetKeysChanged(prevProps.resetKeys, this.props.resetKeys)) {
      this.setState({
        hasError: false,
        error: null,
        componentStack: null,
        detailsOpen: false,
      });
    }
  }

  resetErrorBoundary = (): void => {
    this.setState({
      hasError: false,
      error: null,
      componentStack: null,
      detailsOpen: false,
    });
    this.props.onReset?.();
  };

  handleReturnHome = (): void => {
    this.setState({
      hasError: false,
      error: null,
      componentStack: null,
      detailsOpen: false,
    });
    this.props.onReturnHome?.();
  };

  handleReloadApp = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  toggleDetails = (): void => {
    this.setState((prev) => ({ detailsOpen: !prev.detailsOpen }));
  };

  render(): React.ReactNode {
    const { hasError, error, componentStack, detailsOpen } = this.state;
    const { children, fallback, onReturnHome, labels, variant = 'inline', className } = this.props;

    if (!hasError) {
      return children;
    }

    const activeError = error ?? new Error(resolveFallbackLabels(labels).unknownError);

    if (typeof fallback === 'function') {
      return fallback({
        error: activeError,
        componentStack,
        resetErrorBoundary: this.resetErrorBoundary,
      });
    }

    if (fallback !== undefined) {
      return fallback;
    }

    const copy = resolveFallbackLabels(labels);
    const errorMessage = activeError.message?.trim() ? activeError.message : copy.unknownError;
    const isFullscreen = variant === 'fullscreen';

    return (
      <div
        role="alert"
        aria-live="assertive"
        className={cn(
          'w-full flex items-center justify-center p-6',
          isFullscreen
            ? 'min-h-screen bg-surface text-on-surface'
            : 'min-h-[380px] py-12 text-on-surface',
          className
        )}
      >
        <div className="w-full max-w-xl bg-surface-container-low border border-outline-variant/40 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-error-container/25 border border-error/30 flex items-center justify-center shrink-0">
              <span
                className="material-symbols-outlined text-error text-[24px]"
                aria-hidden="true"
              >
                error_outline
              </span>
            </div>

            <div className="space-y-1.5 min-w-0 flex-1">
              <h2 className="font-headline text-lg sm:text-xl font-semibold text-on-surface tracking-tight">
                {copy.title}
              </h2>
              <p className="font-body-sm text-on-surface-variant leading-relaxed">
                {copy.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="primary"
              size="md"
              leftIcon="refresh"
              onClick={this.resetErrorBoundary}
            >
              {copy.tryAgainBtn}
            </Button>

            {onReturnHome && (
              <Button
                variant="secondary"
                size="md"
                leftIcon="dashboard"
                onClick={this.handleReturnHome}
              >
                {copy.returnDashboardBtn}
              </Button>
            )}

            {isFullscreen && !onReturnHome && (
              <Button
                variant="secondary"
                size="md"
                leftIcon="restart_alt"
                onClick={this.handleReloadApp}
              >
                {copy.reloadAppBtn}
              </Button>
            )}

            <button
              type="button"
              onClick={this.toggleDetails}
              aria-expanded={detailsOpen}
              className="ml-auto inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg font-body-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {detailsOpen ? 'expand_less' : 'expand_more'}
              </span>
              <span>{detailsOpen ? copy.hideDetailsBtn : copy.showDetailsBtn}</span>
            </button>
          </div>

          {detailsOpen && (
            <div className="border-t border-outline-variant/30 pt-4">
              <pre className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 font-mono text-xs text-error overflow-x-auto whitespace-pre-wrap break-words leading-relaxed max-h-56 overflow-y-auto">
                {errorMessage}
                {componentStack ? `\n${componentStack.trim()}` : ''}
              </pre>
            </div>
          )}
        </div>
      </div>
    );
  }
}
