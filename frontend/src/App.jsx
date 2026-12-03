import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import AuthForm from './AuthForm.jsx';
import Tasks from './Tasks.jsx';
import TaskForm from './TaskForm.jsx';
import Progress from './Progress.jsx';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? children : <Navigate to="/login" replace />;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? <Navigate to="/" replace /> : children;
}

function Layout() {
  const { user, logout } = useAuth();
  return (
    <>
      <header className="nav">
        <div className="nav-inner">
          <span className="brand">StudyBoard</span>
          <nav aria-label="Main">
            <NavLink to="/" end>Tasks</NavLink>
            <NavLink to="/tasks/new">New task</NavLink>
            <NavLink to="/progress">Progress</NavLink>
          </nav>
          <div className="who">
            <span className="muted">{user.email}</span>
            <button className="ghost small" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="page"><Outlet /></main>
      <footer className="foot">StudyBoard v1.1</footer>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Protected><Layout /></Protected>}>
        <Route index element={<Tasks />} />
        <Route path="tasks/new" element={<TaskForm />} />
        <Route path="tasks/:id/edit" element={<TaskForm />} />
        <Route path="progress" element={<Progress />} />
      </Route>
      <Route path="/login" element={<GuestOnly><AuthForm mode="login" /></GuestOnly>} />
      <Route path="/signup" element={<GuestOnly><AuthForm mode="signup" /></GuestOnly>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
