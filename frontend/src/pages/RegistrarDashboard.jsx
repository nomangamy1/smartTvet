import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:   { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" },
  kpi:     (c) => ({ fontSize:'2rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif", lineHeight:1 }),
  label:   { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:     (c) => ({ padding:'9px 20px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.78rem', fontWeight:600 }),
  btnFill: (c) => ({ padding:'10px 24px', borderRadius:8, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.8rem', fontWeight:700 }),
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c }),
  navCard: (c) => ({ background:`${c}08`, border:`1px solid ${c}25`, borderRadius:12, padding:'18px', cursor:'pointer', display:'flex', flexDirection:'column', gap:8 }),
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
  ok:      { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  empty:   { textAlign:'center', padding:'40px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  grid2:   { display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 },
};

const STATUS_COLOR = { ACTIVE:'#00d4aa', PENDING:'#f59e0b', GRADUATED:'#a78bfa', SUSPENDED:'#ef4444', DEFERRED:'#4a6080' };
const INTAKES  = [['JAN','January'],['MAR','March'],['JUL','July'],['SEP','September']];
const COUNTIES = ['Uasin Gishu','Nairobi','Mombasa','Kisumu','Nakuru','Eldoret','Nyeri','Machakos','Kakamega','Kisii','Meru','Other'];

export default function RegistrarDashboard() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [tab, setTab]     = useState('overview');
  const [stats, setStats] = useState(null);

  const navItems = [
    { icon:'⬡', label:'Dashboard',    path:'/dashboard/registrar' },
    { icon:'📋', label:'Applications', path:'/dashboard/registrar/applications' },
    { icon:'📝', label:'Assessment',   path:'/dashboard/registrar/assessment' },
    { icon:'💰', label:'Finance',      path:'/dashboard/registrar/finance' },
    { icon:'🏆', label:'Alumni',       path:'/dashboard/registrar/alumni' },
  ];

  const FEATURES = [
    { label:'Review Applications', path:'/dashboard/registrar/applications', icon:'📋', color:'#f59e0b', desc:'Approve/reject pending registrations' },
    { label:'CDACC Results Entry',  path:'/dashboard/registrar/assessment',   icon:'📝', color:'#a78bfa', desc:'Enter results, issue certificates' },
    { label:'Fee Records',          path:'/dashboard/registrar/finance',       icon:'💰', color:'#00d4aa', desc:'View ledgers and payments' },
    { label:'Alumni Records',       path:'/dashboard/registrar/alumni',        icon:'🏆', color:'#f59e0b', desc:'Graduate tracking and outcomes' },
  ];

  const loadStats = () => { api.get('/students/stats/').then(r=>setStats(r.data)).catch(()=>{}); };
  useEffect(()=>{ loadStats(); },[]);

  const tabs = [
    { id:'overview',      label:'🏠 Overview' },
    { id:'quick-add',     label:'➕ Quick Add Student' },
    { id:'bulk-activate', label:'✅ Bulk Activate' },
  ];

  return (
    <DashboardLayout navItems={navItems} title={`Welcome, ${user?.first_name||'Registrar'} 👋`} subtitle="Registrar Office — Student Records & CDACC Results">
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:24, overflowX:'auto' }}>
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{ padding:'10px 20px', background:'none', border:'none', cursor:'pointer', fontSize:'0.82rem', whiteSpace:'nowrap', borderBottom:tab===t.id?'2px solid #3b82f6':'2px solid transparent', color:tab===t.id?'#fff':'#4a6080' }}>{t.label}</button>
        ))}
      </div>

      {tab==='overview' && (
        <>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))', gap:12, marginBottom:24 }}>
            {[['Total',stats?.total,'#3b82f6'],['Active',stats?.active,'#00d4aa'],['Pending',stats?.pending,'#f59e0b'],['Graduated',stats?.graduated,'#a78bfa'],['Deferred',stats?.deferred,'#4a6080']].map(([k,v,c])=>(
              <div key={k} style={{ ...S.card, textAlign:'center', borderTop:`2px solid ${c}`, cursor:k==='Pending'?'pointer':undefined }} onClick={k==='Pending'?()=>navigate('/dashboard/registrar/applications'):undefined}>
                <div style={S.kpi(c)}>{v!=null?v:'...'}</div>
                <div style={{ fontSize:'0.6rem', color:'#4a6080', marginTop:6 }}>{k==='Pending'?'Pending Review':k==='Total'?'Total Students':k}</div>
              </div>
            ))}
          </div>
          <div style={{ ...S.card, marginBottom:20, background:'rgba(163,92,246,0.05)', border:'1px solid rgba(163,92,246,0.2)' }}>
            <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#a78bfa', marginBottom:10 }}>📋 YOUR RESPONSIBILITIES</div>
            {['✏️  Enter CDACC results from paper/PDF result slips','🎓  Issue digital certificates to completed students','👤  Review and activate new student applications','➕  Quick-add existing students directly as ACTIVE','✅  Bulk activate multiple pending applications at once'].map((item,i)=>(
              <div key={i} style={{ fontSize:'0.75rem', color:'#94a3b8', padding:'6px 0', borderBottom:'1px solid #0a1220' }}>{item}</div>
            ))}
          </div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:12 }}>Quick Access</div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', gap:12 }}>
            {FEATURES.map(f=>(
              <div key={f.path} onClick={()=>navigate(f.path)} style={S.navCard(f.color)}>
                <div style={{ fontSize:'1.5rem' }}>{f.icon}</div>
                <div style={{ fontSize:'0.8rem', fontWeight:700, color:'#fff' }}>{f.label}</div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab==='quick-add'     && <QuickAddForm onSuccess={loadStats} />}
      {tab==='bulk-activate' && <BulkActivatePanel onSuccess={loadStats} />}
    </DashboardLayout>
  );
}

