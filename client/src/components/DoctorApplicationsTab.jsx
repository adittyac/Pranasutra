import { useCallback, useEffect, useState } from 'react';
import { api, fmtErr } from '../api.js';
import { formatDateInUserTz, getCountry } from '../countries.js';

const CHECKLIST_ITEMS = [
  ['licenceVerifiedWithCouncil', 'Licence verified with registering council'],
  ['identityConfirmed', 'Identity confirmed'],
  ['degreeVerified', 'Degree certificate verified'],
  ['noDisciplinaryRecord', 'No disciplinary record found'],
  ['referencesChecked', 'References / clinic checked'],
];

export default function DoctorApplicationsTab() {
  const [statusFilter, setStatusFilter] = useState('pending');
  const [apps, setApps] = useState([]);
  const [selected, setSelected] = useState(null);
  const [checklist, setChecklist] = useState({});
  const [notes, setNotes] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await api(`/admin/doctor-applications?status=${statusFilter}`);
      setApps(list);
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const openApp = async (id) => {
    setErr(''); setMsg(''); setRejectReason('');
    try {
      const doc = await api(`/admin/doctor-applications/${id}`);
      setSelected(doc);
      setChecklist(doc.checklist || {});
      setNotes(doc.notes || '');
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const toggleItem = async (key, checked) => {
    if (!selected) return;
    const next = { ...checklist, [key]: checked };
    setChecklist(next);
    try {
      const updated = await api(`/admin/doctor-applications/${selected._id}/checklist`, {
        method: 'PATCH',
        body: { checklist: next, notes },
      });
      setSelected(updated);
      setMsg('Checklist saved.');
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const saveNotes = async () => {
    if (!selected) return;
    try {
      const updated = await api(`/admin/doctor-applications/${selected._id}/checklist`, {
        method: 'PATCH',
        body: { notes },
      });
      setSelected(updated);
      setMsg('Notes saved.');
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const downloadDoc = async (kind) => {
    if (!selected) return;
    setErr('');
    try {
      const res = await api(`/admin/doctor-applications/${selected._id}/documents/${kind}/token`);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const allChecked = CHECKLIST_ITEMS.every(([k]) => Boolean(checklist[k]));

  const approve = async () => {
    if (!selected || !allChecked) return;
    setErr(''); setMsg('');
    try {
      const res = await api(`/admin/doctor-applications/${selected._id}/approve`, { method: 'POST' });
      setMsg(`Approved! Setup link ${res.emailSent ? 'emailed to doctor' : 'generated (email provider unavailable)'}.`);
      setSelected(null);
      load();
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const reject = async () => {
    if (!selected) return;
    if (rejectReason.trim().length < 5) return setErr('Please provide a rejection reason (at least 5 characters).');
    setErr(''); setMsg('');
    try {
      await api(`/admin/doctor-applications/${selected._id}/reject`, {
        method: 'POST',
        body: { reason: rejectReason.trim() },
      });
      setMsg('Application rejected and applicant notified.');
      setSelected(null);
      load();
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  const purgeRejected = async () => {
    setErr(''); setMsg('');
    try {
      const res = await api('/admin/doctor-applications/purge-rejected', { method: 'POST' });
      setMsg(`Purged documents for ${res.purged} rejected application(s) older than 90 days.`);
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  return (
    <div className="two">
      <div className="card">
        <div className="row between" style={{ marginBottom: 12 }}>
          <h3>Applications</h3>
          <div className="row" style={{ gap: 6 }}>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 'auto', padding: '6px 10px' }}>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <button className="btn ghost sm" type="button" onClick={purgeRejected}>Purge &gt;90d rejected docs</button>
          </div>
        </div>
        {apps.length === 0 ? (
          <p className="mut">No {statusFilter} applications.</p>
        ) : (
          apps.map((a) => (
            <div key={a._id} className="row between" style={{ padding: '12px 0', borderBottom: '1px solid var(--bd)' }}>
              <div>
                <b>{a.fullName}</b> <span className="tag">{a.country}</span>
                <p style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                  {a.specialty} · {a.city} · Reg: {a.registrationNumber}
                </p>
                <p className="mut" style={{ margin: '2px 0 0', fontSize: 12.5 }}>
                  Submitted {formatDateInUserTz(a.createdAt)}
                </p>
              </div>
              <button className="btn sm" type="button" onClick={() => openApp(a._id)}>Review</button>
            </div>
          ))
        )}
      </div>

      <div className="card">
        {!selected ? (
          <p className="mut">Select an application to inspect credentials, documents, and verification checklist.</p>
        ) : (
          <>
            <h3>{selected.fullName}</h3>
            <p className="mut" style={{ fontSize: 14 }}>
              {selected.email} · {selected.phone} · {getCountry(selected.country).name} ({selected.city})
            </p>
            <p style={{ fontSize: 14 }}>
              <b>{selected.specialty}</b> · {selected.clinicName} · {selected.yearsExperience} yrs experience<br />
              Reg: <code>{selected.registrationNumber}</code> ({selected.registeringCouncil})<br />
              Status: <span className="tag">{selected.status}</span>
            </p>

            <div className="row" style={{ margin: '12px 0' }}>
              <button className="btn ghost sm" type="button" onClick={() => downloadDoc('degree')} disabled={!selected.degreeDocument}>
                Download degree certificate
              </button>
              <button className="btn ghost sm" type="button" onClick={() => downloadDoc('licence')} disabled={!selected.licenceDocument}>
                Download licence copy
              </button>
            </div>
            {selected.documentsPurgedAt && (
              <p className="mut" style={{ fontSize: 13 }}>Documents purged on {formatDateInUserTz(selected.documentsPurgedAt)} (90-day retention rule).</p>
            )}

            <h4 style={{ margin: '16px 0 8px' }}>Verification Checklist (all required to approve)</h4>
            {CHECKLIST_ITEMS.map(([key, label]) => (
              <label className="chk" key={key}>
                <input
                  type="checkbox"
                  checked={Boolean(checklist[key])}
                  disabled={selected.status !== 'pending'}
                  onChange={(e) => toggleItem(key, e.target.checked)}
                />
                <span>{label}</span>
              </label>
            ))}

            <label htmlFor="da-notes">Admin-only notes</label>
            <textarea
              id="da-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              style={{ width: '100%', padding: 10, borderRadius: 9, border: '1.5px solid var(--bd)', background: 'var(--bg)' }}
            />
            <button className="btn ghost sm" type="button" style={{ marginTop: 6 }} onClick={saveNotes}>Save notes</button>

            {selected.status === 'pending' && (
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: '1px solid var(--bd)' }}>
                <button className="btn full" type="button" disabled={!allChecked} onClick={approve}>
                  {allChecked ? 'Approve & Send Setup Link' : 'Tick all 5 checklist items to approve'}
                </button>
                <label htmlFor="da-rej">Rejection reason (required to reject)</label>
                <input
                  id="da-rej"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Explain why the application is rejected"
                />
                <button className="btn out full" type="button" style={{ marginTop: 8 }} onClick={reject}>
                  Reject Application
                </button>
              </div>
            )}
          </>
        )}
        {err && <p className="err" role="alert">{err}</p>}
        {msg && <p className="ok" role="status">{msg}</p>}
      </div>
    </div>
  );
}
