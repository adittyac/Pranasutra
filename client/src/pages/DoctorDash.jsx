import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, fmtErr } from '../api.js';
import { useAuth } from '../auth.jsx';

const blank = { name: '', dosage: '', frequency: '', duration: '' };
const fmt = (x) => new Date(x).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const words = (s) => (s || '').toLowerCase().split(/[\s,;/]+/).filter((w) => w.length >= 4);

function useAi() {
  const [phi, setPhi] = useState(false);
  useEffect(() => {
    api('/ai/status').then((s) => setPhi(s.enabled && s.phi)).catch(() => {});
  }, []);
  return phi;
}

function History({ patientId, onClose }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [ai, setAi] = useState('');
  const phi = useAi();
  useEffect(() => {
    api(`/doctor/patients/${patientId}/history`).then(setD).catch((e) => setErr(fmtErr(e)));
  }, [patientId]);
  const summarize = async () => {
    if (!confirm('The history (without name or contact details) will be sent to the AI provider for a summary. Continue?')) return;
    setAi('Thinking…');
    try {
      setAi((await api('/ai/doctor/summarize', { method: 'POST', body: { patientId, consent: true } })).reply);
    } catch (e) {
      setAi(fmtErr(e));
    }
  };
  return (
    <div className="modal on" role="dialog" aria-modal="true">
      <div className="box wide">
        <div className="row between">
          <h3>Patient history</h3>
          <button className="btn out sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {err && <p className="err">{err}</p>}
        {!d && !err && <p className="mut">Loading…</p>}
        {d && (
          <>
            <p>
              <b>{d.patient.name}</b> · {d.patient.patientId} · DOB {d.patient.dob || '—'} · {d.patient.gender || '—'}
            </p>
            <div className={d.patient.allergies ? 'warn' : 'card'}>
              <b>Allergies:</b> {d.patient.allergies || 'none recorded'}
              <br />
              <b>Conditions:</b> {d.patient.conditions || 'none recorded'}
            </div>
            {phi && (
              <>
                <button className="btn sm" onClick={summarize}>Summarize history with AI</button>
                {ai && (
                  <div className="aibox">
                    <b>AI summary (decision support only)</b>
                    <p>{ai}</p>
                  </div>
                )}
              </>
            )}
            <h4 style={{ marginTop: 16 }}>Past prescriptions</h4>
            {d.prescriptions.length === 0 ? (
              <p className="mut">No earlier prescriptions.</p>
            ) : (
              d.prescriptions.map((r, i) => (
                <div className="card" key={i} style={{ marginBottom: 8 }}>
                  <p>
                    <b>{r.diagnosis}</b> · {fmt(r.createdAt)} · {r.doctor?.name}
                  </p>
                  <p>{r.medicines.map((m) => `${m.name} ${m.dosage}`.trim()).join(', ') || 'No medicines'}</p>
                </div>
              ))
            )}
            <p className="mut" style={{ fontSize: 12 }}>Opening this record has been written to the audit log.</p>
          </>
        )}
      </div>
    </div>
  );
}

