import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import AIAssistant from './AIAssistant.jsx';

export function Logo() {
  return (
    <span className="brand">
      <span className="brand-crest">
        <img src="/pranasutra-logo.png" alt="Prāṇasūtra" className="brand-img" />
      </span>
    </span>
  );
}

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { pathname, hash } = useLocation();
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    setMenu(false);
    if (hash) {
      const id = hash.slice(1);
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  const home = user ? `/${user.role}` : '/';

  return (
    <>
      <header className="top noprint">
        <div className="wrap bar">
          <Link to="/" aria-label="Prāṇasūtra home">
            <Logo />
          </Link>

          <nav className="links" aria-label="Main">
            <Link to="/#camps">Health Camps</Link>
            <Link to="/#services">Services</Link>
            <Link to="/meaning" className={pathname === '/meaning' ? 'active' : ''}>
              Our Meaning
            </Link>
            <Link to="/#faq">FAQ</Link>
          </nav>

          <div className="bar-actions">
            <button
              className="ibtn"
              onClick={() => setDark(!dark)}
              aria-label="Toggle dark or light theme"
              title={dark ? 'Light theme' : 'Dark theme'}
            >
              {dark ? '☀' : '◐'}
            </button>

            {user ? (
              <>
                <Link className="btn sm" to={home}>Dashboard</Link>
                <Link className="btn ghost sm hide-xs" to="/security">Security</Link>
                <button
                  className="btn ghost sm hide-xs"
                  onClick={async () => {
                    await logout();
                    nav('/');
                  }}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link className="btn ghost sm hide-md" to="/login/admin">Admin</Link>
                <Link className="btn ghost sm hide-xs" to="/login/doctor">Doctor</Link>
                <Link className="btn sm" to="/login/patient">Patient Login</Link>
              </>
            )}

            <button
              className="ibtn nav-toggle"
              onClick={() => setMenu((m) => !m)}
              aria-label="Toggle navigation menu"
              aria-expanded={menu}
            >
              {menu ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {menu && (
          <div className="mobile-drawer">
            <div className="wrap mobile-links">
              <Link to="/#camps">Health Camps</Link>
              <Link to="/#services">Services</Link>
              <Link to="/meaning">Meaning of Prāṇasūtra</Link>
              <Link to="/#faq">FAQ</Link>
              {user ? (
                <>
                  <Link to="/security">Security</Link>
                  <button
                    className="btn ghost sm"
                    onClick={async () => {
                      await logout();
                      nav('/');
                    }}
                  >
                    Log out
                  </button>
                </>
              ) : (
                <div className="row" style={{ marginTop: 8 }}>
                  <Link className="btn sm" to="/login/patient">Patient Login</Link>
                  <Link className="btn out sm" to="/login/doctor">Doctor Login</Link>
                  <Link className="btn out sm" to="/login/admin">Admin Login</Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main>{children}</main>
      <AIAssistant role={user?.role || 'visitor'} />

      <footer className="foot noprint">
        <div className="wrap foot-grid">
          <div className="foot-brand">
            <div className="foot-crest">
              <img src="/pranasutra-logo.png" alt="Prāṇasūtra logo" className="foot-logo-img" />
            </div>
            <p className="foot-tagline">Connect • Care • Heal — The Thread of Life, for a Healthier Tomorrow.</p>
          </div>

          <div>
            <h4>Platform</h4>
            <ul>
              <li><Link to="/#camps">Health Camps</Link></li>
              <li><Link to="/#services">Services</Link></li>
              <li><Link to="/meaning">Meaning Behind Prāṇasūtra</Link></li>
              <li><Link to="/#faq">FAQ</Link></li>
            </ul>
          </div>

          <div>
            <h4>Portals</h4>
            <ul>
              <li><Link to="/login/patient">Patient Login</Link></li>
              <li><Link to="/register">Create Patient Account</Link></li>
              <li><Link to="/login/doctor">Doctor Login</Link></li>
              <li><Link to="/login/admin">Administrator Login</Link></li>
              <li><Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link></li>
            </ul>
          </div>
        </div>
        <div className="wrap foot-bottom">
          <span>© {new Date().getFullYear()} Prāṇasūtra (प्राणसूत्र)</span>
          <span>Not a substitute for professional medical advice. In an emergency call <b>112</b> or <b>108</b>.</span>
        </div>
      </footer>
    </>
  );
}
