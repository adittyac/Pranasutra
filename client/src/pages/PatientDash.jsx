import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import { useAuth } from '../auth.jsx';

const SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '14:00', '14:30', '15:00', '15:30'];
const iso = (x) => new Date(x).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const fmt = (x) => new Date(x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const aid = (a) => a._id.slice(-8).toUpperCase();

function SlotPicker({ campId, doctorId, date, value, onChange }) {
  const [taken, setTaken] = useState([]);
  useEffect(() => {
    if (campId && doctorId && date) api(`/camps/${campId}/availability?doctor=${doctorId}&date=${date}`).then((d) => setTaken(d.taken)).catch(() => setTaken([]));
    else setTaken([]);
  }, [campId, doctorId, date]);
  return <div className="slots">{SLOTS.map((t) => <button type="button" key={t} className={'slot' + (value === t ? ' on' : '')} disabled={taken.includes(t) || !date || !doctorId} onClick={() => onChange(t)}>{t}</button>)}</div>;
}

function Overview({ appts, rx, notes, go, user }) {
  const upcoming = (appts || []).filter((a) => a.status === 'booked').sort((a, b) => (a.date + a.slot).localeCompare(b.date + b.slot));
  const next = upcoming[0], last = (rx || [])[0];
  const done = (appts || []).filter((a) => a.status === 'completed').length;
  const K = ({ n, l }) => <div className="card"><div className="kp">{n}</div>{l}</div>;
  return (<>
    <div className="grid" style={{ marginBottom: 16 }}>
      <K n={upcoming.length} l="Upcoming appointments" /><K n={done} l="Completed visits" /><K n={rx?.length ?? 0} l="Prescriptions" /><K n={notes.filter((n) => !n.read).length} l="Unread notifications" />
    </div>
    <div className="two">
      <div className="card"><h3>Next appointment</h3>
        {next ? (<><p><b>{next.doctor?.name}</b> · {next.doctor?.specialization}</p><p>{next.camp?.title}, {next.camp?.city}</p><p className="big">{fmt(next.date)} at {next.slot}</p><p className="mut">Booking ID {aid(next)}. Please arrive 10 minutes early with a photo ID.</p></>)
          : (<><p>You have no upcoming appointments.</p><button className="btn sm" onClick={() => go('book')}>Book an appointment</button></>)}
      </div>
      <div className="card"><h3>Latest prescription</h3>
        {last ? (<><p><b>{last.diagnosis}</b></p><p>{last.doctor?.name} · {fmt(last.createdAt)}</p><p>{last.medicines.length} medicine{last.medicines.length === 1 ? '' : 's'} prescribed</p><button className="btn sm out" onClick={() => go('rx')}>View prescriptions</button></>)
          : <p>No prescriptions yet. They appear here after a doctor completes your consultation.</p>}
      </div>
    </div>
    <div className="card" style={{ marginTop: 16 }}><h3>Quick actions</h3><div className="row">
      <button className="btn sm" onClick={() => go('book')}>Book appointment</button><button className="btn sm out" onClick={() => go('card')}>Health card</button><button className="btn sm out" onClick={() => go('profile')}>Update profile</button><Link className="btn sm out" to="/change-password">Change password</Link></div></div>
  </>);
}

function Book({ onDone }) {
  const [camps, setCamps] = useState([]);
  const [f, setF] = useState({ camp: '', doctor: '', date: '', slot: '', reason: '' });
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { api('/camps').then(setCamps).catch(() => {}); }, []);
  const camp = camps.find((c) => c._id === f.camp);
  const today = iso(Date.now()), min = camp ? (iso(camp.startDate) > today ? iso(camp.startDate) : today) : today;
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (!f.camp || !f.doctor || !f.date || !f.slot) return setErr('Choose a camp, doctor, date and time slot.');
    if (f.reason.trim().length < 3) return setErr('Add a short reason for your visit.');
    setBusy(true);
    try { const a = await api('/appointments', { method: 'POST', body: { ...f, reason: f.reason.trim() } }); setMsg(`Booked! Your booking ID is ${aid(a)}.`); setF({ ...f, slot: '', reason: '' }); onDone(); }
    catch (ex) { setErr(ex.status === 409 ? 'That slot was just taken. Please choose another.' : fmtErr(ex)); }
    finally { setBusy(false); }
  };
  return (
    <form className="card" onSubmit={submit} noValidate style={{ maxWidth: 640 }}>
      <h3>Book an appointment</h3>
      {camps.length === 0 && <p className="mut">No camps are open for booking right now.</p>}
      <label htmlFor="c">Health camp</label>
      <select id="c" value={f.camp} onChange={(e) => setF({ ...f, camp: e.target.value, doctor: '', date: '', slot: '' })}><option value="">Select a camp</option>{camps.map((c) => <option key={c._id} value={c._id}>{c.title} · {c.city}</option>)}</select>
      <label htmlFor="d">Doctor</label>
      <select id="d" value={f.doctor} onChange={(e) => setF({ ...f, doctor: e.target.value, slot: '' })} disabled={!camp}><option value="">Select a doctor</option>{camp?.doctors.map((d) => <option key={d._id} value={d._id}>{d.name} · {d.specialization}</option>)}</select>
      <label htmlFor="dt">Date</label>
      <input id="dt" type="date" min={min} max={camp ? iso(camp.endDate) : undefined} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value, slot: '' })} disabled={!camp} />
      <label>Time slot (crossed-out slots are taken)</label>
      <SlotPicker campId={f.camp} doctorId={f.doctor} date={f.date} value={f.slot} onChange={(slot) => setF({ ...f, slot })} />
      <label htmlFor="r">Reason for visit</label><input id="r" maxLength={200} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
      <p className="err" role="alert">{err}</p><p className="ok" role="status">{msg}</p>
      <button className="btn" disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
    </form>
  );
}

