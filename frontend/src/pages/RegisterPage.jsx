import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const S = {
  page: { minHeight: '100vh', background: '#060b14', display: 'flex', flexDirection: 'column', padding: '40px 20px', fontFamily: "'Inter', sans-serif", color: 'white' },
  wrap: { width: '100%', maxWidth: 720, margin: '0 auto' },
  card: { background: '#0f172a', border: '1px solid #1e293b', borderRadius: '24px', padding: '32px', marginBottom: '24px', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' },
  title: { fontSize: '1.5rem', fontWeight: 800, color: '#fff', marginBottom: '4px' },
  sub: { fontSize: '0.85rem', color: '#64748b', marginBottom: '24px' },
  label: { fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '600', letterSpacing: '0.05em', marginBottom: '6px', display: 'block' },
  inp: { background: '#020617', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px', color: '#fff', fontSize: '0.9rem', width: '100%', boxSizing: 'border-box', outline: 'none' },
  sel: { background: '#020617', border: '1px solid #1e293b', borderRadius: '10px', padding: '12px', color: '#fff', fontSize: '0.9rem', width: '100%', outline: 'none' },
  btnFill: (c) => ({ padding: '14px 28px', borderRadius: '10px', border: 'none', background: c, color: '#0f172a', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 800 }),
  btnOutline: { padding: '14px 28px', borderRadius: '10px', border: '1px solid #1e293b', background: 'transparent', color: '#94a3b8', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600 },
  tag: (c) => ({ padding: '2px 8px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 700, background: `${c}20`, color: c }),
  grid2: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', marginBottom: '16px' },
  sectionTitle: { fontSize: '0.75rem', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: '24px', marginBottom: '16px', borderTop: '1px solid #1e293b', paddingTop: '16px' }
};

function StepBar({ current, steps }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '40px' }}>
      {steps.map((s, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', flex: i < steps.length - 1 ? 1 : 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ 
              width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, 
              background: i < current ? '#00d4aa' : i === current ? '#38bdf8' : '#1e293b', 
              color: i <= current ? '#0f172a' : '#475569' 
            }}>
              {i < current ? '✓' : i + 1}
            </div>
            <div style={{ fontSize: '0.6rem', color: i === current ? '#fff' : '#475569', marginTop: 6, whiteSpace: 'nowrap' }}>{s}</div>
          </div>
          {i < steps.length - 1 && <div style={{ flex: 1, height: 2, background: i < current ? '#00d4aa' : '#1e293b', margin: '0 10px', marginBottom: '15px' }} />}
        </div>
      ))}
    </div>
  );
}

