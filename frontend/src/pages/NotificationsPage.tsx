import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getCurrentUser } from '../api/currentUser';

type Notification = {
  id: string; type: string; message: string; priority: string; isRead: boolean; createdAt: string;
};

export default function NotificationsPage() {
  const user = getCurrentUser();
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const load = () => api.get('/notifications', { params: { userId: user?.id } }).then((res) => setNotifications(res.data));

  useEffect(load, []);

  const markRead = async (id: string, priority: string) => {
    let comment: string | undefined;
    if (['HIGH', 'CRITICAL'].includes(priority)) {
      comment = window.prompt('A comment is required to dismiss this — what did you do about it?') || undefined;
      if (!comment) return;
    }
    await api.patch(`/notifications/${id}/read`, { comment });
    load();
  };

  return (
    <div>
      <h2>Notifications</h2>
      {notifications.length === 0 && <p>No notifications yet.</p>}
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {notifications.map((n) => (
          <li
            key={n.id}
            className="card"
            style={{
              marginBottom: 8,
              opacity: n.isRead ? 0.6 : 1,
              borderLeft: `6px solid ${['HIGH', 'CRITICAL'].includes(n.priority) ? '#e74c3c' : '#3498db'}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <strong>{n.type.replace(/_/g, ' ')}</strong>
                <p style={{ margin: '4px 0' }}>{n.message}</p>
                <span style={{ fontSize: 12, color: '#7f8c8d' }}>{new Date(n.createdAt).toLocaleString()}</span>
              </div>
              {!n.isRead && <button onClick={() => markRead(n.id, n.priority)}>Mark read</button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