function Appointments({ appts, reload }) {
  const [edit, setEdit] = useState(null); const [r, setR] = useState({ date: '', slot: '' }); const [err, setErr] = useState('');
  const cancel = async (id) => { if (confirm('Cancel this appointment?')) { await api(`/appointments/${id}/cancel`, { method: 'POST' }); reload(); } };
  const save = async (a) => {
    setErr(''); if (!r.date || !r.slot) return setErr('Choose a new date and slot.');
    try { await api(`/appointments/${a._id}/reschedule`, { method: 'POST', body: r }); setEdit(null); reload(); }
    catch (ex) { setErr(ex.status === 409 ? 'That slot is taken. Choose another.' : fmtErr(ex)); }
  };
  if (appts === null) return <p className="mut">Loading…</p>;
  if (!appts.length) return <div className="card"><h3>No appointments yet</h3><p>Book your first appointment from the Book tab.</p></div>;
  return appts.map((a) => (
    <div className="card" key={a._id} style={{ marginBottom: 12 }}>
      <div className="row between"><div><h3>{a.doctor?.name} <span className="mut" style={{ fontWeight: 400 }}>· {a.doctor?.specialization}</span></h3><p>{a.camp?.title}, {a.camp?.city}</p><p><b>{fmt(a.date)} at {a.slot}</b> · ID {aid(a)}</p><p>Reason: {a.reason}</p></div>
        <div><span className={'tag st-' + a.status}>{a.status}</span></div></div>
      {a.status === 'booked' && edit !== a._id && <div className="row" style={{ marginTop: 8 }}><button className="btn sm out" onClick={() => { setEdit(a._id); setR({ date: '', slot: '' }); setErr(''); }}>Reschedule</button><button className="btn sm out" onClick={() => cancel(a._id)}>Cancel</button></div>}
      {edit === a._id && (<div style={{ marginTop: 10 }}>
        <label htmlFor={'rd' + a._id}>New date</label><input id={'rd' + a._id} type="date" min={iso(Math.max(Date.now(), new Date(a.camp?.startDate)))} max={a.camp ? iso(a.camp.endDate) : undefined} value={r.date} onChange={(e) => setR({ date: e.target.value, slot: '' })} />
        <label>New slot</label><SlotPicker campId={a.camp?._id} doctorId={a.doctor?._id} date={r.date} value={r.slot} onChange={(slot) => setR({ ...r, slot })} />
        <p className="err" role="alert">{err}</p><div className="row"><button className="btn sm" onClick={() => save(a)}>Save new time</button><button className="btn sm out" onClick={() => setEdit(null)}>Close</button></div></div>)}
    </div>));
}

