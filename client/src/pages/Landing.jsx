import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

const Hero3D = lazy(() => import('../components/Hero3D.jsx'));

const webgl = () => {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
  } catch {
    return false;
  }
};

const SERVICES = [
  ['calendar', 'Appointment scheduling', 'Choose a camp, doctor, and open time slot. Server-side locks prevent double booking.'],
  ['rx', 'Digital prescriptions', 'Structured prescriptions issued after consultations, ready to print or review anytime.'],
  ['shield', 'Allergy safety alerts', 'Recorded allergies trigger automatic clinical warnings before conflicting prescriptions are finalized.'],
  ['lock', 'Encrypted health records', 'Sensitive diagnoses, notes, and personal details are encrypted at rest with role-scoped access.'],
  ['camp', 'Camp & inventory control', 'Administrators manage camp schedules, verify doctors, and monitor medicine expiry and stock.'],
  ['card', 'Digital health card', 'Simple check-in pass showing only your name and patient ID for privacy at registration desks.'],
];

const PORTALS = [
  {
    title: 'Patient Portal',
    desc: 'Discover camps, book appointments, manage your medical profile, and access digital prescriptions.',
    to: '/login/patient',
    cta: 'Patient login',
    altTo: '/register',
    altCta: 'Create account',
  },
  {
    title: 'Doctor Portal',
    desc: 'Review daily patient queues, inspect allergies and history, and issue verified prescriptions.',
    to: '/login/doctor',
    cta: 'Doctor login',
  },
  {
    title: 'Administrator Portal',
    desc: 'Publish community health camps, provision doctors, track stock batches, and verify audit logs.',
    to: '/login/admin',
    cta: 'Administrator login',
  },
];

const FAQ = [
  ['What does Prāṇasūtra (प्राणसूत्र) mean?', 'Prāṇa means life and vital breath; Sūtra means thread or connection. Together, Prāṇasūtra represents the thread connecting patients, doctors, and community care.'],
  ['How is my health data protected?', 'Passwords use Argon2id hashing, sessions use HttpOnly SameSite=Lax cookies bound to your browser, and clinical records are encrypted with AES-256-GCM using HKDF-SHA256 subkeys.'],
  ['Can anyone register as a doctor or administrator?', 'No. Doctor and administrator accounts are strictly provisioned by an existing administrator and require TOTP two-factor authentication.'],
  ['What should I bring to a health camp?', 'Bring a photo ID, your Prāṇasūtra booking ID or digital health card, and any earlier prescriptions or reports.'],
];

function ServiceIcon({ kind }) {
  const props = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.85, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' };
  switch (kind) {
    case 'calendar':
      return <svg {...props}><rect x="3" y="4" width="18" height="18" rx="3" /><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4" /></svg>;
    case 'rx':
      return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M9 15h6M12 12v6" /></svg>;
    case 'shield':
      return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M12 8v4M12 16h.01" /></svg>;
    case 'lock':
      return <svg {...props}><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>;
    case 'camp':
      return <svg {...props}><path d="M3 20h18L12 4 3 20z" /><path d="M12 11v5M9.5 13.5h5" /></svg>;
    default:
      return <svg {...props}><rect x="2" y="5" width="20" height="14" rx="3" /><path d="M6 10h4M6 14h6M15 11h3v3h-3z" /></svg>;
  }
}

