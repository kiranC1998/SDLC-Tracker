import { NavLink, Outlet, useNavigate } from 'react-router-dom';

export default function Layout() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  const linkStyle = ({ isActive }: { isActive: boolean }) => ({
    marginRight: 16,
    fontWeight: isActive ? 700 : 400,
    textDecoration: 'none',
    color: isActive ? '#2c3e50' : '#7f8c8d',
  });

  return (
    <div>
      <nav style={{ display: 'flex', alignItems: 'center', padding: '12px 20px', borderBottom: '1px solid #eee', marginBottom: 20 }}>
        <strong style={{ marginRight: 24 }}>Sprint Tracker</strong>
        <NavLink to="/dashboard" style={linkStyle}>Dashboard</NavLink>
        <NavLink to="/sprints" style={linkStyle}>Sprints</NavLink>
        <NavLink to="/epics" style={linkStyle}>Epics</NavLink>
        <NavLink to="/tasks" style={linkStyle}>Tasks</NavLink>
        <NavLink to="/bugs" style={linkStyle}>Bugs</NavLink>
        <NavLink to="/notifications" style={linkStyle}>Notifications</NavLink>
        <span style={{ marginLeft: 'auto', fontSize: 13, color: '#7f8c8d' }}>
          {user.name} ({user.role})
        </span>
        <button onClick={logout} style={{ marginLeft: 16 }}>Logout</button>
      </nav>
      <div style={{ padding: '0 20px 40px' }}>
        <Outlet />
      </div>
    </div>
  );
}
