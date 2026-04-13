/**
 * DepartmentsPage.jsx
 * Principal manages all departments — create, assign HOD, assign trainers, link programmes.
 */
import { useState, useEffect, useContext } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:   { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" },
  label:   { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:     (c='#3b82f6') => ({ padding:'8px 18px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.75rem', fontWeight:600 }),
  btnFill: (c) => ({ padding:'9px 20px', borderRadius:8, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.78rem', fontWeight:700 }),
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c, display:'inline-block' }),
  ok:      { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
  empty:   { textAlign:'center', padding:'40px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  grid2:   { display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 },
};

const DEPT_COLORS = ['#3b82f6','#00d4aa','#f59e0b','#a78bfa','#f472b6','#34d399'];

export default function DepartmentsPage() {
  const navItems = [
    { icon:'⬡', label:'Dashboard',   path:'/dashboard/principal' },
    { icon:'🏫', label:'Departments', path:'/dashboard/principal/departments' },
    { icon:'📊', label:'Analytics',  path:'/dashboard/principal/analytics' },
    { icon:'👥', label:'Alumni',     path:'/dashboard/principal/alumni' },
  ];
  return (
    <DashboardLayout navItems={navItems} title="Department Management" subtitle="Create departments · Assign HODs and Trainers · Link Programmes">
      <DeptManager />
    </DashboardLayout>
  );
}

function DeptManager() {
  const [depts, setDepts]       = useState([]);
  const [selected, setSelected] = useState(null);
  const [showCreate, setCreate] = useState(false);
  const [loading, setLoading]   = useState(true);
  const [msg, setMsg]           = useState('');

  const load = () => {
    api.get('/programmes/departments/').then(r => setDepts(r.data.results || r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const openDept = (dept) => { setSelected(dept); setCreate(false); setMsg(''); };

  return (
    <div style={{ display:'grid', gridTemplateColumns:'280px 1fr', gap:16, alignItems:'start' }}>
      {/* Sidebar */}
      <div style={S.card}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
          <div style={S.title}>Departments ({depts.length})</div>
          <button onClick={() => { setCreate(true); setSelected(null); }} style={S.btnFill('#3b82f6')}>+ New</button>
        </div>
        {loading ? <div style={{ fontSize:'0.75rem', color:'#4a6080' }}>Loading...</div> : (
          <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
            {depts.map((d, i) => (
              <div key={d.id} onClick={() => openDept(d)}
                style={{ padding:'12px 14px', borderRadius:8, cursor:'pointer', borderLeft:`3px solid ${DEPT_COLORS[i%6]}`, background: selected?.id===d.id?'rgba(59,130,246,0.08)':'rgba(255,255,255,0.02)', border: selected?.id===d.id?`1px solid rgba(59,130,246,0.3)`:undefined }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div>
                    <div style={{ fontSize:'0.75rem', fontWeight:700, color:'#fff' }}>{d.code}</div>
                    <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:2, lineHeight:1.3 }}>{d.name}</div>
                  </div>
                  <div style={{ textAlign:'right' }}>
                    <div style={{ fontSize:'0.65rem', color:'#00d4aa' }}>{d.student_count} students</div>
                    <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>{d.trainer_count} trainers</div>
                  </div>
                </div>
              </div>
            ))}
            {depts.length === 0 && <div style={{ fontSize:'0.75rem', color:'#2d4a6e' }}>No departments yet. Create one.</div>}
          </div>
        )}
      </div>

      {/* Main panel */}
      <div>
        {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

        {showCreate && (
          <CreateDeptForm
            onSuccess={() => { setCreate(false); load(); setMsg('✅ Department created.'); }}
            onError={e => setMsg(`❌ ${e}`)}
          />
        )}

        {selected && !showCreate && (
          <DeptDetail
            dept={selected}
            onRefresh={() => { api.get(`/programmes/departments/${selected.id}/`).then(r => setSelected(r.data)); load(); }}
            onMsg={setMsg}
          />
        )}

        {!selected && !showCreate && (
          <div style={{ ...S.card, textAlign:'center', padding:60 }}>
            <div style={{ fontSize:'2rem', marginBottom:12 }}>🏫</div>
            <div style={{ fontSize:'0.85rem', color:'#4a6080' }}>Select a department to manage it</div>
            <div style={{ fontSize:'0.72rem', color:'#2d4a6e', marginTop:6 }}>or create a new one</div>
          </div>
        )}
      </div>
    </div>
  );
}

function CreateDeptForm({ onSuccess, onError }) {
  const [form, setForm]   = useState({ name:'', code:'', description:'' });
  const [progs, setProgs] = useState([]);
  const [selProgs, setSelProgs] = useState([]);
  const [saving, setSaving] = useState(false);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(() => { api.get('/programmes/').then(r => setProgs(r.data.results || r.data)).catch(()=>{}); }, []);

  const toggleProg = (id) => setSelProgs(p => p.includes(id) ? p.filter(x=>x!==id) : [...p,id]);

  const submit = async () => {
    if (!form.name || !form.code) return onError('Name and code are required.');
    setSaving(true);
    try {
      await api.post('/programmes/departments/', { ...form, programme_ids: selProgs });
      onSuccess();
    } catch(e) { onError(e.response?.data?.error || 'Failed.'); }
    setSaving(false);
  };

  return (
    <div style={{ ...S.card, marginBottom:16, border:'1px solid rgba(59,130,246,0.25)' }}>
      <div style={{ ...S.title, marginBottom:16 }}>Create New Department</div>
      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        <div style={S.grid2}>
          <div>
            <label style={S.label}>Department Name *</label>
            <input value={form.name} onChange={e=>set('name',e.target.value)} style={S.inp} placeholder='e.g. Electrical & Electronics Engineering' />
          </div>
          <div>
            <label style={S.label}>Code *</label>
            <input value={form.code} onChange={e=>set('code',e.target.value.toUpperCase())} style={S.inp} placeholder='e.g. EEE' maxLength={10} />
          </div>
        </div>
        <div>
          <label style={S.label}>Description</label>
          <input value={form.description} onChange={e=>set('description',e.target.value)} style={S.inp} placeholder='Brief description...' />
        </div>
        <div>
          <label style={S.label}>Link Programmes</label>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8, marginTop:4 }}>
            {(Array.isArray(progs) ? progs : progs?.results || []).map(p => (
              <div key={p.id} onClick={() => toggleProg(p.id)}
                style={{ padding:'5px 12px', borderRadius:6, cursor:'pointer', border:`1px solid ${selProgs.includes(p.id)?'#3b82f6':'#1e2d40'}`, background: selProgs.includes(p.id)?'rgba(59,130,246,0.12)':'transparent', fontSize:'0.72rem', color: selProgs.includes(p.id)?'#fff':'#4a6080' }}>
                {selProgs.includes(p.id) && '✓ '}{p.code}
              </div>
            ))}
          </div>
        </div>
      </div>
      <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#00d4aa'), marginTop:14 }}>
        {saving ? 'Creating...' : '✓ Create Department'}
      </button>
    </div>
  );
}

function DeptDetail({ dept: d, onRefresh, onMsg }) {
  const [unassigned, setUnassigned] = useState({ hods:[], trainers:[] });
  const [allProgs, setAllProgs]     = useState([]);
  const [tab, setTab]               = useState('overview');

  useEffect(() => {
    api.get('/programmes/departments/unassigned/?role=HOD').then(r => setUnassigned(u=>({...u, hods:r.data}))).catch(()=>{});
    api.get('/programmes/departments/unassigned/?role=TRAINER').then(r => setUnassigned(u=>({...u, trainers:r.data}))).catch(()=>{});
    api.get('/programmes/').then(r => setAllProgs(r.data)).catch(()=>{});
  }, [d.id]);

  const assignHOD = async (hodId) => {
    try {
      const r = await api.post(`/programmes/departments/${d.id}/assign-hod/`, { hod_id: hodId });
      onMsg(`✅ ${r.data.message}`); onRefresh();
    } catch(e) { onMsg(`❌ ${e.response?.data?.error||'Failed.'}`); }
  };

  const assignTrainer = async (trainerId) => {
    try {
      const r = await api.post(`/programmes/departments/${d.id}/assign-trainer/`, { trainer_id: trainerId });
      onMsg(`✅ ${r.data.message}`); onRefresh();
    } catch(e) { onMsg(`❌ ${e.response?.data?.error||'Failed.'}`); }
  };

  const removeTrainer = async (trainerId) => {
    try {
      const r = await api.post(`/programmes/departments/${d.id}/remove-trainer/`, { trainer_id: trainerId });
      onMsg(`✅ ${r.data.message}`); onRefresh();
    } catch(e) { onMsg(`❌ ${e.response?.data?.error||'Failed.'}`); }
  };

  const toggleProg = async (progId, has) => {
    try {
      await api.post(`/programmes/departments/${d.id}/add-programme/`, { programme_id: progId, remove: has });
      onRefresh();
    } catch(e) { onMsg(`❌ ${e.response?.data?.error||'Failed.'}`); }
  };

  const tabs = [
    { id:'overview',   label:'📋 Overview' },
    { id:'hod',        label:'👤 HOD' },
    { id:'trainers',   label:'👥 Trainers' },
    { id:'programmes', label:'📚 Programmes' },
  ];

  return (
    <div>
      {/* Header */}
      <div style={{ ...S.card, borderTop:`3px solid #3b82f6`, marginBottom:16 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div>
            <div style={{ fontSize:'1.1rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif" }}>{d.name}</div>
            <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:3 }}>Code: {d.code}</div>
          </div>
          <div style={{ display:'flex', gap:12, textAlign:'center' }}>
            {[['Students',d.student_count,'#3b82f6'],['Trainers',d.trainer_count,'#00d4aa'],['Programmes',d.programmes?.length,'#a78bfa']].map(([k,v,c])=>(
              <div key={k}>
                <div style={{ fontSize:'1.4rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif" }}>{v||0}</div>
                <div style={{ fontSize:'0.58rem', color:'#4a6080' }}>{k}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:16 }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'9px 18px', background:'none', border:'none', cursor:'pointer', fontSize:'0.78rem', whiteSpace:'nowrap', borderBottom: tab===t.id?'2px solid #3b82f6':'2px solid transparent', color: tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab==='overview' && (
        <div style={S.card}>
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:6 }}>HOD</div>
              {d.hod ? (
                <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                  <div style={{ width:32, height:32, borderRadius:'50%', background:'rgba(245,158,11,0.15)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.8rem' }}>👤</div>
                  <div>
                    <div style={{ fontSize:'0.82rem', fontWeight:600, color:'#fff' }}>{d.hod.name}</div>
                    <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{d.hod.email}</div>
                  </div>
                  <span style={S.tag('#f59e0b')}>HOD</span>
                </div>
              ) : <span style={S.tag('#ef4444')}>No HOD assigned</span>}
            </div>
            <div>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:6 }}>PROGRAMMES</div>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                {d.programmes?.length === 0 ? <span style={{ fontSize:'0.72rem', color:'#2d4a6e' }}>No programmes linked</span> :
                  d.programmes?.map(p => <span key={p.id} style={S.tag('#3b82f6')}>{p.code}</span>)}
              </div>
            </div>
            <div>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:6 }}>TRAINERS ({d.trainers?.length})</div>
              <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
                {d.trainers?.length === 0 ? <span style={{ fontSize:'0.72rem', color:'#2d4a6e' }}>No trainers assigned</span> :
                  d.trainers?.map(t => <span key={t.id} style={S.tag('#00d4aa')}>{t.name}</span>)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HOD assignment */}
      {tab==='hod' && (
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom:14 }}>Assign Head of Department</div>
          {d.hod && (
            <div style={{ padding:'12px 14px', borderRadius:8, background:'rgba(245,158,11,0.06)', border:'1px solid rgba(245,158,11,0.25)', marginBottom:14 }}>
              <div style={{ fontSize:'0.65rem', color:'#f59e0b', fontWeight:700, marginBottom:4 }}>CURRENT HOD</div>
              <div style={{ fontSize:'0.82rem', color:'#fff', fontWeight:600 }}>{d.hod.name}</div>
              <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{d.hod.email}</div>
            </div>
          )}
          {unassigned.hods.length === 0 ? (
            <div style={{ fontSize:'0.75rem', color:'#4a6080' }}>
              No unassigned HOD-role users found. Go to Django admin to create a user with HOD role first.
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:4 }}>SELECT HOD FROM UNASSIGNED USERS</div>
              {unassigned.hods.map(u => (
                <div key={u.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', borderRadius:8, background:'rgba(255,255,255,0.02)', border:'1px solid #111e30' }}>
                  <div>
                    <div style={{ fontSize:'0.8rem', fontWeight:600, color:'#fff' }}>{u.name}</div>
                    <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{u.email}</div>
                  </div>
                  <button onClick={() => assignHOD(u.id)} style={S.btnFill('#f59e0b')}>Assign as HOD</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Trainers */}
      {tab==='trainers' && (
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom:14 }}>Manage Trainers</div>

          {/* Current trainers */}
          {d.trainers?.length > 0 && (
            <div style={{ marginBottom:16 }}>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:8 }}>CURRENT TRAINERS</div>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {d.trainers.map(t => (
                  <div key={t.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', borderRadius:8, background:'rgba(0,212,170,0.04)', border:'1px solid rgba(0,212,170,0.2)' }}>
                    <div>
                      <div style={{ fontSize:'0.8rem', fontWeight:600, color:'#fff' }}>{t.name}</div>
                      <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{t.email}</div>
                    </div>
                    <button onClick={() => removeTrainer(t.id)} style={S.btn('#ef4444')}>Remove</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add trainers */}
          {unassigned.trainers.length === 0 ? (
            <div style={{ fontSize:'0.75rem', color:'#4a6080' }}>No unassigned trainers available.</div>
          ) : (
            <div>
              <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:8 }}>ADD FROM UNASSIGNED TRAINERS</div>
              <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                {unassigned.trainers.map(t => (
                  <div key={t.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', borderRadius:8, background:'rgba(255,255,255,0.02)', border:'1px solid #111e30' }}>
                    <div>
                      <div style={{ fontSize:'0.8rem', fontWeight:600, color:'#fff' }}>{t.name}</div>
                      <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{t.email}</div>
                    </div>
                    <button onClick={() => assignTrainer(t.id)} style={S.btnFill('#00d4aa')}>Add to Dept</button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Programmes */}
      {tab==='programmes' && (
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom:14 }}>Link Programmes</div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {allProgs.map(p => {
              const has = d.programmes?.some(dp => dp.id === p.id);
              return (
                <div key={p.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', borderRadius:8, background: has?'rgba(59,130,246,0.06)':'rgba(255,255,255,0.02)', border:`1px solid ${has?'rgba(59,130,246,0.3)':'#111e30'}` }}>
                  <div>
                    <div style={{ fontSize:'0.8rem', fontWeight:600, color:'#fff' }}>{p.code}</div>
                    <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{p.name}</div>
                  </div>
                  <button onClick={() => toggleProg(p.id, has)} style={S.btn(has?'#ef4444':'#3b82f6')}>
                    {has ? 'Remove' : 'Add'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
