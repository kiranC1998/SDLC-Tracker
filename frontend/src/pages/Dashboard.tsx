import { useEffect, useState } from 'react';
import { api } from '../api/client';

type Task = {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  reopenCount: number;
  timerStatus: 'NOT_STARTED' | 'RUNNING' | 'PAUSED';
  loggedHours: number | null;
};

// Mirrors the backend's classify() in sprints.module.ts `:id/health` exactly —
// same precedence and thresholds — per frontend-standards' rule that the two
// must never drift apart. Update both together if this rule ever changes.
function colorFor(task: Task): string {
  if (['CLOSED', 'PASSED', 'VERIFIED'].includes(task.status)) return '#2ecc71'; // green
  if (task.status === 'REOPENED') return '#e74c3c'; // red
  if (!task.dueDate) return '#3498db'; // blue - neutral, no deadline
  const hoursLeft = (new Date(task.dueDate).getTime() - Date.now()) / 3600000;
  if (hoursLeft < 0) return '#e74c3c'; // red - overdue
  if (hoursLeft <= 48) return '#f1c40f'; // yellow - near deadline
  return '#2ecc71'; // green - on track
}

export default function Dashboard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [priorityNotifications, setPriorityNotifications] = useState<any[]>([]);
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const loadTasks = () => {
    api.get('/tasks', { params: { assignedToId: user.id } }).then((res) => setTasks(res.data));
  };

  useEffect(() => {
    loadTasks();
    // Priority items (e.g. Bug Acknowledgement Requests) surface immediately on login,
    // per PRD §5 — not just buried in the notifications list.
    api.get('/notifications/priority', { params: { userId: user.id } }).then((res) => setPriorityNotifications(res.data));
  }, []);

  const dismissPriorityNotification = async (id: string) => {
    const comment = window.prompt('A comment is required to dismiss this — what did you do about it?');
    if (!comment) return;
    await api.patch(`/notifications/${id}/read`, { comment });
    setPriorityNotifications((list) => list.filter((n) => n.id !== id));
  };

  const startTimer = async (taskId: string) => {
    const runningElsewhere = tasks.find((t) => t.id !== taskId && t.timerStatus === 'RUNNING');
    let isAdhocInterrupted = false;
    let interruptionReason: string | undefined;
    if (runningElsewhere) {
      isAdhocInterrupted = window.confirm(
        `You have a timer running on "${runningElsewhere.title}". Starting this task will pause it — was that an interruption?`,
      );
      if (isAdhocInterrupted) {
        interruptionReason = window.prompt('Briefly, what caused the interruption?') || undefined;
      }
    }
    await api.post(`/tasks/${taskId}/timer/start`, { userId: user.id, isAdhocInterrupted, interruptionReason });
    loadTasks();
  };

  const pauseTimer = async (taskId: string) => {
    await api.post(`/tasks/${taskId}/timer/pause`, { userId: user.id });
    loadTasks();
  };

  const counts = {
    open: tasks.filter((t) => !['CLOSED', 'PASSED'].includes(t.status)).length,
    closed: tasks.filter((t) => ['CLOSED', 'PASSED'].includes(t.status)).length,
    highPriority: tasks.filter((t) => t.priority === 'HIGH' || t.priority === 'CRITICAL').length,
    reopened: tasks.filter((t) => t.status === 'REOPENED').length,
  };

  return (
    <div data-testid="dashboard-page">
      {priorityNotifications.length > 0 && (
        <div
          data-testid="priority-notification-modal"
          style={{
            border: '2px solid #e74c3c',
            borderRadius: 8,
            padding: 16,
            marginBottom: 20,
            background: '#fdecea',
          }}
        >
          <strong>⚠ Action required before you continue</strong>
          {priorityNotifications.map((n) => (
            <div key={n.id} style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
              <span>{n.message}</span>
              <button onClick={() => dismissPriorityNotification(n.id)}>Go to item / Dismiss</button>
            </div>
          ))}
        </div>
      )}
      <h2>My Dashboard</h2>
      <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
        <StatTile label="Open" value={counts.open} color="#3498db" testId="stat-open" />
        <StatTile label="Closed" value={counts.closed} color="#2ecc71" testId="stat-closed" />
        <StatTile label="High Priority Open" value={counts.highPriority} color="#f1c40f" testId="stat-high-priority" />
        <StatTile label="Reopened (needs attention)" value={counts.reopened} color="#e74c3c" testId="stat-reopened" />
      </div>

      <table width="100%" cellPadding={8} data-testid="task-table">
        <thead>
          <tr><th>Title</th><th>Status</th><th>Priority</th><th>Due</th><th>Logged</th><th>Timer</th></tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id} data-testid={`task-row-${t.id}`} style={{ borderLeft: `6px solid ${colorFor(t)}` }}>
              <td>{t.title}</td>
              <td>{t.status}</td>
              <td>{t.priority}</td>
              <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</td>
              <td>{t.loggedHours ?? 0}h</td>
              <td>
                {t.timerStatus === 'RUNNING' ? (
                  <button data-testid={`timer-pause-${t.id}`} onClick={() => pauseTimer(t.id)}>⏸ Pause</button>
                ) : (
                  <button data-testid={`timer-start-${t.id}`} onClick={() => startTimer(t.id)}>▶ Start</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StatTile({ label, value, color, testId }: { label: string; value: number; color: string; testId: string }) {
  return (
    <div data-testid={testId} style={{ border: `2px solid ${color}`, borderRadius: 8, padding: 16, minWidth: 140 }}>
      <div style={{ fontSize: 28, fontWeight: 700 }}>{value}</div>
      <div style={{ fontSize: 13, opacity: 0.75 }}>{label}</div>
    </div>
  );
}
