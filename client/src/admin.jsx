import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import AdminDash from './pages/AdminDash.jsx';
import MfaSetup from './pages/MfaSetup.jsx';
import Security from './pages/Security.jsx';
import { AuthProvider, useAuth } from './auth.jsx';
import { api } from './api.js';
import { Logo } from './components/Layout.jsx';
import './styles.css';

const GOOGLE_ERRORS = {
  not_configured: 'Google sign-in is not configured on this server.',
  access_denied: 'This Google account is not authorized for the admin portal.',
  invalid_state: 'Security verification failed. Please try signing in again.',
  oauth_error: 'Could not complete Google sign-in. Please try again.',
};

function SignIn() {
  const [search] = useSearchParams();
  const [enabled, setEnabled] = React.useState(false);
  const [error, setError] = React.useState(() => GOOGLE_ERRORS[search.get('googleError')] || '');
  React.useEffect(() => {
    api('/auth/google/config').then((cfg) => setEnabled(!!cfg?.enabled)).catch(() => setEnabled(false));
  }, []);
  return (
    <div className="authpage">
      <div className="authbox card">
        <h2 className="serif">Prāṇasūtra Admin</h2>
        <p className="mut">Restricted operations portal. Sign in with an authorized Google account.</p>
        <button className="btn full" disabled={!enabled} onClick={() => { window.location.href = '/api/auth/google/start?mode=admin'; }}>
          Continue with Google
        </button>
        {!enabled && <p className="mut">Google OAuth is not configured yet.</p>}
        {error && <p className="err" role="alert">{error}</p>}
      </div>
    </div>
  );
}

function Portal() {
  const { user, ready, logout } = useAuth();
  if (!ready) return <div className="center">Loading…</div>;
  if (!user) return <SignIn />;
  if (user.role !== 'admin') return <div className="authpage"><div className="authbox card"><h2>Admin access required</h2><button className="btn" onClick={logout}>Sign out</button></div></div>;
  if (!user.mfaEnabled) return <MfaSetup />;

  return (
    <>
      <header className="top noprint">
        <div className="wrap bar">
          <a href="/admin" aria-label="Prāṇasūtra admin home"><Logo /></a>
          <div className="bar-actions">
            <span className="mut">{user.email}</span>
            <button className="btn ghost sm" onClick={logout}>Sign out</button>
          </div>
        </div>
      </header>
      <Routes>
        <Route path="/" element={<Navigate to="/admin" replace />} />
        <Route path="/admin" element={<AdminDash />} />
        <Route path="/security" element={<Security />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter><AuthProvider><Portal /></AuthProvider></BrowserRouter>
);