function QuickAddForm({ onSuccess }) {
  const [programmes, setProgs] = useState([]);
  const [form, setForm] = useState({ first_name:'', last_name:'', email:'', phone_number:'', programme_id:'', intake_month:'SEP', intake_year:new Date().getFullYear(), admission_number:'', date_of_birth:'', gender:'', county:'Uasin Gishu', national_id:'', kcse_mean_grade:'', kcse_year:'', academic_year:'', password:'' });
  const [loading, setLoading] = useState(false);
  const [msg, setMsg]         = useState('');
  const [error, setError]     = useState('');
  const [addedList, setAddedList] = useState([]);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(()=>{ api.get('/programmes/').then(r=>setProgs(r.data)).catch(()=>{}); },[]);

  const submit = async () => {
    setError(''); setMsg('');
    if (!form.first_name||!form.last_name) return setError('First and last name required.');
    if (!form.email) return setError('Email required.');
    if (!form.programme_id) return setError('Select a programme.');
    if (!form.intake_month||!form.intake_year) return setError('Intake month and year required.');
    setLoading(true);
    try {
      const r = await api.post('/students/quick-add/', form);
      setMsg(`✅ ${r.data.message}${r.data.default_password?' Default password: '+r.data.default_password:''}`);
      setAddedList(prev=>[{ name:`${form.first_name} ${form.last_name}`, admission_number:r.data.admission_number, programme:r.data.programme, email:form.email },...prev]);
      setForm(f=>({...f, first_name:'', last_name:'', email:'', phone_number:'', admission_number:'', date_of_birth:'', gender:'', national_id:'', kcse_mean_grade:'', kcse_year:'', password:''}));
      onSuccess();
    } catch(e) { setError(e.response?.data?.error||'Failed to add student.'); }
    setLoading(false);
  };

  return (
    <div>
      <div style={{ ...S.card, background:'rgba(59,130,246,0.05)', border:'1px solid rgba(59,130,246,0.2)', marginBottom:20, padding:'14px 18px' }}>
        <div style={{ fontSize:'0.75rem', color:'#3b82f6', fontWeight:700, marginBottom:4 }}>➕ QUICK ADD — For Existing Students</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.6 }}>Add students already enrolled at RVTTI before this system. They will be <strong style={{ color:'#00d4aa' }}>ACTIVE immediately</strong> — no document upload needed. Default password: <strong style={{ color:'#f59e0b' }}>SmartTVET@2024</strong></div>
      </div>
      {error && <div style={S.err}>{error}</div>}
      {msg   && <div style={S.ok}>{msg}</div>}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
        <div style={S.card}>
          <div style={S.title}>Student Details</div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:14, marginTop:4 }}>Fields marked * are required</div>
          <div style={S.grid2}>
            <div><label style={S.label}>First Name *</label><input value={form.first_name} onChange={e=>set('first_name',e.target.value)} style={S.inp} placeholder='Grace' /></div>
            <div><label style={S.label}>Last Name *</label><input value={form.last_name} onChange={e=>set('last_name',e.target.value)} style={S.inp} placeholder='Wanjiku' /></div>
          </div>
          <div style={{ marginBottom:12 }}><label style={S.label}>Email *</label><input type='email' value={form.email} onChange={e=>set('email',e.target.value)} style={S.inp} placeholder='student@email.com' /></div>
          <div style={{ marginBottom:12 }}><label style={S.label}>Phone</label><input value={form.phone_number} onChange={e=>set('phone_number',e.target.value)} style={S.inp} placeholder='07XX XXX XXX' /></div>
          <div style={{ marginBottom:12 }}><label style={S.label}>Programme *</label>
            <select value={form.programme_id} onChange={e=>set('programme_id',e.target.value)} style={S.sel}>
              <option value=''>Select programme...</option>
              {programmes.map(p=><option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </select>
          </div>
          <div style={S.grid2}>
            <div><label style={S.label}>Intake Month *</label>
              <select value={form.intake_month} onChange={e=>set('intake_month',e.target.value)} style={S.sel}>
                {INTAKES.map(([v,l])=><option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div><label style={S.label}>Intake Year *</label><input type='number' value={form.intake_year} onChange={e=>set('intake_year',e.target.value)} style={S.inp} /></div>
          </div>
          <div style={{ borderTop:'1px solid #111e30', paddingTop:14, marginTop:4 }}>
            <div style={{ fontSize:'0.68rem', color:'#4a6080', fontWeight:700, marginBottom:10 }}>OPTIONAL</div>
            <div style={{ marginBottom:12 }}><label style={S.label}>Existing Admission Number</label><input value={form.admission_number} onChange={e=>set('admission_number',e.target.value)} style={S.inp} placeholder='e.g. TVET/2023/0042 (auto-generated if blank)' /></div>
            <div style={S.grid2}>
              <div><label style={S.label}>Gender</label>
                <select value={form.gender} onChange={e=>set('gender',e.target.value)} style={S.sel}>
                  <option value=''>Select...</option><option value='M'>Male</option><option value='F'>Female</option><option value='O'>Other</option><option value='N'>Prefer not to say</option>
                </select>
              </div>
              <div><label style={S.label}>County</label>
                <select value={form.county} onChange={e=>set('county',e.target.value)} style={S.sel}>
                  {COUNTIES.map(c=><option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div style={S.grid2}>
              <div><label style={S.label}>KCSE Grade</label>
                <select value={form.kcse_mean_grade} onChange={e=>set('kcse_mean_grade',e.target.value)} style={S.sel}>
                  <option value=''>Select...</option>{['A','A-','B+','B','B-','C+','C','C-','D+','D','D-','E'].map(g=><option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div><label style={S.label}>National ID</label><input value={form.national_id} onChange={e=>set('national_id',e.target.value)} style={S.inp} placeholder='ID number' /></div>
            </div>
            <div style={{ marginBottom:12 }}><label style={S.label}>Academic Year</label><input value={form.academic_year} onChange={e=>set('academic_year',e.target.value)} style={S.inp} placeholder='e.g. 2023/2024' /></div>
            <div style={{ marginBottom:12 }}><label style={S.label}>Custom Password (blank = SmartTVET@2024)</label><input type='password' value={form.password} onChange={e=>set('password',e.target.value)} style={S.inp} placeholder='Leave blank for default' /></div>
          </div>
          <button onClick={submit} disabled={loading} style={{ ...S.btnFill('#00d4aa'), width:'100%', marginTop:8 }}>{loading?'Adding Student...':'✓ Add as Active Student'}</button>
        </div>
        <div style={S.card}>
          <div style={S.title}>Added This Session ({addedList.length})</div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:14, marginTop:4 }}>Students added appear here. You can continue adding more.</div>
          {addedList.length===0 ? <div style={S.empty}>No students added yet.<br/>Fill the form and click Add.</div> : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {addedList.map((s,i)=>(
                <div key={i} style={{ padding:'10px 14px', borderRadius:8, background:'rgba(0,212,170,0.05)', border:'1px solid rgba(0,212,170,0.2)' }}>
                  <div style={{ fontSize:'0.82rem', fontWeight:700, color:'#fff' }}>{s.name}</div>
                  <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:2 }}>{s.admission_number} · {s.programme}</div>
                  <div style={{ fontSize:'0.62rem', color:'#2d4a6e', marginTop:2 }}>{s.email}</div>
                  <span style={{ ...S.tag('#00d4aa'), marginTop:6, display:'inline-block' }}>✓ Active</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BulkActivatePanel({ onSuccess }) {
  const [students, setStudents]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [selected, setSelected]     = useState(new Set());
  const [activating, setActivating] = useState(false);
  const [msg, setMsg]               = useState('');
  const [filter, setFilter]         = useState('');

  const load = () => {
    setLoading(true);
    api.get('/students/applications/?status=PENDING').then(r=>setStudents(r.data.students||[])).catch(()=>setStudents([])).finally(()=>setLoading(false));
  };
  useEffect(()=>{ load(); },[]);

  const toggle = (id) => setSelected(prev=>{ const n=new Set(prev); n.has(id)?n.delete(id):n.add(id); return n; });
  const filtered = filter ? students.filter(s=>s.full_name.toLowerCase().includes(filter.toLowerCase())||s.programme?.toLowerCase().includes(filter.toLowerCase())||s.email?.toLowerCase().includes(filter.toLowerCase())) : students;
  const toggleAll = () => setSelected(selected.size===filtered.length ? new Set() : new Set(filtered.map(s=>s.id)));

  const bulkActivate = async () => {
    if (selected.size===0) return;
    setActivating(true); setMsg('');
    try {
      const r = await api.post('/students/bulk-activate/', { student_ids: Array.from(selected) });
      setMsg(`✅ ${r.data.message}`);
      setSelected(new Set()); load(); onSuccess();
    } catch(e) { setMsg(`❌ ${e.response?.data?.error||'Activation failed.'}`); }
    setActivating(false);
  };

  return (
    <div>
      <div style={{ ...S.card, background:'rgba(0,212,170,0.05)', border:'1px solid rgba(0,212,170,0.2)', marginBottom:20, padding:'14px 18px' }}>
        <div style={{ fontSize:'0.75rem', color:'#00d4aa', fontWeight:700, marginBottom:4 }}>✅ BULK ACTIVATE — Multiple Students at Once</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.6 }}>Select all students you have reviewed and are happy to approve. Click Activate Selected to approve them all at once.</div>
      </div>
      {msg && <div style={{ padding:12, borderRadius:8, marginBottom:16, background:msg.startsWith('✅')?'rgba(0,212,170,0.08)':'rgba(239,68,68,0.08)', color:msg.startsWith('✅')?'#00d4aa':'#f87171', fontSize:'0.8rem' }}>{msg}</div>}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, flexWrap:'wrap', gap:10 }}>
        <div style={{ display:'flex', gap:10, alignItems:'center', flex:1 }}>
          <input value={filter} onChange={e=>setFilter(e.target.value)} style={{ ...S.inp, maxWidth:260 }} placeholder='Filter by name, programme, email...' />
          <span style={{ fontSize:'0.72rem', color:'#4a6080', whiteSpace:'nowrap' }}>{filtered.length} pending · {selected.size} selected</span>
        </div>
        <div style={{ display:'flex', gap:10 }}>
          <button onClick={toggleAll} style={S.btn('#4a6080')}>{selected.size===filtered.length&&filtered.length>0?'Deselect All':'Select All'}</button>
          <button onClick={bulkActivate} disabled={activating||selected.size===0} style={{ ...S.btnFill('#00d4aa'), opacity:selected.size===0?0.5:1 }}>{activating?'Activating...':`✓ Activate Selected (${selected.size})`}</button>
        </div>
      </div>
      {loading ? <div style={S.empty}>Loading pending applications...</div> : filtered.length===0 ? (
        <div style={S.empty}>{students.length===0?'🎉 No pending applications.':'No students match your filter.'}</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {filtered.map(s=>{
            const isSel = selected.has(s.id);
            return (
              <div key={s.id} onClick={()=>toggle(s.id)} style={{ ...S.card, cursor:'pointer', borderLeft:`3px solid ${isSel?'#00d4aa':'#f59e0b'}`, background:isSel?'rgba(0,212,170,0.04)':'#080e1c', padding:'12px 20px', transition:'background 0.15s' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', gap:10, flexWrap:'wrap' }}>
                  <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                    <div style={{ width:20, height:20, borderRadius:4, flexShrink:0, border:`2px solid ${isSel?'#00d4aa':'#1e2d40'}`, background:isSel?'#00d4aa':'transparent', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.7rem', color:'#fff' }}>{isSel?'✓':''}</div>
                    <div>
                      <div style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{s.full_name}</div>
                      <div style={{ fontSize:'0.7rem', color:'#4a6080', marginTop:2 }}>{s.programme||'No programme'} · {s.intake_month} {s.intake_year}</div>
                      <div style={{ fontSize:'0.62rem', color:'#2d4a6e', marginTop:1 }}>{s.email}</div>
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                    {s.doc_count!=null && <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{s.doc_count} docs</span>}
                    {s.docs_complete===true ? <span style={S.tag('#00d4aa')}>✓ Docs OK</span> : <span style={S.tag('#f59e0b')}>⚠ Incomplete</span>}
                    <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{new Date(s.created_at).toLocaleDateString('en-KE',{day:'numeric',month:'short'})}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {filtered.length>0 && (
        <div style={{ marginTop:16, textAlign:'right' }}>
          <button onClick={bulkActivate} disabled={activating||selected.size===0} style={{ ...S.btnFill('#00d4aa'), opacity:selected.size===0?0.5:1 }}>{activating?'Activating...':`✓ Activate ${selected.size} Student${selected.size!==1?'s':''}`}</button>
        </div>
      )}
    </div>
  );
}
