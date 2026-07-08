import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { getCurrentUser, canCreateSprintOrEpicOrTask } from '../api/currentUser';

type Sprint = {
  id: string;
  name: string;
  sheetName: string;
  startDate: string;
  endDate: string;
  status: string;
  goal?: string;
};

export default function SprintsPage() {
  const user = getCurrentUser();
  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [health, setHealth] = useState<Record<string, any>>({});
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', sheetName: '', startDate: '', endDate: '', goal: '' });
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    api.get('/sprints').then((res) => setSprints(res.data));
  };

  useEffect(load, []);

  const loadHealth = async (sprintId: string) => {
    const res = await api.get(`/sprints/${sprintId}/health`);
    setHealth((h) => ({ ...h, [sprintId]: res.data }));
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/sprints', { ...form, createdBy: user?.id });
      setForm({ name: '', sheetName: '', startDate: '', endDate: '', goal: '' });
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not create sprint.');
    }
  };

  const exportSprint = (sprintId: string) => {
    window.open(`${api.defaults.baseURL}/export/sprint?sprintId=${sprintId}`, '_blank');
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Sprints</h2>
        {canCreateSprintOrEpicOrTask(user?.role) && (
          <button onClick={() => setShowForm((s) => !s)}>{showForm ? 'Cancel' : '+ New Sprint'}</button>
        )}
      </div>

      {showForm && (
        <form onSubmit={create} className="card" style={{ marginBottom: 24 }}>
          <input placeholder="Sprint name (e.g. Sprint 24)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input placeholder="Sheet name (e.g. Sprint-24, must be unique)" value={form.sheetName} onChange={(e) => setForm({ ...form, sheetName: e.target.value })} required />
          <label>Start date <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required /></label>
          <label>End date <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required /></label>
          <input placeholder="Goal (optional)" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} />
          {error && <p style={{ color: 'red' }}>{error}</p>}
          <button type="submit">Create Sprint</button>
        </form>
      )}

      <table width="100%" cellPadding={8}>
        <thead>
          <tr><th>Name</th><th>Status</th><th>Dates</th><th>Health</th><th></th></tr>
        </thead>
        <tbody>
          {sprints.map((s) => (
            <tr key={s.id}>
              <td>{s.name}</td>
              <td>{s.status}</td>
              <td>{new Date(s.startDate).toLocaleDateString()} – {new Date(s.endDate).toLocaleDateString()}</td>
              <td>
                {health[s.id] ? (
                  <span>
                    {s.id in health && Object.entries(health[s.id].taskColorBreakdown || {}).map(([color, count]) => (
                      <span key={color} style={{ marginRight: 8 }}>{color}: {count as number}</span>
                    ))}
                  </span>
                ) : (
                  <button onClick={() => loadHealth(s.id)}>Load</button>
                )}
              </td>
              <td><button onClick={() => exportSprint(s.id)}>Export .xlsx</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
