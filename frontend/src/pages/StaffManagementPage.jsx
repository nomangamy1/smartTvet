/**
 * StaffManagementPage.jsx
 * Principal manages all staff accounts:
 *   - View all staff
 *   - Add new staff (Deputy, Finance Officer, Trainers)
 *   - Deactivate / reactivate accounts
 *   - Reset passwords
 */
import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const S = {
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:   { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"system-ui, sans-serif" },
  label:   { fontSize:'0.62rem', color:'#a8c3d9', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:     (c='#3b82f6') => ({ padding:'8px 18px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.75rem', fontWeight:600 }),
  btnFill: (c) => ({ padding:'9px 22px', borderRadius:8, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.78rem', fontWeight:700 }),
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c, display:'inline-block' }),
  ok:      { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
  empty:   { textAlign:'center', padding:'40px 20px', color:'#a8c3d9', fontSize:'0.82rem' },
  grid2:   { display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 },
};

const ROLE_COLOR = {
  PRINCIPAL:'#f59e0b', DEPUTY_PRINCIPAL:'#f59e0b',
  HOD:'#3b82f6', TRAINER:'#00d4aa',
  REGISTRAR:'#a78bfa', FINANCE_OFFICER:'#f472b6',
  DEAN_OF_STUDENTS:'#fb7185',
};

const ADDABLE_ROLES = [
  { value:'DEPUTY_PRINCIPAL', label:'Deputy Principal' },
  { value:'FINANCE_OFFICER',  label:'Finance Officer' },
  { value:'DEAN_OF_STUDENTS', label:'Dean of Students' },
  { value:'HOD',              label:'Head of Department' },
  { value:'REGISTRAR',        label:'Registrar' },
];

export default function StaffManagementPage() {
  const location = useLocation();
  const [tab, setTab] = useState(location.state?.inviteHod ? 'add' : 'all');
  const { user } = useAuth();

  const navItems = [
    { icon:'⬡', label:'Dashboard',   path:'/dashboard/principal' },
    { icon:'👥', label:'Staff',       path:'/dashboard/principal/staff' },
    { icon:'🏫', label:'Departments', path:'/dashboard/principal/departments' },
    { icon:'📊', label:'Analytics',   path:'/dashboard/principal/analytics' },
  ];

  const tabs = [
    { id:'all',    label:'👥 All Staff' },
    { id:'add',    label:'➕ Add Staff Member' },
    { id:'system', label:'⚙️ System Info' },
    ...(user?.role === 'PRINCIPAL' ? [{ id:'handover', label:'Principal handover' }] : []),
  ];

  return (
    <DashboardLayout navItems={navItems} title="Staff Management" subtitle="Add staff · Manage access · Reset passwords">
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 20px', background:'none', border:'none', cursor:'pointer', fontSize:'0.82rem', whiteSpace:'nowrap', borderBottom:tab===t.id?'2px solid #3b82f6':'2px solid transparent', color:tab===t.id?'#fff':'#a8c3d9' }}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'all'    && <AllStaff />}
      {tab === 'add'    && <AddStaffForm initialDepartmentId={location.state?.inviteHod ? location.state.departmentId : null} />}
      {tab === 'system' && <SystemInfo />}
      {tab === 'handover' && <PrincipalHandover />}
    </DashboardLayout>
  );
}

function PrincipalHandover() {
  const [form, setForm] = useState({ email: '', first_name: '', last_name: '', previous_role: '' });
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const transfer = await api.get('/auth/principal-transfer/');
      setPending(transfer.data.pending);
      setError('');
    } catch (e) {
      setError(e.response?.data?.error || 'Could not load handover information.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const submit = async event => {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      const result = await api.post('/auth/principal-transfer/', {
        ...form, previous_role: form.previous_role || null,
      });
      setMessage(result.data.message);
      await load();
    } catch (e) {
      const data = e.response?.data;
      setError(data?.error || (data && Object.entries(data).map(([field, value]) => `${field}: ${value}`).join('; ')) || 'Could not start handover.');
    } finally {
      setSaving(false);
    }
  };
  const cancel = async () => {
    if (!window.confirm('Cancel the pending Principal handover?')) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const result = await api.delete('/auth/principal-transfer/');
      setMessage(result.data.message);
      await load();
    } catch (e) {
      const data = e.response?.data;
      setError(data?.error || (data && Object.values(data).join('; ')) || 'Could not cancel handover.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={S.empty}>Loading handover...</div>;
  return <section style={{ ...S.card, maxWidth: 560 }}>
    <h2 style={S.title}>Principal handover</h2>
    <p>Only the current Principal can initiate this here. The incoming Principal must accept the email invitation before the change takes effect.</p>
    <p>If an existing HOD becomes Principal, their department will need a new HOD. A former Principal who becomes an HOD or trainer needs a separate account and email address.</p>
    {message && <div role="status" style={S.ok}>{message}</div>}
    {error && <div role="alert" style={S.err}>{error}</div>}
    {pending ? <>
      <p>Pending invitation for {pending.incoming_name} ({pending.email}).</p>
      <button style={S.btn('#ef4444')} disabled={saving} onClick={cancel}>Cancel handover</button>
    </> : <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
      <label style={S.label}>Incoming Principal email<input type="email" required style={S.inp} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
      <p>For a new account, enter the person’s name. Existing staff can use their current email.</p>
      <label style={S.label}>First name<input style={S.inp} value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} /></label>
      <label style={S.label}>Last name<input style={S.inp} value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} /></label>
      <label style={S.label}>Previous Principal after handover<select style={S.sel} value={form.previous_role} onChange={e => setForm({ ...form, previous_role: e.target.value })}>
        <option value="">Deactivate account</option><option value="DEPUTY_PRINCIPAL">Deputy Principal</option><option value="REGISTRAR">Registrar</option><option value="FINANCE_OFFICER">Finance Officer</option>
      </select></label>
      {form.previous_role === 'DEPUTY_PRINCIPAL' && <p>Deputy Principals retain broad management access.</p>}
      <button type="submit" style={S.btnFill('#3b82f6')} disabled={saving}>Send handover invitation</button>
    </form>}
  </section>;
}

