import { useState } from 'react';
import { api } from '../api/client';

const ROLES = ['DEVELOPER', 'TESTER', 'TEST_LEAD', 'DEV_LEAD', 'MANAGER'];

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'DEVELOPER', stream: '' });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/auth/register', form);
      setMessage('Registration submitted. An admin needs to approve your account before you can log in.');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Registration failed.');
    }
  };

  if (message) return <div className="card"><p>{message}</p></div>;

  return (
    <form onSubmit={submit} className="card">
      <h2>Create account</h2>
      <input placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
      <input placeholder="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
      <input placeholder="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
      <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
        {ROLES.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
      </select>
      <input placeholder="Stream (e.g. Backend, Frontend)" value={form.stream} onChange={(e) => setForm({ ...form, stream: e.target.value })} />
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <button type="submit">Register</button>
      <p style={{ fontSize: 12, opacity: 0.7 }}>Your account will be pending until an Admin approves it.</p>
    </form>
  );
}
