import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import GoogleButton from '../components/GoogleButton.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export const score = (v) => (v.length >= 12) + /[a-z]/.test(v) + /[A-Z]/.test(v) + /\d/.test(v) + /[^A-Za-z0-9]/.test(v);

export default function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const s = score(f.password);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!ok) return setErr('Please accept the privacy consent to continue.');
    if (s < 5) return setErr('Password needs 12+ characters with upper, lower, number and symbol.');
    setBusy(true);
    try {
      const body = { name: f.name.trim(), email: f.email.trim().toLowerCase(), password: f.password };
      if (f.phone.trim()) body.phone = f.phone.trim();
      await api('/auth/register', { method: 'POST', body });
      nav('/login/patient', { replace: true });
    } catch (ex) {
      setErr(fmtErr(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="authpage">
      <div className="authbox">
        <form className="card" onSubmit={submit} noValidate>
          <h2 className="serif">Create Patient Account</h2>
          <p className="mut" style={{ fontSize: 14.5 }}>
            Register to book community health camps and access your digital prescriptions.
          </p>

          <GoogleButton mode="register" />
          <div className="auth-divider"><span>or register with email</span></div>

          <label htmlFor="n">Full name</label>
          <input id="n" value={f.name} onChange={set('name')} autoComplete="name" maxLength={100} />

          <label htmlFor="e">Email</label>
          <input id="e" type="email" value={f.email} onChange={set('email')} autoComplete="email" />

          <label htmlFor="p">Phone (optional)</label>
          <input id="p" inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" maxLength={15} placeholder="+919876543210" />

          <label htmlFor="w">Password (12+ characters)</label>
          <PasswordInput id="w" value={f.password} onChange={set('password')} autoComplete="new-password" />
          <div className="meter"><i style={{ width: s * 20 + '%', background: s < 4 ? 'var(--bad)' : s < 5 ? '#d97706' : 'var(--ok)' }} /></div>

          <label className="chk">
            <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
            I agree to the <Link to="/privacy">privacy policy</Link> and consent to my health data being stored securely.
          </label>

          <p className="err" role="alert">{err}</p>
          <button className="btn full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
          <p className="mut" style={{ marginTop: 14 }}>
            Already registered? <Link to="/login/patient"><b>Sign in</b></Link>
          </p>
        </form>
      </div>
    </div>
  );
}