function Prescriptions({ rx }) {
  const [printing, setPrinting] = useState(null);
  const [phi, setPhi] = useState(false); const [ai, setAi] = useState({});
  useEffect(() => { api('/ai/status').then((s) => setPhi(s.enabled && s.phi)).catch(() => {}); }, []);
  const explain = async (id) => {
    if (!confirm('To explain this prescription, its diagnosis and medicines will be sent to our AI provider (no name or contact details). Continue?')) return;
    setAi((s) => ({ ...s, [id]: 'Thinking…' }));
    try { const r = await api('/ai/explain-prescription', { method: 'POST', body: { id, consent: true } }); setAi((s) => ({ ...s, [id]: r.reply })); } catch (e) { setAi((s) => ({ ...s, [id]: fmtErr(e) })); }
  };
  const print = (id) => { setPrinting(id); setTimeout(() => { window.print(); setPrinting(null); }, 60); };
  if (rx === null) return <p className="mut">Loading…</p>;
  if (!rx.length) return <div className="card"><h3>No prescriptions yet</h3><p>Prescriptions appear here after a doctor completes your consultation.</p></div>;
  return rx.map((r) => (
    <div className={'card rx' + (printing && printing !== r._id ? ' noprint' : '')} key={r._id}>
      <div className="row between"><div><h3>Prescription</h3><p className="mut">{fmt(r.createdAt)} · {r.doctor?.name} ({r.doctor?.specialization})</p></div><div className="row noprint">{phi && <button className="btn sm" onClick={() => explain(r._id)}>Explain in simple words (AI)</button>}<button className="btn sm out" onClick={() => print(r._id)}>Print / save PDF</button></div></div>
      {ai[r._id] && <div className="aibox noprint"><b>AI explanation</b><p>{ai[r._id]}</p><small className="mut">AI can make mistakes. It does not replace your doctor or pharmacist.</small></div>}
      <p><b>Diagnosis:</b> {r.diagnosis}</p>
      {r.medicines.length > 0 && <div className="scroll"><table className="tb"><thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th></tr></thead><tbody>{r.medicines.map((m, i) => <tr key={i}><td>{m.name}</td><td>{m.dosage}</td><td>{m.frequency}</td><td>{m.duration}</td></tr>)}</tbody></table></div>}
      {r.advice && <p><b>Advice:</b> {r.advice}</p>}
      <p className="mut" style={{ fontSize: 12 }}>Issued through Prāṇasūtra. Signature and licence details are not included in this digital copy.</p>
    </div>));
}

function History({ appts, rx }) {
  if (appts === null || rx === null) return <p className="mut">Loading…</p>;
  const items = [
    ...appts.map((a) => ({ t: new Date(a.date), k: 'Visit', title: `${a.status === 'completed' ? 'Consultation' : 'Appointment ' + a.status} with ${a.doctor?.name}`, sub: `${a.camp?.title} · ${a.reason}` })),
    ...rx.map((r) => ({ t: new Date(r.createdAt), k: 'Rx', title: `Prescription: ${r.diagnosis}`, sub: `${r.medicines.length} medicine(s) · ${r.doctor?.name}` })),
  ].sort((a, b) => b.t - a.t);
  if (!items.length) return <div className="card"><h3>Your timeline is empty</h3><p>Visits and prescriptions will appear here as you use Prāṇasūtra.</p></div>;
  return <div className="card"><h3>Medical history timeline</h3><ol className="timeline">{items.map((i, n) => <li key={n}><span className="dot">{i.k}</span><div><b>{i.title}</b><p>{fmt(i.t)} · {i.sub}</p></div></li>)}</ol></div>;
}

function usePatientPhoto(hasPhoto, key = 0) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!hasPhoto) { setUrl(''); return undefined; }
    let active = true;
    let objUrl = '';
    fetch('/api/patients/photo', { credentials: 'include', cache: 'no-store' })
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => {
        if (active && b) {
          objUrl = URL.createObjectURL(b);
          setUrl(objUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [hasPhoto, key]);
  return url;
}

function HealthCard({ user }) {
  const [p, setP] = useState(null);
  useEffect(() => { api('/patients/profile').then(setP).catch(() => {}); }, []);
  const photoUrl = usePatientPhoto(p?.hasPhoto);
  return (<div>
    <div className="hcard" id="hc">
      <div className="hc-top">
        <span className="hc-brand">
          <img src="/pranasutra-logo.png" alt="Prāṇasūtra" className="hc-logo" />
        </span>
        <small>Digital Health Card</small>
      </div>
      <div className="row" style={{ gap: 14, alignItems: 'center' }}>
        {photoUrl ? (
          <img src={photoUrl} alt={user.name} style={{ width: 64, height: 64, borderRadius: 10, objectFit: 'cover', border: '1.5px solid #D4A017', flexShrink: 0 }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: 10, background: 'rgba(255,255,255,0.14)', border: '1.5px dashed rgba(212,160,23,0.7)', display: 'grid', placeItems: 'center', fontSize: 11, textAlign: 'center', flexShrink: 0 }}>
            Upload in Profile
          </div>
        )}
        <div>
          <div className="hc-name">{user.name}</div>
          <div className="hc-id">{user.patientId}</div>
        </div>
      </div>
      <div className="hc-meta"><span>DOB: {p?.dob || '—'}</span><span>Gender: {p?.gender || '—'}</span></div>
      <div className="hc-foot">The Thread of Life, for a Healthier Tomorrow</div>
    </div>
    <p className="mut" style={{ maxWidth: 420 }}>Show this card at camp check-in. Your photo is encrypted at rest and served only to your signed-in session.</p>
    <button className="btn sm out noprint" onClick={() => window.print()}>Print card</button>
  </div>);
}

