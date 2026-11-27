import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LanguageSwitcher } from './LanguageSwitcher';
import { NotificationCenter } from './NotificationCenter';

describe('LanguageSwitcher & NotificationCenter', () => {
  it('switches languages in dropdown mode and closes on Escape', () => {
    const onChange = vi.fn();
    render(<LanguageSwitcher language="en" onChange={onChange} />);

    const trigger = screen.getByRole('button', { name: 'Interface Language' });
    fireEvent.click(trigger);

    const frOption = screen.getByRole('option', { name: /Français/i });
    expect(frOption).toBeInTheDocument();
    fireEvent.click(frOption);
    expect(onChange).toHaveBeenCalledWith('fr');

    fireEvent.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('supports segmented language switcher mode', () => {
    const onChange = vi.fn();
    render(<LanguageSwitcher language="fr" variant="segmented" onChange={onChange} />);

    const zhBtn = screen.getByRole('button', { name: '中文' });
    fireEvent.click(zhBtn);
    expect(onChange).toHaveBeenCalledWith('zh-CN');
  });

  it('renders unread count, marks read, navigates, and dismisses in NotificationCenter', () => {
    const onMarkRead = vi.fn();
    const onMarkAllRead = vi.fn();
    const onDismiss = vi.fn();
    const onNavigate = vi.fn();
    const onToggle = vi.fn();

    render(
      <NotificationCenter
        open
        unreadCount={1}
        titleLabel="Studio Notifications"
        unreadLabel="unread"
        markAllReadLabel="Mark all read"
        emptyLabel="No notifications"
        notifications={[
          {
            id: 'n-1',
            title: 'Render Complete',
            message: 'Neon Horizon 4K ProRes ready',
            createdAt: '2m ago',
            read: false,
            category: 'render',
            severity: 'success',
            targetScreen: 'export-studio',
          },
        ]}
        onToggle={onToggle}
        onMarkRead={onMarkRead}
        onMarkAllRead={onMarkAllRead}
        onDismiss={onDismiss}
        onNavigate={onNavigate}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(onMarkAllRead).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByText('Render Complete'));
    expect(onMarkRead).toHaveBeenCalledWith('n-1');
    expect(onNavigate).toHaveBeenCalledWith('export-studio');

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Render Complete' }));
    expect(onDismiss).toHaveBeenCalledWith('n-1');
  });
});
