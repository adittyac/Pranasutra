import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import GoogleButton from '../components/GoogleButton.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

const PORTALS = {
  patient: {
    title: 'Patient Login',
    note: 'Sign in to book health camp appointments, view prescriptions, and manage your profile.',
  },
  doctor: {
    title: 'Doctor Login',
    note: 'Doctor accounts are provisioned by an administrator. Authenticator verification is required.',
  },
  admin: {
    title: 'Administrator Login',
    note: 'Restricted access for managing camps, doctors, medicine inventory, and audit integrity.',
  },
};

const GOOGLE_ERRORS = {
  not_configured: 'Google OAuth is not configured on the server yet.',
  access_denied: 'Google sign-in was cancelled.',
  invalid_state: 'Security verification failed. Please try signing in again.',
  oauth_error: 'Could not complete Google sign-in. Please try again.',
};

export default function Login({ forcedRole }) {
  const params = useParams();
  const [search] = useSearchParams();
  const role = forcedRole || params.role;
  const { user, login, logout } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [need, setNeed] = useState(false);
  const [code, setCode] = useState('');
  const [err, setErr] = useState(() => GOOGLE_ERRORS[search.get('googleError')] || '');
  const [busy, setBusy] = useState(false);

  const meta = PORTALS[role];
  if (!meta) return <Navigate to="/" replace />;
  if (user && !user.mustChangePassword && user.role === role) return <Navigate to={`/${role}`} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const u = await login(f.email.trim().toLowerCase(), f.password, need ? code : undefined);
      if (u.mfaRequired) {
        setNeed(true);
        return;
      }
      if (u.role !== role) {
        await logout();
        setErr('Invalid credentials');
        return;
      }
      nav(u.mustChangePassword ? '/change-password' : `/${u.role}`);
    } catch (ex) {
      setErr(
        ex.status === 429
          ? 'Too many attempts. Please wait and try again.'
          : ex.status === 400
          ? 'Enter a valid email and password.'
          : 'Invalid credentials'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="authpage">
      <div className="authbox">
        <div className="portal-switch" role="navigation" aria-label="Portal selection">
          <Link to="/login/patient" className={role === 'patient' ? 'on' : ''}>Patient</Link>
          <Link to="/login/doctor" className={role === 'doctor' ? 'on' : ''}>Doctor</Link>
          <Link to="/login/admin" className={role === 'admin' ? 'on' : ''}>Administrator</Link>
        </div>

        <form className="card" onSubmit={submit} noValidate>
          <h2 className="serif">{meta.title}</h2>
          <p className="mut" style={{ fontSize: 14.5 }}>{meta.note}</p>

          {role === 'patient' && (
            <>
              <GoogleButton mode="login" />
              <div className="auth-divider"><span>or sign in with email</span></div>
            </>
          )}

          <label htmlFor="em">Email</label>
          <input id="em" type="email" autoComplete="username" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />

          <label htmlFor="pw">Password</label>
          <PasswordInput id="pw" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />

          {need && (
            <>
              <label htmlFor="cd">Authenticator code</label>
              <input id="cd" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
              <p className="mut" style={{ fontSize: 13 }}>Enter the 6-digit code from your authenticator app.</p>
            </>
          )}

          <p className="err" role="alert">{err}</p>
          <button className="btn full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>

          {role === 'patient' && (
            <p className="mut" style={{ marginTop: 14 }}>
              New to Prāṇasūtra? <Link to="/register"><b>Create an account</b></Link>
            </p>
          )}
          {role === 'doctor' && (
            <p className="mut" style={{ marginTop: 14 }}>
              Not registered yet? <Link to="/doctor/apply"><b>Apply as a Doctor</b></Link>
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