function Notifications({ notes, reload }) {
  const readAll = async () => { await api('/notifications/read-all', { method: 'POST' }); reload(); };
  if (!notes.length) return <div className="card"><h3>No notifications</h3><p>Booking confirmations and prescription alerts will appear here.</p></div>;
  return <div className="card"><div className="row between"><h3>Notifications</h3><button className="btn sm out" onClick={readAll}>Mark all as read</button></div>
    {notes.map((n) => <div className={'note' + (n.read ? '' : ' unread')} key={n._id}><b>{n.title}</b><p>{n.body}</p><small className="mut">{new Date(n.createdAt).toLocaleString('en-IN')}</small></div>)}</div>;
}

function Profile() {
  const [f, setF] = useState(null); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [hasPhoto, setHasPhoto] = useState(false); const [photoVer, setPhotoVer] = useState(0); const [uploading, setUploading] = useState(false);
  useEffect(() => {
    api('/patients/profile').then((p) => {
      setHasPhoto(Boolean(p.hasPhoto));
      setF({ name: p.name || '', phone: p.phone || '', dob: p.dob || '', gender: p.gender || '', address: p.address || '', allergies: p.allergies || '', conditions: p.conditions || '', emergencyName: p.emergencyName || '', emergencyPhone: p.emergencyPhone || '', email: p.email });
    }).catch(() => {});
  }, []);
  const photoUrl = usePatientPhoto(hasPhoto, photoVer);
  if (!f) return <p className="mut">Loading…</p>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const uploadPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(''); setMsg('');
    if (!['image/jpeg', 'image/png'].includes(file.type)) { setErr('Only JPG and PNG images are allowed.'); return; }
    if (file.size > 2 * 1024 * 1024) { setErr('Photo must be 2 MB or smaller.'); return; }
    const fd = new FormData();
    fd.append('photo', file);
    setUploading(true);
    try {
      const res = await fetch('/api/patients/photo', { method: 'POST', credentials: 'include', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || 'Upload failed.');
      setHasPhoto(true);
      setPhotoVer((v) => v + 1);
      setMsg('Photo uploaded and encrypted securely.');
    } catch (ex) {
      setErr(fmtErr(ex));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };
  const save = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    if (!hasPhoto) { setErr('Please upload your profile photo first (required for your Digital Health Card).'); return; }
    const { email, ...body } = f;
    try { await api('/patients/profile', { method: 'PATCH', body }); setMsg('Profile saved.'); } catch (ex) { setErr(fmtErr(ex)); }
  };
  return (
    <form className="card" onSubmit={save} noValidate style={{ maxWidth: 640 }}><h3>My profile</h3>
      <div className="row" style={{ gap: 16, alignItems: 'center', margin: '12px 0 18px', padding: 14, background: 'var(--bg)', borderRadius: 10, border: '1px solid var(--bd)' }}>
        {photoUrl ? (
          <img src={photoUrl} alt="Your profile" style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover', border: '1.5px solid var(--gold)', flexShrink: 0 }} />
        ) : (
          <div style={{ width: 72, height: 72, borderRadius: 12, border: '1.5px dashed var(--bad)', display: 'grid', placeItems: 'center', fontSize: 11, textAlign: 'center', color: 'var(--mut)', flexShrink: 0 }}>
            Required
          </div>
        )}
        <div style={{ flex: 1, minWidth: 180 }}>
          <label htmlFor="p-photo" style={{ margin: '0 0 6px' }}>Profile &amp; Health Card Photo (Required, JPG/PNG, max 2 MB)</label>
          <input id="p-photo" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={uploadPhoto} disabled={uploading} />
          <small className="mut">Encrypted at rest with AES-256-GCM outside the public web root. Only visible to your authenticated session.</small>
        </div>
      </div>
      <label htmlFor="pe">Email (cannot be changed here)</label><input id="pe" value={f.email} disabled />
      <label htmlFor="pn">Full name</label><input id="pn" value={f.name} onChange={set('name')} maxLength={100} />
      <div className="row"><div style={{ flex: 1, minWidth: 160 }}><label htmlFor="pp">Phone</label><input id="pp" inputMode="tel" value={f.phone} onChange={set('phone')} maxLength={15} placeholder="+919876543210" /></div>
        <div style={{ flex: 1, minWidth: 160 }}><label htmlFor="pd">Date of birth</label><input id="pd" type="date" max={iso(Date.now())} value={f.dob} onChange={set('dob')} /></div></div>
      <label htmlFor="pg">Gender (optional)</label>
      <select id="pg" value={f.gender} onChange={set('gender')}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select>
      <label htmlFor="pa">Address</label><input id="pa" value={f.address} onChange={set('address')} maxLength={200} />
      <label htmlFor="al">Known allergies (your doctor sees this to prescribe safely)</label><input id="al" value={f.allergies} onChange={set('allergies')} maxLength={300} placeholder="e.g. penicillin, peanuts" />
      <label htmlFor="co">Existing conditions</label><input id="co" value={f.conditions} onChange={set('conditions')} maxLength={300} placeholder="e.g. diabetes, asthma" />
      <div className="row"><div style={{ flex: 1, minWidth: 160 }}><label htmlFor="en">Emergency contact name</label><input id="en" value={f.emergencyName} onChange={set('emergencyName')} maxLength={80} /></div>
        <div style={{ flex: 1, minWidth: 160 }}><label htmlFor="ep">Emergency contact phone</label><input id="ep" inputMode="tel" value={f.emergencyPhone} onChange={set('emergencyPhone')} maxLength={15} /></div></div>
      <p className="err" role="alert">{err}</p><p className="ok" role="status">{msg}</p><button className="btn">Save profile</button>
      <p className="mut" style={{ fontSize: 13, marginTop: 12 }}>Only you can edit these details. Clinical records written by doctors cannot be edited by patients.</p>
    </form>
  );
}