export default function Landing() {
  const [camps, setCamps] = useState(null);
  const [city, setCity] = useState('All');
  const [locMsg, setLocMsg] = useState('');
  const [locBusy, setLocBusy] = useState(false);
  const [gl] = useState(webgl);

  useEffect(() => {
    api('/camps').then(setCamps).catch(() => setCamps([]));
  }, []);

  const findNearMe = () => {
    setLocMsg('');
    if (!navigator.geolocation) {
      setLocMsg('Geolocation is not supported by your browser. Please filter by city.');
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const nearby = await api(`/camps/nearby?lat=${latitude}&lng=${longitude}&radiusKm=200`);
          setCamps(nearby);
          setCity('All');
          setLocMsg(nearby.length ? `Showing ${nearby.length} camp(s) sorted by distance.` : 'No camps found within 200 km.');
        } catch {
          setLocMsg('Could not load nearby camps. Please filter by city.');
        } finally {
          setLocBusy(false);
        }
      },
      () => {
        setLocBusy(false);
        setLocMsg('Location access was declined. You can still browse or filter by city.');
      }
    );
  };

  const cities = useMemo(() => {
    if (!camps) return ['All'];
    return ['All', ...Array.from(new Set(camps.map((c) => c.city).filter(Boolean)))];
  }, [camps]);

  const filteredCamps = useMemo(() => {
    if (!camps) return null;
    return city === 'All' ? camps : camps.filter((c) => c.city === city);
  }, [camps, city]);

  const fmtDate = (x) => new Date(x).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <>
      <section className="hero">
        {gl && (
          <Suspense fallback={null}>
            <Hero3D />
          </Suspense>
        )}
        <div className="wrap heroin">
          <div className="hero-copy">
            <h1 className="serif">Connected healthcare for community camps and continuous care.</h1>
            <p>
              Discover nearby health camps, consult verified specialists, and keep your prescriptions and health records organized in one secure platform.
            </p>
            <div className="row">
              <a className="btn" href="#camps">Find a health camp</a>
              <Link className="btn out" to="/register">Create patient account</Link>
              <Link className="hero-meaning-link" to="/meaning">Meaning behind Prāṇasūtra →</Link>
            </div>
          </div>
        </div>
      </section>

      <section id="camps">
        <div className="wrap">
          <div className="row between" style={{ alignItems: 'flex-end', marginBottom: 28 }}>
            <div>
              <h2 className="serif">Upcoming Health Camps</h2>
              <p className="sub" style={{ marginBottom: 0 }}>
                Select a camp near you and reserve an appointment slot with an attending specialist.
              </p>
            </div>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn ghost sm" onClick={findNearMe} disabled={locBusy}>
                {locBusy ? 'Locating…' : 'Find camps near me'}
              </button>
              {cities.length > 1 && (
                <div className="city-pills" role="group" aria-label="Filter camps by city">
                  {cities.map((c) => (
                    <button key={c} type="button" className={'city-pill' + (city === c ? ' on' : '')} onClick={() => setCity(c)}>
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          {locMsg && <p className="mut" style={{ marginBottom: 16 }}>{locMsg}</p>}

          {filteredCamps === null && <p className="mut">Loading camps…</p>}
          {filteredCamps && filteredCamps.length === 0 && (
            <div className="card">
              <h3>No camps available</h3>
              <p>Check back soon or select another city.</p>
            </div>
          )}

          <div className="grid">
            {filteredCamps?.map((c) => (
              <div className="card camp-card" key={c._id}>
                <div className="camp-top">
                  <span className="camp-city">{c.city}{c.country ? `, ${c.country}` : ''}</span>
                  <span className="camp-date-meta">
                    {typeof c.distanceKm === 'number' ? `${c.distanceKm} km away · ` : ''}
                    {fmtDate(c.startDate)} – {fmtDate(c.endDate)}
                  </span>
                </div>
                <h3>{c.title}</h3>
                <p className="camp-venue">{c.branch}{c.address ? ` · ${c.address}` : ''}</p>
                <p className="mut" style={{ fontSize: 14, marginBottom: 18 }}>
                  {c.doctors?.map((d) => `${d.name} · ${d.specialization}`).join(', ') || 'Specialists to be announced'}
                </p>
                <div className="row" style={{ marginTop: 'auto', gap: 8 }}>
                  <Link className="btn sm" to="/login/patient">
                    Book appointment
                  </Link>
                  {c.location?.coordinates?.length === 2 && (
                    <a
                      className="btn ghost sm"
                      href={`https://www.openstreetmap.org/?mlat=${c.location.coordinates[1]}&mlon=${c.location.coordinates[0]}#map=15/${c.location.coordinates[1]}/${c.location.coordinates[0]}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open in map
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="services" className="alt">
        <div className="wrap">
          <h2 className="serif">Clinical Services &amp; Portals</h2>
          <p className="sub">Built for patients, camp physicians, and health administrators with clear role boundaries.</p>

          <div className="grid">
            {SERVICES.map(([icon, title, desc]) => (
              <div className="card srv-card" key={title}>
                <div className="srv-mark"><ServiceIcon kind={icon} /></div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>

          <div className="portal-grid">
            {PORTALS.map((p) => (
              <div className="card portal-card" key={p.title}>
                <h3>{p.title}</h3>
                <p>{p.desc}</p>
                <div className="row" style={{ marginTop: 'auto', paddingTop: 14 }}>
                  <Link className="btn sm" to={p.to}>{p.cta}</Link>
                  {p.altTo && <Link className="btn sm out" to={p.altTo}>{p.altCta}</Link>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq">
        <div className="wrap" style={{ maxWidth: 800 }}>
          <h2 className="serif">Frequently Asked Questions</h2>
          <p className="sub">Essential guidance on accounts, privacy, and attending a health camp.</p>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
