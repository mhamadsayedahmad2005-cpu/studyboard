import { useEffect, useState } from 'react';
import { api } from './auth.jsx';

export default function Progress() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('stats').then(setS).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!s) return <p className="muted">Loading progress…</p>;
  const pct = s.total ? Math.round((100 * s.done) / s.total) : 0;

  return (
    <>
      <h1>Progress</h1>
      <div className="bar" role="progressbar" aria-valuenow={pct} aria-valuemin="0" aria-valuemax="100">
        <span style={{ width: `${pct}%` }} />
      </div>
      <p>{s.done} of {s.total} tasks done ({pct}%){s.overdue ? `, ${s.overdue} overdue` : ''}</p>
      <h2>By course</h2>
      {s.courses.length === 0 ? (
        <p className="muted">Add tasks to see your progress by course.</p>
      ) : (
        <div className="scroll">
          <table>
            <thead><tr><th>Course</th><th>Done</th><th>Total</th></tr></thead>
            <tbody>
              {s.courses.map((c) => (
                <tr key={c.course}><td>{c.course}</td><td>{c.done}</td><td>{c.total}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
