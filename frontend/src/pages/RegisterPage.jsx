import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const COUNTIES = ['Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Thika','Nyeri','Machakos','Kakamega','Kisii','Meru','Garissa','Kitale','Malindi','Uasin Gishu','Other'];
const DOCS = [
  { field: 'KCSE_CERT',      label: 'KCSE Certificate',          required: true },
  { field: 'BIRTH_CERT',     label: 'Birth Certificate',          required: true },
  { field: 'NATIONAL_ID',    label: 'National ID / Waiting Card', required: true },
  { field: 'passport_photo', label: 'Passport Photo',             required: true },
];
const STEPS = ['Personal info', 'Documents', 'Programme', 'Review'];
const STEP_META = [
  { title: 'Personal information', sub: 'Fill in your basic details to get started' },
  { title: 'Required documents',   sub: 'Upload clear copies for registrar verification' },
  { title: 'Programme selection',  sub: 'Choose your intake and course' },
  { title: 'Review & submit',      sub: 'Confirm your details before submitting' },
];
const STEP_ICONS = ['👤', '📄', '🎓', '✅'];

/* ─── Field Components ────────────────────────────────────────── */
function Field({ label, id, type = 'text', placeholder = '', value, onChange }) {
  return (
    <div className="rg-field">
      <label className="rg-label">{label}</label>
      <input
        className="rg-input"
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <div className="rg-field">
      <label className="rg-label">{label}</label>
      <select className="rg-input rg-select" value={value} onChange={e => onChange(e.target.value)}>
        <option value=''>Select…</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function DocUpload({ doc, file, onChange }) {
  const ref = useRef();
  return (
    <div className={`rg-doc-box ${file ? 'rg-doc-uploaded' : ''}`} onClick={() => ref.current.click()}>
      <div className="rg-doc-icon">{file ? '✅' : '⬆️'}</div>
      <div className="rg-doc-text">
        <div className="rg-doc-name">{doc.label}</div>
        <div className="rg-doc-hint">{file ? file.name : 'PDF · JPG · PNG — max 5MB'}</div>
      </div>
      <input ref={ref} type='file' accept='.pdf,.jpg,.jpeg,.png' style={{ display: 'none' }}
        onChange={e => onChange(doc.field, e.target.files[0])} />
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────────── */
export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep]        = useState(0);
  const [programmes, setProgs] = useState([]);
  const [loading, setLoading]  = useState(false);
  const [error, setError]      = useState('');
  const [success, setSuccess]  = useState(null);
  const [progId, setProgId]    = useState('');
  const [docs, setDocs]        = useState({});
  const [p, setP_] = useState({
    first_name: '', last_name: '', email: '', password: '', confirm_password: '',
    phone_number: '', county: '', previous_institution: '', kin_name: '', kin_phone: '',
    intake_month: '', intake_year: new Date().getFullYear(),
  });

  const setP   = (k, v) => setP_(prev => ({ ...prev, [k]: v }));
  const setDoc = (field, file) => setDocs(d => ({ ...d, [field]: file }));

  useEffect(() => {
    api.get('/programmes/').then(r => setProgs(r.data.results || r.data)).catch(() => {});
  }, []);

  const validate = () => {
    setError('');
    if (step === 0) {
      if (!p.first_name || !p.last_name || !p.email || !p.password) { setError('Please fill all required fields.'); return false; }
      if (p.password !== p.confirm_password) { setError('Passwords do not match.'); return false; }
    }
    if (step === 1) {
      const miss = DOCS.filter(d => d.required && !docs[d.field]);
      if (miss.length) { setError(`Upload required: ${miss.map(d => d.label).join(', ')}`); return false; }
    }
    if (step === 2 && (!p.intake_month || !progId)) { setError('Select intake month and programme.'); return false; }
    return true;
  };

  const submit = async () => {
    setLoading(true); setError('');
    try {
      const fd = new FormData();
      Object.entries(p).forEach(([k, v]) => { if (v) fd.append(k, v); });
      fd.append('programme_id', progId);
      Object.entries(docs).forEach(([field, file]) => { if (file) fd.append(field, file); });
      const r = await api.post('/students/register/full/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSuccess(r.data);
    } catch (e) { setError(e.response?.data?.error || 'Registration failed.'); }
    setLoading(false);
  };

  const next = () => { if (validate()) setStep(s => Math.min(s + 1, 3)); };
  const prev = () => { setError(''); setStep(s => Math.max(s - 1, 0)); };

  /* ── Programmes ── */
  const displayProgs = programmes.length > 0 ? programmes : [
    { id: '1', name: 'Business Information Technology',       code: 'BIT', level: 'Diploma' },
    { id: '2', name: 'Computer Science',                      code: 'BSC', level: 'Degree' },
    { id: '3', name: 'Electrical & Electronic Engineering',   code: 'EEE', level: 'Diploma' },
    { id: '4', name: 'Hospitality Management',                code: 'HM',  level: 'Certificate' },
  ];

  /* ── Step panels ── */
  const Step0 = (
    <>
      <div className="rg-grid2">
        <Field label='First name *'         value={p.first_name}         onChange={v => setP('first_name', v)}         placeholder='e.g. Grace' />
        <Field label='Last name *'          value={p.last_name}          onChange={v => setP('last_name', v)}          placeholder='e.g. Wanjiku' />
      </div>
      <div className="rg-grid2">
        <Field label='Email address *'      type='email' value={p.email}         onChange={v => setP('email', v)}         placeholder='name@gmail.com' />
        <Field label='Phone number *'       value={p.phone_number}    onChange={v => setP('phone_number', v)}   placeholder='07XXXXXXXX' />
      </div>
      <div className="rg-grid2">
        <Field label='Password *'           type='password' value={p.password}        onChange={v => setP('password', v)} />
        <Field label='Confirm password *'   type='password' value={p.confirm_password} onChange={v => setP('confirm_password', v)} />
      </div>
      <div className="rg-section-divider">Academic &amp; Background</div>
      <div className="rg-grid2">
        <SelectField label='County' value={p.county} onChange={v => setP('county', v)} options={COUNTIES} />
        <Field label='Last school attended' value={p.previous_institution} onChange={v => setP('previous_institution', v)} />
      </div>
      <div className="rg-section-divider">Next of Kin</div>
      <div className="rg-grid2">
        <Field label='Full name'    value={p.kin_name}  onChange={v => setP('kin_name', v)} />
        <Field label='Phone number' value={p.kin_phone} onChange={v => setP('kin_phone', v)} />
      </div>
    </>
  );

  const Step1 = (
    <div className="rg-doc-grid">
      {DOCS.map(doc => <DocUpload key={doc.field} doc={doc} file={docs[doc.field]} onChange={setDoc} />)}
    </div>
  );

  const Step2 = (
    <>
      <div className="rg-grid2" style={{ marginBottom: 20 }}>
        <div className="rg-field">
          <label className="rg-label">Intake month</label>
          <select className="rg-input rg-select" value={p.intake_month} onChange={e => setP('intake_month', e.target.value)}>
            <option value=''>Select…</option>
            <option value='JAN'>January</option>
            <option value='MAY'>May</option>
            <option value='SEP'>September</option>
          </select>
        </div>
        <Field label='Academic year' value={p.intake_year} onChange={() => {}} />
      </div>
      <div className="rg-prog-label">Choose your programme</div>
      <div className="rg-prog-list">
        {displayProgs.map(pg => {
          const sel = String(progId) === String(pg.id);
          return (
            <div key={pg.id} className={`rg-prog-item ${sel ? 'rg-prog-selected' : ''}`} onClick={() => setProgId(String(pg.id))}>
              <div className="rg-prog-radio">{sel ? '●' : '○'}</div>
              <div>
                <div className="rg-prog-name">{pg.name}</div>
                <div className="rg-prog-meta">{pg.code} · {pg.level}</div>
              </div>
              {sel && <span className="rg-prog-check">✓</span>}
            </div>
          );
        })}
      </div>
    </>
  );

  const selectedProg = displayProgs.find(x => String(x.id) === String(progId));
  const Step3 = (
    <>
      <div className="rg-review-block">
        <div className="rg-review-title">Personal details</div>
        {[['Name', `${p.first_name} ${p.last_name}`], ['Email', p.email], ['Phone', p.phone_number], ['County', p.county]].map(([k, v]) => (
          <div key={k} className="rg-review-row">
            <span className="rg-review-key">{k}</span>
            <span className="rg-review-val">{v || '—'}</span>
          </div>
        ))}
      </div>
      <div className="rg-review-block">
        <div className="rg-review-title">Documents</div>
        {DOCS.map(d => (
          <div key={d.field} className="rg-review-row">
            <span className="rg-review-key">{d.label}</span>
            <span className={docs[d.field] ? 'rg-status-ok' : 'rg-status-err'}>{docs[d.field] ? '✓ Uploaded' : '✗ Missing'}</span>
          </div>
        ))}
      </div>
      <div className="rg-review-block">
        <div className="rg-review-title">Programme</div>
        {[['Programme', selectedProg?.name || 'Not selected'], ['Intake', p.intake_month || '—'], ['Year', p.intake_year]].map(([k, v]) => (
          <div key={k} className="rg-review-row">
            <span className="rg-review-key">{k}</span>
            <span className="rg-review-val">{v}</span>
          </div>
        ))}
      </div>
      <div className="rg-warn-box">⚠️ Once submitted, contact the admissions office for any changes.</div>
    </>
  );

  const panels = [Step0, Step1, Step2, Step3];

  /* ── Success screen ── */
  if (success) return (
    <div className="rg-success-root">
      <style>{CSS}</style>
      <div className="rg-success-card">
        <div className="rg-success-icon">🎉</div>
        <h2 className="rg-success-title">Application submitted!</h2>
        <p className="rg-success-sub">Your admission is under review by the Registrar.</p>
        <button className="rg-btn-next" onClick={() => navigate('/login')}>Go to login →</button>
      </div>
    </div>
  );

  const progress = ((step) / (STEPS.length - 1)) * 100;

  return (
    <>
      <style>{CSS}</style>
      <div className="rg-root">

        {/* ── Left panel ── */}
        <div className="rg-left">
          <div className="rg-left-inner">
            <div className="rg-brand-badge">Admission Portal</div>
            <h1 className="rg-left-title">Start your<br />academic<br />journey.</h1>
            <p className="rg-left-sub">Complete this form to apply for admission at our institution. Your details are used only for processing your application.</p>

            {/* Step tracker */}
            <div className="rg-track">
              {STEPS.map((label, i) => {
                const state = i < step ? 'done' : i === step ? 'active' : 'pending';
                return (
                  <div key={i} className={`rg-track-item rg-track-${state}`}
                    onClick={() => i < step && setStep(i)}
                    style={{ cursor: i < step ? 'pointer' : 'default' }}>
                    <div className="rg-track-dot">
                      {state === 'done' ? '✓' : <span className="rg-track-num">{i + 1}</span>}
                    </div>
                    <div className="rg-track-info">
                      <div className="rg-track-label">{label}</div>
                    </div>
                    {i < STEPS.length - 1 && <div className={`rg-track-line ${state === 'done' ? 'rg-track-line-done' : ''}`} />}
                  </div>
                );
              })}
            </div>

            <div className="rg-left-footer">
              Have an account?{' '}
              <span className="rg-link" onClick={() => navigate('/login')}>Login to dashboard</span>
            </div>
          </div>
        </div>

        {/* ── Right panel ── */}
        <div className="rg-right">

          {/* Mobile header */}
          <div className="rg-mobile-header">
            <div className="rg-mobile-brand">Admission Portal</div>
            <div className="rg-mobile-pills">
              {STEPS.map((t, i) => (
                <div key={t}
                  className={`rg-mobile-pill ${i < step ? 'done' : i === step ? 'active' : ''}`}
                  onClick={() => i < step && setStep(i)}
                  style={{ cursor: i < step ? 'pointer' : 'default' }}>
                  {i < step ? '✓' : i + 1}
                </div>
              ))}
            </div>
          </div>

          {/* Progress bar */}
          <div className="rg-progress-track">
            <div className="rg-progress-fill" style={{ width: `${progress}%` }} />
          </div>

          {/* Step header */}
          <div className="rg-step-header">
            <div className="rg-step-icon">{STEP_ICONS[step]}</div>
            <div>
              <div className="rg-step-title">{STEP_META[step].title}</div>
              <div className="rg-step-sub">{STEP_META[step].sub}</div>
            </div>
            <div className="rg-step-counter">{step + 1}<span>/{STEPS.length}</span></div>
          </div>

          {/* Form content */}
          <div className="rg-form-body">
            {panels[step]}
          </div>

          {/* Footer */}
          <div className="rg-form-footer">
            {error && <div className="rg-error-msg">{error}</div>}
            <div className="rg-footer-actions">
              {step > 0 && (
                <button className="rg-btn-back" onClick={prev}>← Back</button>
              )}
              {step < 3
                ? <button className="rg-btn-next" onClick={next}>Continue →</button>
                : <button className="rg-btn-submit" onClick={submit} disabled={loading}>
                    {loading ? 'Submitting…' : 'Submit application ✓'}
                  </button>
              }
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ─── CSS ────────────────────────────────────────────────────────── */
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500;600;700&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:        #060b14;
    --surface:   #0d1829;
    --border:    #1a2640;
    --accent:    #38bdf8;
    --accent-dim:rgba(56,189,248,0.12);
    --green:     #00d4aa;
    --green-dim: rgba(0,212,170,0.10);
    --red:       #f87171;
    --txt:       #f1f5f9;
    --muted:     #64748b;
    --soft:      #94a3b8;
  }

  /* ── Layout ── */
  .rg-root {
    display: flex;
    min-height: 100vh;
    background: var(--bg);
    font-family: 'DM Sans', sans-serif;
    color: var(--txt);
  }

  /* ── Left panel ── */
  .rg-left {
    width: 300px;
    flex-shrink: 0;
    background: linear-gradient(160deg, #0d1829 0%, #060b14 100%);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    position: sticky;
    top: 0;
    height: 100vh;
    overflow: hidden;
  }
  .rg-left::before {
    content: '';
    position: absolute;
    top: -80px; right: -80px;
    width: 280px; height: 280px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(56,189,248,0.07) 0%, transparent 70%);
    pointer-events: none;
  }
  .rg-left-inner {
    padding: 2.5rem 1.75rem;
    display: flex;
    flex-direction: column;
    height: 100%;
    position: relative;
    z-index: 1;
  }
  .rg-brand-badge {
    display: inline-block;
    padding: 4px 10px;
    background: var(--accent-dim);
    border: 1px solid rgba(56,189,248,0.25);
    border-radius: 999px;
    color: var(--accent);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .1em;
    text-transform: uppercase;
    margin-bottom: 1.5rem;
    width: fit-content;
  }
  .rg-left-title {
    font-family: 'DM Serif Display', serif;
    font-size: 2.1rem;
    line-height: 1.15;
    color: var(--txt);
    margin-bottom: 1rem;
  }
  .rg-left-sub {
    font-size: 12.5px;
    color: var(--muted);
    line-height: 1.7;
    margin-bottom: 2rem;
  }

  /* Step tracker */
  .rg-track { display: flex; flex-direction: column; gap: 0; flex: 1; }
  .rg-track-item {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    position: relative;
    padding-bottom: 20px;
  }
  .rg-track-item:last-child { padding-bottom: 0; }
  .rg-track-dot {
    width: 28px; height: 28px;
    border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    font-size: 12px; font-weight: 700;
    flex-shrink: 0;
    position: relative;
    z-index: 1;
    transition: all 0.2s;
  }
  .rg-track-done .rg-track-dot   { background: var(--green);       color: #060b14; }
  .rg-track-active .rg-track-dot { background: var(--accent-dim);  color: var(--accent); border: 1.5px solid var(--accent); }
  .rg-track-pending .rg-track-dot{ background: #111d30;            color: var(--muted);  border: 1px solid var(--border); }
  .rg-track-num { font-size: 11px; font-weight: 700; }
  .rg-track-info { padding-top: 4px; }
  .rg-track-label { font-size: 12px; font-weight: 600; }
  .rg-track-done .rg-track-label   { color: var(--green); }
  .rg-track-active .rg-track-label { color: var(--accent); }
  .rg-track-pending .rg-track-label{ color: var(--muted); }
  .rg-track-line {
    position: absolute;
    left: 13px; top: 28px;
    width: 1px; height: calc(100% - 28px);
    background: var(--border);
  }
  .rg-track-line-done { background: var(--green); opacity: 0.4; }

  .rg-left-footer {
    padding-top: 1.5rem;
    border-top: 1px solid var(--border);
    font-size: 12px;
    color: var(--muted);
    margin-top: auto;
  }
  .rg-link { color: var(--accent); font-weight: 700; cursor: pointer; }
  .rg-link:hover { color: #7dd3fc; }

  /* ── Right panel ── */
  .rg-right {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    overflow-y: auto;
  }

  /* Mobile header (hidden on desktop) */
  .rg-mobile-header {
    display: none;
    padding: 16px 20px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    align-items: center;
    justify-content: space-between;
  }
  .rg-mobile-brand { font-size: 11px; font-weight: 700; color: var(--accent); letter-spacing:.08em; text-transform: uppercase; }
  .rg-mobile-pills { display: flex; gap: 6px; }
  .rg-mobile-pill {
    width: 28px; height: 28px;
    border-radius: 50%;
    border: 1px solid var(--border);
    background: #111d30;
    color: var(--muted);
    font-size: 11px; font-weight: 700;
    display: flex; align-items: center; justify-content: center;
  }
  .rg-mobile-pill.active { border-color: var(--accent); color: var(--accent); background: var(--accent-dim); }
  .rg-mobile-pill.done   { border-color: var(--green);  color: var(--green);  background: var(--green-dim); }

  /* Progress bar */
  .rg-progress-track {
    height: 3px;
    background: var(--border);
    flex-shrink: 0;
  }
  .rg-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--accent), var(--green));
    transition: width 0.4s ease;
  }

  /* Step header */
  .rg-step-header {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 1.25rem 1.75rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }
  .rg-step-icon {
    width: 42px; height: 42px;
    border-radius: 12px;
    background: var(--accent-dim);
    display: flex; align-items: center; justify-content: center;
    font-size: 20px;
    flex-shrink: 0;
  }
  .rg-step-title { font-size: 15px; font-weight: 700; color: var(--txt); }
  .rg-step-sub   { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .rg-step-counter {
    margin-left: auto;
    font-size: 22px;
    font-family: 'DM Serif Display', serif;
    color: var(--accent);
    white-space: nowrap;
  }
  .rg-step-counter span { font-family: 'DM Sans', sans-serif; font-size: 12px; color: var(--muted); }

  /* Form body */
  .rg-form-body {
    flex: 1;
    padding: 1.5rem 1.75rem;
    overflow-y: auto;
  }

  /* Grid */
  .rg-grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 12px;
  }

  /* Fields */
  .rg-field { display: flex; flex-direction: column; gap: 5px; }
  .rg-label {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--soft);
  }
  .rg-input {
    padding: 10px 13px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: #060b14;
    color: var(--txt);
    font-size: 13px;
    font-family: 'DM Sans', sans-serif;
    outline: none;
    width: 100%;
    transition: border-color 0.2s;
  }
  .rg-input:focus { border-color: var(--accent); }
  .rg-input::placeholder { color: #2a3d5a; }
  .rg-select { appearance: none; cursor: pointer; }

  /* Section divider */
  .rg-section-divider {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .09em;
    color: var(--accent);
    margin: 18px 0 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border);
  }

  /* Doc grid */
  .rg-doc-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .rg-doc-box {
    border: 1.5px dashed var(--border);
    border-radius: 12px;
    padding: 14px 14px;
    cursor: pointer;
    display: flex;
    align-items: flex-start;
    gap: 12px;
    background: #060b14;
    transition: border-color 0.2s, background 0.2s;
  }
  .rg-doc-box:hover { border-color: var(--muted); }
  .rg-doc-uploaded {
    border-style: solid;
    border-color: var(--green);
    background: var(--green-dim);
  }
  .rg-doc-icon { font-size: 22px; flex-shrink: 0; line-height: 1; }
  .rg-doc-name { font-size: 12px; font-weight: 600; color: var(--txt); margin-bottom: 3px; }
  .rg-doc-hint { font-size: 10.5px; color: var(--muted); line-height: 1.4; word-break: break-all; }

  /* Programme */
  .rg-prog-label { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; color: var(--soft); margin-bottom: 10px; }
  .rg-prog-list  { display: flex; flex-direction: column; gap: 8px; }
  .rg-prog-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1.5px solid var(--border);
    background: #060b14;
    cursor: pointer;
    transition: border-color 0.2s, background 0.2s;
  }
  .rg-prog-item:hover     { border-color: var(--muted); }
  .rg-prog-selected       { border-color: var(--accent); background: var(--accent-dim); }
  .rg-prog-radio          { font-size: 16px; color: var(--muted); flex-shrink: 0; }
  .rg-prog-selected .rg-prog-radio { color: var(--accent); }
  .rg-prog-name           { font-size: 13px; font-weight: 600; color: var(--txt); }
  .rg-prog-selected .rg-prog-name  { color: var(--accent); }
  .rg-prog-meta           { font-size: 11px; color: var(--muted); margin-top: 2px; }
  .rg-prog-check          { margin-left: auto; color: var(--accent); font-size: 15px; font-weight: 700; }

  /* Review */
  .rg-review-block  { margin-bottom: 16px; }
  .rg-review-title  { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: .08em; color: var(--accent); margin-bottom: 8px; }
  .rg-review-row    { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--border); }
  .rg-review-key    { font-size: 12px; color: var(--muted); }
  .rg-review-val    { font-size: 12px; font-weight: 600; color: var(--txt); }
  .rg-status-ok     { font-size: 12px; font-weight: 600; color: var(--green); }
  .rg-status-err    { font-size: 12px; font-weight: 600; color: var(--red); }
  .rg-warn-box      { background: rgba(251,191,36,0.07); border: 1px solid rgba(251,191,36,0.2); border-radius: 10px; padding: 11px 14px; font-size: 12px; color: #fbbf24; margin-top: 14px; line-height: 1.6; }

  /* Footer */
  .rg-form-footer {
    padding: 1rem 1.75rem;
    border-top: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }
  .rg-error-msg { font-size: 12px; color: var(--red); margin-bottom: 10px; }
  .rg-footer-actions { display: flex; gap: 10px; justify-content: flex-end; }
  .rg-btn-back {
    padding: 10px 20px; border-radius: 10px;
    border: 1px solid var(--border); background: transparent;
    color: var(--soft); cursor: pointer; font-size: 13px; font-weight: 600;
    font-family: 'DM Sans', sans-serif; transition: border-color 0.2s;
  }
  .rg-btn-back:hover { border-color: var(--soft); }
  .rg-btn-next {
    padding: 10px 22px; border-radius: 10px; border: none;
    background: var(--accent); color: #060b14;
    cursor: pointer; font-size: 13px; font-weight: 700;
    font-family: 'DM Sans', sans-serif; transition: background 0.2s, transform 0.1s;
  }
  .rg-btn-next:hover  { background: #7dd3fc; }
  .rg-btn-next:active { transform: scale(0.98); }
  .rg-btn-submit {
    padding: 10px 22px; border-radius: 10px; border: none;
    background: var(--green); color: #060b14;
    cursor: pointer; font-size: 13px; font-weight: 700;
    font-family: 'DM Sans', sans-serif; transition: background 0.2s, transform 0.1s;
  }
  .rg-btn-submit:hover:not(:disabled)  { background: #00f5c5; }
  .rg-btn-submit:active:not(:disabled) { transform: scale(0.98); }
  .rg-btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }

  /* Success screen */
  .rg-success-root {
    min-height: 100vh; background: var(--bg);
    display: flex; align-items: center; justify-content: center;
    font-family: 'DM Sans', sans-serif;
  }
  .rg-success-card {
    text-align: center; padding: 3rem 2rem;
    background: var(--surface); border: 1px solid var(--border);
    border-radius: 20px; max-width: 400px; width: 90%;
  }
  .rg-success-icon  { font-size: 48px; margin-bottom: 1rem; }
  .rg-success-title { font-family: 'DM Serif Display', serif; font-size: 1.6rem; color: var(--txt); margin-bottom: .5rem; }
  .rg-success-sub   { font-size: 13px; color: var(--muted); margin-bottom: 1.5rem; line-height: 1.6; }

  /* ── Responsive ── */
  @media (max-width: 860px) {
    .rg-left { display: none; }
    .rg-mobile-header { display: flex; }
    .rg-right { min-height: 100vh; }
    .rg-doc-grid { grid-template-columns: 1fr; }
    .rg-grid2    { grid-template-columns: 1fr; }
    .rg-form-body { padding: 1.25rem 1rem; }
    .rg-step-header { padding: 1rem; }
    .rg-form-footer { padding: 1rem; }
  }

  @media (max-width: 480px) {
    .rg-step-icon { display: none; }
    .rg-step-title { font-size: 14px; }
    .rg-step-counter { font-size: 18px; }
    .rg-btn-back, .rg-btn-next, .rg-btn-submit { font-size: 12px; padding: 9px 16px; }
  }
`;