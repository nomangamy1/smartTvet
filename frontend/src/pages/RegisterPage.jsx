import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

const S = {
  page:    { minHeight:'100vh', background:'#060c18', display:'flex', alignItems:'flex-start', justifyContent:'center', padding:'40px 20px', fontFamily:"'DM Sans',sans-serif" },
  wrap:    { width:'100%', maxWidth:680 },
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:16, padding:32, marginBottom:20 },
  title:   { fontSize:'1.3rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif", marginBottom:4 },
  sub:     { fontSize:'0.78rem', color:'#4a6080', marginBottom:24 },
  label:   { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:5, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'11px 14px', color:'#fff', fontSize:'0.85rem', width:'100%', boxSizing:'border-box', fontFamily:"'DM Sans',sans-serif", outline:'none' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'11px 14px', color:'#fff', fontSize:'0.85rem', width:'100%', fontFamily:"'DM Sans',sans-serif" },
  btn:     (c) => ({ padding:'12px 28px', borderRadius:10, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.82rem', fontWeight:600, fontFamily:"'DM Sans',sans-serif" }),
  btnFill: (c) => ({ padding:'12px 28px', borderRadius:10, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.82rem', fontWeight:700, fontFamily:"'Syne',sans-serif" }),
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:14 },
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c }),
  fg:      { marginBottom:16 },
  grid2:   { display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 },
};

function StepBar({ current, steps }) {
  return (
    <div style={{ display:'flex', alignItems:'center', marginBottom:28 }}>
      {steps.map((s, i) => (
        <div key={i} style={{ display:'flex', alignItems:'center', flex: i < steps.length-1 ? 1 : 0 }}>
          <div style={{ display:'flex', flexDirection:'column', alignItems:'center' }}>
            <div style={{ width:36, height:36, borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.8rem', fontWeight:700, background: i<current?'#00d4aa':i===current?'#3b82f6':'#111e30', color: i<=current?'#fff':'#4a6080', border: i===current?'2px solid #3b82f6':'2px solid transparent' }}>
              {i < current ? '✓' : i+1}
            </div>
            <div style={{ fontSize:'0.58rem', color: i===current?'#fff':'#4a6080', marginTop:5, whiteSpace:'nowrap' }}>{s}</div>
          </div>
          {i < steps.length-1 && <div style={{ flex:1, height:2, background: i<current?'#00d4aa':'#111e30', margin:'0 8px', marginBottom:18 }} />}
        </div>
      ))}
    </div>
  );
}

function DocUpload({ label, fieldName, required, file, onChange }) {
  const ref = useRef();
  return (
    <div style={{ marginBottom:12 }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
        <label style={S.label}>{label} {required && <span style={{ color:'#ef4444' }}>*</span>}</label>
        {file && <span style={S.tag('#00d4aa')}>✓ Uploaded</span>}
      </div>
      <div onClick={() => ref.current.click()} style={{ border:`2px dashed ${file?'#00d4aa':'#1e2d40'}`, borderRadius:10, padding:'14px 16px', cursor:'pointer', background: file?'rgba(0,212,170,0.04)':'rgba(255,255,255,0.02)', display:'flex', alignItems:'center', gap:12 }}>
        <div style={{ fontSize:'1.4rem' }}>{file ? '📄' : '⬆️'}</div>
        <div>
          <div style={{ fontSize:'0.78rem', color: file?'#00d4aa':'#94a3b8', fontWeight:600 }}>{file ? file.name : 'Click to upload'}</div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:2 }}>{file ? `${(file.size/1024).toFixed(0)} KB` : 'PDF, JPG, PNG — max 5MB'}</div>
        </div>
      </div>
      <input ref={ref} type='file' accept='.pdf,.jpg,.jpeg,.png' style={{ display:'none' }} onChange={e => onChange(fieldName, e.target.files[0])} />
    </div>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep]       = useState(0);
  const [programmes, setProgs]= useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState(null);
  const [p, setP_]            = useState({ first_name:'', last_name:'', email:'', password:'', confirm_password:'', date_of_birth:'', gender:'', phone_number:'', alternative_phone:'', county:'', sub_county:'', national_id:'', nationality:'Kenyan', religion:'', marital_status:'S', kcse_mean_grade:'', kcse_year:'', kcse_index_number:'', kcse_points:'', previous_institution:'', areas_of_interest:'', intake_month:'', intake_year:new Date().getFullYear(), kin_name:'', kin_relationship:'', kin_phone:'', kin_id:'' });
  const [docs, setDocs]       = useState({});
  const [programmeId, setProg]= useState('');

  const setP = (k,v) => setP_(prev => ({...prev,[k]:v}));
  const setDoc = (field, file) => setDocs(d => ({...d,[field]:file}));

  const STEPS = ['Personal Info','Documents','Course','Review & Submit'];
  const REQUIRED_DOCS = [
    { field:'kcse_cert',          label:'KCSE Certificate / Transcript', required:true },
    { field:'kcpe_cert',          label:'KCPE Certificate',              required:false },
    { field:'birth_cert',         label:'Birth Certificate',             required:true },
    { field:'national_id_doc',    label:'National ID / Waiting Card',    required:true },
    { field:'guardian_id',        label:'Guardian / Parent ID',          required:false },
    { field:'application_letter', label:'Application Letter',            required:true },
    { field:'passport_photo',     label:'Passport Photo',                required:true },
  ];
  const COUNTIES = ['Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Thika','Nyeri','Machakos','Kakamega','Kisii','Meru','Garissa','Kitale','Malindi','Uasin Gishu','Other'];
  const INTAKES  = [['JAN','January'],['MAR','March'],['JUL','July'],['SEP','September']];

  useEffect(() => { api.get('/programmes/').then(r => setProgs(r.data.results || r.data)).catch(()=>{}); }, []);

  const validateStep = () => {
    setError('');
    if (step===0) {
      if (!p.first_name||!p.last_name) return setError('First and last name required.'),false;
      if (!p.email) return setError('Email required.'),false;
      if (!p.password) return setError('Password required.'),false;
      if (p.password!==p.confirm_password) return setError('Passwords do not match.'),false;
      if (p.password.length<8) return setError('Password must be at least 8 characters.'),false;
      if (!p.date_of_birth) return setError('Date of birth required.'),false;
      if (!p.gender) return setError('Gender required.'),false;
      if (!p.phone_number) return setError('Phone number required.'),false;
      if (!p.county) return setError('County required.'),false;
    }
    if (step===1) {
      const missing = REQUIRED_DOCS.filter(d=>d.required&&!docs[d.field]);
      if (missing.length>0) return setError(`Upload required: ${missing.map(d=>d.label).join(', ')}`),false;
    }
    if (step===2) {
      if (!p.intake_month) return setError('Select an intake month.'),false;
      if (!programmeId) return setError('Select a programme.'),false;
    }
    return true;
  };

  const next = () => { if (validateStep()) setStep(s=>s+1); };
  const back = () => { setError(''); setStep(s=>s-1); };

  const submit = async () => {
    setLoading(true); setError('');
    try {
      const fd = new FormData();
      Object.entries(p).forEach(([k,v]) => { if (v) fd.append(k, v); });
      fd.append('programme_id', programmeId);
      Object.entries(docs).forEach(([field,file]) => { if (file) fd.append(field, file); });
      const r = await api.post('/students/register/full/', fd, { headers:{'Content-Type':'multipart/form-data'} });
      setSuccess(r.data);
    } catch(e) { setError(e.response?.data?.error||'Registration failed. Check your details.'); }
    setLoading(false);
  };

  if (success) return (
    <div style={S.page}>
      <div style={{ ...S.wrap, textAlign:'center', paddingTop:60 }}>
        <div style={{ fontSize:'4rem', marginBottom:20 }}>🎉</div>
        <div style={{ fontSize:'1.6rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif", marginBottom:8 }}>Application Submitted!</div>
        <div style={{ fontSize:'0.85rem', color:'#94a3b8', marginBottom:24, lineHeight:1.7 }}>
          Your application is under review by the Registrar.<br/>You will be notified once approved.
        </div>
        <div style={{ ...S.card, textAlign:'left', marginBottom:20 }}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            {[['Status','⏳ Pending Review','#f59e0b'],['Programme',success.programme,'#3b82f6'],['Documents Uploaded',`${success.docs_uploaded?.length||0} files`,'#00d4aa'],['Docs Complete',success.docs_complete?'✓ All required docs':'⚠ Some missing',success.docs_complete?'#00d4aa':'#f59e0b']].map(([k,v,c]) => (
              <div key={k} style={{ padding:12, background:'rgba(255,255,255,0.03)', borderRadius:8, border:'1px solid #111e30' }}>
                <div style={{ fontSize:'0.6rem', color:'#4a6080', marginBottom:4 }}>{k}</div>
                <div style={{ fontSize:'0.82rem', fontWeight:600, color:c }}>{v}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ ...S.card, background:'rgba(59,130,246,0.06)', border:'1px solid rgba(59,130,246,0.2)', textAlign:'left', marginBottom:20 }}>
          <div style={{ fontSize:'0.75rem', fontWeight:700, color:'#3b82f6', marginBottom:10 }}>📋 WHAT HAPPENS NEXT</div>
          {['1. Registrar reviews your application and documents','2. You will be notified when approved','3. Visit Finance Office to complete fee payment','4. After payment, your account will be fully activated','5. Log in to access all student features'].map((s,i) => (
            <div key={i} style={{ fontSize:'0.75rem', color:'#94a3b8', padding:'5px 0', borderBottom:'1px solid #0a1220' }}>{s}</div>
          ))}
        </div>
        <button onClick={() => navigate('/login')} style={S.btnFill('#3b82f6')}>Go to Login →</button>
      </div>
    </div>
  );

  const selectedProg = programmes.find(pg => String(pg.id)===String(programmeId));

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <div style={{ fontSize:'0.8rem', color:'#4a6080', letterSpacing:'0.15em', textTransform:'uppercase', marginBottom:6 }}>Rift Valley Technical Training Institute</div>
          <div style={{ fontSize:'1.6rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif" }}>Student Registration</div>
        </div>
        <StepBar current={step} steps={STEPS} />
        {error && <div style={S.err}>{error}</div>}

        {step===0 && (
          <div style={S.card}>
            <div style={S.title}>Personal Information</div>
            <div style={S.sub}>Fill in your details as they appear on your documents.</div>
            <div style={S.grid2}>
              <div style={S.fg}><label style={S.label}>First Name *</label><input value={p.first_name} onChange={e=>setP('first_name',e.target.value)} style={S.inp} placeholder='Grace' /></div>
              <div style={S.fg}><label style={S.label}>Last Name *</label><input value={p.last_name} onChange={e=>setP('last_name',e.target.value)} style={S.inp} placeholder='Wanjiku' /></div>
            </div>
            <div style={S.fg}><label style={S.label}>Email Address *</label><input type='email' value={p.email} onChange={e=>setP('email',e.target.value)} style={S.inp} placeholder='your@email.com' /></div>
            <div style={S.grid2}>
              <div style={S.fg}><label style={S.label}>Password *</label><input type='password' value={p.password} onChange={e=>setP('password',e.target.value)} style={S.inp} placeholder='Min 8 characters' /></div>
              <div style={S.fg}><label style={S.label}>Confirm Password *</label><input type='password' value={p.confirm_password} onChange={e=>setP('confirm_password',e.target.value)} style={S.inp} placeholder='Repeat password' /></div>
            </div>
            <div style={S.grid2}>
              <div style={S.fg}><label style={S.label}>Date of Birth *</label><input type='date' value={p.date_of_birth} onChange={e=>setP('date_of_birth',e.target.value)} style={S.inp} /></div>
              <div style={S.fg}><label style={S.label}>Gender *</label>
                <select value={p.gender} onChange={e=>setP('gender',e.target.value)} style={S.sel}>
                  <option value=''>Select...</option><option value='M'>Male</option><option value='F'>Female</option><option value='O'>Other</option><option value='N'>Prefer not to say</option>
                </select>
              </div>
            </div>
            <div style={S.grid2}>
              <div style={S.fg}><label style={S.label}>Phone Number *</label><input value={p.phone_number} onChange={e=>setP('phone_number',e.target.value)} style={S.inp} placeholder='07XX XXX XXX' /></div>
              <div style={S.fg}><label style={S.label}>Alternative Phone</label><input value={p.alternative_phone} onChange={e=>setP('alternative_phone',e.target.value)} style={S.inp} placeholder='Optional' /></div>
            </div>
            <div style={S.grid2}>
              <div style={S.fg}><label style={S.label}>County *</label>
                <select value={p.county} onChange={e=>setP('county',e.target.value)} style={S.sel}>
                  <option value=''>Select county...</option>{COUNTIES.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div style={S.fg}><label style={S.label}>Sub-County</label><input value={p.sub_county} onChange={e=>setP('sub_county',e.target.value)} style={S.inp} placeholder='e.g. Eldoret East' /></div>
            </div>
            <div style={S.grid2}>
              <div style={S.fg}><label style={S.label}>National ID / Waiting Card</label><input value={p.national_id} onChange={e=>setP('national_id',e.target.value)} style={S.inp} placeholder='ID number' /></div>
              <div style={S.fg}><label style={S.label}>Religion</label>
                <select value={p.religion} onChange={e=>setP('religion',e.target.value)} style={S.sel}>
                  <option value=''>Select...</option>{['Christian','Muslim','Hindu','Other','None'].map(r=><option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            </div>
            <div style={{ borderTop:'1px solid #111e30', paddingTop:16, marginTop:4 }}>
              <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#fff', marginBottom:12 }}>Academic Background</div>
              <div style={S.grid2}>
                <div style={S.fg}><label style={S.label}>KCSE Mean Grade</label>
                  <select value={p.kcse_mean_grade} onChange={e=>setP('kcse_mean_grade',e.target.value)} style={S.sel}>
                    <option value=''>Select grade...</option>{['A','A-','B+','B','B-','C+','C','C-','D+','D','D-','E'].map(g=><option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
                <div style={S.fg}><label style={S.label}>KCSE Year</label><input type='number' value={p.kcse_year} onChange={e=>setP('kcse_year',e.target.value)} style={S.inp} placeholder='e.g. 2023' /></div>
              </div>
              <div style={S.fg}><label style={S.label}>Previous Institution</label><input value={p.previous_institution} onChange={e=>setP('previous_institution',e.target.value)} style={S.inp} placeholder='e.g. Eldoret High School' /></div>
              <div style={S.fg}><label style={S.label}>Areas of Interest</label><input value={p.areas_of_interest} onChange={e=>setP('areas_of_interest',e.target.value)} style={S.inp} placeholder='e.g. electronics, programming, welding' /></div>
            </div>
            <div style={{ borderTop:'1px solid #111e30', paddingTop:16, marginTop:4 }}>
              <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#fff', marginBottom:12 }}>Next of Kin</div>
              <div style={S.grid2}>
                <div style={S.fg}><label style={S.label}>Full Name</label><input value={p.kin_name} onChange={e=>setP('kin_name',e.target.value)} style={S.inp} placeholder='Guardian/Parent name' /></div>
                <div style={S.fg}><label style={S.label}>Relationship</label>
                  <select value={p.kin_relationship} onChange={e=>setP('kin_relationship',e.target.value)} style={S.sel}>
                    <option value=''>Select...</option>{['Father','Mother','Guardian','Sibling','Spouse','Uncle','Aunt','Other'].map(r=><option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div style={S.fg}><label style={S.label}>Phone</label><input value={p.kin_phone} onChange={e=>setP('kin_phone',e.target.value)} style={S.inp} placeholder='07XX XXX XXX' /></div>
                <div style={S.fg}><label style={S.label}>ID Number</label><input value={p.kin_id} onChange={e=>setP('kin_id',e.target.value)} style={S.inp} placeholder='National ID' /></div>
              </div>
            </div>
          </div>
        )}

        {step===1 && (
          <div style={S.card}>
            <div style={S.title}>Document Uploads</div>
            <div style={S.sub}>Upload clear scans or photos. Required documents are marked with *</div>
            <div style={{ ...S.card, background:'rgba(59,130,246,0.05)', border:'1px solid rgba(59,130,246,0.2)', marginBottom:20, padding:'12px 16px' }}>
              <div style={{ fontSize:'0.72rem', color:'#3b82f6', lineHeight:1.6 }}>📋 Accepted: PDF, JPG, PNG. Max 5MB per file. Ensure all text is clearly readable.</div>
            </div>
            {REQUIRED_DOCS.map(doc => <DocUpload key={doc.field} label={doc.label} fieldName={doc.field} required={doc.required} file={docs[doc.field]} onChange={setDoc} />)}
          </div>
        )}

        {step===2 && (
          <div style={S.card}>
            <div style={S.title}>Course Selection</div>
            <div style={S.sub}>Select your intake and the programme you are applying for.</div>
            <div style={S.fg}>
              <label style={S.label}>Intake *</label>
              <div style={S.grid2}>
                <select value={p.intake_month} onChange={e=>setP('intake_month',e.target.value)} style={S.sel}>
                  <option value=''>Select intake month...</option>{INTAKES.map(([v,l])=><option key={v} value={v}>{l}</option>)}
                </select>
                <input type='number' value={p.intake_year} onChange={e=>setP('intake_year',e.target.value)} style={S.inp} placeholder='Year' />
              </div>
            </div>
            <div style={S.fg}>
              <label style={S.label}>Programme / Course *</label>
              <div style={{ display:'flex', flexDirection:'column', gap:10, marginTop:8 }}>
                {programmes.length===0 ? <div style={{ color:'#4a6080', fontSize:'0.78rem' }}>Loading programmes...</div> :
                  programmes.map(pg => (
                    <div key={pg.id} onClick={()=>setProg(String(pg.id))} style={{ padding:'14px 16px', borderRadius:10, cursor:'pointer', border:`2px solid ${String(programmeId)===String(pg.id)?'#3b82f6':'#1e2d40'}`, background: String(programmeId)===String(pg.id)?'rgba(59,130,246,0.08)':'rgba(255,255,255,0.02)' }}>
                      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                        <div>
                          <div style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{pg.name}</div>
                          <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:3 }}>{pg.code} · {pg.level||'CDACC'}</div>
                        </div>
                        {String(programmeId)===String(pg.id) && <span style={{ fontSize:'1.2rem' }}>✓</span>}
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          </div>
        )}

        {step===3 && (
          <div>
            <div style={S.card}>
              <div style={S.title}>Review Your Application</div>
              <div style={S.sub}>Check all details before submitting.</div>
              <div style={{ marginBottom:16 }}>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>PERSONAL DETAILS</div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                  {[['Name',`${p.first_name} ${p.last_name}`],['Email',p.email],['Phone',p.phone_number],['County',p.county],['Gender',p.gender==='M'?'Male':p.gender==='F'?'Female':p.gender],['DOB',p.date_of_birth],['KCSE',p.kcse_mean_grade||'—'],['ID',p.national_id||'—']].map(([k,v])=>(
                    <div key={k} style={{ padding:'8px 10px', background:'rgba(255,255,255,0.03)', borderRadius:6 }}>
                      <div style={{ fontSize:'0.58rem', color:'#4a6080' }}>{k}</div>
                      <div style={{ fontSize:'0.78rem', color:'#e2e8f0', fontWeight:600, marginTop:2 }}>{v}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ borderTop:'1px solid #111e30', paddingTop:14, marginBottom:16 }}>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>DOCUMENTS</div>
                <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                  {REQUIRED_DOCS.map(d=>(
                    <div key={d.field} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'6px 10px', borderRadius:6, background:'rgba(255,255,255,0.02)' }}>
                      <span style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{d.label}{d.required?' *':''}</span>
                      {docs[d.field]?<span style={S.tag('#00d4aa')}>✓ {docs[d.field].name.slice(0,20)}</span>:<span style={S.tag(d.required?'#ef4444':'#4a6080')}>{d.required?'✗ Missing':'— Not uploaded'}</span>}
                    </div>
                  ))}
                </div>
              </div>
              <div style={{ borderTop:'1px solid #111e30', paddingTop:14 }}>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, letterSpacing:'0.1em', marginBottom:8 }}>COURSE SELECTED</div>
                {selectedProg ? (
                  <div style={{ padding:'12px 14px', background:'rgba(59,130,246,0.08)', border:'1px solid rgba(59,130,246,0.25)', borderRadius:8 }}>
                    <div style={{ fontSize:'0.88rem', fontWeight:700, color:'#fff' }}>{selectedProg.name}</div>
                    <div style={{ fontSize:'0.7rem', color:'#4a6080', marginTop:3 }}>{selectedProg.code} · {p.intake_month} {p.intake_year}</div>
                  </div>
                ) : <div style={{ color:'#ef4444', fontSize:'0.75rem' }}>⚠ No programme selected</div>}
              </div>
            </div>
            <div style={{ ...S.card, background:'rgba(0,212,170,0.04)', border:'1px solid rgba(0,212,170,0.2)' }}>
              <div style={{ fontSize:'0.72rem', color:'#00d4aa', fontWeight:700, marginBottom:8 }}>📋 DECLARATION</div>
              <div style={{ fontSize:'0.73rem', color:'#94a3b8', lineHeight:1.7 }}>I declare that all information provided is true and correct. I understand that providing false information may result in rejection or cancellation of my registration. I agree to abide by the rules and regulations of RVTTI.</div>
            </div>
          </div>
        )}

        <div style={{ display:'flex', justifyContent:'space-between', marginTop:8 }}>
          <div>
            {step>0 ? <button onClick={back} style={S.btn('#4a6080')}>← Back</button> : <button onClick={()=>navigate('/login')} style={S.btn('#4a6080')}>← Login</button>}
          </div>
          <div>
            {step<3 && <button onClick={next} style={S.btnFill('#3b82f6')}>Continue →</button>}
            {step===3 && <button onClick={submit} disabled={loading} style={{ ...S.btnFill('#00d4aa'), opacity:loading?0.7:1 }}>{loading?'Submitting...':'✓ Submit Application'}</button>}
          </div>
        </div>
        <div style={{ textAlign:'center', marginTop:20, fontSize:'0.68rem', color:'#2d4a6e' }}>
          Already registered? <span onClick={()=>navigate('/login')} style={{ color:'#3b82f6', cursor:'pointer' }}>Login here</span>
        </div>
      </div>
    </div>
  );
}
