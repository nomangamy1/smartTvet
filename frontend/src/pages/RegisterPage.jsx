import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const API = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const STEPS = [
  { id: 1, label: 'Account',   icon: '👤', desc: 'Login credentials' },
  { id: 2, label: 'Personal',  icon: '📋', desc: 'Demographics & location' },
  { id: 3, label: 'Academic',  icon: '🎓', desc: 'Background & AI placement' },
  { id: 4, label: 'Next of Kin', icon: '👨‍👩‍👦', desc: 'Emergency contact' },
  { id: 5, label: 'Inclusion', icon: '♿', desc: 'Disability declaration' },
  { id: 6, label: 'Enrolment', icon: '📚', desc: 'Choose programme' },
];

const COUNTIES = [
  'Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Thika',
  'Nyeri','Machakos','Kakamega','Kisii','Meru','Garissa',
  'Kitale','Malindi','Other'
];

const GRADES = ['A','A-','B+','B','B-','C+','C','C-','D+','D','D-','E'];

const DISABILITY_TYPES = [
  { value: 'VISUAL', label: 'Visual Impairment' },
  { value: 'HEARING', label: 'Hearing Impairment' },
  { value: 'PHYSICAL', label: 'Physical/Motor Disability' },
  { value: 'COGNITIVE', label: 'Cognitive/Learning Disability' },
  { value: 'SPEECH', label: 'Speech/Communication' },
  { value: 'MENTAL', label: 'Mental Health Condition' },
  { value: 'CHRONIC', label: 'Chronic Illness' },
  { value: 'OTHER', label: 'Other' },
];

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [programmes, setProgrammes] = useState([]);
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState(null);

  const [form, setForm] = useState({
    // Step 1
    email: '', password: '', confirm_password: '',
    first_name: '', last_name: '', phone: '',
    // Step 2
    date_of_birth: '', gender: '', national_id: '',
    nationality: 'Kenyan', religion: '', marital_status: 'S',
    county: '', sub_county: '', ward: '', postal_address: '',
    // Step 3
    kcse_index_number: '', kcse_year: '', kcse_mean_grade: '',
    kcse_points: '', previous_institution: '', areas_of_interest: '',
    // Step 4
    kin_full_name: '', kin_relationship: '', kin_phone_number: '',
    kin_alternative_phone: '', kin_email: '', kin_id_number: '',
    kin_occupation: '', kin_county: '',
    // Step 5
    has_disability: false, disability_type: '', disability_severity: '',
    disability_description: '', support_required: '',
    // Step 6
    programme_id: '', accept_ai_recommendation: false,
  });

  useEffect(() => {
    axios.get(`${API}/api/programmes/`)
      .then(r => setProgrammes(r.data))
      .catch(() => {});
  }, []);

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const runAIPlacement = async () => {
    if (!form.kcse_mean_grade && !form.areas_of_interest) return;
    setAiLoading(true);
    try {
      const res = await axios.post(`${API}/api/students/ai-placement/`, {
        kcse_mean_grade: form.kcse_mean_grade,
        kcse_points: form.kcse_points || null,
        areas_of_interest: form.areas_of_interest,
      });
      setAiResult(res.data);
      if (res.data.programme_id) {
        set('programme_id', res.data.programme_id);
        set('accept_ai_recommendation', true);
      }
    } catch { }
    setAiLoading(false);
  };

  const validateStep = () => {
    const e = {};
    if (step === 1) {
      if (!form.first_name) e.first_name = 'Required';
      if (!form.last_name) e.last_name = 'Required';
      if (!form.email) e.email = 'Required';
      if (!form.password || form.password.length < 8) e.password = 'Min 8 characters';
      if (form.password !== form.confirm_password) e.confirm_password = 'Passwords do not match';
      if (!form.phone) e.phone = 'Required';
    }
    if (step === 2) {
      if (!form.date_of_birth) e.date_of_birth = 'Required';
      if (!form.gender) e.gender = 'Required';
      if (!form.county) e.county = 'Required';
    }
    if (step === 4) {
      if (!form.kin_full_name) e.kin_full_name = 'Required';
      if (!form.kin_relationship) e.kin_relationship = 'Required';
      if (!form.kin_phone_number) e.kin_phone_number = 'Required';
    }
    if (step === 6) {
      if (!form.programme_id) e.programme_id = 'Select a programme';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => {
    if (!validateStep()) return;
    if (step === 3) runAIPlacement();
    setStep(s => Math.min(s + 1, 6));
  };
  const prev = () => setStep(s => Math.max(s - 1, 1));

  const submit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    try {
      const payload = { ...form };
      delete payload.confirm_password;
      const res = await axios.post(`${API}/api/students/register/`, payload);
      setSuccess(res.data);
    } catch (err) {
      const data = err.response?.data || {};
      setErrors(typeof data === 'object' ? data : { general: 'Registration failed. Try again.' });
    }
    setSubmitting(false);
  };

  if (success) return <SuccessScreen data={success} onLogin={() => navigate('/login')} />;

  return (
    <div style={s.root}>
      <div style={s.bg} />
      <div style={s.container}>

        {/* Left — Step progress */}
        <div style={s.sidebar}>
          <div style={s.sideTop}>
            <div style={s.logo}>
              <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                <path d="M8 24L24 8L40 24L24 40L8 24Z" stroke="#00d4aa" strokeWidth="2" fill="none"/>
                <path d="M16 24L24 16L32 24L24 32L16 24Z" fill="#00d4aa"/>
              </svg>
              <div>
                <div style={s.logoText}>SmartTVET</div>
                <div style={s.logoSub}>Student Registration</div>
              </div>
            </div>
          </div>

          <div style={s.steps}>
            {STEPS.map((st) => {
              const done = st.id < step;
              const active = st.id === step;
              return (
                <div key={st.id} style={{ ...s.stepRow, opacity: st.id > step ? 0.4 : 1 }}>
                  <div style={{
                    ...s.stepDot,
                    background: done ? '#00d4aa' : active ? 'rgba(0,212,170,0.2)' : 'rgba(255,255,255,0.05)',
                    border: active ? '2px solid #00d4aa' : done ? '2px solid #00d4aa' : '2px solid #1e2d40',
                    color: done || active ? '#00d4aa' : '#2d4a6e',
                  }}>
                    {done ? '✓' : st.id}
                  </div>
                  <div>
                    <div style={{ ...s.stepLabel, color: active ? '#fff' : done ? '#00d4aa' : '#4a6080' }}>
                      {st.label}
                    </div>
                    <div style={s.stepDesc}>{st.desc}</div>
                  </div>
                  {st.id < STEPS.length && (
                    <div style={{ ...s.stepLine, background: done ? '#00d4aa' : '#1e2d40' }} />
                  )}
                </div>
              );
            })}
          </div>

          <div style={s.sideNote}>
            <div style={{ color: '#00d4aa', fontSize: '0.7rem', marginBottom: 4 }}>🧠 AI PLACEMENT ACTIVE</div>
            <div style={{ color: '#2d4a6e', fontSize: '0.68rem', lineHeight: 1.6 }}>
              Our AI engine analyses your academic background and interests to recommend the best programme for you.
            </div>
          </div>
        </div>

        {/* Right — Form */}
        <div style={s.formPanel}>
          <div style={s.formHeader}>
            <div style={s.stepBadge}>STEP {step} OF {STEPS.length}</div>
            <h2 style={s.formTitle}>{STEPS[step-1].icon} {STEPS[step-1].label}</h2>
            <p style={s.formDesc}>{STEPS[step-1].desc}</p>
          </div>

          {errors.general && <div style={s.errorBanner}>{errors.general}</div>}

          <div style={s.fields}>
            {step === 1 && <StepAccount form={form} set={set} errors={errors} />}
            {step === 2 && <StepPersonal form={form} set={set} errors={errors} counties={COUNTIES} />}
            {step === 3 && <StepAcademic form={form} set={set} errors={errors} grades={GRADES} aiResult={aiResult} aiLoading={aiLoading} />}
            {step === 4 && <StepNextOfKin form={form} set={set} errors={errors} counties={COUNTIES} />}
            {step === 5 && <StepInclusion form={form} set={set} errors={errors} types={DISABILITY_TYPES} />}
            {step === 6 && <StepEnrolment form={form} set={set} errors={errors} programmes={programmes} aiResult={aiResult} />}
          </div>

          <div style={s.navButtons}>
            {step > 1 && (
              <button onClick={prev} style={s.btnBack}>← Back</button>
            )}
            <div style={{ flex: 1 }} />
            {step < 6 ? (
              <button onClick={next} style={s.btnNext}>
                Continue →
              </button>
            ) : (
              <button onClick={submit} disabled={submitting} style={{ ...s.btnNext, background: 'linear-gradient(135deg, #00d4aa, #00a88a)', opacity: submitting ? 0.7 : 1 }}>
                {submitting ? 'Submitting...' : '🎓 Complete Registration'}
              </button>
            )}
          </div>
        </div>
      </div>
      <style>{`
        input, select, textarea { outline: none; }
        input:focus, select:focus, textarea:focus { border-color: #00d4aa !important; }
        @keyframes fadeUp { from { opacity:0; transform: translateY(16px); } to { opacity:1; transform:none; } }
      `}</style>
    </div>
  );
}

