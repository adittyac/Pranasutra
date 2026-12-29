import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import { useAuth } from '../auth.jsx';
import AdminAccess from './AdminAccess.jsx';
import DoctorApplicationsTab from '../components/DoctorApplicationsTab.jsx';

const TABS = [
  ['overview', 'Overview & Analytics'],
  ['camps', 'Health Camps'],
  ['doctors', 'Doctors'],
  ['applications', 'Doctor Applications'],
  ['inventory', 'Medicine Inventory'],
  ['audit', 'Cybersecurity & Audit'],
  ['access', 'Admin Access'],
];
const day = (i) => new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

function Overview() {
  const [stats, setStats] = useState(null);
  const [an, setAn] = useState(null);
  const [ai, setAi] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/admin/stats').then(setStats).catch(() => { });
    api('/admin/analytics').then(setAn).catch(() => { });
  }, []);

  const insights = async () => {
    setBusy(true);
    setAi('');
    try {
      setAi((await api('/ai/admin/insights', { method: 'POST' })).reply);
    } catch (e) {
      setAi(fmtErr(e));
    } finally {
      setBusy(false);
    }
  };

  const K = ({ n, l }) => (
    <div className="card">
      <div className="kp">{n ?? '–'}</div>
      {l}
    </div>
  );
  const days = Array.from({ length: 7 }, (_, i) => ({ d: day(i), n: an?.byDay.find((x) => x._id === day(i))?.n || 0 }));
  const max = Math.max(1, ...days.map((x) => x.n));

  return (
    <>
      <div className="grid">
        <K n={stats?.patients} l="Registered patients" />
        <K n={stats?.doctors} l="Active doctors" />
        <K n={stats?.camps} l="Camps running or upcoming" />
        <K n={stats?.appointmentsToday} l="Appointments today" />
        <K n={stats?.booked} l="Booked (all dates)" />
        <K n={stats?.completed} l="Consultations completed" />
      </div>
      <div className="two" style={{ marginTop: 16 }}>
        <div className="card">
          <h3>Appointments, last 7 days</h3>
          <div className="bars">
            {days.map((x) => (
              <div key={x.d}>
                <span>{x.n}</span>
                <i style={{ height: (x.n / max) * 100 + '%' }} />
                <small className="mut">{x.d.slice(5)}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>By status</h3>
          {an?.byStatus.length ? (
            an.byStatus.map((s) => (
              <p key={s._id}>
                <span className={'tag st-' + s._id}>{s._id}</span> {s.n}
              </p>
            ))
          ) : (
            <p className="mut">No appointments yet.</p>
          )}
        </div>
      </div>
      <div className="card" style={{ marginTop: 16 }}>
        <div className="row between">
          <h3>AI operational insights</h3>
          <button className="btn sm" onClick={insights} disabled={busy}>{busy ? 'Analysing…' : 'Generate insights'}</button>
        </div>
        <p className="mut" style={{ fontSize: 13 }}>
          Only aggregate numbers (counts and stock levels) are sent. Zero patient records leave the system.
        </p>
        {ai && <div className="aibox"><p>{ai}</p></div>}
      </div>
    </>
  );
}

function Camps() {
  const [docs, setDocs] = useState([]);
  const [camps, setCamps] = useState([]);
  const [f, setF] = useState({ title: '', branch: '', city: '', startDate: '', endDate: '', doctors: [] });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => {
    api('/admin/doctors').then(setDocs).catch(() => { });
    api('/camps').then(setCamps).catch(() => { });
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (f.title.trim().length < 3 || !f.branch.trim() || !f.city.trim() || !f.startDate || !f.endDate)
      return setErr('Fill in the title, branch, city and dates.');
    if (f.endDate < f.startDate) return setErr('The end date must be after the start date.');
    try {
      await api('/admin/camps', { method: 'POST', body: { ...f, title: f.title.trim(), branch: f.branch.trim(), city: f.city.trim() } });
      setMsg('Camp created.');
      setF({ title: '', branch: '', city: '', startDate: '', endDate: '', doctors: [] });
      load();
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  return (
    <div className="two">
      <form className="card" onSubmit={create} noValidate>
        <h3>Create a health camp</h3>
        <label htmlFor="t">Title</label>
        <input id="t" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={150} />
        <label htmlFor="b">Branch / Venue</label>
        <input id="b" value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })} maxLength={100} />
        <label htmlFor="c">City</label>
        <input id="c" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} maxLength={80} />
        <div className="row">
          <div style={{ flex: 1 }}>
            <label htmlFor="s">Start</label>
            <input id="s" type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="e">End</label>
            <input id="e" type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
          </div>
        </div>
        <label>Assign doctors</label>
        {docs
          .filter((d) => d.isActive)
          .map((d) => (
            <label className="chk" key={d._id}>
              <input
                type="checkbox"
                checked={f.doctors.includes(d._id)}
                onChange={(e) =>
                  setF({ ...f, doctors: e.target.checked ? [...f.doctors, d._id] : f.doctors.filter((x) => x !== d._id) })
                }
              />{' '}
              {d.name} · {d.specialization}
            </label>
          ))}
        <p className="err" role="alert">{err}</p>
        <p className="ok" role="status">{msg}</p>
        <button className="btn">Create camp</button>
      </form>

      <div className="card">
        <h3>Published camps</h3>
        {camps.length === 0 ? (
          <p className="mut">None yet.</p>
        ) : (
          camps.map((c) => (
            <div key={c._id} className="row between" style={{ padding: '12px 0', borderBottom: '1px solid var(--bd)', gap: 10 }}>
              <div>
                <b>{c.title}</b> <span className="tag">{c.city}</span>
                <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                  {c.branch} · {new Date(c.startDate).toLocaleDateString('en-IN')} to {new Date(c.endDate).toLocaleDateString('en-IN')}
                </p>
              </div>
              <select
                aria-label={`Status for ${c.title}`}
                value={c.status}
                style={{ width: 'auto', minWidth: 130, padding: '6px 10px' }}
                onChange={async (e) => {
                  await api(`/admin/camps/${c._id}`, { method: 'PATCH', body: { status: e.target.value } });
                  load();
                }}
              >
                <option value="upcoming">Upcoming</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function Doctors() {
  const [docs, setDocs] = useState([]);
  const [f, setF] = useState({ name: '', email: '', specialization: '' });
  const [err, setErr] = useState('');
  const [created, setCreated] = useState(null);

  const load = useCallback(() => api('/admin/doctors').then(setDocs).catch(() => { }), []);
  useEffect(() => { load(); }, [load]);

  const toggle = async (d) => {
    await api(`/admin/doctors/${d._id}`, { method: 'PATCH', body: { isActive: !d.isActive } });
    load();
  };
  const resetMfa = async (d) => {
    if (!confirm(`Reset authenticator app for ${d.name}? They will be prompted to set up 2FA on next login.`)) return;
    await api(`/admin/doctors/${d._id}/reset-mfa`, { method: 'POST' });
    load();
  };
  const create = async (e) => {
    e.preventDefault();
    setErr('');
    setCreated(null);
    try {
      setCreated(
        await api('/admin/doctors', {
          method: 'POST',
          body: { name: f.name.trim(), email: f.email.trim(), specialization: f.specialization.trim() },
        })
      );
      setF({ name: '', email: '', specialization: '' });
      load();
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  return (
    <div className="two">
      <form className="card" onSubmit={create} noValidate>
        <h3>Provision a doctor account</h3>
        <label htmlFor="dn">Full name</label>
        <input id="dn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={100} />
        <label htmlFor="de">Email</label>
        <input id="de" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <label htmlFor="ds">Specialization</label>
        <input id="ds" value={f.specialization} onChange={(e) => setF({ ...f, specialization: e.target.value })} maxLength={80} />
        <p className="err" role="alert">{err}</p>
        <button className="btn">Create doctor</button>
        {created && (
          <div className="warn" style={{ borderColor: 'var(--ok)', background: 'var(--mint)' }}>
            <b>Account created.</b> Share these details privately. The temporary password is shown only once and must be rotated at first login.
            <br />
            Email: <b>{created.email}</b>
            <br />
            Temporary password: <span className="keybox" style={{ display: 'block', margin: '6px 0' }}>{created.tempPassword}</span>
            <br />
            {created.emailSent
              ? <b>Invitation email sent.</b>
              : <span className="err" role="alert">Invitation email not sent: {created.emailError || 'Email is not configured.'}</span>}
          </div>
        )}
        <p className="mut" style={{ fontSize: 13, marginTop: 10 }}>
          New doctors are also forced through TOTP authenticator setup before viewing patient data.
        </p>
      </form>

      <div className="card">
        <h3>Doctors</h3>
        <div className="scroll">
          <table className="tb">
            <tbody>
              {docs.map((d) => (
                <tr key={d._id}>
                  <td>
                    <b>{d.name}</b>
                    <br />
                    <span className="mut">{d.specialization}</span>
                  </td>
                  <td>
                    <span className={'tag ' + (d.isActive ? 'st-completed' : 'st-cancelled')}>
                      {d.isActive ? 'Active' : 'Deactivated'}
                    </span>
                    {d.mfaEnabled && <span className="tag" style={{ marginLeft: 6 }}>2FA</span>}
                  </td>
                  <td className="acts">
                    <button className="btn sm out" onClick={() => toggle(d)}>
                      {d.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                    {d.mfaEnabled && (
                      <button className="btn sm out" onClick={() => resetMfa(d)}>Reset 2FA</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mut" style={{ fontSize: 13 }}>Deactivating revokes active access on the very next request.</p>
      </div>
    </div>
  );
}

function Inventory() {
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ name: '', unit: 'tablets', batch: '', stock: '', lowStockThreshold: '20', expiryDate: '' });
  const [err, setErr] = useState('');
  const [adj, setAdj] = useState({});
  const [aerr, setAerr] = useState('');

  const load = useCallback(() => api('/admin/inventory').then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);

  const add = async (e) => {
    e.preventDefault();
    setErr('');
    if (f.name.trim().length < 2 || f.stock === '' || !f.expiryDate) return setErr('Enter a name, stock quantity and expiry date.');
    try {
      await api('/admin/inventory', {
        method: 'POST',
        body: {
          name: f.name.trim(),
          unit: f.unit.trim() || 'units',
          batch: f.batch.trim(),
          stock: parseInt(f.stock, 10),
          lowStockThreshold: parseInt(f.lowStockThreshold || '20', 10),
          expiryDate: f.expiryDate,
        },
      });
      setF({ ...f, name: '', batch: '', stock: '' });
      load();
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const adjust = async (m, sign) => {
    setAerr('');
    const n = parseInt(adj[m._id]?.n, 10);
    const reason = (adj[m._id]?.r || '').trim();
    if (!n || n < 1) return setAerr('Enter a quantity of 1 or more.');
    if (reason.length < 3) return setAerr('Add a reason (for the audit trail).');
    try {
      await api(`/admin/inventory/${m._id}/adjust`, { method: 'POST', body: { delta: sign * n, reason } });
      setAdj({ ...adj, [m._id]: { n: '', r: '' } });
      load();
    } catch (ex) {
      setAerr(fmtErr(ex));
    }
  };

  const flag = (m) =>
    m.expiryDate && new Date(m.expiryDate) < new Date()
      ? ['Expired', 'st-cancelled']
      : m.stock < m.lowStockThreshold
        ? ['Low stock', 'st-no-show']
        : m.expiryDate && new Date(m.expiryDate) < new Date(Date.now() + 30 * 864e5)
          ? ['Expiring soon', 'st-no-show']
          : ['OK', 'st-completed'];

  return (
    <>
      <form className="card" onSubmit={add} noValidate style={{ marginBottom: 16 }}>
        <h3>Add a medicine batch</h3>
        <div className="row">
          <div style={{ flex: 2, minWidth: 180 }}>
            <label htmlFor="mn">Name</label>
            <input id="mn" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={100} />
          </div>
          <div style={{ flex: 1, minWidth: 100 }}>
            <label htmlFor="mu">Unit</label>
            <input id="mu" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} maxLength={20} />
          </div>
          <div style={{ flex: 1, minWidth: 100 }}>
            <label htmlFor="mb">Batch</label>
            <input id="mb" value={f.batch} onChange={(e) => setF({ ...f, batch: e.target.value })} maxLength={40} />
          </div>
        </div>
        <div className="row">
          <div style={{ flex: 1, minWidth: 110 }}>
            <label htmlFor="ms">Stock</label>
            <input id="ms" type="number" min="0" value={f.stock} onChange={(e) => setF({ ...f, stock: e.target.value })} />
          </div>
          <div style={{ flex: 1, minWidth: 110 }}>
            <label htmlFor="ml">Low-stock alert at</label>
            <input id="ml" type="number" min="0" value={f.lowStockThreshold} onChange={(e) => setF({ ...f, lowStockThreshold: e.target.value })} />
          </div>
          <div style={{ flex: 1, minWidth: 150 }}>
            <label htmlFor="me">Expiry</label>
            <input id="me" type="date" value={f.expiryDate} onChange={(e) => setF({ ...f, expiryDate: e.target.value })} />
          </div>
        </div>
        <p className="err" role="alert">{err}</p>
        <button className="btn">Add medicine</button>
      </form>

      <div className="card">
        <h3>Stock &amp; Batch Integrity</h3>
        <p className="err" role="alert">{aerr}</p>
        {rows === null ? (
          <p className="mut">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="mut">No medicines yet. Add one above.</p>
        ) : (
          <div className="scroll">
            <table className="tb">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Batch</th>
                  <th>Stock</th>
                  <th>Expiry</th>
                  <th>Status</th>
                  <th>Adjust</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => {
                  const [l, c] = flag(m);
                  return (
                    <tr key={m._id}>
                      <td>{m.name}</td>
                      <td>{m.batch}</td>
                      <td>{m.stock} {m.unit}</td>
                      <td>{m.expiryDate ? new Date(m.expiryDate).toLocaleDateString('en-IN') : '—'}</td>
                      <td><span className={'tag ' + c}>{l}</span></td>
                      <td className="acts">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          style={{ width: 70 }}
                          aria-label="Quantity"
                          value={adj[m._id]?.n || ''}
                          onChange={(e) => setAdj({ ...adj, [m._id]: { ...adj[m._id], n: e.target.value } })}
                        />
                        <input
                          placeholder="Reason"
                          style={{ width: 130 }}
                          aria-label="Reason"
                          value={adj[m._id]?.r || ''}
                          onChange={(e) => setAdj({ ...adj, [m._id]: { ...adj[m._id], r: e.target.value } })}
                        />
                        <button className="btn sm" onClick={() => adjust(m, 1)}>+ In</button>
                        <button className="btn sm out" onClick={() => adjust(m, -1)}>− Out</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mut" style={{ fontSize: 13, marginTop: 10 }}>
          Atomic stock enforcement: balances cannot drop below zero and expired batches are blocked from dispensing.
        </p>
      </div>
    </>
  );
}

function Audit() {
  const [logs, setLogs] = useState([]);
  const [sec, setSec] = useState(null);
  const [v, setV] = useState(null);

  useEffect(() => {
    api('/admin/audit-logs').then(setLogs).catch(() => { });
    api('/admin/security-status').then(setSec).catch(() => { });
  }, []);

  const verify = async () => {
    setV('Checking…');
    try {
      const r = await api('/admin/audit-logs/verify');
      setV(r.intact ? `Intact: all ${r.checked} entries verified.` : `TAMPERING DETECTED at entry ${r.brokenAt} (checked ${r.checked}).`);
    } catch (e) {
      setV(fmtErr(e));
    }
  };

  return (
    <>
      {sec && (
        <div className="grid" style={{ marginBottom: 16 }}>
          <div className="card">
            <div className="kp" style={{ fontSize: 20 }}>{sec.encryption}</div>
            Field encryption active
          </div>
          <div className="card">
            <div className="kp">{sec.staffMfa}/{sec.staffTotal}</div>
            Staff with TOTP MFA enrolled
          </div>
          <div className="card">
            <div className="kp">{sec.lockedAccounts}</div>
            Currently locked accounts
          </div>
          <div className="card">
            <div className="kp">{sec.failedRecent}</div>
            Failed auth events (24h)
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Integrity, Encryption &amp; Sanitized Exports</h3>
        <p className="mut">
          {sec?.sessionPolicy || 'HttpOnly · SameSite=Lax · UA-Bound'} · Each audit record hashes the previous entry so edits or deletions fail verification.
        </p>
        <div className="row">
          <button className="btn sm" onClick={verify}>Verify audit chain</button>
          <a className="btn sm out" href="/api/admin/export/appointments.csv">Export appointments (CSV, zero patient names)</a>
        </div>
        {v && (
          <p role="status" style={{ marginTop: 10, color: v.startsWith('TAMPER') ? 'var(--bad)' : 'var(--ok)', fontWeight: 700 }}>
            {v}
          </p>
        )}
      </div>

      <div className="card">
        <h3>Audit log (latest 200)</h3>
        <div className="scroll" style={{ maxHeight: 380 }}>
          <table className="tb">
            <thead>
              <tr>
                <th>Time</th>
                <th>Action</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l._id}>
                  <td>{new Date(l.createdAt).toLocaleString('en-IN')}</td>
                  <td>{l.action}</td>
                  <td>
                    <span className={'tag ' + (l.outcome === 'success' ? 'st-completed' : 'st-cancelled')}>{l.outcome}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

export default function AdminDash() {
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const tabs = user.isOwner ? TABS : TABS.filter(([key]) => key !== 'access');
  const View = { overview: Overview, camps: Camps, doctors: Doctors, applications: DoctorApplicationsTab, inventory: Inventory, audit: Audit, access: AdminAccess }[tab];
  const ActiveView = tabs.some(([key]) => key === tab) ? View : Overview;

  return (
    <div className="wrap dash pd">
      <aside className="side noprint" aria-label="Administrator menu">
        <div className="who">
          <div className="av" style={{ background: 'linear-gradient(135deg, var(--teal-deep), var(--gold))' }}>A</div>
          <div>
            <b>{user.name}</b>
            <br />
            <small className="mut">Admin Portal · MFA Active</small>
          </div>
        </div>
        <nav>
          {tabs.map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
          <Link className="btn sm out" style={{ marginTop: 10 }} to="/security">Security &amp; 2FA</Link>
        </nav>
      </aside>

      <section className="pmain">
        <div className="eyebrow">Operations &amp; Governance</div>
        <h2 className="serif">{tabs.find((t) => t[0] === tab)[1]}</h2>
        <p className="mut" style={{ marginBottom: 16 }}>
          Strict clinical separation: administrators manage camps, doctor onboarding, medicine batches, and audit integrity without access to patient clinical notes.
        </p>
        <ActiveView />
      </section>
    </div>
  );
}
