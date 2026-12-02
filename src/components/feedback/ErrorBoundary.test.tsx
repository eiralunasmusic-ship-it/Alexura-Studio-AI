import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getTranslations, LOCALE_STORAGE_KEY } from '../../i18n/translations';
import { ErrorBoundary } from './ErrorBoundary';

function CrashableView({
  shouldThrow,
  message = 'Timeline shader pipeline failed',
}: {
  shouldThrow: boolean;
  message?: string;
}) {
  if (shouldThrow) {
    throw new Error(message);
  }
  return <div>Workspace content healthy</div>;
}

describe('ErrorBoundary', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.localStorage.clear();
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    window.localStorage.clear();
  });

  it('renders children normally when no runtime error occurs', () => {
    render(
      <ErrorBoundary>
        <CrashableView shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Workspace content healthy')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('catches runtime JS errors, displays Try again fallback, and recovers on reset', () => {
    const onError = vi.fn();
    const onReset = vi.fn();

    const { rerender } = render(
      <ErrorBoundary onError={onError} onReset={onReset}>
        <CrashableView shouldThrow={true} />
      </ErrorBoundary>
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Something went wrong');
    expect(onError).toHaveBeenCalledTimes(1);

    const detailsToggle = screen.getByRole('button', { name: /Show technical details/i });
    expect(detailsToggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(detailsToggle);
    expect(detailsToggle).toHaveAttribute('aria-expanded', 'true');
    expect(alert).toHaveTextContent('Timeline shader pipeline failed');

    rerender(
      <ErrorBoundary onError={onError} onReset={onReset}>
        <CrashableView shouldThrow={false} />
      </ErrorBoundary>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Workspace content healthy')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('automatically resets when resetKeys change', () => {
    const { rerender } = render(
      <ErrorBoundary resetKeys={['timeline', 'proj-1']}>
        <CrashableView shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    rerender(
      <ErrorBoundary resetKeys={['dashboard', 'proj-1']}>
        <CrashableView shouldThrow={false} />
      </ErrorBoundary>
    );

    expect(screen.getByText('Workspace content healthy')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('supports Return to Dashboard action when onReturnHome is provided', () => {
    const onReturnHome = vi.fn();

    render(
      <ErrorBoundary onReturnHome={onReturnHome}>
        <CrashableView shouldThrow={true} />
      </ErrorBoundary>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Return to Dashboard' }));
    expect(onReturnHome).toHaveBeenCalledTimes(1);
  });

  it('supports standalone localized fallback and explicit translation overrides', () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, 'fr');

    const { rerender } = render(
      <ErrorBoundary variant="fullscreen">
        <CrashableView shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Une erreur est survenue');
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument();

    rerender(
      <ErrorBoundary variant="inline" labels={getTranslations('zh-CN').errorBoundary}>
        <CrashableView shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent('出现了一些问题');
    expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
  });
});
