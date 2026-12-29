import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import PasswordInput from '../components/PasswordInput.jsx';
import { score } from './Register.jsx';

export default function DoctorSetup() {
  const [search] = useSearchParams();
  const token = search.get('token') || '';
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const s = score(password);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!token) return setErr('Missing setup token. Please open the full link from your approval email.');
    if (s < 5) return setErr('Password needs 12+ characters with upper, lower, number and symbol.');
    setBusy(true);
    try {
      await api('/doctor/setup', { method: 'POST', body: { token, password } });
      setDone(true);
    } catch (ex) {
      setErr(fmtErr(ex));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="authpage">
        <div className="card authbox" style={{ textAlign: 'center' }}>
          <h2 className="serif">Account Ready</h2>
          <p className="mut">Your password has been saved. Sign in to complete two-factor authentication (TOTP) setup.</p>
          <Link className="btn full" to="/login/doctor" style={{ marginTop: 12 }}>Go to Doctor Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="authpage">
      <form className="card authbox" onSubmit={submit} noValidate>
        <h2 className="serif">Complete Doctor Setup</h2>
        <p className="mut" style={{ fontSize: 14.5 }}>
          Your application was approved. Create a strong password for your doctor account. This setup link can only be used once.
        </p>
        <label htmlFor="ds-pw">New password (12+ characters)</label>
        <PasswordInput id="ds-pw" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        <div className="meter"><i style={{ width: s * 20 + '%', background: s < 4 ? 'var(--bad)' : s < 5 ? '#d97706' : 'var(--ok)' }} /></div>
        <p className="err" role="alert">{err}</p>
        <button className="btn full" disabled={busy}>{busy ? 'Saving…' : 'Set password'}</button>
      </form>
    </div>
  );
}
