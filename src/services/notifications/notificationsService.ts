import type { Notification } from '../../types/studio';
import { studioApiClient } from '../api/client';

export const notificationsService = {
  async create(
    input: Omit<Notification, 'id' | 'createdAt' | 'read'>
  ): Promise<Notification> {
    const res = await studioApiClient.request<{ notification: Notification }>(
      '/api/notifications',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    );
    return res.notification;
  },

  async markRead(id: string): Promise<Notification> {
    const res = await studioApiClient.request<{ notification: Notification }>(
      `/api/notifications/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ read: true }),
      }
    );
    return res.notification;
  },

  async markAllRead(): Promise<Notification[]> {
    const res = await studioApiClient.request<{ notifications: Notification[] }>(
      '/api/notifications/read-all',
      { method: 'POST' }
    );
    return res.notifications;
  },

  async delete(id: string): Promise<void> {
    await studioApiClient.request(`/api/notifications/${id}`, { method: 'DELETE' });
  },
};