function AllStaff() {
  const [staff, setStaff]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [msg, setMsg]       = useState('');
  const [depts, setDepts]   = useState([]);

  const load = () => {
    api.get('/auth/staff/').then(r => setStaff(r.data)).catch(() => {}).finally(() => setLoading(false));
    api.get('/auth/departments/').then(r => setDepts(r.data)).catch(() => setMsg('❌ Could not load departments.'));
  };
  useEffect(() => { load(); }, []);

  const resetPassword = async (userId, name) => {
    if (!window.confirm(`Send a password reset link to ${name}?`)) return;
    try {
      const r = await api.post(`/auth/staff/${userId}/reset-password/`);
      setMsg(`✅ ${r.data.message}`);
    } catch(e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
  };

  const toggleActive = async (userId, isActive, name) => {
    if (!window.confirm(`${isActive ? 'Deactivate' : 'Reactivate'} ${name}'s account?`)) return;
    try {
      const r = await api.patch(`/auth/staff/${userId}/`, { is_active: !isActive });
      setMsg(`✅ ${r.data.message}`); load();
    } catch(e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
  };

  const filtered = staff.filter(s => {
    if (filter !== 'ALL' && s.role !== filter) return false;
    if (search && !s.full_name.toLowerCase().includes(search.toLowerCase()) && !s.email.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const roleGroups = ['PRINCIPAL','DEPUTY_PRINCIPAL','REGISTRAR','FINANCE_OFFICER','DEAN_OF_STUDENTS','HOD','TRAINER'];

  return (
    <div>
      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      {/* Stats row */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(130px,1fr))', gap:10, marginBottom:20 }}>
        {roleGroups.map(role => {
          const count = staff.filter(s => s.role === role).length;
          if (count === 0) return null;
          return (
            <div key={role} style={{ ...S.card, textAlign:'center', borderTop:`2px solid ${ROLE_COLOR[role]||'#a8c3d9'}`, padding:'12px 10px' }}>
              <div style={{ fontSize:'1.4rem', fontWeight:800, color:ROLE_COLOR[role]||'#a8c3d9', fontFamily:"system-ui, sans-serif" }}>{count}</div>
              <div style={{ fontSize:'0.58rem', color:'#a8c3d9', marginTop:4 }}>{role.replace('_',' ')}</div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:10, marginBottom:14, flexWrap:'wrap' }}>
        <input value={search} onChange={e=>setSearch(e.target.value)} style={{ ...S.inp, maxWidth:220 }} placeholder='Search name or email...' />
        {['ALL','PRINCIPAL','DEAN_OF_STUDENTS','HOD','TRAINER','REGISTRAR','FINANCE_OFFICER'].map(r => (
          <button key={r} onClick={() => setFilter(r)}
            style={{ ...S.btn(filter===r ? ROLE_COLOR[r]||'#3b82f6' : '#a8c3d9'), padding:'5px 12px', fontSize:'0.68rem' }}>
            {r === 'ALL' ? 'All' : r.replace('_',' ')}
          </button>
        ))}
      </div>

      {loading ? <div style={S.empty}>Loading staff...</div> : filtered.length === 0 ? (
        <div style={S.empty}>No staff found.</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {filtered.map(s => (
            <div key={s.id} style={{ ...S.card, borderLeft:`3px solid ${ROLE_COLOR[s.role]||'#a8c3d9'}`, padding:'12px 20px', opacity: s.is_active ? 1 : 0.5 }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:10 }}>
                <div>
                  <div style={{ fontSize:'0.88rem', fontWeight:700, color: s.is_active?'#fff':'#a8c3d9' }}>{s.full_name}</div>
                  <div style={{ fontSize:'0.7rem', color:'#a8c3d9', marginTop:2 }}>{s.email}</div>
                  <div style={{ fontSize:'0.65rem', color:'#a8c3d9', marginTop:2 }}>
                    {s.department_name && `${s.department_name} · `}
                    Joined {new Date(s.date_joined).toLocaleDateString('en-KE',{month:'short',year:'numeric'})}
                  </div>
                </div>
                <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
                  <span style={S.tag(ROLE_COLOR[s.role]||'#a8c3d9')}>{s.role.replace('_',' ')}</span>
                  {!s.is_active && <span style={S.tag('#ef4444')}>INACTIVE</span>}
                  {s.role !== 'TRAINER' && <button onClick={() => resetPassword(s.id, s.full_name)} style={S.btn('#f59e0b')}>↺ Reset Password</button>}
                  {!['PRINCIPAL', 'TRAINER'].includes(s.role) && (
                    <button onClick={() => toggleActive(s.id, s.is_active, s.full_name)} style={S.btn(s.is_active?'#ef4444':'#00d4aa')}>
                      {s.is_active ? 'Deactivate' : 'Reactivate'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddStaffForm({ initialDepartmentId }) {
  const [form, setForm]   = useState({ first_name:'', last_name:'', email:'', role:initialDepartmentId ? 'HOD' : 'DEPUTY_PRINCIPAL', department_id:initialDepartmentId ? String(initialDepartmentId) : '' });
  const [depts, setDepts] = useState([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg]     = useState('');
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(() => {
    api.get('/auth/departments/').then(r => setDepts(r.data)).catch(()=>setMsg('❌ Could not load departments.'));
  }, []);

  const needsDept = form.role === 'HOD';
  const selectedDepartment = depts.find(dept => String(dept.id) === String(form.department_id));

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.email || !form.role) {
      return setMsg('❌ All required fields must be filled.');
    }
    if (needsDept && !form.department_id) {
      return setMsg('❌ Please assign a department for HOD and Trainer roles.');
    }
    if (form.role === 'HOD' && selectedDepartment?.hod && !window.confirm(`This will immediately replace ${selectedDepartment.hod.name} as HOD when the invitation is sent. Continue?`)) {
      return;
    }
    setSaving(true); setMsg('');
    try {
      const { department_id, ...staff } = form;
      const r = await api.post('/auth/staff/', needsDept ? { ...staff, department_id } : staff);
      setMsg(`✅ ${r.data.message}`);
      setForm({ first_name:'', last_name:'', email:'', role:'DEPUTY_PRINCIPAL', department_id:'' });
    } catch(e) {
      const data = e.response?.data;
      setMsg(`❌ ${data?.error || (data && Object.entries(data).map(([field, value]) => `${field}: ${value}`).join('; ')) || 'Failed.'}`);
    }
    setSaving(false);
  };

  return (
    <div style={{ maxWidth:560 }}>
      <div style={{ ...S.card, background:'rgba(59,130,246,0.05)', border:'1px solid rgba(59,130,246,0.2)', marginBottom:16, padding:'14px 18px' }}>
        <div style={{ fontSize:'0.75rem', color:'#3b82f6', fontWeight:700, marginBottom:4 }}>➕ ADD STAFF MEMBER</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.6 }}>
          Sends a one-time email link so the staff member can choose their own password. Email delivery must be configured first.
        </div>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      <div style={S.card}>
        <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
          <div style={S.grid2}>
            <div>
              <label style={S.label}>First Name *</label>
              <input value={form.first_name} onChange={e=>set('first_name',e.target.value)} style={S.inp} placeholder='John' />
            </div>
            <div>
              <label style={S.label}>Last Name *</label>
              <input value={form.last_name} onChange={e=>set('last_name',e.target.value)} style={S.inp} placeholder='Ochieng' />
            </div>
          </div>

          <div>
            <label style={S.label}>Institutional Email *</label>
            <input type='email' value={form.email} onChange={e=>set('email',e.target.value)} style={S.inp} placeholder='john.ochieng@rvtti.ac.ke' />
          </div>

          <div>
            <label style={S.label}>Role *</label>
            <select value={form.role} onChange={e=>set('role',e.target.value)} style={S.sel}>
              {ADDABLE_ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
          </div>

          {needsDept && (
            <div>
              <label style={S.label}>Department * {form.role === 'HOD' ? '(will be assigned as HOD)' : ''}</label>
              <select value={form.department_id} onChange={e=>set('department_id',e.target.value)} style={S.sel}>
                <option value=''>Select department...</option>
                {depts.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                    {form.role === 'HOD' && d.hod ? ` (HOD: ${d.hod.name})` : ''}
                  </option>
                ))}
              </select>
              {form.role === 'HOD' && selectedDepartment?.hod && (
                <div style={{ fontSize:'0.65rem', color:'#f59e0b', marginTop:4 }}>
                  ⚠ This will replace the current HOD of that department.
                </div>
              )}
            </div>
          )}
        </div>

        <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#00d4aa'), marginTop:16, width:'100%' }}>
          {saving ? 'Creating account...' : '✓ Create Staff Account'}
        </button>
      </div>

      {/* Role explanation */}
      <div style={{ ...S.card, marginTop:16 }}>
        <div style={{ fontSize:'0.65rem', color:'#a8c3d9', fontWeight:700, marginBottom:10 }}>ROLE RESPONSIBILITIES</div>
        {[
          ['Deputy Principal', '#f59e0b', 'Same access as Principal — for when Principal is away'],
          ['Finance Officer',  '#f472b6', 'Confirms fee payments, activates students financially, manages M-Pesa records'],
          ['Trainer',          '#00d4aa', 'Takes attendance, marks competency assessments, uploads learning resources'],
          ['HOD',              '#3b82f6', 'Manages department — intakes, unit-trainer assignments, analytics, moderation'],
          ['Registrar',        '#a78bfa', 'Approves student applications, enters CDACC results, issues certificates'],
        ].map(([role, color, desc]) => (
          <div key={role} style={{ display:'flex', gap:10, padding:'8px 0', borderBottom:'1px solid #0a1220' }}>
            <span style={{ ...S.tag(color), minWidth:120, textAlign:'center' }}>{role}</span>
            <span style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.5 }}>{desc}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SystemInfo() {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    api.get('/auth/system-info/').then(r => setInfo(r.data)).catch(()=>{});
  }, []);

  return (
    <div style={{ maxWidth:560 }}>
      <div style={S.card}>
        <div style={{ ...S.title, marginBottom:16 }}>System Information</div>
        {!info ? <div style={{ fontSize:'0.75rem', color:'#a8c3d9' }}>Loading...</div> : (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {[
              ['Institution',      'RVTTI — Rift Valley Technical Training Institute'],
              ['System',           'SmartTVET v1.0'],
              ['Total Users',      info.total_users],
              ['Active Students',  info.active_students],
              ['Staff Accounts',   info.staff_count],
              ['Departments',      info.department_count],
              ['Programmes',       info.programme_count],
              ['Django Admin',     'http://localhost:8000/admin/'],
            ].map(([k,v]) => (
              <div key={k} style={{ display:'flex', justifyContent:'space-between', padding:'8px 0', borderBottom:'1px solid #0a1220' }}>
                <span style={{ fontSize:'0.72rem', color:'#a8c3d9' }}>{k}</span>
                <span style={{ fontSize:'0.72rem', color:'#fff', fontWeight:600 }}>{v}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ ...S.card, marginTop:14, background:'rgba(245,158,11,0.05)', border:'1px solid rgba(245,158,11,0.2)' }}>
        <div style={{ fontSize:'0.72rem', color:'#f59e0b', fontWeight:700, marginBottom:8 }}>⚠ DEFAULT PASSWORD REMINDER</div>
        <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.6 }}>
          All accounts created during setup use the default password:
          <strong style={{ color:'#f59e0b', display:'block', marginTop:4, fontSize:'0.82rem' }}>RVTTIsmartTvet@2024</strong>
          All staff must change this on first login. Remind them during onboarding.
        </div>
      </div>
    </div>
  );
}
