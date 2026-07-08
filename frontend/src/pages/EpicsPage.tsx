import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getCurrentUser, canCreateSprintOrEpicOrTask } from '../api/currentUser';

type Sprint = { id: string; name: string };
type UserOpt = { id: string; name: string };
type Epic = { id: string; title: string; stream?: string; status: string; sprintId: string };

export default function EpicsPage() {
  const user = getCurrentUser();
  const [epics, setEpics] = useState<Epic[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [progress, setProgress] = useState<Record<string, any>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ sprintId: '', title: '', stream: '', ownerId: '', targetDate: '' });
  const [error, setError] = useState<string | null>(null);

  const load = () => api.get('/epics').then((res) => setEpics(res.data));

  useEffect(() => {
    load();
    api.get('/sprints').then((res) => setSprints(res.data));
    api.get('/users').then((res) => setUsers(res.data));
  }, []);

  const loadProgress = async (epicId: string) => {
    const res = await api.get(`/epics/${epicId}/progress`);
    setProgress((p) => ({ ...p, [epicId]: res.data }));
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/epics', { ...form, createdBy: user?.id });
      setForm({ sprintId: '', title: '', stream: '', ownerId: '', targetDate: '' });
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create epic. Only Dev Lead / Test Lead / Manager can create epics.');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Epics</h2>
        {canCreateSprintOrEpicOrTask(user?.role) && (
          <button onClick={() => setShowForm((s) => !s)}>{showForm ? 'Cancel' : '+ New Epic'}</button>
        )}
      </div>

      {showForm && (
        <form onSubmit={create} className="card" style={{ marginBottom: 24 }}>
          <select value={form.sprintId} onChange={(e) => setForm({ ...form, sprintId: e.target.value })} required>
            <option value="">Select sprint...</option>
            {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input placeholder="Epic title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <input placeholder="Stream (e.g. Backend)" value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })} />
          <select value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })}>
            <option value="">Owner (optional)</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <label>Target date <input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} /></label>
          {error && <p style={{ color: 'red' }}>{error}</p>}
          <button type="submit">Create Epic</button>
        </form>
      )}

      <table width="100%" cellPadding={8}>
        <thead><tr><th>Title</th><th>Stream</th><th>Status</th><th>Progress</th></tr></thead>
        <tbody>
          {epics.map((e) => (
            <tr key={e.id}>
              <td>{e.title}</td>
              <td>{e.stream || '—'}</td>
              <td>{e.status}</td>
              <td>
                {progress[e.id] ? (
                  <span>{progress[e.id].completed}/{progress[e.id].totalTasks} tasks ({progress[e.id].percent}%)</span>
                ) : (
                  <button onClick={() => loadProgress(e.id)}>Load</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
