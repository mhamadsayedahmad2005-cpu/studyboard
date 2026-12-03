import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from './auth.jsx';

export default function TaskForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const [f, setF] = useState({ title: '', course: '', due_date: '', priority: 'medium', done: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api('tasks')
      .then((d) => {
        const t = d.tasks.find((x) => x.id === Number(id));
        if (!t) return setError('That task no longer exists.');
        setF({ title: t.title, course: t.course, due_date: t.due_date || '', priority: t.priority, done: t.done });
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await (id ? api(`tasks/${id}`, 'PUT', f) : api('tasks', 'POST', f));
      nav('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h1>{id ? 'Edit task' : 'New task'}</h1>
      <form onSubmit={submit}>
        <label>Title
          <input required maxLength={120} value={f.title} onChange={set('title')} />
        </label>
        <label>Course
          <input maxLength={60} placeholder="e.g. DevOps" value={f.course} onChange={set('course')} />
        </label>
        <label>Due date
          <input type="date" value={f.due_date} onChange={set('due_date')} />
        </label>
        <label>Priority
          <select value={f.priority} onChange={set('priority')}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{id ? 'Save changes' : 'Add task'}</button>
      </form>
    </section>
  );
}
