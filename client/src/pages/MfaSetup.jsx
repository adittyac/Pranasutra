import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function MfaSetup() {
  const { user, ready, refresh } = useAuth();
  const nav = useNavigate();
  const [info, setInfo] = useState(null); const [code, setCode] = useState(''); const [err, setErr] = useState('');
  if (!ready) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to="/" replace />;
  if (user.mfaEnabled) return <Navigate to={`/${user.role}`} replace />;
  const start = async () => { setErr(''); try { setInfo(await api('/auth/mfa/setup', { method: 'POST' })); } catch (e) { setErr(fmtErr(e)); } };
  const verify = async (e) => {
    e.preventDefault(); setErr('');
    try { await api('/auth/mfa/enable', { method: 'POST', body: { code } }); await refresh(); nav(`/${user.role}`); } catch (ex) { setErr(ex.status === 400 ? 'That code is not valid. Check the time on your phone and try again.' : fmtErr(ex)); }
  };
  return (
    <div className="authpage"><div className="card authbox">
      <h2>Set up two-factor authentication</h2>
      <p className="mut">Staff accounts must use an authenticator app (Google Authenticator, Microsoft Authenticator, Authy). This protects patient data even if your password leaks.</p>
      {!info ? <button className="btn full" onClick={start}>Start setup</button> : (
        <form onSubmit={verify} noValidate>
          <p>1. In your authenticator app choose <b>Add account</b> then <b>Enter a setup key</b>.</p>
          <p>2. Account: <b>{user.email}</b>. Key (type it exactly, spaces are fine):</p>
          <div className="keybox">{info.secret.match(/.{1,4}/g).join(' ')}</div>
          <p>3. Enter the 6-digit code the app shows:</p>
          <input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} aria-label="6-digit code" autoComplete="one-time-code" />
          <p className="mut" style={{ fontSize: 13, marginTop: 10 }}>This key is shown only now. If you lose your phone, an administrator with server access can reset it.</p>
          <p className="err" role="alert">{err}</p><button className="btn full" disabled={code.length !== 6}>Verify and turn on</button>
        </form>)}
      {!info && <p className="err" role="alert">{err}</p>}
    </div></div>
  );
}
