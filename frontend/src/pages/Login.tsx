import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', data.accessToken);
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Login failed.');
    }
  };

  return (
    <form onSubmit={submit} className="card" data-testid="login-form">
      <h2>Sign in</h2>
      <input data-testid="login-email" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input data-testid="login-password" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p data-testid="login-error" style={{ color: 'red' }}>{error}</p>}
      <button data-testid="login-submit" type="submit">Login</button>
    </form>
  );
}
