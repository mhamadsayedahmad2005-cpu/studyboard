import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './auth.jsx';

export default function AuthForm({ mode }) {
  const { login, signup } = useAuth();
  const isLogin = mode === 'login';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await (isLogin ? login : signup)(email, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap"><main className="card">
      <h1>{isLogin ? 'Sign in to StudyBoard' : 'Create your StudyBoard account'}</h1>
      <form onSubmit={submit}>
        <label>
          Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            required
            minLength={isLogin ? undefined : 8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {!isLogin && <p className="hint">Use at least 8 characters.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{isLogin ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="alt">
        {isLogin ? <>New here? <Link to="/signup">Create an account</Link></> : <>Already registered? <Link to="/login">Sign in</Link></>}
      </p>
    </main></div>
  );
}
