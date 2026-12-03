import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './auth.jsx';

export default function Tasks() {
  const [tasks, setTasks] = useState(null);
  const [filter, setFilter] = useState('open');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const today = new Date().toLocaleDateString('en-CA');

  useEffect(() => {
    api('tasks').then((d) => setTasks(d.tasks)).catch((e) => setError(e.message));
  }, []);

  const shown = useMemo(
    () => (tasks || []).filter(
      (t) => (filter === 'all' || (filter === 'done') === t.done) &&
        `${t.title} ${t.course}`.toLowerCase().includes(q.toLowerCase())
    ),
    [tasks, filter, q]
  );

  async function toggle(t) {
    try {
      const d = await api(`tasks/${t.id}`, 'PUT', { ...t, done: !t.done });
      setTasks((ts) => ts.map((x) => (x.id === t.id ? d.task : x)));
    } catch (e) { setError(e.message); }
  }

  async function remove(t) {
    if (!window.confirm(`Delete "${t.title}"?`)) return;
    try {
      await api(`tasks/${t.id}`, 'DELETE');
      setTasks((ts) => ts.filter((x) => x.id !== t.id));
    } catch (e) { setError(e.message); }
  }

  return (
    <>
      <div className="head">
        <h1>Your tasks</h1>
        <Link className="btn" to="/tasks/new">New task</Link>
      </div>
      <div className="tools">
        <div className="seg" role="group" aria-label="Show">
          {['open', 'done', 'all'].map((f) => (
            <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        <input type="search" placeholder="Search tasks or courses" aria-label="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {tasks === null && !error ? <p className="muted">Loading tasks…</p>
        : tasks && shown.length === 0 ? (
          <p className="muted">{tasks.length === 0 ? 'No tasks yet. Choose New task to add your first.' : 'No tasks match this filter.'}</p>
        ) : (
          <ul className="tasks">
            {shown.map((t) => (
              <li key={t.id} className={t.done ? 'done' : ''}>
                <input type="checkbox" checked={t.done} onChange={() => toggle(t)} aria-label={`Mark "${t.title}" as ${t.done ? 'not done' : 'done'}`} />
                <div className="body">
                  <strong>{t.title}</strong>
                  <div className="chips">
                    <span className="chip">{t.course || 'No course'}</span>
                    <span className={`chip p-${t.priority}`}>{t.priority}</span>
                    {t.due_date && (
                      <span className={`chip ${!t.done && t.due_date < today ? 'late' : ''}`}>Due {t.due_date}</span>
                    )}
                  </div>
                </div>
                <div className="acts">
                  <Link to={`/tasks/${t.id}/edit`}>Edit</Link>
                  <button className="link" onClick={() => remove(t)}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
