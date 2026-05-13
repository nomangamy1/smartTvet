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

/* ─── Styles ────────────────────────────────────────────────────── */
const S = {
  /* layout */
  page:    { display:'flex', height:'100vh', minHeight:560, background:'#060b14', overflow:'hidden', fontFamily:"'Inter',sans-serif", color:'#fff' },
  sidebar: { width:200, flexShrink:0, background:'#0f172a', borderRight:'1px solid #1e293b', display:'flex', flexDirection:'column', padding:'1.5rem 1rem' },
  main:    { flex:1, display:'flex', flexDirection:'column', overflow:'hidden' },
  topbar:  { padding:'.75rem 1.5rem', borderBottom:'1px solid #1e293b', background:'#0f172a', display:'flex', alignItems:'center', justifyContent:'space-between', flexShrink:0 },
  content: { flex:1, overflowY:'auto', padding:'1.25rem 1.5rem' },
  footer:  { padding:'.75rem 1.5rem', borderTop:'1px solid #1e293b', background:'#0f172a', display:'flex', alignItems:'center', justifyContent:'space-between', flexShrink:0 },
  /* sidebar */
  brand:      { fontSize:11, fontWeight:700, color:'#38bdf8', textTransform:'uppercase', letterSpacing:'.08em', marginBottom:4 },
  brandTitle: { fontSize:16, fontWeight:800, color:'#fff', marginBottom:'1.5rem', lineHeight:1.3 },
  stepItem: (active) => ({ display:'flex', alignItems:'center', gap:10, padding:'.5rem .6rem', borderRadius:10, cursor:'pointer', marginBottom:4, background: active ? 'rgba(56,189,248,0.12)' : 'transparent' }),
  stepNum: (state) => ({
    width:22, height:22, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, flexShrink:0,
    background: state==='done' ? '#00d4aa' : state==='active' ? 'rgba(56,189,248,0.2)' : '#1e293b',
    color:      state==='done' ? '#0f172a' : state==='active' ? '#38bdf8' : '#475569',
    border:     state==='active' ? '1px solid #38bdf8' : '1px solid transparent',
  }),
  stepLabel: (active) => ({ fontSize:12, color: active ? '#38bdf8' : '#64748b', fontWeight: active ? 700 : 400 }),
  loginLink: { marginTop:'auto', paddingTop:'1rem', borderTop:'1px solid #1e293b', fontSize:12, color:'#64748b', textAlign:'center' },
  /* topbar */
  stepTitle:   { fontSize:14, fontWeight:700, color:'#fff' },
  stepSub:     { fontSize:12, color:'#64748b' },
  stepCounter: { fontSize:12, color:'#64748b' },
  /* form elements */
  grid2: { display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:10 },
  field: { display:'flex', flexDirection:'column', gap:4 },
  lbl:   { fontSize:11, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'.05em', fontWeight:600 },
  inp:   { fontSize:13, padding:'7px 10px', borderRadius:10, border:'1px solid #1e293b', background:'#020617', color:'#fff', width:'100%', outline:'none', boxSizing:'border-box' },
  sel:   { fontSize:13, padding:'7px 10px', borderRadius:10, border:'1px solid #1e293b', background:'#020617', color:'#fff', width:'100%', outline:'none', boxSizing:'border-box' },
  sectionTitle: { fontSize:11, fontWeight:700, color:'#38bdf8', textTransform:'uppercase', letterSpacing:'.08em', margin:'14px 0 10px', paddingTop:12, borderTop:'1px solid #1e293b' },
  /* doc upload */
  docGrid: { display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 },
  docBox: (uploaded) => ({ border:`1px ${uploaded ? 'solid' : 'dashed'} ${uploaded ? '#00d4aa' : '#1e293b'}`, borderRadius:10, padding:'10px 12px', cursor:'pointer', display:'flex', alignItems:'center', gap:10, background: uploaded ? 'rgba(0,212,170,0.08)' : '#020617' }),
  docName: { fontSize:12, fontWeight:600, color:'#e2e8f0' },
  docHint: { fontSize:11, color:'#475569' },
  /* programme */
  progItem: (selected) => ({ padding:'10px 12px', borderRadius:10, border:`2px solid ${selected ? '#38bdf8' : '#1e293b'}`, cursor:'pointer', marginBottom:8, display:'flex', alignItems:'center', justifyContent:'space-between', background: selected ? 'rgba(56,189,248,0.08)' : '#020617' }),
  progName: (selected) => ({ fontSize:13, fontWeight:700, color: selected ? '#38bdf8' : '#e2e8f0' }),
  progMeta: { fontSize:11, color:'#64748b' },
  /* buttons */
  btnBack:    { padding:'8px 18px', borderRadius:10, border:'1px solid #1e293b', background:'transparent', color:'#94a3b8', cursor:'pointer', fontSize:13, fontWeight:600 },
  btnNext:    { padding:'8px 18px', borderRadius:10, border:'none', background:'#38bdf8', color:'#0f172a', cursor:'pointer', fontSize:13, fontWeight:800 },
  btnSubmit:  { padding:'8px 18px', borderRadius:10, border:'none', background:'#00d4aa', color:'#0f172a', cursor:'pointer', fontSize:13, fontWeight:800 },
  /* error */
  errorText: { fontSize:12, color:'#f87171' },
  /* review */
  reviewSection: { marginBottom:14 },
  reviewSectionTitle: { fontSize:11, fontWeight:700, color:'#38bdf8', textTransform:'uppercase', letterSpacing:'.05em', marginBottom:6 },
  reviewRow: { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'6px 0', borderBottom:'1px solid #1e293b', fontSize:12 },
  reviewKey: { color:'#64748b' },
  reviewVal: { color:'#e2e8f0', fontWeight:600 },
  /* warning box */
  warnBox: { background:'rgba(251,191,36,0.08)', border:'1px solid rgba(251,191,36,0.2)', borderRadius:10, padding:'10px 12px', fontSize:12, color:'#fbbf24', marginTop:12 },
  /* success */
  successScreen: { display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:'100%', gap:12, textAlign:'center', padding:'2rem' },
  successIcon: { width:56, height:56, borderRadius:'50%', background:'rgba(0,212,170,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:28 },
};

/* ─── Sub-components ────────────────────────────────────────────── */
function Sidebar({ step, onGoStep, onLogin }) {
  return (
    <div style={S.sidebar}>
      <div style={S.brand}>Admission Portal</div>
      <div style={S.brandTitle}>Student<br />Registration</div>

      {STEPS.map((label, i) => {
        const state = i < step ? 'done' : i === step ? 'active' : 'pending';
        return (
          <div key={i} style={S.stepItem(i === step)} onClick={() => i < step && onGoStep(i)}>
            <div style={S.stepNum(state)}>
              {state === 'done' ? '✓' : i + 1}
            </div>
            <span style={S.stepLabel(i === step)}>{label}</span>
          </div>
        );
      })}

      <div style={S.loginLink}>
        Have an account?<br />
        <span onClick={onLogin} style={{ color:'#38bdf8', cursor:'pointer', fontWeight:700 }}>Login to dashboard</span>
      </div>
    </div>
  );
}

function Field({ label, id, type='text', placeholder='', value, onChange }) {
  return (
    <div style={S.field}>
      <label style={S.lbl}>{label}</label>
      <input style={S.inp} id={id} type={type} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  return (
    <div style={S.field}>
      <label style={S.lbl}>{label}</label>
      <select style={S.sel} value={value} onChange={e => onChange(e.target.value)}>
        <option value=''>Select…</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function DocUpload({ doc, file, onChange }) {
  const ref = useRef();
  return (
    <div style={S.docBox(!!file)} onClick={() => ref.current.click()}>
      <div style={{ fontSize:20 }}>{file ? '✅' : '⬆️'}</div>
      <div>
        <div style={S.docName}>{doc.label}</div>
        <div style={S.docHint}>{file ? file.name : 'PDF, JPG, PNG — max 5MB'}</div>
      </div>
      <input ref={ref} type='file' accept='.pdf,.jpg,.jpeg,.png' style={{ display:'none' }} onChange={e => onChange(doc.field, e.target.files[0])} />
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────────── */
export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep]       = useState(0);
  const [programmes, setProgs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState(null);
  const [progId, setProgId]   = useState('');
  const [docs, setDocs]       = useState({});
  const [p, setP_] = useState({
    first_name:'', last_name:'', email:'', password:'', confirm_password:'',
    phone_number:'', county:'', previous_institution:'', kin_name:'', kin_phone:'',
    intake_month:'', intake_year: new Date().getFullYear(),
  });

  const setP  = (k, v) => setP_(prev => ({ ...prev, [k]: v }));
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

  /* ── Step panels ── */
  const Step0 = (
    <>
      <div style={S.grid2}>
        <Field label='First name *'      id='first_name'      value={p.first_name}      onChange={v => setP('first_name', v)} placeholder='e.g. Grace' />
        <Field label='Last name *'       id='last_name'       value={p.last_name}       onChange={v => setP('last_name', v)}  placeholder='e.g. Wanjiku' />
      </div>
      <div style={S.grid2}>
        <Field label='Email address *'   id='email'           type='email' value={p.email}         onChange={v => setP('email', v)}         placeholder='name@gmail.com' />
        <Field label='Phone number *'    id='phone_number'    value={p.phone_number}    onChange={v => setP('phone_number', v)}   placeholder='07XXXXXXXX' />
      </div>
      <div style={S.grid2}>
        <Field label='Password *'        id='password'        type='password' value={p.password}        onChange={v => setP('password', v)} />
        <Field label='Confirm password *' id='confirm_password' type='password' value={p.confirm_password} onChange={v => setP('confirm_password', v)} />
      </div>
      <div style={S.sectionTitle}>Academic & background</div>
      <div style={S.grid2}>
        <SelectField label='County' value={p.county} onChange={v => setP('county', v)} options={COUNTIES} />
        <Field label='Last school attended' id='previous_institution' value={p.previous_institution} onChange={v => setP('previous_institution', v)} />
      </div>
      <div style={S.sectionTitle}>Next of kin</div>
      <div style={S.grid2}>
        <Field label='Full name'    id='kin_name'  value={p.kin_name}  onChange={v => setP('kin_name', v)} />
        <Field label='Phone number' id='kin_phone' value={p.kin_phone} onChange={v => setP('kin_phone', v)} />
      </div>
    </>
  );

  const Step1 = (
    <div style={S.docGrid}>
      {DOCS.map(doc => <DocUpload key={doc.field} doc={doc} file={docs[doc.field]} onChange={setDoc} />)}
    </div>
  );

  const displayProgs = programmes.length > 0 ? programmes : [
    { id:'1', name:'Business Information Technology', code:'BIT', level:'Diploma' },
    { id:'2', name:'Computer Science',                code:'BSC', level:'Degree' },
    { id:'3', name:'Electrical & Electronic Engineering', code:'EEE', level:'Diploma' },
    { id:'4', name:'Hospitality Management',          code:'HM',  level:'Certificate' },
  ];

  const Step2 = (
    <>
      <div style={S.grid2}>
        <div style={S.field}>
          <label style={S.lbl}>Intake month</label>
          <select style={S.sel} value={p.intake_month} onChange={e => setP('intake_month', e.target.value)}>
            <option value=''>Select…</option>
            <option value='JAN'>January</option>
            <option value='MAY'>May</option>
            <option value='SEP'>September</option>
          </select>
        </div>
        <Field label='Academic year' id='intake_year' value={p.intake_year} onChange={() => {}} />
      </div>
      <div style={{ ...S.lbl, marginBottom:8 }}>Choose your programme</div>
      {displayProgs.map(pg => (
        <div key={pg.id} style={S.progItem(String(progId) === String(pg.id))} onClick={() => setProgId(String(pg.id))}>
          <div>
            <div style={S.progName(String(progId) === String(pg.id))}>{pg.name}</div>
            <div style={S.progMeta}>{pg.code} · {pg.level}</div>
          </div>
          {String(progId) === String(pg.id) && <span style={{ color:'#38bdf8', fontSize:16 }}>✓</span>}
        </div>
      ))}
    </>
  );

  const selectedProg = displayProgs.find(x => String(x.id) === String(progId));
  const Step3 = (
    <>
      <div style={S.reviewSection}>
        <div style={S.reviewSectionTitle}>Personal details</div>
        {[['Name', `${p.first_name} ${p.last_name}`], ['Email', p.email], ['Phone', p.phone_number], ['County', p.county]].map(([k, v]) => (
          <div key={k} style={S.reviewRow}><span style={S.reviewKey}>{k}</span><span style={S.reviewVal}>{v || '—'}</span></div>
        ))}
      </div>
      <div style={S.reviewSection}>
        <div style={S.reviewSectionTitle}>Documents</div>
        {DOCS.map(d => (
          <div key={d.field} style={S.reviewRow}>
            <span style={S.reviewKey}>{d.label}</span>
            <span style={{ fontWeight:600, fontSize:12, color: docs[d.field] ? '#00d4aa' : '#f87171' }}>{docs[d.field] ? 'Uploaded' : 'Missing'}</span>
          </div>
        ))}
      </div>
      <div style={S.reviewSection}>
        <div style={S.reviewSectionTitle}>Programme</div>
        {[['Programme', selectedProg?.name || 'Not selected'], ['Intake', p.intake_month || '—'], ['Year', p.intake_year]].map(([k, v]) => (
          <div key={k} style={S.reviewRow}><span style={S.reviewKey}>{k}</span><span style={S.reviewVal}>{v}</span></div>
        ))}
      </div>
      <div style={S.warnBox}>⚠️ Once submitted, contact the admissions office for any changes.</div>
    </>
  );

  const panels = [Step0, Step1, Step2, Step3];

  /* ── Success screen ── */
  if (success) return (
    <div style={S.page}>
      <div style={S.successScreen}>
        <div style={S.successIcon}>🎉</div>
        <div style={{ fontSize:18, fontWeight:800 }}>Application submitted!</div>
        <div style={{ fontSize:13, color:'#64748b' }}>Your admission is under review by the Registrar.</div>
        <button onClick={() => navigate('/login')} style={S.btnNext}>Go to login</button>
      </div>
    </div>
  );

  return (
    <div style={S.page}>
      <Sidebar step={step} onGoStep={i => setStep(i)} onLogin={() => navigate('/login')} />

      <div style={S.main}>
        {/* Top bar */}
        <div style={S.topbar}>
          <div>
            <div style={S.stepTitle}>{STEP_META[step].title}</div>
            <div style={S.stepSub}>{STEP_META[step].sub}</div>
          </div>
          <div style={S.stepCounter}>Step {step + 1} of {STEPS.length}</div>
        </div>

        {/* Form content */}
        <div style={S.content}>
          {panels[step]}
        </div>

        {/* Footer */}
        <div style={S.footer}>
          <div style={S.errorText}>{error}</div>
          <div style={{ display:'flex', gap:8, marginLeft:'auto' }}>
            {step > 0 && <button style={S.btnBack} onClick={prev}>← Back</button>}
            {step < 3
              ? <button style={S.btnNext} onClick={next}>Continue →</button>
              : <button style={S.btnSubmit} onClick={submit} disabled={loading}>{loading ? 'Submitting…' : 'Submit application'}</button>
            }
          </div>
        </div>
      </div>
    </div>
  );
}