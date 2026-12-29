import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { COUNTRIES, getCountry } from '../countries.js';
import { fmtErr } from '../api.js';

export default function DoctorApply() {
  const { t } = useTranslation();
  const [f, setF] = useState({
    fullName: '',
    email: '',
    phone: '',
    country: 'US',
    city: '',
    specialty: '',
    registrationNumber: '',
    registeringCouncil: '',
    yearsExperience: '0',
    clinicName: '',
    consentGiven: false,
  });
  const [degreeFile, setDegreeFile] = useState(null);
  const [licenceFile, setLicenceFile] = useState(null);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reqMsg, setReqMsg] = useState('');
  const [reqType, setReqType] = useState('export');

  const countryCfg = getCountry(f.country);
  const set = (k) => (e) => setF((prev) => ({ ...prev, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!f.consentGiven) return setErr('Please read the privacy notice and check the consent box.');
    if (!degreeFile || !licenceFile) return setErr('Please upload both your degree certificate and medical licence copy.');
    if (degreeFile.size > 5 * 1024 * 1024 || licenceFile.size > 5 * 1024 * 1024) {
      return setErr('Each document must be 5 MB or smaller.');
    }

    const fd = new FormData();
    Object.entries(f).forEach(([k, v]) => fd.append(k, String(v)));
    fd.append('degreeDocument', degreeFile);
    fd.append('licenceDocument', licenceFile);

    setBusy(true);
    try {
      const resp = await fetch('/api/doctor/apply', { method: 'POST', body: fd });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.message || 'Could not submit application.');
      setDone(true);
    } catch (ex) {
      setErr(fmtErr(ex));
    } finally {
      setBusy(false);
    }
  };

  const sendDataRequest = async (e) => {
    e.preventDefault();
    setReqMsg('');
    try {
      const resp = await fetch('/api/doctor/applications/data-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: f.email.trim().toLowerCase(),
          registrationNumber: f.registrationNumber.trim().toUpperCase(),
          country: f.country,
          type: reqType,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      setReqMsg(data.message || 'Request recorded.');
    } catch {
      setReqMsg('Could not submit request right now.');
    }
  };

  if (done) {
    return (
      <div className="authpage">
        <div className="card authbox" style={{ maxWidth: 520, textAlign: 'center' }}>
          <h2 className="serif">{t('apply.successTitle')}</h2>
          <p className="mut">{t('apply.successBody')}</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
            <Link className="btn" to="/">Return home</Link>
            <Link className="btn ghost" to="/login/doctor">Doctor login</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="authpage" style={{ paddingTop: 100 }}>
      <form className="card authbox" style={{ maxWidth: 640 }} onSubmit={submit} noValidate>
        <h2 className="serif">{t('apply.title')}</h2>
        <p className="mut" style={{ fontSize: 14.5 }}>{t('apply.subtitle')}</p>

        <div className="two">
          <div>
            <label htmlFor="da-name">{t('apply.fullName')}</label>
            <input id="da-name" value={f.fullName} onChange={set('fullName')} required />
          </div>
          <div>
            <label htmlFor="da-email">{t('apply.email')}</label>
            <input id="da-email" type="email" value={f.email} onChange={set('email')} required />
          </div>
        </div>

        <div className="two">
          <div>
            <label htmlFor="da-country">{t('apply.country')}</label>
            <select id="da-country" value={f.country} onChange={set('country')}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>{c.name} ({c.dialCode})</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="da-phone">{t('apply.phone')}</label>
            <input id="da-phone" value={f.phone} onChange={set('phone')} placeholder={countryCfg.phoneHint} required />
          </div>
        </div>

        <div className="two">
          <div>
            <label htmlFor="da-city">{t('apply.city')}</label>
            <input id="da-city" value={f.city} onChange={set('city')} required />
          </div>
          <div>
            <label htmlFor="da-spec">{t('apply.specialty')}</label>
            <input id="da-spec" value={f.specialty} onChange={set('specialty')} placeholder="e.g. Cardiology, General Medicine" required />
          </div>
        </div>

        <div className="two">
          <div>
            <label htmlFor="da-reg">{countryCfg.licenceLabel}</label>
            <input id="da-reg" value={f.registrationNumber} onChange={set('registrationNumber')} placeholder={countryCfg.licenceHint} required />
          </div>
          <div>
            <label htmlFor="da-council">{t('apply.council')}</label>
            <input id="da-council" value={f.registeringCouncil} onChange={set('registeringCouncil')} required />
          </div>
        </div>

        <div className="two">
          <div>
            <label htmlFor="da-exp">{t('apply.yearsExperience')}</label>
            <input id="da-exp" type="number" min="0" max="80" value={f.yearsExperience} onChange={set('yearsExperience')} required />
          </div>
          <div>
            <label htmlFor="da-clinic">{t('apply.clinicName')}</label>
            <input id="da-clinic" value={f.clinicName} onChange={set('clinicName')} required />
          </div>
        </div>

        <label htmlFor="da-degree">{t('apply.degreeDoc')}</label>
        <input id="da-degree" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => setDegreeFile(e.target.files?.[0] || null)} required />

        <label htmlFor="da-licence">{t('apply.licenceDoc')}</label>
        <input id="da-licence" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(e) => setLicenceFile(e.target.files?.[0] || null)} required />

        <div className="card" style={{ marginTop: 18, padding: 14, background: 'var(--bg)' }}>
          <b style={{ color: 'var(--teal-deep)' }}>{t('apply.privacyTitle')}</b>
          <p className="mut" style={{ fontSize: 13.5, margin: '6px 0 10px' }}>{t('apply.privacyBody')}</p>
          <label className="chk" style={{ margin: 0 }}>
            <input type="checkbox" checked={f.consentGiven} onChange={set('consentGiven')} />
            <span>{t('apply.consentLabel')}</span>
          </label>
        </div>

        <p className="err" role="alert">{err}</p>
        <button className="btn full" disabled={busy}>{busy ? t('apply.submitting') : t('apply.submit')}</button>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--bd)' }}>
          <p className="mut" style={{ fontSize: 13.5, margin: '0 0 8px' }}>
            Already applied? Request a copy (export) or deletion of your application data:
          </p>
          <div className="row">
            <select value={reqType} onChange={(e) => setReqType(e.target.value)} style={{ width: 'auto', minWidth: 140 }}>
              <option value="export">Data export</option>
              <option value="deletion">Data deletion</option>
            </select>
            <button type="button" className="btn ghost sm" onClick={sendDataRequest}>Submit request</button>
          </div>
          {reqMsg && <p className="ok" role="status">{reqMsg}</p>}
        </div>
      </form>
    </div>
  );
}