function DocUpload({ label, fieldName, required, file, onChange }) {
  const ref = useRef();
  return (
    <div style={{ marginBottom: '14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
        <label style={S.label}>{label} {required && <span style={{ color: '#ef4444' }}>*</span>}</label>
        {file && <span style={S.tag('#00d4aa')}>Uploaded</span>}
      </div>
      <div onClick={() => ref.current.click()} style={{ border: `2px dashed ${file ? '#00d4aa' : '#1e293b'}`, borderRadius: '10px', padding: '14px', cursor: 'pointer', background: '#020617', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ fontSize: '1.2rem' }}>{file ? '📄' : '⬆️'}</div>
        <div>
          <div style={{ fontSize: '0.8rem', color: file ? '#00d4aa' : '#94a3b8', fontWeight: 600 }}>{file ? file.name : 'Click to upload'}</div>
          <div style={{ fontSize: '0.65rem', color: '#4a6080' }}>PDF, JPG, PNG — max 5MB</div>
        </div>
      </div>
      <input ref={ref} type='file' accept='.pdf,.jpg,.jpeg,.png' style={{ display: 'none' }} onChange={e => onChange(fieldName, e.target.files[0])} />
    </div>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [programmes, setProgs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [p, setP_] = useState({ first_name: '', last_name: '', email: '', password: '', confirm_password: '', date_of_birth: '', gender: '', phone_number: '', alternative_phone: '', county: '', sub_county: '', national_id: '', nationality: 'Kenyan', religion: '', marital_status: 'S', kcse_mean_grade: '', kcse_year: '', kcse_index_number: '', kcse_points: '', previous_institution: '', areas_of_interest: '', intake_month: '', intake_year: new Date().getFullYear(), kin_name: '', kin_relationship: '', kin_phone: '', kin_id: '' });
  const [docs, setDocs] = useState({});
  const [programmeId, setProg] = useState('');

  const setP = (k, v) => setP_(prev => ({ ...prev, [k]: v }));
  const setDoc = (field, file) => setDocs(d => ({ ...d, [field]: file }));

  const STEPS = ['Personal Info', 'Documents', 'Course', 'Review & Submit'];
  const REQUIRED_DOCS = [
    { field: 'kcse_cert', label: 'KCSE Certificate', required: true },
    { field: 'birth_cert', label: 'Birth Certificate', required: true },
    { field: 'national_id_doc', label: 'National ID / Waiting Card', required: true },
    { field: 'passport_photo', label: 'Passport Photo', required: true },
  ];
  const COUNTIES = ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Thika', 'Nyeri', 'Machakos', 'Kakamega', 'Kisii', 'Meru', 'Garissa', 'Kitale', 'Malindi', 'Uasin Gishu', 'Other'];

  useEffect(() => { api.get('/programmes/').then(r => setProgs(r.data.results || r.data)).catch(() => { }); }, []);

  const validateStep = () => {
    setError('');
    if (step === 0) {
      if (!p.first_name || !p.last_name || !p.email || !p.password) return setError('Please fill all required personal information.'), false;
      if (p.password !== p.confirm_password) return setError('Passwords do not match.'), false;
    }
    if (step === 1) {
      const missing = REQUIRED_DOCS.filter(d => d.required && !docs[d.field]);
      if (missing.length > 0) return setError(`Upload required: ${missing.map(d => d.label).join(', ')}`), false;
    }
    if (step === 2 && (!p.intake_month || !programmeId)) return setError('Select intake and programme.'), false;
    return true;
  };

  const submit = async () => {
    setLoading(true); setError('');
    try {
      const fd = new FormData();
      Object.entries(p).forEach(([k, v]) => { if (v) fd.append(k, v); });
      fd.append('programme_id', programmeId);
      Object.entries(docs).forEach(([field, file]) => { if (file) fd.append(field, file); });
      const r = await api.post('/students/register/full/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setSuccess(r.data);
    } catch (e) { setError(e.response?.data?.error || 'Registration failed.'); }
    setLoading(false);
  };

  if (success) return (
    <div style={S.page}>
      <div style={{ ...S.wrap, textAlign: 'center', paddingTop: 60 }}>
        <div style={{ fontSize: '3rem', marginBottom: 20 }}>🎉</div>
        <h2 style={S.title}>Application Submitted!</h2>
        <p style={S.sub}>Your admission is now under review by the Registrar.</p>
        <button onClick={() => navigate('/login')} style={S.btnFill('#38bdf8')}>Go to Login</button>
      </div>
    </div>
  );

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        {/* Back Arrow */}
        <button onClick={() => navigate('/')} style={{ background: '#1e293b', border: 'none', color: '#94a3b8', borderRadius: '50%', width: '40px', height: '40px', cursor: 'pointer', marginBottom: '20px' }}>←</button>

        <div style={{ marginBottom: '30px' }}>
          <div style={{ color: '#38bdf8', fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Admission Portal</div>
          <h1 style={S.title}>Student Registration</h1>
        </div>

        <StepBar current={step} steps={STEPS} />
        {error && <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', padding: '12px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '20px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>{error}</div>}

        <div style={S.card}>
          {step === 0 && (
            <>
              <div style={S.grid2}>
                <div><label style={S.label}>First Name *</label><input value={p.first_name} onChange={e => setP('first_name', e.target.value)} style={S.inp} placeholder='e.g. Grace' /></div>
                <div><label style={S.label}>Last Name *</label><input value={p.last_name} onChange={e => setP('last_name', e.target.value)} style={S.inp} placeholder='e.g. Wanjiku' /></div>
              </div>
              <div style={S.grid2}>
                <div><label style={S.label}>Email Address *</label><input type='email' value={p.email} onChange={e => setP('email', e.target.value)} style={S.inp} placeholder='name@gmail.com' /></div>
                <div><label style={S.label}>Phone Number *</label><input value={p.phone_number} onChange={e => setP('phone_number', e.target.value)} style={S.inp} placeholder='07XXXXXXXX' /></div>
              </div>
              <div style={S.grid2}>
                <div><label style={S.label}>Password *</label><input type='password' value={p.password} onChange={e => setP('password', e.target.value)} style={S.inp} placeholder='••••••••' /></div>
                <div><label style={S.label}>Confirm Password *</label><input type='password' value={p.confirm_password} onChange={e => setP('confirm_password', e.target.value)} style={S.inp} placeholder='••••••••' /></div>
              </div>

              <div style={S.sectionTitle}>Academic & Background</div>
              <div style={S.grid2}>
                <div>
                    <label style={S.label}>County *</label>
                    <select value={p.county} onChange={e => setP('county', e.target.value)} style={S.sel}>
                        <option value=''>Select...</option>{COUNTIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                </div>
                <div><label style={S.label}>Last School Attended</label><input value={p.previous_institution} onChange={e => setP('previous_institution', e.target.value)} style={S.inp} /></div>
              </div>

              <div style={S.sectionTitle}>Next of Kin</div>
              <div style={S.grid2}>
                <div><label style={S.label}>Full Name</label><input value={p.kin_name} onChange={e => setP('kin_name', e.target.value)} style={S.inp} /></div>
                <div><label style={S.label}>Relationship Phone</label><input value={p.kin_phone} onChange={e => setP('kin_phone', e.target.value)} style={S.inp} /></div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h3 style={{ marginBottom: '10px' }}>Required Documents</h3>
              <p style={S.sub}>Upload clear digital copies for registrar verification.</p>
              {REQUIRED_DOCS.map(doc => <DocUpload key={doc.field} label={doc.label} fieldName={doc.field} required={doc.required} file={docs[doc.field]} onChange={setDoc} />)}
            </>
          )}

          {step === 2 && (
            <>
              <h3 style={{ marginBottom: '10px' }}>Course Selection</h3>
              <div style={S.grid2}>
                <div>
                    <label style={S.label}>Intake Month</label>
                    <select value={p.intake_month} onChange={e => setP('intake_month', e.target.value)} style={S.sel}>
                        <option value=''>Select...</option><option value='JAN'>January</option><option value='MAY'>May</option><option value='SEP'>September</option>
                    </select>
                </div>
                <div><label style={S.label}>Academic Year</label><input type='number' value={p.intake_year} style={S.inp} readOnly /></div>
              </div>
              <label style={S.label}>Choose Your Programme</label>
              {programmes.map(pg => (
                <div key={pg.id} onClick={() => setProg(String(pg.id))} style={{ padding: '14px', borderRadius: '12px', cursor: 'pointer', border: `2px solid ${String(programmeId) === String(pg.id) ? '#38bdf8' : '#1e293b'}`, background: String(programmeId) === String(pg.id) ? 'rgba(56,189,248,0.1)' : '#020617', marginBottom: '10px' }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>{pg.name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b' }}>{pg.code} • {pg.level}</div>
                </div>
              ))}
            </>
          )}

          {step === 3 && (
            <div style={{ textAlign: 'center', padding: '20px' }}>
              <h3>Review Your Details</h3>
              <p style={{ color: '#94a3b8', lineHeight: '1.6' }}>Double check all documents and names. Once you submit, you will need to contact the admissions office to make any changes.</p>
            </div>
          )}

          {/* New Footer Links inside the Card */}
          <div style={{ marginTop: '30px', borderTop: '1px solid #1e293b', paddingTop: '20px', textAlign: 'center' }}>
            <p style={{ color: '#64748b', fontSize: '0.85rem' }}>
              Already have an account? <span onClick={() => navigate('/login')} style={{ color: '#38bdf8', cursor: 'pointer', fontWeight: '700' }}>Login to Dashboard</span>
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          {step > 0 ? <button onClick={() => setStep(s => s - 1)} style={S.btnOutline}>Previous</button> : <div />}
          {step < 3 ? (
            <button onClick={() => { if(validateStep()) setStep(s => s + 1) }} style={S.btnFill('#38bdf8')}>Continue →</button>
          ) : (
            <button onClick={submit} disabled={loading} style={S.btnFill('#00d4aa')}>{loading ? 'Authenticating...' : 'Submit Application'}</button>
          )}
        </div>
      </div>
    </div>
  );
}
