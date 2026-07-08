import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getCurrentUser } from '../api/currentUser';

type Bug = {
  id: string; title: string; severity: string; priority: string; status: string; ackStatus: string;
  sprintId: string; reopenCount: number;
};
type Sprint = { id: string; name: string };
type UserOpt = { id: string; name: string };
type Assignee = { userId: string; status: string; stream?: string };

export default function BugsPage() {
  const user = getCurrentUser();
  const [bugs, setBugs] = useState<Bug[]>([]);
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [users, setUsers] = useState<UserOpt[]>([]);
  const [assigneesByBug, setAssigneesByBug] = useState<Record<string, Assignee[]>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    sprintId: '', title: '', description: '', severity: 'MEDIUM', priority: 'MEDIUM', assigneeUserIds: [] as string[],
  });
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<Record<string, string>>({});

  const load = () => api.get('/bugs').then((res) => setBugs(res.data));

  useEffect(() => {
    load();
    api.get('/sprints').then((res) => setSprints(res.data));
    api.get('/users').then((res) => setUsers(res.data));
  }, []);

  const loadAssignees = async (bugId: string) => {
    const res = await api.get(`/bugs/${bugId}/assignees`);
    setAssigneesByBug((a) => ({ ...a, [bugId]: res.data }));
  };

  const toggleAssignee = (id: string) => {
    setForm((f) => ({
      ...f,
      assigneeUserIds: f.assigneeUserIds.includes(id)
        ? f.assigneeUserIds.filter((x) => x !== id)
        : [...f.assigneeUserIds, id],
    }));
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/bugs', { ...form, reportedById: user?.id });
      setForm({ sprintId: '', title: '', description: '', severity: 'MEDIUM', priority: 'MEDIUM', assigneeUserIds: [] });
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create bug.');
    }
  };

  const setAssigneeStatus = async (bugId: string, userId: string, status: 'FIXED' | 'REJECTED') => {
    const comment = window.prompt(`Comment for marking ${status} (required):`);
    if (!comment) return;
    try {
      await api.patch(`/bugs/${bugId}/assignees/${userId}/status`, { status, comment });
      loadAssignees(bugId);
      load();
    } catch (err: any) {
      setActionError((a) => ({ ...a, [bugId]: err?.response?.data?.message || 'Action failed.' }));
    }
  };

  const acknowledge = async (bugId: string) => {
    const comment = window.prompt('Acknowledgement comment (required):');
    if (!comment) return;
    await api.patch(`/bugs/${bugId}/acknowledge`, { comment });
    load();
  };

  const reject = async (bugId: string) => {
    const comment = window.prompt('Rejection comment (required):');
    if (!comment) return;
    await api.patch(`/bugs/${bugId}/reject`, { comment });
    load();
  };

  const escalate = async (bugId: string) => {
    await api.patch(`/bugs/${bugId}/escalate`, {});
    load();
  };

  const reopen = async (bugId: string) => {
    await api.patch(`/bugs/${bugId}/reopen`, {});
    load();
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Bugs</h2>
        <button onClick={() => setShowForm((s) => !s)}>{showForm ? 'Cancel' : '+ Raise Bug'}</button>
      </div>
      <p style={{ fontSize: 13, color: '#7f8c8d' }}>Any Tester (or Lead/Manager) can raise a bug directly — no bottleneck through a Lead.</p>

      {showForm && (
        <form onSubmit={create} className="card" style={{ marginBottom: 24 }}>
          <select value={form.sprintId} onChange={(e) => setForm({ ...form, sprintId: e.target.value })} required>
            <option value="">Select sprint...</option>
            {sprints.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input placeholder="Bug title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea placeholder="Description / steps to reproduce" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
            {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <option key={p} value={p}>Severity: {p}</option>)}
          </select>
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((p) => <option key={p} value={p}>Priority: {p}</option>)}
          </select>
          <div>
            <p style={{ marginBottom: 4, fontSize: 13 }}>Tag developer(s) — bug only advances once ALL tagged people mark Fixed:</p>
            {users.map((u) => (
              <label key={u.id} style={{ marginRight: 12 }}>
                <input type="checkbox" checked={form.assigneeUserIds.includes(u.id)} onChange={() => toggleAssignee(u.id)} /> {u.name}
              </label>
            ))}
          </div>
          {error && <p style={{ color: 'red' }}>{error}</p>}
          <button type="submit">Raise Bug</button>
        </form>
      )}

      <table width="100%" cellPadding={8}>
        <thead><tr><th>Title</th><th>Severity/Priority</th><th>Status</th><th>Ack</th><th>Assignees</th><th>Actions</th></tr></thead>
        <tbody>
          {bugs.map((b) => (
            <tr key={b.id} style={{ borderLeft: b.status === 'REOPENED' ? '6px solid #e74c3c' : undefined }}>
              <td>{b.title}</td>
              <td>{b.severity} / {b.priority}</td>
              <td>{b.status}</td>
              <td>{b.ackStatus}</td>
              <td>
                {assigneesByBug[b.id] ? (
                  <ul style={{ margin: 0, paddingLeft: 16 }}>
                    {assigneesByBug[b.id].map((a) => (
                      <li key={a.userId} style={{ fontSize: 12 }}>
                        {users.find((u) => u.id === a.userId)?.name || a.userId}: {a.status}
                        {a.status === 'ASSIGNED' && user?.id === a.userId && (
                          <>
                            {' '}
                            <button onClick={() => setAssigneeStatus(b.id, a.userId, 'FIXED')}>Mark Fixed</button>
                            <button onClick={() => setAssigneeStatus(b.id, a.userId, 'REJECTED')}>Reject</button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <button onClick={() => loadAssignees(b.id)}>Load</button>
                )}
              </td>
              <td>
                <button onClick={() => acknowledge(b.id)}>Ack</button>
                <button onClick={() => reject(b.id)}>Reject</button>
                <button onClick={() => escalate(b.id)}>Escalate</button>
                <button onClick={() => reopen(b.id)}>Reopen</button>
                {actionError[b.id] && <div style={{ color: 'red', fontSize: 12 }}>{actionError[b.id]}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