function Consult({ appt, onDone, onClose }) {
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [meds, setMeds] = useState([{ ...blank }]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [allergy, setAllergy] = useState('');

  useEffect(() => {
    api(`/doctor/patients/${appt.patient._id}/history`).then((d) => setAllergy(d.patient.allergies || '')).catch(() => {});
  }, [appt]);

  const upd = (i, k, v) => setMeds(meds.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const aw = words(allergy);
  const clash = meds
    .filter((m) => m.name.trim() && aw.some((w) => m.name.toLowerCase().includes(w)))
    .map((m) => m.name.trim());

  const save = async (e) => {
    e.preventDefault();
    setErr('');
    if (diagnosis.trim().length < 2) return setErr('Enter a diagnosis.');
    if (clash.length && !confirm(`Safety alert: ${clash.join(', ')} may match the patient's recorded allergies (${allergy}). Prescribe anyway?`)) return;
    setBusy(true);
    try {
      await api(`/doctor/appointments/${appt._id}/consult`, {
        method: 'POST',
        body: {
          diagnosis: diagnosis.trim(),
          advice: advice.trim(),
          medicines: meds
            .filter((m) => m.name.trim())
            .map((m) => ({
              name: m.name.trim(),
              dosage: m.dosage.trim(),
              frequency: m.frequency.trim(),
              duration: m.duration.trim(),
            })),
        },
      });
      onDone();
    } catch (ex) {
      setErr(fmtErr(ex));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal on" role="dialog" aria-modal="true">
      <form className="box wide" onSubmit={save} noValidate>
        <div className="row between">
          <h3>Consultation · {appt.patient?.name}</h3>
          <button type="button" className="btn out sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <p className="mut">Reason: {appt.reason}. Once saved, the consultation is final and the appointment is marked completed.</p>
        {allergy && (
          <div className="warn">
            <b>Recorded allergies:</b> {allergy}
          </div>
        )}
        {clash.length > 0 && (
          <div className="warn" role="alert">
            <b>Safety alert:</b> {clash.join(', ')} may match a recorded allergy. Please review before saving.
          </div>
        )}
        <label htmlFor="dg">Diagnosis</label>
        <input id="dg" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} maxLength={500} />
        <label>Medicines</label>
        {meds.map((m, i) => (
          <div className="medrow" key={i}>
            <input placeholder="Medicine" value={m.name} onChange={(e) => upd(i, 'name', e.target.value)} maxLength={100} aria-label="Medicine name" />
            <input placeholder="Dosage" value={m.dosage} onChange={(e) => upd(i, 'dosage', e.target.value)} maxLength={50} aria-label="Dosage" />
            <input placeholder="Frequency" value={m.frequency} onChange={(e) => upd(i, 'frequency', e.target.value)} maxLength={50} aria-label="Frequency" />
            <input placeholder="Duration" value={m.duration} onChange={(e) => upd(i, 'duration', e.target.value)} maxLength={50} aria-label="Duration" />
            {meds.length > 1 && (
              <button type="button" className="btn out sm" onClick={() => setMeds(meds.filter((_, j) => j !== i))} aria-label="Remove medicine">✕</button>
            )}
          </div>
        ))}
        <button type="button" className="btn out sm" onClick={() => setMeds([...meds, { ...blank }])} disabled={meds.length >= 20}>
          + Add medicine
        </button>
        <label htmlFor="ad">Advice and follow-up</label>
        <input id="ad" value={advice} onChange={(e) => setAdvice(e.target.value)} maxLength={1000} />
        <p className="err" role="alert">{err}</p>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save and finalize'}</button>
      </form>
    </div>
  );
}

const NAV = [
  ['queue', "Today's Queue"],
  ['upcoming', 'Upcoming Schedule'],
  ['workflow', 'Clinical Workflow'],
];

export default function DoctorDash() {
  const { user } = useAuth();
  const [sec, setSec] = useState('queue');
  const [rows, setRows] = useState(null);
  const [upcoming, setUpcoming] = useState(null);
  const [open, setOpen] = useState(null);
  const [hist, setHist] = useState(null);

  const load = useCallback(() => {
    api('/doctor/today').then(setRows).catch(() => setRows([]));
    api('/doctor/upcoming').then(setUpcoming).catch(() => setUpcoming([]));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const noShow = async (id) => {
    if (confirm('Mark this patient as a no-show?')) {
      await api(`/doctor/appointments/${id}/no-show`, { method: 'PATCH' });
      load();
    }
  };

  return (
    <div className="wrap dash pd">
      <aside className="side noprint" aria-label="Doctor menu">
        <div className="who">
          <div className="av">Dr</div>
          <div>
            <b>{user.name}</b>
            <br />
            <small className="mut">Clinical Portal · MFA Active</small>
          </div>
        </div>
        <nav>
          {NAV.map(([k, l]) => (
            <button key={k} className={sec === k ? 'on' : ''} onClick={() => setSec(k)}>
              {l}
              {k === 'queue' && rows?.length > 0 && <span className="badge" style={{ background: 'var(--teal-deep)' }}>{rows.length}</span>}
            </button>
          ))}
          <Link className="btn sm out" style={{ marginTop: 10 }} to="/security">Security &amp; 2FA</Link>
        </nav>
      </aside>

      <section className="pmain">
        <div className="eyebrow">Physician Workspace</div>
        <h2 className="serif">
          {sec === 'queue'
            ? `${user.name} — Today's Queue`
            : sec === 'upcoming'
            ? 'Upcoming Schedule'
            : 'Clinical Workflow & Safety'}
        </h2>

        {sec === 'queue' ? (
          <>
            <div className="grid" style={{ marginBottom: 18 }}>
              <div className="card">
                <div className="kp">{rows?.length ?? '–'}</div>
                Patients waiting today
              </div>
            </div>

            <div className="card">
              <div className="row between" style={{ marginBottom: 10 }}>
                <h3>Appointments</h3>
                <button className="btn sm out" onClick={load}>Refresh queue</button>
              </div>
              {rows === null ? (
                <p className="mut">Loading…</p>
              ) : rows.length === 0 ? (
                <p className="mut">No pending appointments scheduled for today.</p>
              ) : (
                <div className="scroll">
                  <table className="tb">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>Patient</th>
                        <th>Patient ID</th>
                        <th>Reason</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((a) => (
                        <tr key={a._id}>
                          <td><b>{a.slot}</b></td>
                          <td>{a.patient?.name}</td>
                          <td>{a.patient?.patientId}</td>
                          <td>{a.reason}</td>
                          <td className="acts">
                            <button className="btn sm out" onClick={() => setHist(a.patient._id)}>History</button>
                            <button className="btn sm" onClick={() => setOpen(a)}>Consult</button>
                            <button className="btn sm out" onClick={() => noShow(a._id)}>No-show</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mut" style={{ fontSize: 13, marginTop: 12 }}>
                Strict least privilege: you only see patients booked with you. Queue refreshes every 30 seconds.
              </p>
            </div>
          </>
        ) : sec === 'upcoming' ? (
          <div className="card">
            <div className="row between" style={{ marginBottom: 10 }}>
              <h3>Upcoming Booked Appointments</h3>
              <button className="btn sm out" onClick={load}>Refresh</button>
            </div>
            {upcoming === null ? (
              <p className="mut">Loading…</p>
            ) : upcoming.length === 0 ? (
              <p className="mut">No upcoming appointments booked.</p>
            ) : (
              <div className="scroll">
                <table className="tb">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Patient</th>
                      <th>Camp</th>
                      <th>Reason</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {upcoming.map((a) => (
                      <tr key={a._id}>
                        <td><b>{fmt(a.date)}</b></td>
                        <td>{a.slot}</td>
                        <td>{a.patient?.name} <span className="mut">({a.patient?.patientId})</span></td>
                        <td>{a.camp?.title}, {a.camp?.city}</td>
                        <td>{a.reason}</td>
                        <td className="acts">
                          <button className="btn sm out" onClick={() => setHist(a.patient._id)}>History</button>
                          <button className="btn sm" onClick={() => setOpen(a)}>Consult</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="card">
            <h3>Consultation Safety Protocol</h3>
            <ol className="mut" style={{ paddingLeft: 20, display: 'grid', gap: 10 }}>
              <li>Open <b>History</b> to review encrypted allergies, conditions, and past prescriptions (every view is written to the hash-chained audit log).</li>
              <li>Click <b>Consult</b> to record diagnosis, medicines, and follow-up advice. Matching patient allergies automatically trigger a safety alert.</li>
              <li>Click <b>Save and finalize</b> to complete the visit and notify the patient immediately.</li>
              <li>Mark <b>No-show</b> if the patient does not arrive for their scheduled camp slot.</li>
            </ol>
          </div>
        )}
      </section>

      {open && <Consult appt={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); }} />}
      {hist && <History patientId={hist} onClose={() => setHist(null)} />}
    </div>
  );
}
