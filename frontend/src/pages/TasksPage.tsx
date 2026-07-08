import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getCurrentUser, canCreateSprintOrEpicOrTask, canLogDeployment } from '../api/currentUser';

const STATUS_OPTIONS = [
  'OPEN', 'IN_PROGRESS', 'BLOCKED', 'DEV_COMPLETE', 'READY_FOR_TEST',
  'IN_TESTING', 'PASSED', 'FAILED', 'REOPENED', 'CLOSED',
];

type Task = {
  id: string; title: string; status: string; priority: string; dueDate: string | null;
  version: number; sprintId: string; epicId: string | null; assignedTo?: { name: string };
};
type Sprint = { id: string; name: string };
type Epic = { id: string; title: string; sprintId: string };
type UserOpt = { id: string; name: string };

export default function TasksPage() {
  const user = getCurrentUser();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [epics, setEpics] = useState<Epic[]>([]);
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ sprintId: '', epicId: '', title: '', priority: 'MEDIUM', dueDate: '', assignedToId: '' });
  const [error, setError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<Record<string, string>>({});

  const load = () => api.get('/tasks').then((res) => setTasks(res.data));

  useEffect(() => {
    load();
    api.get('/sprints').then((res) => setSprints(res.data));
    api.get('/epics').then((res) => setEpics(res.data));
    api.get('/users').then((res) => setUsers(res.data));
  }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/tasks', { ...form, epicId: form.epicId || undefined, createdById: user?.id });
      setForm({ sprintId: '', epicId: '', title: '', priority: 'MEDIUM', dueDate: '', assignedToId: '' });
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create task. Only Dev Lead / Test Lead / Manager can create tasks.');
    }
  };

  const changeStatus = async (task: Task, status: string) => {
    setStatusError((e) => ({ ...e, [task.id]: '' }));
    try {
      await api.patch(`/tasks/${task.id}/status`, { status, expectedVersion: task.version });
      load();
    } catch (err: any) {
      setStatusError((e) => ({ ...e, [task.id]: err?.response?.data?.message || 'Status change failed.' }));
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Tasks</h2>
        {canCreateSprintOrEpicOrTask(user?.role) && (
          <button onClick={() => setShowForm((s) => !s)}>{showForm ? 'Cancel' : '+ New Task'}</button>
        )}
      </div>

      {showForm && (
        <form onSubmit={create} className="card" style={{ marginBottom: 24 }}>
          <select value={form.sprintId} onChange={(e) => setForm({ ...form, sprintId: e.target.value })} required>
            <option value="">Select sprint...</option>
            {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={form.epicId} onChange={(e) => setForm({ ...form, epicId: e.target.value })}>
            <option value="">No epic (standalone task)</option>
            {epics.filter((ep) => ep.sprintId === form.sprintId).map((ep) => <option key={ep.id} value={ep.id}>{ep.title}</option>)}
          </select>
          <input placeholder="Task title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
          <select value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}>
            <option value="">Assign to...</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <label>Due date <input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} /></label>
          {error && <p style={{ color: 'red' }}>{error}</p>}
          <button type="submit">Create Task</button>
        </form>
      )}

      {canLogDeployment(user?.role) && <DeploymentLogger tasks={tasks} userId={user?.id} onLogged={load} />}

      <table width="100%" cellPadding={8}>
        <thead><tr><th>Title</th><th>Priority</th><th>Assigned</th><th>Due</th><th>Status</th></tr></thead>
        <tbody>
          {tasks.map((t) => (
            <tr key={t.id}>
              <td>{t.title}</td>
              <td>{t.priority}</td>
              <td>{t.assignedTo?.name || 'Unassigned'}</td>
              <td>{t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</td>
              <td>
                <select value={t.status} onChange={(e) => changeStatus(t, e.target.value)}>
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {statusError[t.id] && <div style={{ color: 'red', fontSize: 12 }}>{statusError[t.id]}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Compact panel for Dev Leads to log a deployment, unlocking the testable gate
// for the tasks included (PRD §12.3).
function DeploymentLogger({ tasks, userId, onLogged }: { tasks: Task[]; userId?: string; onLogged: () => void }) {
  const [environment, setEnvironment] = useState('QA');
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  const toggle = (id: string) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const submit = async () => {
    if (!selected.length) return;
    await api.post('/deployments', { environment, deployedById: userId, includedTaskIds: selected });
    setMessage(`Logged deployment of ${selected.length} task(s) to ${environment}.`);
    setSelected([]);
    onLogged();
  };

  return (
    <details className="card" style={{ marginBottom: 24 }}>
      <summary>Log a Deployment (unlocks Ready-for-Test for included tasks)</summary>
      <div style={{ marginTop: 12 }}>
        <input placeholder="Environment (e.g. QA)" value={environment} onChange={(e) => setEnvironment(e.target.value)} />
        <div style={{ maxHeight: 160, overflowY: 'auto', margin: '8px 0' }}>
          {tasks.filter((t) => t.status === 'DEV_COMPLETE').map((t) => (
            <label key={t.id} style={{ display: 'block' }}>
              <input type="checkbox" checked={selected.includes(t.id)} onChange={() => toggle(t.id)} /> {t.title}
            </label>
          ))}
        </div>
        <button onClick={submit}>Log Deployment</button>
        {message && <p style={{ fontSize: 13, color: 'green' }}>{message}</p>}
      </div>
    </details>
  );
}
