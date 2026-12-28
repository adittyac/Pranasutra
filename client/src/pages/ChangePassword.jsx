import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import { useAuth } from '../auth.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { score } from './Register.jsx';

export default function ChangePassword() {
  const { user, ready, refresh } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ currentPassword: '', newPassword: '' });
  const [err, setErr] = useState('');
  if (!ready) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to="/" replace />;
  const s = score(f.newPassword);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    if (s < 5) return setErr('Password needs 12+ characters with upper, lower, number and symbol.');
    try { await api('/auth/change-password', { method: 'POST', body: f }); await refresh(); nav(`/${user.role}`); } catch (ex) { setErr(fmtErr(ex)); }
  };
  return (
    <div className="authpage"><form className="card authbox" onSubmit={submit} noValidate>
      <h2>{user.mustChangePassword ? 'Set a new password' : 'Change password'}</h2>
      {user.mustChangePassword && <p className="mut">This is your first login. Replace your temporary password to continue.</p>}
      <label htmlFor="c">{user.mustChangePassword ? 'Temporary password' : 'Current password'}</label>
      <PasswordInput id="c" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} />
      <label htmlFor="n">New password (12+ characters)</label>
      <PasswordInput id="n" autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} />
      <div className="meter"><i style={{ width: s * 20 + '%', background: s < 4 ? 'var(--bad)' : s < 5 ? '#d97706' : 'var(--ok)' }} /></div>
      <p className="err" role="alert">{err}</p><button className="btn full">Save password</button>
    </form></div>
  );
}
