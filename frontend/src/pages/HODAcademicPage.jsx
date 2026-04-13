import { useState, useEffect, useContext } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
  card: { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 },
  title: { margin: '0 0 4px', fontSize: '0.88rem', fontWeight: 700, color: '#fff', fontFamily: "'Syne',sans-serif" },
  sub: { fontSize: '0.68rem', color: '#4a6080', marginBottom: 16 },
  label: { fontSize: '0.62rem', color: '#4a6080', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, display: 'block' },
  inp: { background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%', boxSizing: 'border-box' },
  sel: { background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%' },
  btn: (c = '#3b82f6') => ({ padding: '8px 18px', borderRadius: 8, border: `1px solid ${c}40`, background: `${c}18`, color: c, cursor: 'pointer', fontSize: '0.75rem', fontWeight: 600 }),
  btnFill: (c) => ({ padding: '9px 22px', borderRadius: 8, border: 'none', background: c, color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }),
  tag: (c) => ({ padding: '2px 10px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 700, background: `${c}20`, color: c, display: 'inline-block' }),
  ok: { padding: '10px 14px', background: 'rgba(0,212,170,0.08)', border: '1px solid #00d4aa30', borderRadius: 8, color: '#00d4aa', fontSize: '0.78rem', marginBottom: 12 },
  err: { padding: '10px 14px', background: 'rgba(239,68,68,0.08)', border: '1px solid #ef444430', borderRadius: 8, color: '#f87171', fontSize: '0.78rem', marginBottom: 12 },
  empty: { textAlign: 'center', padding: '40px 20px', color: '#2d4a6e', fontSize: '0.82rem' },
  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 },
  ta: { background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%', boxSizing: 'border-box', resize: 'vertical', minHeight: 80 },
};

const INTAKES = [['JAN', 'January'], ['MAR', 'March'], ['JUL', 'July'], ['SEP', 'September']];
const STATUS_COLOR = { UPCOMING: '#f59e0b', ACTIVE: '#00d4aa', COMPLETED: '#a78bfa' };

export default function HODAcademicPage() {
  const { user } = useContext(AuthContext);
  const [tab, setTab] = useState('intakes');
  const [dept, setDept] = useState(null);

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/hod' },
    { icon: '🎓', label: 'Academic', path: '/dashboard/hod/academic' },
    { icon: '📊', label: 'Analytics', path: '/dashboard/hod/analytics' },
    { icon: '📅', label: 'Attendance', path: '/dashboard/trainer/attendance' },
    { icon: '🏅', label: 'Competency', path: '/dashboard/trainer/competencies' },
  ];

  useEffect(() => {
    api.get('/programmes/departments/my/').then(r => setDept(r.data)).catch(() => { });
  }, []);

  const tabs = [
    { id: 'intakes', label: '👥 Intake Groups' },
    { id: 'students', label: '👩‍🎓 Add Students' },
    { id: 'trainers', label: '📌 Unit Trainers' },
    { id: 'units', label: '📋 CDACC Units' },
    { id: 'modules', label: '💼 Job Modules' },
    { id: 'request', label: '➕ Request Programme' },
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      title={`Academic Management${dept ? ` — ${dept.code}` : ''}`}
      subtitle={dept?.name || 'Your department'}
    >
      {/* Dept info bar */}
      {dept && (
        <div style={{ ...S.card, marginBottom: 20, display: 'flex', gap: 20, flexWrap: 'wrap', borderTop: '2px solid #3b82f6' }}>
          {[
            ['Department', dept.name, '#fff'],
            ['Students', dept.student_count, '#3b82f6'],
            ['Trainers', dept.trainer_count, '#00d4aa'],
            ['Programmes', dept.programmes?.length, '#a78bfa'],
          ].map(([k, v, c]) => (
            <div key={k}>
              <div style={{ fontSize: '0.6rem', color: '#4a6080' }}>{k}</div>
              <div style={{ fontSize: '0.88rem', fontWeight: 700, color: c }}>{v ?? '—'}</div>
            </div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid #111e30', marginBottom: 20, overflowX: 'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.82rem', whiteSpace: 'nowrap', borderBottom: tab === t.id ? '2px solid #3b82f6' : '2px solid transparent', color: tab === t.id ? '#fff' : '#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'intakes' && <IntakeGroupsTab dept={dept} />}      {tab === 'students' && <HODStudentAddTab dept={dept} />}      {tab === 'trainers' && <UnitTrainersTab dept={dept} />}
      {tab === 'units' && <CDACCUnitsTab dept={dept} />}
      {tab === 'modules' && <JobModulesTab dept={dept} />}
      {tab === 'request' && <RequestProgrammeTab />}
    </DashboardLayout>
  );
}

// ── Tab 1: Intake Groups ──────────────────────────────────────
function IntakeGroupsTab({ dept }) {
  const [intakes, setIntakes] = useState([]);
  const [progs, setProgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setForm] = useState(false);
  const [form, setFormData] = useState({ programme_id: '', intake_month: 'SEP', intake_year: new Date().getFullYear(), capacity: 40, status: 'UPCOMING' });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setFormData(f => ({ ...f, [k]: v }));

  const load = () => {
    api.get('/programmes/intakes/').then(r => setIntakes(r.data)).catch(() => { }).finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
    if (dept) setProgs(dept.programmes || []);
  }, [dept]);

  const submit = async () => {
    if (!form.programme_id) return setMsg('❌ Select a programme.');
    setSaving(true); setMsg('');
    try {
      const r = await api.post('/programmes/intakes/', form);
      setMsg(`✅ ${r.data.message}`);
      setForm({ programme_id: '', intake_month: 'SEP', intake_year: new Date().getFullYear(), capacity: 40, status: 'UPCOMING' });
      setForm(false); load();
    } catch (e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setSaving(false);
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
        <div style={{ fontSize: '0.75rem', color: '#4a6080' }}>
          Intake groups are cohorts of students — e.g. EEE-L5 SEP 2024.
        </div>
        <button onClick={() => setForm(!showForm)} style={S.btnFill('#3b82f6')}>
          {showForm ? '✕ Cancel' : '+ New Intake Group'}
        </button>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      {showForm && (
        <div style={{ ...S.card, marginBottom: 16, border: '1px solid rgba(59,130,246,0.25)' }}>
          <div style={{ ...S.title, marginBottom: 14 }}>Create Intake Group</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={S.label}>Programme *</label>
              <select value={form.programme_id} onChange={e => set('programme_id', e.target.value)} style={S.sel}>
                <option value=''>Select programme...</option>
                {progs.map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
              </select>
            </div>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Intake Month *</label>
                <select value={form.intake_month} onChange={e => set('intake_month', e.target.value)} style={S.sel}>
                  {INTAKES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              <div>
                <label style={S.label}>Intake Year *</label>
                <input type='number' value={form.intake_year} onChange={e => set('intake_year', e.target.value)} style={S.inp} />
              </div>
            </div>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Capacity</label>
                <input type='number' value={form.capacity} onChange={e => set('capacity', e.target.value)} style={S.inp} />
              </div>
              <div>
                <label style={S.label}>Status</label>
                <select value={form.status} onChange={e => set('status', e.target.value)} style={S.sel}>
                  <option value='UPCOMING'>Upcoming</option>
                  <option value='ACTIVE'>Active</option>
                </select>
              </div>
            </div>
          </div>
          <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#00d4aa'), marginTop: 14 }}>
            {saving ? 'Creating...' : '✓ Create Intake Group'}
          </button>
        </div>
      )}

      {loading ? <div style={S.empty}>Loading...</div> : intakes.length === 0 ? (
        <div style={S.empty}>No intake groups yet. Create one above.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {intakes.map(g => (
            <div key={g.id} style={{ ...S.card, borderLeft: `3px solid ${STATUS_COLOR[g.status] || '#4a6080'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff', fontFamily: "'Syne',sans-serif" }}>{g.name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#4a6080', marginTop: 3 }}>
                    {g.programme_code} · {g.programme_name}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: '#2d4a6e', marginTop: 2 }}>
                    {g.student_count} / {g.capacity} students enrolled
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={S.tag(STATUS_COLOR[g.status] || '#4a6080')}>{g.status}</span>
                </div>
              </div>
              {/* Progress bar */}
              <div style={{ marginTop: 10, height: 4, background: '#111e30', borderRadius: 2 }}>
                <div style={{ height: '100%', width: `${Math.min((g.student_count / g.capacity) * 100, 100)}%`, background: '#3b82f6', borderRadius: 2 }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tab 2: Unit Trainers ──────────────────────────────────────
function UnitTrainersTab({ dept }) {
  const [intakes, setIntakes] = useState([]);
  const [units, setUnits] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [assignments, setAssign] = useState([]);
  const [form, setForm] = useState({ intake_group_id: '', unit_id: '', trainer_id: '' });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get('/programmes/intakes/').then(r => setIntakes(r.data)).catch(() => { });
    if (dept) {
      setTrainers(dept.trainers || []);
      const progIds = dept.programmes?.map(p => p.id) || [];
      if (progIds.length > 0) {
        api.get(`/assessment/units/?programme=${progIds[0]}`).then(r => setUnits(r.data)).catch(() => { });
      }
    }
  }, [dept]);

  useEffect(() => {
    if (form.intake_group_id) {
      api.get(`/programmes/unit-assignments/?intake=${form.intake_group_id}`).then(r => setAssign(r.data)).catch(() => { });
    }
  }, [form.intake_group_id]);

  const submit = async () => {
    if (!form.intake_group_id || !form.unit_id || !form.trainer_id) return setMsg('❌ All fields required.');
    setSaving(true); setMsg('');
    try {
      const r = await api.post('/programmes/unit-assignments/', form);
      setMsg(`✅ ${r.data.message}`);
      api.get(`/programmes/unit-assignments/?intake=${form.intake_group_id}`).then(r => setAssign(r.data));
    } catch (e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setSaving(false);
  };

  return (
    <div>
      <div style={{ fontSize: '0.75rem', color: '#4a6080', marginBottom: 16 }}>
        Assign specific trainers to each CDACC unit for a given intake group.
      </div>
      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Assignment form */}
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom: 14 }}>Assign Trainer to Unit</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={S.label}>Intake Group *</label>
              <select value={form.intake_group_id} onChange={e => set('intake_group_id', e.target.value)} style={S.sel}>
                <option value=''>Select intake...</option>
                {intakes.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label style={S.label}>CDACC Unit *</label>
              <select value={form.unit_id} onChange={e => set('unit_id', e.target.value)} style={S.sel}>
                <option value=''>Select unit...</option>
                {units.map(u => <option key={u.id} value={u.id}>{u.unit_code} — {u.unit_name}</option>)}
              </select>
            </div>
            <div>
              <label style={S.label}>Trainer *</label>
              <select value={form.trainer_id} onChange={e => set('trainer_id', e.target.value)} style={S.sel}>
                <option value=''>Select trainer...</option>
                {trainers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          </div>
          <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#3b82f6'), marginTop: 14, width: '100%' }}>
            {saving ? 'Assigning...' : '✓ Assign Trainer'}
          </button>
        </div>

        {/* Current assignments */}
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom: 14 }}>
            Current Assignments {form.intake_group_id && `(${assignments.length})`}
          </div>
          {!form.intake_group_id ? (
            <div style={{ fontSize: '0.72rem', color: '#2d4a6e' }}>Select an intake group to see assignments.</div>
          ) : assignments.length === 0 ? (
            <div style={{ fontSize: '0.72rem', color: '#2d4a6e' }}>No assignments yet for this intake.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {assignments.map(a => (
                <div key={a.id} style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)' }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#fff' }}>{a.unit_code}</div>
                  <div style={{ fontSize: '0.65rem', color: '#4a6080', marginTop: 2 }}>{a.unit_name}</div>
                  <div style={{ fontSize: '0.65rem', color: '#00d4aa', marginTop: 3 }}>→ {a.trainer_name}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Tab 3: CDACC Units ────────────────────────────────────────
function CDACCUnitsTab({ dept }) {
  const [units, setUnits] = useState([]);
  const [progs, setProgs] = useState([]);
  const [selProg, setSelProg] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForm, setForm] = useState(false);
  const [form, setFormData] = useState({ unit_code: '', unit_name: '', programme_id: '', is_core: true, credit_hours: 3 });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setFormData(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (dept) {
      setProgs(dept.programmes || []);
      if (dept.programmes?.length > 0) {
        const first = dept.programmes[0];
        setSelProg(String(first.id));
        setFormData(f => ({ ...f, programme_id: String(first.id) }));
      }
    }
  }, [dept]);

  useEffect(() => {
    if (!selProg) return;
    setLoading(true);
    api.get(`/assessment/units/?programme=${selProg}`).then(r => setUnits(r.data)).catch(() => { }).finally(() => setLoading(false));
  }, [selProg]);

  const submit = async () => {
    if (!form.unit_code || !form.unit_name || !form.programme_id) return setMsg('❌ Code, name and programme required.');
    setSaving(true); setMsg('');
    try {
      await api.post('/assessment/units/', form);
      setMsg('✅ Unit added.');
      setFormData(f => ({ ...f, unit_code: '', unit_name: '' }));
      api.get(`/assessment/units/?programme=${selProg}`).then(r => setUnits(r.data));
    } catch (e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setSaving(false);
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={selProg} onChange={e => { setSelProg(e.target.value); set('programme_id', e.target.value); }} style={{ ...S.sel, maxWidth: 280 }}>
          {progs.map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
        </select>
        <button onClick={() => setForm(!showForm)} style={S.btnFill('#3b82f6')}>
          {showForm ? '✕ Cancel' : '+ Add Unit'}
        </button>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      {showForm && (
        <div style={{ ...S.card, marginBottom: 16, border: '1px solid rgba(59,130,246,0.25)' }}>
          <div style={{ ...S.title, marginBottom: 14 }}>Add CDACC Unit</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Unit Code *</label>
                <input value={form.unit_code} onChange={e => set('unit_code', e.target.value)} style={S.inp} placeholder='e.g. EEE/OS/01/4' />
              </div>
              <div>
                <label style={S.label}>Credit Hours</label>
                <input type='number' value={form.credit_hours} onChange={e => set('credit_hours', e.target.value)} style={S.inp} min='1' max='10' />
              </div>
            </div>
            <div>
              <label style={S.label}>Unit Name *</label>
              <input value={form.unit_name} onChange={e => set('unit_name', e.target.value)} style={S.inp} placeholder='e.g. DC Circuits and Measurements' />
            </div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', fontSize: '0.75rem', color: '#94a3b8' }}>
                <input type='checkbox' checked={form.is_core} onChange={e => set('is_core', e.target.checked)} />
                Core unit (required for CDACC completion)
              </label>
            </div>
          </div>
          <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#00d4aa'), marginTop: 14 }}>
            {saving ? 'Adding...' : '✓ Add Unit'}
          </button>
        </div>
      )}

      {loading ? <div style={S.empty}>Loading units...</div> : units.length === 0 ? (
        <div style={S.empty}>No units for this programme yet. Add the first one.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {units.map(u => (
            <div key={u.id} style={{ ...S.card, borderLeft: `3px solid ${u.is_core ? '#3b82f6' : '#4a6080'}`, padding: '12px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '0.72rem', color: '#4a6080', fontFamily: "'DM Mono',monospace" }}>{u.unit_code}</div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#fff', marginTop: 2 }}>{u.unit_name}</div>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {u.is_core && <span style={S.tag('#3b82f6')}>Core</span>}
                  <span style={{ fontSize: '0.65rem', color: '#4a6080' }}>{u.credit_hours} credits</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Tab 4: Job Modules ────────────────────────────────────────
function JobModulesTab({ dept }) {
  const [modules, setModules] = useState([]);
  const [units, setUnits] = useState([]);
  const [progs, setProgs] = useState([]);
  const [form, setForm] = useState({ programme_id: '', module_number: 1, module_name: '', skills_summary: '', unit_ids: [] });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (dept) {
      setProgs(dept.programmes || []);
      if (dept.programmes?.[0]) {
        const pid = dept.programmes[0].id;
        set('programme_id', String(pid));
        api.get(`/employment/modules/?programme=${pid}`).then(r => setModules(r.data)).catch(() => { });
        api.get(`/assessment/units/?programme=${pid}`).then(r => setUnits(r.data)).catch(() => { });
      }
    }
  }, [dept]);

  const toggleUnit = (id) => set('unit_ids', form.unit_ids.includes(id) ? form.unit_ids.filter(x => x !== id) : [...form.unit_ids, id]);

  const submit = async () => {
    if (!form.module_name || !form.programme_id) return setMsg('❌ Module name and programme required.');
    setSaving(true); setMsg('');
    try {
      await api.post('/employment/modules/', form);
      setMsg('✅ Module created.');
      setForm(f => ({ ...f, module_number: f.module_number + 1, module_name: '', skills_summary: '', unit_ids: [] }));
      api.get(`/employment/modules/?programme=${form.programme_id}`).then(r => setModules(r.data));
    } catch (e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setSaving(false);
  };

  return (
    <div>
      <div style={{ ...S.card, background: 'rgba(99,102,241,0.05)', border: '1px solid rgba(99,102,241,0.2)', marginBottom: 16, padding: '14px 18px' }}>
        <div style={{ fontSize: '0.72rem', color: '#a78bfa', fontWeight: 700, marginBottom: 4 }}>💼 JOB MATCHING MODULES</div>
        <div style={{ fontSize: '0.72rem', color: '#94a3b8', lineHeight: 1.5 }}>
          When a student passes all units in a module, the AI searches for real Kenyan jobs matching those skills.
          Define modules by grouping related CDACC units together.
        </div>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        {/* Create module form */}
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom: 14 }}>Define Module</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label style={S.label}>Programme</label>
              <select value={form.programme_id} onChange={e => { set('programme_id', e.target.value); api.get(`/assessment/units/?programme=${e.target.value}`).then(r => setUnits(r.data)); api.get(`/employment/modules/?programme=${e.target.value}`).then(r => setModules(r.data)); }} style={S.sel}>
                {progs.map(p => <option key={p.id} value={p.id}>{p.code}</option>)}
              </select>
            </div>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Module Number</label>
                <input type='number' value={form.module_number} onChange={e => set('module_number', e.target.value)} style={S.inp} min='1' />
              </div>
              <div>
                <label style={S.label}>Module Name *</label>
                <input value={form.module_name} onChange={e => set('module_name', e.target.value)} style={S.inp} placeholder='e.g. Basic Electrical Safety' />
              </div>
            </div>
            <div>
              <label style={S.label}>Skills Summary</label>
              <textarea value={form.skills_summary} onChange={e => set('skills_summary', e.target.value)} style={S.ta} placeholder='Brief description of skills gained in this module...' />
            </div>
            <div>
              <label style={S.label}>Include Units</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 200, overflowY: 'auto', marginTop: 4 }}>
                {units.map(u => (
                  <label key={u.id} style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer', padding: '5px 8px', borderRadius: 6, background: form.unit_ids.includes(u.id) ? 'rgba(59,130,246,0.08)' : 'transparent' }}>
                    <input type='checkbox' checked={form.unit_ids.includes(u.id)} onChange={() => toggleUnit(u.id)} />
                    <div>
                      <div style={{ fontSize: '0.7rem', color: '#fff' }}>{u.unit_code}</div>
                      <div style={{ fontSize: '0.62rem', color: '#4a6080' }}>{u.unit_name}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#a78bfa'), marginTop: 14, width: '100%' }}>
            {saving ? 'Creating...' : '✓ Create Module'}
          </button>
        </div>

        {/* Existing modules */}
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom: 14 }}>Defined Modules ({modules.length})</div>
          {modules.length === 0 ? (
            <div style={{ fontSize: '0.72rem', color: '#2d4a6e' }}>No modules defined yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {modules.map(m => (
                <div key={m.id} style={{ padding: '12px 14px', borderRadius: 8, background: 'rgba(167,139,250,0.06)', border: '1px solid rgba(167,139,250,0.2)' }}>
                  <div style={{ fontSize: '0.65rem', color: '#a78bfa', fontWeight: 700 }}>MODULE {m.module_number}</div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff', marginTop: 2 }}>{m.module_name}</div>
                  <div style={{ fontSize: '0.65rem', color: '#4a6080', marginTop: 4 }}>
                    {m.units?.length || 0} unit{m.units?.length !== 1 ? 's' : ''}
                    {m.units?.map(u => (
                      <span key={u.id} style={{ ...S.tag('#4a6080'), marginLeft: 4, fontSize: '0.55rem' }}>{u.unit_code}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Tab 5: Request New Programme ──────────────────────────────
function RequestProgrammeTab() {
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ name: '', code: '', level: 'L5', duration_months: 24, description: '', justification: '' });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get('/programmes/requests/').then(r => setRequests(r.data)).catch(() => { });
  }, []);

  const submit = async () => {
    if (!form.name || !form.code || !form.justification) return setMsg('❌ Name, code and justification required.');
    setSaving(true); setMsg('');
    try {
      await api.post('/programmes/requests/', form);
      setMsg('✅ Request submitted. The Principal will review it.');
      setForm({ name: '', code: '', level: 'L5', duration_months: 24, description: '', justification: '' });
      api.get('/programmes/requests/').then(r => setRequests(r.data));
    } catch (e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setSaving(false);
  };

  const STATUS_COLOR = { PENDING: '#f59e0b', APPROVED: '#00d4aa', REJECTED: '#ef4444' };

  return (
    <div>
      <div style={{ ...S.card, background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.2)', marginBottom: 16, padding: '14px 18px' }}>
        <div style={{ fontSize: '0.72rem', color: '#f59e0b', fontWeight: 700, marginBottom: 4 }}>➕ REQUEST NEW PROGRAMME</div>
        <div style={{ fontSize: '0.72rem', color: '#94a3b8', lineHeight: 1.5 }}>
          Submit a request to add a new programme to your department.
          The Principal will review and approve before it appears in the system.
        </div>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div style={S.card}>
          <div style={{ ...S.title, marginBottom: 14 }}>New Programme Request</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Programme Name *</label>
                <input value={form.name} onChange={e => set('name', e.target.value)} style={S.inp} placeholder='e.g. Solar Energy Technology' />
              </div>
              <div>
                <label style={S.label}>Code *</label>
                <input value={form.code} onChange={e => set('code', e.target.value.toUpperCase())} style={S.inp} placeholder='e.g. SET-L4' maxLength={20} />
              </div>
            </div>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Level</label>
                <select value={form.level} onChange={e => set('level', e.target.value)} style={S.sel}>
                  {[['L4', 'Diploma'], ['L5', 'Higher Diploma'], ['L3', 'Certificate III']].map(([v, l]) => <option key={v} value={v}>{l} ({v})</option>)}
                </select>
              </div>
              <div>
                <label style={S.label}>Duration</label>
                <select value={form.duration_months} onChange={e => set('duration_months', e.target.value)} style={S.sel}>
                  {[[12, '1 Year'], [18, '1.5 Years'], [24, '2 Years'], [36, '3 Years']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label style={S.label}>Description</label>
              <textarea value={form.description} onChange={e => set('description', e.target.value)} style={S.ta} placeholder='What does this programme cover?' />
            </div>
            <div>
              <label style={S.label}>Justification * (why is this programme needed?)</label>
              <textarea value={form.justification} onChange={e => set('justification', e.target.value)} style={{ ...S.ta, minHeight: 100 }} placeholder='Market demand, student interest, industry need...' />
            </div>
          </div>
          <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#f59e0b'), marginTop: 14, width: '100%' }}>
            {saving ? 'Submitting...' : '✓ Submit for Principal Review'}
          </button>
        </div>

        <div style={S.card}>
          <div style={{ ...S.title, marginBottom: 14 }}>My Requests ({requests.length})</div>
          {requests.length === 0 ? (
            <div style={{ fontSize: '0.72rem', color: '#2d4a6e' }}>No requests submitted yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {requests.map(r => (
                <div key={r.id} style={{ ...S.card, borderLeft: `3px solid ${STATUS_COLOR[r.status]}`, padding: '12px 16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#fff' }}>{r.code} — {r.name}</div>
                    <span style={S.tag(STATUS_COLOR[r.status])}>{r.status}</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#4a6080' }}>{r.level} · Submitted {new Date(r.created_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                  {r.review_notes && (
                    <div style={{ marginTop: 8, fontSize: '0.7rem', color: r.status === 'APPROVED' ? '#00d4aa' : '#f87171' }}>
                      Principal: {r.review_notes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Tab 2: Add Students ──────────────────────────────────────
function HODStudentAddTab({ dept }) {
  const [progs, setProgs] = useState([]);
  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', programme_id: '', intake_month: 'SEP', intake_year: new Date().getFullYear(),
    gender: 'M', phone_number: '', county: 'Uasin Gishu', date_of_birth: '2000-01-01'
  });
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (dept) {
      api.get('/programmes/my-dept/').then(r => setProgs(r.data)).catch(() => { });
    }
  }, [dept]);

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.email || !form.programme_id) {
      return setMsg('❌ First name, last name, email, and programme are required.');
    }
    setSaving(true); setMsg('');
    try {
      const r = await api.post('/students/quick-add/', form);
      setMsg(`✅ ${r.data.message}`);
      setForm({
        first_name: '', last_name: '', email: '', programme_id: '', intake_month: 'SEP', intake_year: new Date().getFullYear(),
        gender: 'M', phone_number: '', county: 'Uasin Gishu', date_of_birth: '2000-01-01'
      });
    } catch (e) {
      setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`);
    }
    setSaving(false);
  };

  return (
    <div>
      <div style={{ ...S.card, background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.2)', marginBottom: 16, padding: '14px 18px' }}>
        <div style={{ fontSize: '0.75rem', color: '#3b82f6', fontWeight: 700, marginBottom: 4 }}>➕ QUICK ADD STUDENT</div>
        <div style={{ fontSize: '0.72rem', color: '#94a3b8', lineHeight: 1.6 }}>
          Add a new student directly to your department's programmes. The student will be enrolled and activated immediately.
          Default password: <strong style={{ color: '#f59e0b' }}>SmartTVET@2024</strong>
        </div>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      <div style={S.card}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={S.grid2}>
            <div>
              <label style={S.label}>First Name *</label>
              <input value={form.first_name} onChange={e => set('first_name', e.target.value)} style={S.inp} placeholder='John' />
            </div>
            <div>
              <label style={S.label}>Last Name *</label>
              <input value={form.last_name} onChange={e => set('last_name', e.target.value)} style={S.inp} placeholder='Ochieng' />
            </div>
          </div>

          <div>
            <label style={S.label}>Email *</label>
            <input type='email' value={form.email} onChange={e => set('email', e.target.value)} style={S.inp} placeholder='john.ochieng@rvtti.ac.ke' />
          </div>

          <div>
            <label style={S.label}>Programme *</label>
            <select value={form.programme_id} onChange={e => set('programme_id', e.target.value)} style={S.sel}>
              <option value=''>Select programme...</option>
              {progs.map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </select>
          </div>

          <div style={S.grid2}>
            <div>
              <label style={S.label}>Intake Month</label>
              <select value={form.intake_month} onChange={e => set('intake_month', e.target.value)} style={S.sel}>
                {INTAKES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label style={S.label}>Intake Year</label>
              <input type='number' value={form.intake_year} onChange={e => set('intake_year', e.target.value)} style={S.inp} />
            </div>
          </div>

          <div style={S.grid2}>
            <div>
              <label style={S.label}>Gender</label>
              <select value={form.gender} onChange={e => set('gender', e.target.value)} style={S.sel}>
                <option value='M'>Male</option>
                <option value='F'>Female</option>
                <option value='N'>Not specified</option>
              </select>
            </div>
            <div>
              <label style={S.label}>Phone Number</label>
              <input value={form.phone_number} onChange={e => set('phone_number', e.target.value)} style={S.inp} placeholder='+254...' />
            </div>
          </div>

          <div style={S.grid2}>
            <div>
              <label style={S.label}>County</label>
              <input value={form.county} onChange={e => set('county', e.target.value)} style={S.inp} placeholder='Uasin Gishu' />
            </div>
            <div>
              <label style={S.label}>Date of Birth</label>
              <input type='date' value={form.date_of_birth} onChange={e => set('date_of_birth', e.target.value)} style={S.inp} />
            </div>
          </div>
        </div>

        <button onClick={submit} disabled={saving} style={{ ...S.btnFill('#00d4aa'), marginTop: 16, width: '100%' }}>
          {saving ? 'Adding Student...' : '✓ Add Student'}
        </button>
      </div>
    </div>
  );
}
