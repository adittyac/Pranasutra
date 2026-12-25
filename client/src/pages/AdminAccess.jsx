import { useCallback, useEffect, useState } from 'react';
import { api, fmtErr } from '../api.js';

export default function AdminAccess() {
  const [email, setEmail] = useState('');
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows(await api('/admin/access'));
      setErr('');
    } catch (e) {
      setErr(fmtErr(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const invite = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      await api('/admin/access', { method: 'POST', body: { email: email.trim().toLowerCase() } });
      setEmail('');
      setMsg('Google account authorized. Your friend can now sign in at this admin portal.');
      await load();
    } catch (ex) {
      setErr(fmtErr(ex));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id) => {
    setErr('');
    setMsg('');
    try {
      await api(`/admin/access/${id}`, { method: 'DELETE' });
      setMsg('Admin access revoked.');
      await load();
    } catch (ex) {
      setErr(fmtErr(ex));
    }
  };

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h3>Authorize a Google account</h3>
        <p className="mut">Only the owner can grant or revoke access. Invite each friend using the exact email on their verified Google account.</p>
        <form className="row" onSubmit={invite}>
          <label htmlFor="admin-invite-email">Google email</label>
          <input id="admin-invite-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn sm" disabled={busy}>{busy ? 'Authorizing…' : 'Authorize'}</button>
        </form>
        {msg && <p role="status" style={{ color: 'var(--ok)' }}>{msg}</p>}
        {err && <p className="err" role="alert">{err}</p>}
      </div>

      <div className="card">
        <h3>Admin access list</h3>
        <div className="scroll">
          <table className="tb">
            <thead><tr><th>Google email</th><th>Status</th><th>Authorized</th><th /></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  <td>{row.email}</td>
                  <td>{row.isActive ? 'Active' : 'Revoked'}</td>
                  <td>{new Date(row.createdAt).toLocaleDateString()}</td>
                  <td>{row.isActive && <button className="btn sm out" onClick={() => revoke(row._id)}>Revoke</button>}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan="4" className="mut">No friends authorized yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
