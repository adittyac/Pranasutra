import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function Security() {
  const { user, ready, logout, refresh } = useAuth();
  const nav = useNavigate();
  const [msg, setMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [disForm, setDisForm] = useState({ open: false, password: '', code: '' });

  if (!ready) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to="/" replace />;

  const all = async () => {
    if (!confirm('Sign out of every device, including this one?')) return;
    setMsg('');
    try {
      await api('/auth/logout-all', { method: 'POST' });
      await logout();
      nav('/');
    } catch (e) {
      setMsg(fmtErr(e));
    }
  };

  const disableMfa = async (e) => {
    e.preventDefault();
    setMsg('');
    setOkMsg('');
    try {
      await api('/auth/mfa/disable', { method: 'POST', body: disForm });
      setDisForm({ open: false, password: '', code: '' });
      await refresh();
      setOkMsg('Two-factor authentication turned off.');
    } catch (ex) {
      setMsg(fmtErr(ex));
    }
  };

  return (
    <div className="wrap dash" style={{ maxWidth: 780 }}>
      <div className="eyebrow">Account Hardening</div>
      <h2 className="serif">Security &amp; Session Controls</h2>
      <p className="sub" style={{ marginBottom: 20 }}>
        Your health portal runs with AES-256-GCM + HKDF-SHA256 field encryption, Argon2id password hashing, and User-Agent-bound sessions.
      </p>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row between">
          <div>
            <h3>Password Policy</h3>
            <p>12+ character mixed-class password. Changing it rotates your session and signs out all other devices.</p>
          </div>
          <Link className="btn sm" to="/change-password">Change password</Link>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row between">
          <div>
            <h3>Two-Factor Authentication (TOTP)</h3>
            <p>
              {user.mfaEnabled
                ? 'Active. Sign-ins require a 6-digit authenticator code (replay-protected).'
                : user.role === 'patient'
                ? 'Add an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) for maximum account protection.'
                : 'Mandatory for doctor and administrator accounts.'}
            </p>
          </div>
          {!user.mfaEnabled && <Link className="btn sm" to="/mfa-setup">Enable 2FA</Link>}
          {user.mfaEnabled && user.role === 'patient' && !disForm.open && (
            <button className="btn sm out" onClick={() => setDisForm({ ...disForm, open: true })}>Disable 2FA</button>
          )}
        </div>

        {disForm.open && user.role === 'patient' && (
          <form onSubmit={disableMfa} style={{ marginTop: 14, borderTop: '1px solid var(--bd)', paddingTop: 12 }}>
            <label htmlFor="dpw">Current password</label>
            <input id="dpw" type="password" value={disForm.password} onChange={(e) => setDisForm({ ...disForm, password: e.target.value })} required />
            <label htmlFor="dcd">6-digit authenticator code</label>
            <input id="dcd" inputMode="numeric" maxLength={6} value={disForm.code} onChange={(e) => setDisForm({ ...disForm, code: e.target.value.replace(/\D/g, '') })} required />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn sm">Confirm turn off</button>
              <button type="button" className="btn sm out" onClick={() => setDisForm({ open: false, password: '', code: '' })}>Cancel</button>
            </div>
          </form>
        )}
      </div>

      <div className="card">
        <h3>Active Session &amp; Zero-Leak Protection</h3>
        <p>
          Sessions use HttpOnly SameSite=Strict cookies bound to your browser fingerprint, automatically time out after 15 minutes of inactivity (30m server rolling, 8h hard maximum), and hold zero tokens in localStorage.
        </p>
        <button className="btn sm out" onClick={all}>Sign out of all devices</button>
        {okMsg && <p className="ok" role="status">{okMsg}</p>}
        {msg && <p className="err" role="alert">{msg}</p>}
      </div>
    </div>
  );
}
