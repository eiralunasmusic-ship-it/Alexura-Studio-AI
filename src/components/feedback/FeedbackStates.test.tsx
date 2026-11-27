import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { Toast } from './Toast';

describe('Feedback states', () => {
  it('renders EmptyState with optional action button callback', () => {
    const onAction = vi.fn();
    render(
      <EmptyState
        title="No matching productions"
        description="Reset your search or create a new reel."
        actionLabel="Reset Filters"
        onAction={onAction}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('No matching productions');
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('renders LoadingState in both spinner and skeleton modes', () => {
    const { rerender } = render(<LoadingState label="Syncing studio..." />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(status).toHaveTextContent('Syncing studio...');

    rerender(<LoadingState variant="skeleton" rows={3} label="Loading assets..." />);
    const skeleton = screen.getByRole('status', { name: 'Loading assets...' });
    expect(skeleton).toHaveAttribute('aria-busy', 'true');
    expect(skeleton.children.length).toBe(3);
  });

  it('renders ErrorState alert with retry and dismiss actions', () => {
    const onRetry = vi.fn();
    const onDismiss = vi.fn();
    render(
      <ErrorState
        title="Upload Error"
        message="File exceeds 50 MB server limit."
        onRetry={onRetry}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent('File exceeds 50 MB server limit.');
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('renders Toast notification and dismisses on click', () => {
    const onDismiss = vi.fn();
    render(
      <Toast
        toast={{
          id: 't-1',
          title: 'Master Saved',
          subtitle: 'ProRes 4444 queued',
          tone: 'success',
        }}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Master Saved');
    expect(screen.getByRole('status')).toHaveTextContent('ProRes 4444 queued');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Master Saved' }));
    expect(onDismiss).toHaveBeenCalledWith('t-1');
  });
});
