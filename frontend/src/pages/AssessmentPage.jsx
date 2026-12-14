/**
 * AssessmentPage.jsx — SmartTVET Module 6
 *
 * STUDENT         → Own results by unit, completion tracker, certificate view
 * REGISTRAR       → Enter results (single + bulk), manage exam series, issue certificates
 * HOD / PRINCIPAL → Pass rate analytics, completion summary, all student results
 */
import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

// ── Style tokens ──────────────────────────────────────────────
const S = {
  card:  { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title: { margin:'0 0 16px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"system-ui, sans-serif" },
  inp:   { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:   { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:   (c='#3b82f6') => ({ padding:'9px 22px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.78rem', fontWeight:600 }),
  tag:   (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.62rem', fontWeight:700, background:`${c}20`, color:c }),
  label: { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  empty: { textAlign:'center', padding:'50px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
};

const GRADE_COLOR = { D:'#a78bfa', C:'#3b82f6', P:'#00d4aa', F:'#ef4444', ABS:'#4a6080', W:'#f59e0b', X:'#f59e0b' };
const STATUS_COLOR = { COMPLETE:'#00d4aa', IN_PROGRESS:'#f59e0b', FAILED:'#ef4444' };

export default function AssessmentPage() {
  const { user } = useAuth();
  const role = user?.role;
  if (role === 'STUDENT')                              return <StudentView />;
  if (['REGISTRAR','PRINCIPAL','DEPUTY_PRINCIPAL'].includes(role)) return <RegistrarView role={role} />;
  if (['HOD','TRAINER'].includes(role))                return <HODView />;
  return <div style={{ padding:40, color:'#4a6080' }}>Assessment access not configured for your role.</div>;
}

// ─────────────────────────────────────────────────────────────
// STUDENT VIEW — own results + completion + certificate
// ─────────────────────────────────────────────────────────────
function StudentView() {
  const [data, setData]     = useState(null);
  const [tab, setTab]       = useState('results');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/assessment/my-results/').then(r => setData(r.data)).finally(() => setLoading(false));
  }, []);

  const navItems = [
    { icon:'⬡', label:'Dashboard',  path:'/dashboard/student' },
    { icon:'🎓', label:'Results',    path:'/dashboard/student/assessment' },
    { icon:'💰', label:'Finance',    path:'/dashboard/student/finance' },
    { icon:'📅', label:'Timetable',  path:'/dashboard/timetable' },
  ];

  const completion  = data?.completion;
  const pct         = completion?.completion_percentage || 0;
  const pctColor    = pct >= 100 ? '#00d4aa' : pct >= 60 ? '#f59e0b' : '#ef4444';

  const tabs = [
    { id:'results',     label:'📋 My Results' },
    { id:'completion',  label:`✅ Progress (${Math.round(pct)}%)` },
    { id:'certificate', label:'🎓 Certificate' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="CDACC Results" subtitle={data ? `${data.programme_name}` : ''}>
      {loading ? <div style={S.empty}>Loading results...</div> : !data ? (
        <div style={{ ...S.card, color:'#4a6080' }}>No results found. Contact the Registrar.</div>
      ) : (
        <>
          {/* Completion hero */}
          {completion && (
            <div style={{ ...S.card, marginBottom:20, borderTop:`3px solid ${pctColor}` }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:16 }}>
                <div>
                  <div style={{ fontSize:'0.7rem', color:'#4a6080' }}>Programme Progress</div>
                  <div style={{ fontSize:'2rem', fontWeight:800, color:pctColor, fontFamily:"system-ui, sans-serif" }}>{pct}%</div>
                  <span style={{ ...S.tag(STATUS_COLOR[completion.status] || '#4a6080'), marginTop:8, display:'inline-block' }}>{completion.status_display}</span>
                </div>
                <div style={{ display:'flex', gap:20 }}>
                  {[['Passed', completion.units_passed,'#00d4aa'],['Failed', completion.units_failed,'#ef4444'],['Pending', completion.units_pending,'#4a6080']].map(([k,v,c]) => (
                    <div key={k} style={{ textAlign:'center' }}>
                      <div style={{ fontSize:'1.4rem', fontWeight:800, color:c, fontFamily:"system-ui, sans-serif" }}>{v}</div>
                      <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>{k}</div>
                    </div>
                  ))}
                </div>
              </div>
              {/* Progress bar */}
              <div style={{ height:6, background:'#111e30', borderRadius:3, marginTop:16 }}>
                <div style={{ height:'100%', width:`${pct}%`, background:pctColor, borderRadius:3, transition:'width 0.5s' }} />
              </div>
            </div>
          )}

          <TabBar tabs={tabs} active={tab} setActive={setTab} />

          {tab === 'results' && (
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {data.results_by_unit.map(u => (
                <UnitResultCard key={u.unit_id} unit={u} />
              ))}
            </div>
          )}

          {tab === 'completion' && completion && (
            <div style={S.card}>
              <div style={S.title}>Completion Breakdown</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))', gap:12 }}>
                {data.results_by_unit.filter(u => u.is_core).map(u => (
                  <div key={u.unit_id} style={{ padding:'10px 14px', borderRadius:8, background:'rgba(255,255,255,0.03)', border:`1px solid ${u.is_passing ? '#00d4aa20':'#111e30'}` }}>
                    <div style={{ fontSize:'0.6rem', color:'#4a6080', marginBottom:3 }}>{u.unit_code}</div>
                    <div style={{ fontSize:'0.78rem', color:'#e2e8f0', fontWeight:600, marginBottom:6 }}>{u.unit_name}</div>
                    {u.best_grade ? (
                      <span style={S.tag(GRADE_COLOR[u.best_grade] || '#4a6080')}>{u.best_grade_display}</span>
                    ) : (
                      <span style={S.tag('#4a6080')}>Not Yet Examined</span>
                    )}
                  </div>
                ))}
              </div>
              {completion.status === 'COMPLETE' && (
                <div style={{ marginTop:16, padding:14, background:'rgba(0,212,170,0.06)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.82rem', fontWeight:600 }}>
                  🎓 Congratulations! You have passed all required CDACC units. {!data.certificate && 'Contact the Registrar to have your certificate issued.'}
                </div>
              )}
            </div>
          )}

          {tab === 'certificate' && (
            data.certificate ? (
              <CertificateCard cert={data.certificate} />
            ) : (
              <div style={{ ...S.card, textAlign:'center', padding:40 }}>
                <div style={{ fontSize:'2rem', marginBottom:12 }}>🎓</div>
                <div style={{ color:'#4a6080', fontSize:'0.82rem' }}>
                  {completion?.status === 'COMPLETE'
                    ? 'You have completed your programme. The Registrar will issue your certificate.'
                    : 'Complete all CDACC units to receive your certificate.'}
                </div>
              </div>
            )
          )}
        </>
      )}
    </DashboardLayout>
  );
}

function UnitResultCard({ unit: u }) {
  const [expanded, setExpanded] = useState(false);
  const bgColor = u.is_passing ? 'rgba(0,212,170,0.04)' : u.best_grade === 'F' ? 'rgba(239,68,68,0.04)' : 'rgba(255,255,255,0.02)';
  const borderColor = u.is_passing ? '#00d4aa20' : u.best_grade === 'F' ? '#ef444420' : '#111e30';

  return (
    <div style={{ ...S.card, background:bgColor, borderColor, padding:'12px 20px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', cursor:'pointer' }} onClick={() => setExpanded(e => !e)}>
        <div style={{ flex:1 }}>
          <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:3 }}>
            <span style={{ fontSize:'0.65rem', color:'#4a6080', fontFamily:'monospace' }}>{u.unit_code}</span>
            {u.is_core && <span style={S.tag('#3b82f6')}>CORE</span>}
          </div>
          <div style={{ fontSize:'0.85rem', color:'#e2e8f0', fontWeight:600 }}>{u.unit_name}</div>
        </div>
        <div style={{ display:'flex', gap:12, alignItems:'center' }}>
          {u.best_grade ? (
            <span style={S.tag(GRADE_COLOR[u.best_grade] || '#4a6080')}>{u.best_grade_display}</span>
          ) : (
            <span style={S.tag('#4a6080')}>Pending</span>
          )}
          {u.attempts.length > 1 && (
            <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{expanded ? '▲' : `▼ ${u.attempts.length} attempts`}</span>
          )}
        </div>
      </div>
      {expanded && u.attempts.length > 0 && (
        <div style={{ marginTop:12, paddingTop:12, borderTop:'1px solid #111e30' }}>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:6 }}>ALL ATTEMPTS</div>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            {u.attempts.map((a, i) => (
              <div key={i} style={{ padding:'6px 12px', borderRadius:6, background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40' }}>
                <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{a.series}</div>
                <div style={{ fontWeight:700, color:GRADE_COLOR[a.grade]||'#fff', fontSize:'0.82rem' }}>{a.grade}{a.score ? ` (${a.score})` : ''}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CertificateCard({ cert }) {
  return (
    <div style={{ maxWidth:720, margin:'0 auto' }}>
      <div style={{ background:'linear-gradient(135deg,#0a1628 0%,#0d1f3c 100%)', border:'2px solid #1e3a5f', borderRadius:16, padding:40, textAlign:'center' }}>
        {/* Header */}
        <div style={{ marginBottom:24 }}>
          <div style={{ fontSize:'0.72rem', color:'#4a6080', letterSpacing:'0.2em', textTransform:'uppercase', marginBottom:8 }}>Rift Valley Technical Training Institute</div>
          <div style={{ fontSize:'1.6rem', fontWeight:800, color:'#fff', fontFamily:"system-ui, sans-serif", marginBottom:4 }}>Certificate of Completion</div>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', fontFamily:'monospace' }}>{cert.certificate_number}</div>
        </div>

        <div style={{ height:1, background:'linear-gradient(90deg,transparent,#1e3a5f,transparent)', margin:'20px 0' }} />

        {/* Student */}
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:6 }}>This certifies that</div>
          <div style={{ fontSize:'1.4rem', fontWeight:800, color:'#fff', fontFamily:"system-ui, sans-serif" }}>{cert.student_name}</div>
          {cert.student_id_number && <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:4 }}>ID: {cert.student_id_number}</div>}
        </div>

        {/* Programme */}
        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:4 }}>has successfully completed</div>
          <div style={{ fontSize:'1rem', fontWeight:700, color:'#3b82f6' }}>{cert.programme_name}</div>
          <div style={{ fontSize:'0.78rem', color:'#94a3b8', marginTop:3 }}>{cert.cdacc_level}</div>
        </div>

        <div style={{ height:1, background:'linear-gradient(90deg,transparent,#1e3a5f,transparent)', margin:'20px 0' }} />

        {/* Units */}
        <div style={{ textAlign:'left', marginBottom:24 }}>
          <div style={{ fontSize:'0.65rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:12 }}>Units Completed</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:6 }}>
            {cert.results_snapshot.map((r, i) => (
              <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'6px 10px', borderRadius:6, background:'rgba(255,255,255,0.03)', border:'1px solid #1e2d40' }}>
                <div>
                  <div style={{ fontSize:'0.62rem', color:'#4a6080', fontFamily:'monospace' }}>{r.unit_code}</div>
                  <div style={{ fontSize:'0.72rem', color:'#e2e8f0' }}>{r.unit_name}</div>
                </div>
                <span style={{ ...S.tag(GRADE_COLOR[r.grade]||'#4a6080'), alignSelf:'center' }}>{r.grade}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ height:1, background:'linear-gradient(90deg,transparent,#1e3a5f,transparent)', margin:'0 0 20px' }} />

        {/* Footer */}
        <div style={{ display:'flex', justifyContent:'space-between', fontSize:'0.65rem', color:'#4a6080' }}>
          <span>Completed: {new Date(cert.completion_date).toLocaleDateString('en-KE', {day:'numeric',month:'long',year:'numeric'})}</span>
          <span>Issued: {new Date(cert.issued_date).toLocaleDateString('en-KE', {day:'numeric',month:'long',year:'numeric'})}</span>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// REGISTRAR / PRINCIPAL VIEW — result entry + cert issuance
// ─────────────────────────────────────────────────────────────
function RegistrarView({ role }) {
  const [tab, setTab] = useState('enter');

  const navItems = [
    { icon:'⬡', label:'Dashboard',   path:`/dashboard/${role === 'REGISTRAR' ? 'registrar':'principal'}` },
    { icon:'🎓', label:'Assessment',  path:`/dashboard/${role === 'REGISTRAR' ? 'registrar':'principal'}/assessment` },
  ];

  const tabs = [
    { id:'enter',       label:'✏️ Enter Results' },
    { id:'bulk',        label:'📋 Bulk Entry' },
    { id:'series',      label:'📅 Exam Series' },
    { id:'certs',       label:'🎓 Certificates' },
    { id:'completions', label:'✅ Completions' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="CDACC Results Management" subtitle="Registrar">
      <TabBar tabs={tabs} active={tab} setActive={setTab} />
      {tab === 'enter'       && <SingleResultEntry data={{}} />}
      {tab === 'bulk'        && <BulkResultEntry />}
      {tab === 'series'      && <ExamSeriesManager />}
      {tab === 'certs'       && <CertificateManager />}
      {tab === 'completions' && <CompletionManager />}
    </DashboardLayout>
  );
}

function SingleResultEntry({ data = {} }) {
  const [programmes, setProgs] = useState([]);
  const [series, setSeries]    = useState([]);
  const [units, setUnits]      = useState([]);
  const [students, setStudents]= useState([]);
  const [form, setForm]        = useState({ programme:'', series:'', student:'', unit:'', grade:'', score:'', notes:'' });
  const [result, setResult]    = useState(null);
  const [error, setError]      = useState('');
  const [loading, setLoading]  = useState(false);

  useEffect(() => {
    api.get('/programmes/').then(r => setProgs(r.data.results || r.data));
    api.get('/assessment/series/').then(r => setSeries(r.data.results || r.data));
  }, []);

  useEffect(() => {
    if (form.programme) {
      api.get(`/assessment/units/?programme=${form.programme}&active=true`).then(r => setUnits(r.data.results || r.data));
      api.get(`/students/?programme=${form.programme}`).then(r => setStudents(r.data));
    }
  }, [form.programme]);

  const set = (k, v) => setForm(f => ({...f, [k]: v}));

  const submit = async () => {
    if (!form.student || !form.unit || !form.series || !form.grade) {
      setError('Student, unit, series and grade are required.'); return;
    }
    setLoading(true); setError(''); setResult(null);
    try {
      const r = await api.post('/assessment/results/enter/', form);
      setResult(r.data);
      set('grade', ''); set('score', ''); set('notes', '');
    } catch(e) {
      setError(e.response?.data?.error || 'Failed to save result.');
    }
    setLoading(false);
  };

  return (
    <div style={{ maxWidth:600 }}>
      <div style={S.card}>
        <div style={S.title}>Enter Single Result</div>

        {result && (
          <div style={{ background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, padding:14, marginBottom:16 }}>
            <div style={{ color:'#00d4aa', fontWeight:700, fontSize:'0.85rem' }}>✅ {result.message}</div>
            <div style={{ fontSize:'0.75rem', color:'#94a3b8', marginTop:4 }}>
              Grade: <strong>{result.grade}</strong> · {result.is_passing ? '✓ Passing' : '✗ Not Passing'} ·
              Progress: {result.completion?.passed}/{result.completion?.total} units
              {result.completion?.status === 'COMPLETE' && <span style={{ color:'#00d4aa', fontWeight:700 }}> 🎓 PROGRAMME COMPLETE!</span>}
            </div>
          </div>
        )}

        {error && <div style={{ background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, padding:12, marginBottom:14, color:'#f87171', fontSize:'0.78rem' }}>{error}</div>}

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={S.label}>Programme</label>
            <select value={form.programme} onChange={e => set('programme', e.target.value)} style={S.sel}>
              <option value=''>Select programme...</option>
              {(Array.isArray(programmes) ? programmes : (programmes?.results || [])).map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Exam Series</label>
            <select value={form.series} onChange={e => set('series', e.target.value)} style={S.sel}>
              <option value=''>Select series...</option>
              {(series || []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Student</label>
            <select value={form.student} onChange={e => set('student', e.target.value)} style={S.sel}>
              <option value=''>Select student...</option>
              {students?.map(s => <option key={s.id} value={s.id}>{s.admission_number} — {s.full_name}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>CDACC Unit</label>
            <select value={form.unit} onChange={e => set('unit', e.target.value)} style={S.sel}>
              <option value=''>Select unit...</option>
              {units.map(u => <option key={u.id} value={u.id}>{u.unit_code} — {u.unit_name}</option>)}
            </select>
          </div>
          <div>
            <label style={S.label}>Grade</label>
            <select value={form.grade} onChange={e => set('grade', e.target.value)} style={S.sel}>
              <option value=''>Select grade...</option>
              {[['D','Distinction'],['C','Credit'],['P','Pass'],['F','Fail'],['ABS','Absent'],['W','Withheld'],['X','Cancelled']].map(([v,l]) => (
                <option key={v} value={v}>{v} — {l}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={S.label}>Score (optional)</label>
            <input type='number' value={form.score} onChange={e => set('score', e.target.value)} style={S.inp} placeholder='e.g. 72.5' />
          </div>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={S.label}>Notes (e.g. re-mark reason)</label>
            <input value={form.notes} onChange={e => set('notes', e.target.value)} style={S.inp} placeholder='Optional...' />
          </div>
        </div>
        <button onClick={submit} disabled={loading} style={{ ...S.btn('#00d4aa'), marginTop:16, padding:'11px 28px' }}>
          {loading ? 'Saving...' : '✓ Save Result'}
        </button>
      </div>
    </div>
  );
}

function BulkResultEntry() {
  const [programmes, setProgs] = useState([]);
  const [series, setSeries]    = useState([]);
  const [units, setUnits]      = useState([]);
  const [students, setStudents]= useState([]);
  const [selectedProg, setProg]= useState('');
  const [selectedSeries, setSelectedSeries] = useState('');
  const [rows, setRows]        = useState([{ student:'', unit:'', grade:'' }]);
  const [result, setResult]    = useState(null);
  const [loading, setLoading]  = useState(false);

  useEffect(() => {
    api.get('/programmes/').then(r => setProgs(r.data.results || r.data));
    api.get('/assessment/series/').then(r => setSeries(r.data.results || r.data));
  }, []);

  useEffect(() => {
    if (selectedProg) {
      api.get(`/assessment/units/?programme=${selectedProg}&active=true`).then(r => setUnits(r.data.results || r.data));
      api.get(`/students/?programme=${selectedProg}`).then(r => setStudents(r.data));
    }
  }, [selectedProg]);

  const updateRow = (i, k, v) => setRows(rs => rs.map((r, idx) => idx===i ? {...r,[k]:v} : r));
  const addRow    = () => setRows(rs => [...rs, { student:'', unit:'', grade:'' }]);
  const removeRow = (i) => setRows(rs => rs.filter((_, idx) => idx !== i));

  const submit = async () => {
    if (!selectedSeries) return;
    setLoading(true); setResult(null);
    try {
      const r = await api.post('/assessment/results/bulk/', {
        series: selectedSeries,
        results: rows.filter(r => r.student && r.unit && r.grade).map(r => ({
          student: parseInt(r.student),
          unit:    parseInt(r.unit),
          grade:   r.grade,
        })),
      });
      setResult(r.data);
    } catch(e) { setResult({ error: 'Bulk entry failed.' }); }
    setLoading(false);
  };

  return (
    <div style={S.card}>
      <div style={S.title}>Bulk Results Entry</div>
      <div style={{ display:'flex', gap:12, marginBottom:20, flexWrap:'wrap' }}>
        <div style={{ flex:1, minWidth:200 }}>
          <label style={S.label}>Programme</label>
          <select value={selectedProg} onChange={e => setProg(e.target.value)} style={S.sel}>
            <option value=''>Select programme...</option>
            {(Array.isArray(programmes) ? programmes : (programmes?.results || [])).map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
          </select>
        </div>
        <div style={{ flex:1, minWidth:200 }}>
          <label style={S.label}>Exam Series</label>
          <select value={selectedSeries} onChange={e => setSelectedSeries(e.target.value)} style={S.sel}>
            <option value=''>Select series...</option>
            {(series || []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>

      {result && (
        <div style={{ background: result.error?'rgba(239,68,68,0.08)':'rgba(0,212,170,0.08)', border:`1px solid ${result.error?'#ef444430':'#00d4aa30'}`, borderRadius:8, padding:14, marginBottom:16 }}>
          {result.error ? <div style={{ color:'#f87171' }}>❌ {result.error}</div> : (
            <>
              <div style={{ color:'#00d4aa', fontWeight:700 }}>✅ {result.message}</div>
              <div style={{ fontSize:'0.75rem', color:'#94a3b8', marginTop:4 }}>
                Created: {result.created} · Updated: {result.updated} · Errors: {result.errors?.length || 0}
              </div>
              {result.newly_completed?.length > 0 && (
                <div style={{ color:'#a78bfa', marginTop:6, fontSize:'0.75rem' }}>
                  🎓 Newly completed: {result.newly_completed.join(', ')}
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div style={{ overflowX:'auto' }}>
        <table style={{ width:'100%', borderCollapse:'collapse' }}>
          <thead>
            <tr style={{ borderBottom:'1px solid #1e2d40' }}>
              {['Student','Unit','Grade',''].map(h => (
                <th key={h} style={{ padding:'8px 10px', textAlign:'left', fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} style={{ borderBottom:'1px solid #0a1220' }}>
                <td style={{ padding:'6px 8px' }}>
                  <select value={row.student} onChange={e => updateRow(i,'student',e.target.value)} style={{ ...S.sel, padding:'6px 10px' }}>
                    <option value=''>Student...</option>
                    {students?.map(s => <option key={s.id} value={s.id}>{s.admission_number} {s.full_name}</option>)}
                  </select>
                </td>
                <td style={{ padding:'6px 8px' }}>
                  <select value={row.unit} onChange={e => updateRow(i,'unit',e.target.value)} style={{ ...S.sel, padding:'6px 10px' }}>
                    <option value=''>Unit...</option>
                    {units.map(u => <option key={u.id} value={u.id}>{u.unit_code}</option>)}
                  </select>
                </td>
                <td style={{ padding:'6px 8px' }}>
                  <select value={row.grade} onChange={e => updateRow(i,'grade',e.target.value)} style={{ ...S.sel, padding:'6px 10px', maxWidth:100 }}>
                    <option value=''>Grade...</option>
                    {['D','C','P','F','ABS','W','X'].map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </td>
                <td style={{ padding:'6px 8px' }}>
                  <button onClick={() => removeRow(i)} style={{ ...S.btn('#ef4444'), padding:'4px 10px' }}>✕</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display:'flex', gap:10, marginTop:14 }}>
        <button onClick={addRow} style={S.btn('#3b82f6')}>+ Add Row</button>
        <button onClick={submit} disabled={loading || !selectedSeries} style={{ ...S.btn('#00d4aa'), padding:'9px 24px' }}>
          {loading ? 'Saving...' : `✓ Save ${rows.filter(r=>r.student&&r.unit&&r.grade).length} Results`}
        </button>
      </div>
    </div>
  );
}

function ExamSeriesManager() {
  const [series, setSeries]   = useState([]);
  const [form, setForm]       = useState({ name:'', year: new Date().getFullYear(), month_start:'', month_end:'' });
  const [msg, setMsg]         = useState('');

  const load = () => api.get('/assessment/series/').then(r => setSeries(r.data.results || r.data));
  useEffect(() => { load(); }, []);

  const create = async () => {
    try {
      await api.post('/assessment/series/', form);
      setMsg('✅ Series created.'); load();
    } catch(e) { setMsg('❌ Failed.'); }
  };

  return (
    <div>
      <div style={{ ...S.card, maxWidth:480, marginBottom:20 }}>
        <div style={S.title}>Create Exam Series</div>
        {msg && <div style={{ color: msg.startsWith('✅')?'#00d4aa':'#f87171', marginBottom:12, fontSize:'0.8rem' }}>{msg}</div>}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={S.label}>Series Name</label>
            <input value={form.name} onChange={e => setForm(f=>({...f,name:e.target.value}))} style={S.inp} placeholder='e.g. July/August 2025 Series' />
          </div>
          <div>
            <label style={S.label}>Year</label>
            <input type='number' value={form.year} onChange={e => setForm(f=>({...f,year:e.target.value}))} style={S.inp} />
          </div>
          <div>
            <label style={S.label}>Start Month</label>
            <input type='number' value={form.month_start} onChange={e => setForm(f=>({...f,month_start:e.target.value}))} style={S.inp} placeholder='7 for July' />
          </div>
        </div>
        <button onClick={create} style={{ ...S.btn('#3b82f6'), marginTop:14 }}>+ Create Series</button>
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {(series || []).map(s => (
          <div key={s.id} style={{ ...S.card, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 20px' }}>
            <span style={{ color:'#fff', fontWeight:600, fontSize:'0.85rem' }}>{s.name}</span>
            {s.results_released
              ? <span style={S.tag('#00d4aa')}>Results Released</span>
              : <span style={S.tag('#f59e0b')}>Pending Release</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function CompletionManager() {
  const [completions, setComp] = useState([]);
  const [loading, setLoading]  = useState(true);
  const [filter, setFilter]    = useState('COMPLETE');

  useEffect(() => {
    api.get(`/assessment/completions/?status=${filter}`).then(r => setComp(r.data)).finally(() => setLoading(false));
  }, [filter]);

  return (
    <div>
      <div style={{ display:'flex', gap:8, marginBottom:16 }}>
        {['COMPLETE','IN_PROGRESS','FAILED'].map(s => (
          <button key={s} onClick={() => setFilter(s)} style={{ ...S.btn(filter===s ? STATUS_COLOR[s]:'#4a6080'), padding:'5px 14px', fontSize:'0.7rem' }}>{s}</button>
        ))}
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {loading ? <div style={S.empty}>Loading...</div> : completions.length === 0 ? <div style={S.empty}>No {filter} students.</div> : completions.map(c => (
          <div key={c.id} style={{ ...S.card, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 20px', borderLeft:`3px solid ${STATUS_COLOR[c.status]}` }}>
            <div>
              <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:600 }}>{c.student_name}</div>
              <div style={{ fontSize:'0.68rem', color:'#4a6080' }}>{c.admission_number} · {c.programme_name}</div>
            </div>
            <div style={{ display:'flex', gap:14, alignItems:'center' }}>
              <div style={{ textAlign:'center' }}>
                <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>Progress</div>
                <div style={{ fontSize:'0.95rem', fontWeight:700, color:STATUS_COLOR[c.status], fontFamily:"system-ui, sans-serif" }}>{c.units_passed}/{c.total_core_units}</div>
              </div>
              <span style={S.tag(STATUS_COLOR[c.status])}>{c.status_display}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CertificateManager() {
  const [certs, setCerts]     = useState([]);
  const [completions, setComp]= useState([]);
  const [selectedStudent, setSel] = useState('');
  const [nationalId, setNatId]= useState('');
  const [msg, setMsg]         = useState('');

  const load = () => {
    api.get('/assessment/certificates/').then(r => setCerts(r.data));
    api.get('/assessment/completions/?status=COMPLETE').then(r => setComp(r.data));
  };
  useEffect(() => { load(); }, []);

  const issue = async () => {
    if (!selectedStudent) return;
    try {
      const r = await api.post('/assessment/certificates/issue/', {
        student_id: selectedStudent,
        student_id_number: nationalId,
      });
      setMsg(`✅ ${r.data.message} — ${r.data.certificate_number}`);
      setSel(''); setNatId(''); load();
    } catch(e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
  };

  // Only show students who don't already have a certificate
  const certStudentIds = new Set(certs.map(c => c.student));
  const eligible = completions.filter(c => !certStudentIds.has(c.student));

  return (
    <div>
      {eligible.length > 0 && (
        <div style={{ ...S.card, maxWidth:500, marginBottom:20 }}>
          <div style={S.title}>Issue Certificate</div>
          {msg && <div style={{ color: msg.startsWith('✅')?'#00d4aa':'#f87171', marginBottom:12, fontSize:'0.8rem' }}>{msg}</div>}
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div>
              <label style={S.label}>Student (Completed)</label>
              <select value={selectedStudent} onChange={e => setSel(e.target.value)} style={S.sel}>
                <option value=''>Select student...</option>
                {eligible.map(c => <option key={c.student} value={c.student}>{c.student_name} ({c.admission_number})</option>)}
              </select>
            </div>
            <div>
              <label style={S.label}>National ID / Birth Cert Number</label>
              <input value={nationalId} onChange={e => setNatId(e.target.value)} style={S.inp} placeholder='Required for certificate' />
            </div>
          </div>
          <button onClick={issue} disabled={!selectedStudent} style={{ ...S.btn('#a78bfa'), marginTop:14, padding:'10px 24px' }}>🎓 Issue Certificate</button>
        </div>
      )}

      <div style={S.card}>
        <div style={S.title}>Issued Certificates ({certs.length})</div>
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {certs.length === 0 ? <div style={S.empty}>No certificates issued yet.</div> : certs.map(c => (
            <div key={c.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 14px', borderRadius:8, background:'rgba(167,139,250,0.05)', border:'1px solid #a78bfa20' }}>
              <div>
                <div style={{ fontSize:'0.82rem', color:'#fff', fontWeight:600 }}>{c.student_name}</div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', fontFamily:'monospace' }}>{c.certificate_number}</div>
              </div>
              <div style={{ textAlign:'right' }}>
                <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{c.programme_name}</div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>{new Date(c.issued_date).toLocaleDateString('en-KE')}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// HOD VIEW — analytics only
// ─────────────────────────────────────────────────────────────
function HODView() {
  const { user } = useAuth();
  const role = user?.role;
  const home = role === 'HOD' ? '/dashboard/hod' : '/dashboard/trainer';
  const assessmentPath = home;
  const navItems = [
    { icon:'⬡', label:'Dashboard',  path:home },
    { icon:'🎓', label:'Assessment', path:assessmentPath },
  ];
  return (
    <DashboardLayout navItems={navItems} title="Assessment Analytics" subtitle="Department Results">
      <AnalyticsPanel />
    </DashboardLayout>
  );
}

function AnalyticsPanel() {
  const [programmes, setProgs]  = useState([]);
  const [series, setSeries]     = useState([]);
  const [prog, setProg]         = useState('');
  const [ser, setSer]           = useState('');
  const [data, setData]         = useState(null);
  const [summary, setSummary]   = useState(null);
  const [loading, setLoading]   = useState(false);

  useEffect(() => {
    api.get('/programmes/').then(r => setProgs(r.data.results || r.data));
    api.get('/assessment/series/').then(r => setSeries(r.data.results || r.data));
  }, []);

  useEffect(() => {
    if (!prog) return;
    setLoading(true);
    const params = new URLSearchParams({ programme: prog });
    if (ser) params.append('series', ser);
    Promise.all([
      api.get(`/assessment/analytics/pass-rates/?${params}`),
      api.get(`/assessment/analytics/completion/?programme=${prog}`),
    ]).then(([pr, cr]) => {
      setData(pr.data);
      setSummary(cr.data);
    }).finally(() => setLoading(false));
  }, [prog, ser]);

  return (
    <div>
      <div style={{ display:'flex', gap:10, marginBottom:20 }}>
        <select value={prog} onChange={e => setProg(e.target.value)} style={{ ...S.sel, maxWidth:260 }}>
          <option value=''>Select programme...</option>
          {((data?.programmes || data) || []).map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
        </select>
        <select value={ser} onChange={e => setSer(e.target.value)} style={{ ...S.sel, maxWidth:220 }}>
          <option value=''>All Series</option>
          {(series || []).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      {loading && <div style={S.empty}>Loading analytics...</div>}

      {summary && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(150px,1fr))', gap:12, marginBottom:20 }}>
          {[
            ['Total Students', summary.total, '#fff'],
            ['Completed', summary.complete, '#00d4aa'],
            ['In Progress', summary.in_progress, '#f59e0b'],
            ['Has Failed Units', summary.has_failed_units, '#ef4444'],
            ['Certs Issued', summary.certs_issued, '#a78bfa'],
            ['Near Completion', summary.near_completion, '#3b82f6'],
          ].map(([k,v,c]) => (
            <div key={k} style={{ ...S.card, textAlign:'center' }}>
              <div style={{ fontSize:'1.5rem', fontWeight:800, color:c, fontFamily:"system-ui, sans-serif" }}>{v}</div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:4 }}>{k}</div>
            </div>
          ))}
        </div>
      )}

      {data && (
        <div style={S.card}>
          <div style={S.title}>Pass Rate by Unit {data.summary && `— Avg ${data.summary.avg_pass_rate}%`}</div>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {data.units.map(u => (
              <div key={u.unit_id} style={{ padding:'10px 14px', borderRadius:8, background: u.flag?'rgba(239,68,68,0.05)':'rgba(255,255,255,0.02)', border:`1px solid ${u.flag?'#ef444430':'#111e30'}` }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                  <div>
                    <span style={{ fontSize:'0.65rem', color:'#4a6080', fontFamily:'monospace', marginRight:8 }}>{u.unit_code}</span>
                    <span style={{ fontSize:'0.8rem', color:'#e2e8f0' }}>{u.unit_name}</span>
                    {u.flag && <span style={{ ...S.tag('#ef4444'), marginLeft:8 }}>⚠️ Below 50%</span>}
                  </div>
                  <span style={{ fontSize:'1rem', fontWeight:700, color: u.pass_rate===null?'#4a6080':u.pass_rate>=70?'#00d4aa':u.pass_rate>=50?'#f59e0b':'#ef4444', fontFamily:"system-ui, sans-serif" }}>
                    {u.pass_rate !== null ? `${u.pass_rate}%` : 'No data'}
                  </span>
                </div>
                {u.pass_rate !== null && (
                  <div style={{ height:4, background:'#111e30', borderRadius:2 }}>
                    <div style={{ height:'100%', width:`${u.pass_rate}%`, background: u.pass_rate>=70?'#00d4aa':u.pass_rate>=50?'#f59e0b':'#ef4444', borderRadius:2 }} />
                  </div>
                )}
                <div style={{ display:'flex', gap:12, marginTop:6, fontSize:'0.62rem', color:'#4a6080' }}>
                  <span>Total: {u.total}</span>
                  <span style={{ color:'#00d4aa' }}>Passed: {u.passed}</span>
                  <span style={{ color:'#ef4444' }}>Failed: {u.failed}</span>
                  <span>Absent: {u.absent}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Shared ────────────────────────────────────────────────────
function TabBar({ tabs, active, setActive }) {
  return (
    <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => setActive(t.id)}
          style={{ padding:'10px 18px', background:'none', border:'none', cursor:'pointer', fontSize:'0.8rem', whiteSpace:'nowrap', borderBottom: active===t.id?'2px solid #3b82f6':'2px solid transparent', color: active===t.id?'#fff':'#4a6080' }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}