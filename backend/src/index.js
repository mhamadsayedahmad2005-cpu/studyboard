const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const { JWT_SECRET, PORT = 4000, PGSSL, COOKIE_SECURE } = process.env;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be set and at least 32 characters.');
  process.exit(1);
}

// Reads PGHOST / PGUSER / PGPASSWORD / PGDATABASE (or DATABASE_URL) from the environment.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: PGSSL === 'true' ? { rejectUnauthorized: false } : undefined,
});

const app = express();
app.set('trust proxy', 1); // behind nginx / a load balancer
app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

const cookieBase = { httpOnly: true, sameSite: 'lax', secure: COOKIE_SECURE === 'true' };
const setSession = (res, id) =>
  res.cookie('token', jwt.sign({ sub: id }, JWT_SECRET, { expiresIn: '7d' }), {
    ...cookieBase,
    maxAge: 7 * 24 * 3600 * 1000,
  });
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const creds = (b) => ({
  email: String(b?.email || '').trim().toLowerCase(),
  password: String(b?.password || ''),
});

const requireAuth = (req, res, next) => {
  try {
    req.userId = jwt.verify(req.cookies.token || '', JWT_SECRET).sub;
    next();
  } catch {
    res.status(401).json({ error: 'You are not signed in.' });
  }
};

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/signup', limiter, wrap(async (req, res) => {
  const { email, password } = creds(req.body);
  if (!EMAIL.test(email) || email.length > 254) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < 8 || password.length > 72) return res.status(400).json({ error: 'Use a password of 8 to 72 characters.' });
  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
      [email, hash]
    );
    setSession(res, rows[0].id);
    res.status(201).json({ user: rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'That email is already registered. Try signing in.' });
    throw e;
  }
}));

const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12); // keeps timing similar for unknown emails
app.post('/api/login', limiter, wrap(async (req, res) => {
  const { email, password } = creds(req.body);
  const { rows } = await pool.query(
    'SELECT id, email, password_hash, created_at FROM users WHERE email = $1',
    [email]
  );
  const user = rows[0];
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) return res.status(401).json({ error: 'Email or password is incorrect.' });
  setSession(res, user.id);
  res.json({ user: { id: user.id, email: user.email, created_at: user.created_at } });
}));

app.get('/api/me', requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, created_at FROM users WHERE id = $1', [req.userId]);
  if (!rows[0]) return res.status(401).json({ error: 'You are not signed in.' });
  res.json({ user: rows[0] });
}));

app.post('/api/logout', (_req, res) => {
  res.clearCookie('token', cookieBase);
  res.json({ ok: true });
});

const COLS = 'id, title, course, priority, due_date::text AS due_date, done, created_at';
const taskInput = (b) => ({
  title: String(b?.title || '').trim(),
  course: String(b?.course || '').trim().slice(0, 60),
  priority: ['low', 'medium', 'high'].includes(b?.priority) ? b.priority : 'medium',
  due: /^\d{4}-\d{2}-\d{2}$/.test(b?.due_date || '') ? b.due_date : null,
  done: Boolean(b?.done),
});
const badTitle = (t) => !t.title || t.title.length > 120;

app.get('/api/tasks', requireAuth, wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLS} FROM tasks WHERE user_id = $1 ORDER BY done, due_date NULLS LAST, id DESC`,
    [req.userId]
  );
  res.json({ tasks: rows });
}));

app.post('/api/tasks', requireAuth, wrap(async (req, res) => {
  const t = taskInput(req.body);
  if (badTitle(t)) return res.status(400).json({ error: 'Give the task a title of up to 120 characters.' });
  const { rows } = await pool.query(
    `INSERT INTO tasks (user_id, title, course, priority, due_date) VALUES ($1, $2, $3, $4, $5) RETURNING ${COLS}`,
    [req.userId, t.title, t.course, t.priority, t.due]
  );
  res.status(201).json({ task: rows[0] });
}));

app.put('/api/tasks/:id', requireAuth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  const t = taskInput(req.body);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid task id.' });
  if (badTitle(t)) return res.status(400).json({ error: 'Give the task a title of up to 120 characters.' });
  const { rows } = await pool.query(
    `UPDATE tasks SET title = $3, course = $4, priority = $5, due_date = $6, done = $7
     WHERE id = $1 AND user_id = $2 RETURNING ${COLS}`,
    [id, req.userId, t.title, t.course, t.priority, t.due, t.done]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Task not found.' });
  res.json({ task: rows[0] });
}));

app.delete('/api/tasks/:id', requireAuth, wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid task id.' });
  const r = await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [id, req.userId]);
  if (!r.rowCount) return res.status(404).json({ error: 'Task not found.' });
  res.json({ ok: true });
}));

app.get('/api/stats', requireAuth, wrap(async (req, res) => {
  const [t, c] = await Promise.all([
    pool.query(
      `SELECT count(*)::int AS total, (count(*) FILTER (WHERE done))::int AS done,
              (count(*) FILTER (WHERE NOT done AND due_date < current_date))::int AS overdue
       FROM tasks WHERE user_id = $1`, [req.userId]),
    pool.query(
      `SELECT COALESCE(NULLIF(course, ''), 'No course') AS course, count(*)::int AS total,
              (count(*) FILTER (WHERE done))::int AS done
       FROM tasks WHERE user_id = $1 GROUP BY 1 ORDER BY 1`, [req.userId]),
  ]);
  res.json({ ...t.rows[0], courses: c.rows });
}));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Try again.' });
});

(async () => {
  await pool.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  app.listen(PORT, () => console.log(`API listening on ${PORT}`));
})().catch((e) => { console.error(e); process.exit(1); });
