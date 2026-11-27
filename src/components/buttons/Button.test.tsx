import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('renders label and triggers onClick when clicked', () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" onClick={onClick}>
        Create Production
      </Button>
    );

    const btn = screen.getByRole('button', { name: 'Create Production' });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables button and exposes aria-busy when loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving...
      </Button>
    );

    const btn = screen.getByRole('button', { name: /Saving/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders left and right icons and fullWidth styling', () => {
    render(
      <Button leftIcon="add" rightIcon="arrow_forward" fullWidth>
        Next Step
      </Button>
    );

    const btn = screen.getByRole('button', { name: /Next Step/i });
    expect(btn.className).toContain('w-full');
    expect(btn.textContent).toContain('add');
    expect(btn.textContent).toContain('arrow_forward');
  });
});
