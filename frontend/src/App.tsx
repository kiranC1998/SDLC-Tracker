import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import SprintsPage from './pages/SprintsPage';
import EpicsPage from './pages/EpicsPage';
import TasksPage from './pages/TasksPage';
import BugsPage from './pages/BugsPage';
import NotificationsPage from './pages/NotificationsPage';
import Layout from './components/Layout';

export default function App() {
  const isAuthed = !!localStorage.getItem('token');
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={isAuthed ? <Layout /> : <Navigate to="/login" />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/sprints" element={<SprintsPage />} />
          <Route path="/epics" element={<EpicsPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/bugs" element={<BugsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
        </Route>
        <Route path="*" element={<Navigate to={isAuthed ? '/dashboard' : '/login'} />} />
      </Routes>
    </BrowserRouter>
  );
}