const NAV = [['overview', 'Overview'], ['book', 'Book appointment'], ['appts', 'My appointments'], ['rx', 'Prescriptions'], ['history', 'Medical history'], ['card', 'Health card'], ['notes', 'Notifications'], ['profile', 'Profile']];

export default function PatientDash() {
  const { user } = useAuth();
  const [sec, setSec] = useState('overview');
  const [appts, setAppts] = useState(null); const [rx, setRx] = useState(null); const [notes, setNotes] = useState([]);
  const load = useCallback(() => {
    api('/patients/appointments').then(setAppts).catch(() => setAppts([]));
    api('/patients/prescriptions').then(setRx).catch(() => setRx([]));
    api('/notifications').then(setNotes).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);
  const unread = notes.filter((n) => !n.read).length;
  const view = { overview: <Overview appts={appts} rx={rx} notes={notes} go={setSec} user={user} />, book: <Book onDone={load} />, appts: <Appointments appts={appts} reload={load} />, rx: <Prescriptions rx={rx} />, history: <History appts={appts} rx={rx} />, card: <HealthCard user={user} />, notes: <Notifications notes={notes} reload={load} />, profile: <Profile /> }[sec];
  return (
    <div className="wrap dash pd">
      <aside className="side noprint" aria-label="Patient menu">
        <div className="who"><div className="av">{user.name.slice(0, 1).toUpperCase()}</div><div><b>{user.name}</b><br /><small className="mut">{user.patientId}</small></div></div>
        <nav>{NAV.map(([k, l]) => <button key={k} className={sec === k ? 'on' : ''} onClick={() => setSec(k)}>{l}{k === 'notes' && unread > 0 && <span className="badge">{unread}</span>}</button>)}</nav>
      </aside>
      <section className="pmain"><h2 className="noprint">{NAV.find((n) => n[0] === sec)[1]}</h2>{view}</section>
    </div>
  );
}