// ── Step Components ───────────────────────────────────────────

function Field({ label, error, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <label style={{ fontSize: '0.65rem', letterSpacing: '0.12em', color: '#4a6080', textTransform: 'uppercase', fontWeight: 600 }}>
        {label}
      </label>
      {children}
      {error && <span style={{ fontSize: '0.7rem', color: '#f87171' }}>{error}</span>}
    </div>
  );
}

const inp = { background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d40', borderRadius: 8, padding: '12px 14px', color: '#fff', fontSize: '0.88rem', fontFamily: "'DM Sans', sans-serif", width: '100%', boxSizing: 'border-box', transition: 'border-color 0.2s' };
const sel = { ...inp, cursor: 'pointer' };

function StepAccount({ form, set, errors }) {
  return (
    <div style={grid2}>
      <Field label="First Name *" error={errors.first_name}>
        <input style={inp} value={form.first_name} onChange={e => set('first_name', e.target.value)} placeholder="John" />
      </Field>
      <Field label="Last Name *" error={errors.last_name}>
        <input style={inp} value={form.last_name} onChange={e => set('last_name', e.target.value)} placeholder="Doe" />
      </Field>
      <Field label="Email Address *" error={errors.email}>
        <input style={{ ...inp, gridColumn: 'span 2' }} type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="you@email.com" />
      </Field>
      <Field label="Phone Number *" error={errors.phone}>
        <input style={inp} value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="0712 345678" />
      </Field>
      <div />
      <Field label="Password *" error={errors.password}>
        <input style={inp} type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Min 8 characters" />
      </Field>
      <Field label="Confirm Password *" error={errors.confirm_password}>
        <input style={inp} type="password" value={form.confirm_password} onChange={e => set('confirm_password', e.target.value)} placeholder="Repeat password" />
      </Field>
    </div>
  );
}

function StepPersonal({ form, set, errors, counties }) {
  return (
    <div style={grid2}>
      <Field label="Date of Birth *" error={errors.date_of_birth}>
        <input style={inp} type="date" value={form.date_of_birth} onChange={e => set('date_of_birth', e.target.value)} />
      </Field>
      <Field label="Gender *" error={errors.gender}>
        <select style={sel} value={form.gender} onChange={e => set('gender', e.target.value)}>
          <option value="">Select gender</option>
          <option value="M">Male</option>
          <option value="F">Female</option>
          <option value="O">Other</option>
          <option value="N">Prefer not to say</option>
        </select>
      </Field>
      <Field label="National ID / Birth Cert" error={errors.national_id}>
        <input style={inp} value={form.national_id} onChange={e => set('national_id', e.target.value)} placeholder="National ID number" />
      </Field>
      <Field label="Nationality">
        <input style={inp} value={form.nationality} onChange={e => set('nationality', e.target.value)} />
      </Field>
      <Field label="Religion">
        <select style={sel} value={form.religion} onChange={e => set('religion', e.target.value)}>
          <option value="">Select (optional)</option>
          {['Christian','Muslim','Hindu','Other','None'].map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
      <Field label="Marital Status">
        <select style={sel} value={form.marital_status} onChange={e => set('marital_status', e.target.value)}>
          <option value="S">Single</option>
          <option value="M">Married</option>
          <option value="D">Divorced</option>
          <option value="W">Widowed</option>
        </select>
      </Field>
      <Field label="County *" error={errors.county}>
        <select style={sel} value={form.county} onChange={e => set('county', e.target.value)}>
          <option value="">Select county</option>
          {counties.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
      <Field label="Sub-County">
        <input style={inp} value={form.sub_county} onChange={e => set('sub_county', e.target.value)} placeholder="Sub-county" />
      </Field>
      <Field label="Postal Address">
        <input style={inp} value={form.postal_address} onChange={e => set('postal_address', e.target.value)} placeholder="P.O. Box 1234-00100" />
      </Field>
      <Field label="Ward">
        <input style={inp} value={form.ward} onChange={e => set('ward', e.target.value)} placeholder="Ward" />
      </Field>
    </div>
  );
}

function StepAcademic({ form, set, errors, grades, aiResult, aiLoading }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={grid2}>
        <Field label="KCSE Index Number">
          <input style={inp} value={form.kcse_index_number} onChange={e => set('kcse_index_number', e.target.value)} placeholder="e.g. 12345678001/2022" />
        </Field>
        <Field label="KCSE Year">
          <input style={inp} type="number" value={form.kcse_year} onChange={e => set('kcse_year', e.target.value)} placeholder="e.g. 2023" />
        </Field>
        <Field label="Mean Grade">
          <select style={sel} value={form.kcse_mean_grade} onChange={e => set('kcse_mean_grade', e.target.value)}>
            <option value="">Select grade</option>
            {grades.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
        </Field>
        <Field label="Points (optional)">
          <input style={inp} type="number" value={form.kcse_points} onChange={e => set('kcse_points', e.target.value)} placeholder="e.g. 62" />
        </Field>
        <Field label="Previous Institution">
          <input style={inp} value={form.previous_institution} onChange={e => set('previous_institution', e.target.value)} placeholder="School / College name" />
        </Field>
      </div>

      <Field label="Areas of Interest (helps AI place you best)">
        <input style={inp} value={form.areas_of_interest} onChange={e => set('areas_of_interest', e.target.value)} placeholder="e.g. electronics, programming, robotics" />
        <span style={{ fontSize: '0.68rem', color: '#2d4a6e', marginTop: 4 }}>Comma-separated keywords</span>
      </Field>

      {/* AI Placement Result Card */}
      {aiLoading && (
        <div style={aiCard}>
          <div style={{ color: '#00d4aa', fontSize: '0.8rem', animation: 'pulse 1s infinite' }}>
            🧠 AI Engine analysing your profile...
          </div>
        </div>
      )}
      {aiResult && !aiLoading && (
        <div style={{ ...aiCard, border: '1px solid rgba(0,212,170,0.4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <div style={{ fontSize: '0.65rem', letterSpacing: '0.15em', color: '#00d4aa', fontWeight: 700 }}>
              🧠 AI COURSE RECOMMENDATION
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#00d4aa', fontFamily: "'Syne', sans-serif" }}>
              {aiResult.confidence?.toFixed(0)}% match
            </div>
          </div>
          <div style={{ fontSize: '1rem', color: '#fff', fontWeight: 600, marginBottom: 6 }}>
            {aiResult.programme_name}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#4a6080', marginBottom: 10, lineHeight: 1.7 }}>
            {aiResult.reason}
          </div>
          {aiResult.all_scores?.length > 1 && (
            <div>
              <div style={{ fontSize: '0.62rem', color: '#2d4a6e', marginBottom: 6, letterSpacing: '0.1em' }}>OTHER OPTIONS:</div>
              {aiResult.all_scores.slice(1, 4).map(s => (
                <div key={s.programme_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #0a1020', fontSize: '0.72rem' }}>
                  <span style={{ color: '#4a6080' }}>{s.programme_name}</span>
                  <span style={{ color: '#2d4a6e' }}>{s.score.toFixed(0)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function StepNextOfKin({ form, set, errors, counties }) {
  return (
    <div style={grid2}>
      <Field label="Full Name *" error={errors.kin_full_name}>
        <input style={inp} value={form.kin_full_name} onChange={e => set('kin_full_name', e.target.value)} placeholder="Guardian full name" />
      </Field>
      <Field label="Relationship *" error={errors.kin_relationship}>
        <select style={sel} value={form.kin_relationship} onChange={e => set('kin_relationship', e.target.value)}>
          <option value="">Select relationship</option>
          {['Father','Mother','Guardian','Sibling','Spouse','Uncle','Aunt','Other'].map(r => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
      <Field label="Phone Number *" error={errors.kin_phone_number}>
        <input style={inp} value={form.kin_phone_number} onChange={e => set('kin_phone_number', e.target.value)} placeholder="0712 345678" />
      </Field>
      <Field label="Alternative Phone">
        <input style={inp} value={form.kin_alternative_phone} onChange={e => set('kin_alternative_phone', e.target.value)} />
      </Field>
      <Field label="Email Address">
        <input style={inp} type="email" value={form.kin_email} onChange={e => set('kin_email', e.target.value)} />
      </Field>
      <Field label="ID Number">
        <input style={inp} value={form.kin_id_number} onChange={e => set('kin_id_number', e.target.value)} />
      </Field>
      <Field label="Occupation">
        <input style={inp} value={form.kin_occupation} onChange={e => set('kin_occupation', e.target.value)} placeholder="e.g. Farmer, Teacher" />
      </Field>
      <Field label="County">
        <select style={sel} value={form.kin_county} onChange={e => set('kin_county', e.target.value)}>
          <option value="">Select county</option>
          {counties.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </Field>
    </div>
  );
}

function StepInclusion({ form, set, errors, types }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ padding: '16px 20px', background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)', borderRadius: 10 }}>
        <p style={{ margin: 0, fontSize: '0.82rem', color: '#94a3b8', lineHeight: 1.7 }}>
          SmartTVET is committed to <strong style={{ color: '#fff' }}>inclusive education</strong>. 
          This information helps us provide the right support, equipment, and accommodations for your learning journey.
          Your privacy is protected and this data is only accessible to relevant support staff.
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', background: 'rgba(255,255,255,0.02)', borderRadius: 10, border: '1px solid #1e2d40', cursor: 'pointer' }} onClick={() => set('has_disability', !form.has_disability)}>
        <div style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${form.has_disability ? '#00d4aa' : '#1e2d40'}`, background: form.has_disability ? '#00d4aa' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {form.has_disability && <span style={{ color: '#060c18', fontSize: '0.8rem', fontWeight: 800 }}>✓</span>}
        </div>
        <div>
          <div style={{ color: '#fff', fontSize: '0.88rem', fontWeight: 500 }}>I have a disability or special need</div>
          <div style={{ color: '#4a6080', fontSize: '0.72rem' }}>Check this to declare and receive appropriate support</div>
        </div>
      </div>

      {form.has_disability && (
        <div style={grid2}>
          <Field label="Disability Type">
            <select style={sel} value={form.disability_type} onChange={e => set('disability_type', e.target.value)}>
              <option value="">Select type</option>
              {types.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Severity">
            <select style={sel} value={form.disability_severity} onChange={e => set('disability_severity', e.target.value)}>
              <option value="">Select severity</option>
              <option value="MILD">Mild</option>
              <option value="MODERATE">Moderate</option>
              <option value="SEVERE">Severe</option>
            </select>
          </Field>
          <div style={{ gridColumn: 'span 2' }}>
            <Field label="Description">
              <textarea style={{ ...inp, minHeight: 80, resize: 'vertical' }} value={form.disability_description} onChange={e => set('disability_description', e.target.value)} placeholder="Brief description of your condition (optional)" />
            </Field>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <Field label="Support / Accommodations Required">
              <textarea style={{ ...inp, minHeight: 70, resize: 'vertical' }} value={form.support_required} onChange={e => set('support_required', e.target.value)} placeholder="e.g. Wheelchair access, large-print materials, sign language interpreter" />
            </Field>
          </div>
        </div>
      )}
    </div>
  );
}

function StepEnrolment({ form, set, errors, programmes, aiResult }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {aiResult?.programme_id && (
        <div style={{ ...aiCard, border: `2px solid ${form.accept_ai_recommendation ? '#00d4aa' : '#1e2d40'}`, cursor: 'pointer' }}
          onClick={() => { set('programme_id', aiResult.programme_id); set('accept_ai_recommendation', true); }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${form.accept_ai_recommendation ? '#00d4aa' : '#1e2d40'}`, background: form.accept_ai_recommendation ? '#00d4aa' : 'none', flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontSize: '0.65rem', color: '#00d4aa', letterSpacing: '0.12em', fontWeight: 700, marginBottom: 6 }}>🧠 AI RECOMMENDED FOR YOU</div>
              <div style={{ color: '#fff', fontWeight: 600, marginBottom: 4 }}>{aiResult.programme_name}</div>
              <div style={{ color: '#4a6080', fontSize: '0.72rem' }}>Confidence: {aiResult.confidence?.toFixed(0)}% · {aiResult.reason?.split('|')[0]}</div>
            </div>
          </div>
        </div>
      )}

      <Field label="Choose Your Programme *" error={errors.programme_id}>
        <select style={{ ...sel, minHeight: 48 }}
          value={form.programme_id}
          onChange={e => { set('programme_id', e.target.value); set('accept_ai_recommendation', false); }}>
          <option value="">— Select a programme —</option>
          {programmes.map(p => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.level_display}) — {p.department_name}
            </option>
          ))}
        </select>
      </Field>

      <div style={{ padding: '14px 18px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 10, fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.7 }}>
        <strong style={{ color: '#f59e0b' }}>📌 Note:</strong> You can change your programme during the first two weeks of the term with the Registrar's approval.
        Programme choice affects your units of study, workshop assignments, and career pathway.
      </div>
    </div>
  );
}

function SuccessScreen({ data, onLogin }) {
  return (
    <div style={{ minHeight: '100vh', background: '#060c18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'DM Sans', sans-serif" }}>
      <div style={{ textAlign: 'center', maxWidth: 480, padding: 40 }}>
        <div style={{ fontSize: '4rem', marginBottom: 16 }}>🎓</div>
        <div style={{ fontSize: '0.7rem', color: '#00d4aa', letterSpacing: '0.2em', marginBottom: 12 }}>REGISTRATION COMPLETE</div>
        <h2 style={{ color: '#fff', fontFamily: "'Syne', sans-serif", fontSize: '1.8rem', margin: '0 0 8px' }}>
          Welcome, {data.full_name}!
        </h2>
        <div style={{ color: '#4a6080', marginBottom: 32, lineHeight: 1.7 }}>
          Your application has been submitted successfully.
        </div>
        <div style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 24, marginBottom: 32, textAlign: 'left' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #111e30' }}>
            <span style={{ color: '#4a6080', fontSize: '0.78rem' }}>Admission No.</span>
            <span style={{ color: '#00d4aa', fontWeight: 700, fontFamily: "'Syne', sans-serif" }}>{data.admission_number}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #111e30' }}>
            <span style={{ color: '#4a6080', fontSize: '0.78rem' }}>Programme</span>
            <span style={{ color: '#fff', fontSize: '0.82rem' }}>{data.enrolled_programme}</span>
          </div>
          {data.ai_recommendation?.confidence > 0 && (
            <div style={{ padding: '10px 0' }}>
              <span style={{ color: '#4a6080', fontSize: '0.78rem' }}>AI Placement</span>
              <div style={{ color: '#00d4aa', fontSize: '0.78rem', marginTop: 4 }}>
                {data.ai_recommendation.programme} · {data.ai_recommendation.confidence?.toFixed(0)}% match
              </div>
            </div>
          )}
        </div>
        <button onClick={onLogin} style={{ padding: '14px 40px', background: 'linear-gradient(135deg, #00d4aa, #00a88a)', border: 'none', borderRadius: 10, color: '#060c18', fontFamily: "'Syne', sans-serif", fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
          → Login to My Dashboard
        </button>
      </div>
    </div>
  );
}

// ── Shared layout helpers ─────────────────────────────────────
const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 };
const aiCard = { padding: 18, background: 'rgba(0,212,170,0.04)', border: '1px solid rgba(0,212,170,0.2)', borderRadius: 12 };

// ── Page styles ───────────────────────────────────────────────
const s = {
  root: {
    minHeight: '100vh', display: 'flex', alignItems: 'stretch',
    background: '#060c18', fontFamily: "'DM Sans', sans-serif", position: 'relative',
  },
  bg: {
    position: 'fixed', inset: 0, pointerEvents: 'none',
    backgroundImage: `linear-gradient(rgba(0,212,170,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,212,170,0.03) 1px, transparent 1px)`,
    backgroundSize: '50px 50px',
  },
  container: { display: 'flex', width: '100%', maxWidth: 1050, margin: '0 auto', position: 'relative', zIndex: 10 },
  sidebar: {
    width: 260, background: '#080e1c', borderRight: '1px solid #111e30',
    padding: '36px 28px', display: 'flex', flexDirection: 'column', gap: 32,
    position: 'sticky', top: 0, height: '100vh',
  },
  sideTop: {},
  logo: { display: 'flex', alignItems: 'center', gap: 12 },
  logoText: { fontFamily: "'Syne', sans-serif", fontWeight: 800, color: '#fff', fontSize: '1.1rem' },
  logoSub: { fontSize: '0.62rem', color: '#00d4aa', letterSpacing: '0.15em', textTransform: 'uppercase' },
  steps: { display: 'flex', flexDirection: 'column', gap: 0, position: 'relative' },
  stepRow: { display: 'flex', alignItems: 'flex-start', gap: 12, padding: '10px 0', position: 'relative' },
  stepDot: {
    width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center',
    justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700, flexShrink: 0,
    fontFamily: "'Syne', sans-serif", transition: 'all 0.3s',
  },
  stepLine: {
    position: 'absolute', left: 13, top: 38, width: 2, height: '100%',
    background: '#1e2d40',
  },
  stepLabel: { fontSize: '0.82rem', fontWeight: 600, fontFamily: "'Syne', sans-serif" },
  stepDesc: { fontSize: '0.65rem', color: '#2d4a6e', marginTop: 2 },
  sideNote: { marginTop: 'auto', padding: '14px 16px', background: 'rgba(0,212,170,0.04)', border: '1px solid rgba(0,212,170,0.15)', borderRadius: 10 },
  formPanel: { flex: 1, padding: '48px 48px 80px', overflowY: 'auto' },
  formHeader: { marginBottom: 32 },
  stepBadge: { display: 'inline-block', padding: '4px 10px', background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.3)', borderRadius: 4, color: '#00d4aa', fontSize: '0.62rem', letterSpacing: '0.15em', fontWeight: 600, marginBottom: 10 },
  formTitle: { margin: '0 0 6px', fontSize: '1.6rem', fontWeight: 800, color: '#fff', fontFamily: "'Syne', sans-serif" },
  formDesc: { margin: 0, color: '#4a6080', fontSize: '0.82rem' },
  errorBanner: { padding: '12px 16px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, color: '#f87171', fontSize: '0.82rem', marginBottom: 20 },
  fields: { animation: 'fadeUp 0.4s ease both' },
  navButtons: { display: 'flex', alignItems: 'center', gap: 12, marginTop: 36, paddingTop: 24, borderTop: '1px solid #111e30' },
  btnBack: { padding: '12px 24px', background: 'none', border: '1px solid #1e2d40', borderRadius: 8, color: '#4a6080', cursor: 'pointer', fontFamily: "'DM Sans', sans-serif", fontSize: '0.85rem' },
  btnNext: { padding: '12px 32px', background: '#1e2d40', border: '1px solid #2d4a6e', borderRadius: 8, color: '#fff', cursor: 'pointer', fontFamily: "'Syne', sans-serif", fontWeight: 600, fontSize: '0.88rem', letterSpacing: '0.05em' },
};