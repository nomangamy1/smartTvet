/**
 * AttachmentPage.jsx — SmartTVET Module 11
 * ==========================================
 * Student view:
 *   - Current placement status
 *   - AI-generated attachment recommendations (location-spread, saturation-aware)
 *   - Weekly report submission
 *   - Report history
 *
 * HOD / Staff view:
 *   - All placements overview
 *   - Saturation map (which companies/counties have too many students)
 *   - Assign student to company
 *   - Company directory + add new company
 */
import { useState, useEffect, useContext } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

// ── Styles ────────────────────────────────────────────────────
const S = {
  card:    { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title:   { margin:'0 0 4px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" },
  sub:     { fontSize:'0.68rem', color:'#4a6080', marginBottom:16 },
  label:   { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp:     { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  sel:     { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%' },
  btn:     (c='#3b82f6') => ({ padding:'9px 20px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.78rem', fontWeight:600 }),
  btnFill: (c) => ({ padding:'10px 24px', borderRadius:8, border:'none', background:c, color:'#fff', cursor:'pointer', fontSize:'0.8rem', fontWeight:700 }),
  tag:     (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c, display:'inline-block' }),
  empty:   { textAlign:'center', padding:'50px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  grid2:   { display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 },
  ok:      { padding:'10px 14px', background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa30', borderRadius:8, color:'#00d4aa', fontSize:'0.78rem', marginBottom:12 },
  err:     { padding:'10px 14px', background:'rgba(239,68,68,0.08)', border:'1px solid #ef444430', borderRadius:8, color:'#f87171', fontSize:'0.78rem', marginBottom:12 },
};

const STATUS_COLOR = {
  SEARCHING:'#4a6080', APPLIED:'#f59e0b', CONFIRMED:'#3b82f6',
  ONGOING:'#00d4aa', COMPLETED:'#a78bfa', CANCELLED:'#ef4444',
};

const SECTOR_LABELS = {
  MANUFACTURING:'Manufacturing', ELECTRICAL:'Electrical & Power',
  ICT:'ICT & Computing', AUTOMOTIVE:'Automotive', CONSTRUCTION:'Construction',
  HOSPITALITY:'Hospitality', FASHION:'Fashion & Design',
  GOVERNMENT:'Government', PARASTATAL:'Parastatal', NGO:'NGO', OTHER:'Other',
};

export default function AttachmentPage() {
  const { user } = useContext(AuthContext);
  const role     = user?.role;

  const studentNav = [
    { icon:'⬡', label:'Dashboard',    path:'/dashboard/student' },
    { icon:'🔗', label:'Attachment',   path:'/dashboard/student/attachment' },
    { icon:'💼', label:'Jobs',         path:'/dashboard/student/jobs' },
    { icon:'🎓', label:'Assessment',   path:'/dashboard/student/assessment' },
  ];
  const staffNav = [
    { icon:'⬡', label:'Dashboard',    path:`/dashboard/${role==='HOD'?'hod':'registrar'}` },
    { icon:'🔗', label:'Attachment',   path:'/dashboard/hod/attachment' },
    { icon:'📊', label:'Analytics',    path:'/dashboard/hod/analytics' },
    { icon:'🏅', label:'Competency',   path:'/dashboard/trainer/competencies' },
  ];

  if (role === 'STUDENT' || role === 'ALUMNI') {
    return (
      <DashboardLayout navItems={studentNav} title="Industrial Attachment" subtitle="Find your placement · Submit reports · Track progress">
        <StudentAttachmentView />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout navItems={staffNav} title="Attachment Management" subtitle="Placements · Saturation · Company directory">
      <StaffAttachmentView />
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// STUDENT VIEW
// ─────────────────────────────────────────────────────────────
function StudentAttachmentView() {
  const [tab, setTab]             = useState('status');
  const [placement, setPlacement] = useState(null);
  const [loading, setLoading]     = useState(true);

  const load = () => {
    api.get('/attachment/my/').then(r => {
      setPlacement(r.data);
    }).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const tabs = [
    { id:'status',          label:'📍 My Placement' },
    { id:'recommendations', label:'✦ AI Recommendations' },
    { id:'reports',         label:'📋 Weekly Reports' },
  ];

  return (
    <div>
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 20px', background:'none', border:'none', cursor:'pointer', fontSize:'0.82rem', whiteSpace:'nowrap', borderBottom: tab===t.id?'2px solid #3b82f6':'2px solid transparent', color: tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'status'          && <PlacementStatus placement={placement} loading={loading} onRefresh={load} />}
      {tab === 'recommendations' && <AIRecommendations />}
      {tab === 'reports'         && <WeeklyReports placement={placement} />}
    </div>
  );
}

function PlacementStatus({ placement, loading, onRefresh }) {
  const [updating, setUpdating] = useState(false);
  const [msg, setMsg]           = useState('');
  const [form, setForm]         = useState({ status:'', supervisor_name:'', supervisor_phone:'' });

  if (loading) return <div style={S.empty}>Loading your placement...</div>;

  const p      = placement?.placement;
  const status = placement?.status || 'SEARCHING';

  const update = async () => {
    if (!p) return;
    setUpdating(true);
    try {
      await api.put(`/attachment/${p.id}/update/`, form);
      setMsg('✅ Updated.'); onRefresh();
    } catch { setMsg('❌ Failed.'); }
    setUpdating(false);
  };

  return (
    <div>
      {/* Status banner */}
      <div style={{ ...S.card, borderTop:`3px solid ${STATUS_COLOR[status]}`, marginBottom:16 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:12 }}>
          <div>
            <div style={{ fontSize:'1rem', fontWeight:800, color:'#fff', fontFamily:"'Syne',sans-serif" }}>
              {status === 'SEARCHING'  && '🔍 Searching for Placement'}
              {status === 'APPLIED'    && '📨 Application Sent'}
              {status === 'CONFIRMED'  && '✅ Placement Confirmed'}
              {status === 'ONGOING'    && '🏭 Currently on Attachment'}
              {status === 'COMPLETED'  && '🎓 Attachment Completed'}
              {status === 'CANCELLED'  && '❌ Cancelled'}
            </div>
            <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:4 }}>
              {status === 'SEARCHING'  && 'Use the AI Recommendations tab to find suitable companies.'}
              {status === 'CONFIRMED'  && `Starting ${p?.start_date || 'soon'} · ${p?.expected_weeks || 12} weeks`}
              {status === 'ONGOING'    && `Week ${Math.ceil((new Date()-new Date(p?.start_date))/604800000)} of ${p?.expected_weeks}`}
              {status === 'COMPLETED'  && 'Your attachment is complete. Remember to submit your final report.'}
            </div>
          </div>
          <span style={S.tag(STATUS_COLOR[status])}>{status}</span>
        </div>
      </div>

      {p && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:16 }}>
          {/* Company info */}
          <div style={S.card}>
            <div style={S.title}>Company</div>
            <div style={{ marginTop:10, display:'flex', flexDirection:'column', gap:8 }}>
              {[
                ['🏢', 'Company',    p.company],
                ['📍', 'Location',   p.company_county],
                ['⚙️', 'Sector',     SECTOR_LABELS[p.sector] || p.sector],
                ['📅', 'Start',      p.start_date || '—'],
                ['📅', 'End',        p.end_date || '—'],
                ['⏱️', 'Duration',   p.expected_weeks ? `${p.expected_weeks} weeks` : '—'],
              ].map(([icon, k, v]) => (
                <div key={k} style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
                  <span style={{ fontSize:'0.8rem', width:18 }}>{icon}</span>
                  <div>
                    <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>{k}</div>
                    <div style={{ fontSize:'0.78rem', color:'#fff', fontWeight:600 }}>{v || '—'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Supervisor info */}
          <div style={S.card}>
            <div style={S.title}>Supervisor</div>
            <div style={{ marginTop:10, display:'flex', flexDirection:'column', gap:8 }}>
              {[
                ['👤', 'Name',  p.supervisor_name  || '—'],
                ['📱', 'Phone', p.supervisor_phone || '—'],
                ['📊', 'Score', p.supervisor_score ? `${p.supervisor_score}/10` : 'Not yet rated'],
              ].map(([icon, k, v]) => (
                <div key={k} style={{ display:'flex', gap:8, alignItems:'flex-start' }}>
                  <span style={{ fontSize:'0.8rem', width:18 }}>{icon}</span>
                  <div>
                    <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>{k}</div>
                    <div style={{ fontSize:'0.78rem', color:'#fff', fontWeight:600 }}>{v}</div>
                  </div>
                </div>
              ))}
            </div>
            {status === 'ONGOING' && (
              <div style={{ marginTop:14, borderTop:'1px solid #111e30', paddingTop:12 }}>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', marginBottom:8 }}>Update supervisor details</div>
                {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
                <div style={{ marginBottom:8 }}>
                  <label style={S.label}>Supervisor name</label>
                  <input value={form.supervisor_name} onChange={e => setForm(f=>({...f, supervisor_name:e.target.value}))} style={S.inp} placeholder={p.supervisor_name || 'Enter name'} />
                </div>
                <div style={{ marginBottom:10 }}>
                  <label style={S.label}>Supervisor phone</label>
                  <input value={form.supervisor_phone} onChange={e => setForm(f=>({...f, supervisor_phone:e.target.value}))} style={S.inp} placeholder={p.supervisor_phone || '07XX XXX XXX'} />
                </div>
                <button onClick={update} disabled={updating} style={S.btnFill('#3b82f6')}>
                  {updating ? 'Saving...' : 'Save'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CDACC note */}
      <div style={{ ...S.card, background:'rgba(59,130,246,0.05)', border:'1px solid rgba(59,130,246,0.2)' }}>
        <div style={{ fontSize:'0.72rem', fontWeight:700, color:'#3b82f6', marginBottom:8 }}>📋 ABOUT INDUSTRIAL ATTACHMENT</div>
        {[
          'Industrial attachment is a required part of your CDACC programme — usually after your 3rd semester.',
          'Duration is typically 12 weeks (3 months) of supervised work at a registered company.',
          'You must submit weekly reports during your attachment — use the Weekly Reports tab.',
          'Your supervisor will rate your performance at the end — this feeds into your CDACC record.',
          'Use the AI Recommendations tab to find suitable companies near you.',
        ].map((item, i) => (
          <div key={i} style={{ fontSize:'0.73rem', color:'#94a3b8', padding:'5px 0', borderBottom:'1px solid #0a1220' }}>{item}</div>
        ))}
      </div>
    </div>
  );
}

function AIRecommendations() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const load = (refresh=false) => {
    setLoading(true);
    api.get(`/attachment/my-recommendations/${refresh?'?refresh=1':''}`).then(r => setData(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  if (loading) return (
    <div style={{ ...S.card, textAlign:'center', padding:50 }}>
      <div style={{ fontSize:'0.85rem', color:'#8b5cf6', marginBottom:8 }}>✦ AI is searching for attachment opportunities...</div>
      <div style={{ fontSize:'0.72rem', color:'#4a6080' }}>Looking across Kenya for companies matching your skills and units. Checking saturation across counties.</div>
    </div>
  );

  const recs = data?.recommendations || [];

  return (
    <div>
      <div style={{ ...S.card, background:'rgba(99,102,241,0.05)', border:'1px solid rgba(99,102,241,0.2)', marginBottom:16, padding:'14px 18px' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div>
            <div style={{ fontSize:'0.75rem', fontWeight:700, color:'#a78bfa', marginBottom:3 }}>✦ AI ATTACHMENT RECOMMENDATIONS</div>
            <div style={{ fontSize:'0.72rem', color:'#94a3b8', lineHeight:1.5 }}>
              Companies spread across different counties so RVTTI students don't saturate one area.
              Based on your completed units and programme.
            </div>
          </div>
          <button onClick={() => load(true)} style={S.btn('#a78bfa')}>↺ Refresh</button>
        </div>
      </div>

      {recs.length === 0 ? (
        <div style={S.empty}>No recommendations found. Try refreshing or check back when you are closer to your attachment semester.</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {recs.map((rec, i) => (
            <div key={i} style={{ ...S.card, cursor:'pointer', borderLeft:`3px solid ${rec.is_verified ? '#00d4aa' : '#f59e0b'}` }}
              onClick={() => setSelected(selected === i ? null : i)}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                <div>
                  <div style={{ fontSize:'0.9rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" }}>{rec.company_name}</div>
                  <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:3 }}>
                    📍 {rec.town ? `${rec.town}, ` : ''}{rec.county} · {SECTOR_LABELS[rec.sector] || rec.sector}
                  </div>
                  {rec.distance_from_eldoret && (
                    <div style={{ fontSize:'0.65rem', color:'#2d4a6e', marginTop:2 }}>🚗 {rec.distance_from_eldoret} from Eldoret</div>
                  )}
                </div>
                <div style={{ display:'flex', gap:8, alignItems:'flex-start', flexDirection:'column' }}>
                  {rec.is_verified
                    ? <span style={S.tag('#00d4aa')}>✓ Verified</span>
                    : <span style={S.tag('#f59e0b')}>Unverified</span>
                  }
                  {rec.source === 'RVTTI database'
                    ? <span style={S.tag('#3b82f6')}>Known company</span>
                    : <span style={S.tag('#a78bfa')}>AI found</span>
                  }
                </div>
              </div>

              {/* Expanded detail */}
              {selected === i && (
                <div style={{ marginTop:14, borderTop:'1px solid #111e30', paddingTop:14 }}>
                  <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.6, marginBottom:10 }}>
                    <strong style={{ color:'#fff' }}>Why suitable:</strong> {rec.why_suitable}
                  </div>
                  {rec.interest_match && (
                    <div style={{ fontSize:'0.75rem', color:'#a78bfa', marginBottom:8 }}>
                      ✦ {rec.interest_match}
                    </div>
                  )}
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:12 }}>
                    {rec.contact_person && (
                      <div>
                        <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>Contact person</div>
                        <div style={{ fontSize:'0.78rem', color:'#fff' }}>{rec.contact_person}</div>
                      </div>
                    )}
                    {rec.contact_phone && (
                      <div>
                        <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>Phone</div>
                        <div style={{ fontSize:'0.78rem', color:'#fff' }}>{rec.contact_phone}</div>
                      </div>
                    )}
                    {rec.contact_email && (
                      <div>
                        <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>Email</div>
                        <div style={{ fontSize:'0.78rem', color:'#3b82f6' }}>{rec.contact_email}</div>
                      </div>
                    )}
                    {rec.capacity_estimate && (
                      <div>
                        <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>Typical capacity</div>
                        <div style={{ fontSize:'0.78rem', color:'#fff' }}>{rec.capacity_estimate}</div>
                      </div>
                    )}
                  </div>
                  {rec.how_to_apply && (
                    <div style={{ padding:'10px 14px', background:'rgba(0,212,170,0.06)', border:'1px solid rgba(0,212,170,0.2)', borderRadius:8, marginBottom:10 }}>
                      <div style={{ fontSize:'0.62rem', color:'#00d4aa', fontWeight:700, marginBottom:3 }}>HOW TO APPLY</div>
                      <div style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{rec.how_to_apply}</div>
                    </div>
                  )}
                  {rec.source_url && rec.source_url !== 'RVTTI database' && (
                    <a href={rec.source_url} target='_blank' rel='noopener noreferrer'
                      style={{ fontSize:'0.68rem', color:'#3b82f6' }}>🔗 Source: {rec.source_url.slice(0,60)}</a>
                  )}
                  <div style={{ marginTop:12 }}>
                    <button
                      onClick={e => { e.stopPropagation(); api.put(`/attachment/${rec.id}/update/`, {status:'APPLIED'}); }}
                      style={S.btnFill('#3b82f6')}>
                      📨 Mark as Applied
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function WeeklyReports({ placement }) {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm]       = useState({ report_type:'WEEKLY', week_number:'', activities:'', skills_practiced:'', challenges:'' });
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg]         = useState('');
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const loadReports = () => {
    api.get('/attachment/my-reports/').then(r => setReports(r.data)).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { loadReports(); }, []);

  const submit = async () => {
    if (!form.activities) return setMsg('❌ Activities field is required.');
    setSubmitting(true); setMsg('');
    try {
      await api.post('/attachment/reports/', form);
      setMsg('✅ Report submitted successfully.');
      setForm(f => ({...f, week_number:'', activities:'', skills_practiced:'', challenges:''}));
      loadReports();
    } catch(e) { setMsg(e.response?.data?.error || '❌ Failed to submit.'); }
    setSubmitting(false);
  };

  const p = placement?.placement;
  const isOngoing = placement?.status === 'ONGOING';

  return (
    <div>
      {/* Submit form */}
      {isOngoing ? (
        <div style={{ ...S.card, marginBottom:16 }}>
          <div style={S.title}>Submit Report</div>
          <div style={S.sub}>Submit your weekly report to keep RVTTI updated on your progress.</div>
          {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Report Type</label>
                <select value={form.report_type} onChange={e => set('report_type',e.target.value)} style={S.sel}>
                  <option value='WEEKLY'>Weekly Report</option>
                  <option value='MONTHLY'>Monthly Report</option>
                  <option value='FINAL'>Final Report</option>
                </select>
              </div>
              <div>
                <label style={S.label}>Week Number</label>
                <input type='number' value={form.week_number} onChange={e => set('week_number',e.target.value)} style={S.inp} placeholder='e.g. 3' min='1' max='16' />
              </div>
            </div>
            <div>
              <label style={S.label}>Activities This Week *</label>
              <textarea value={form.activities} onChange={e => set('activities',e.target.value)} style={{ ...S.inp, minHeight:80, resize:'vertical' }} placeholder='Describe what you did — tasks, observations, procedures...' />
            </div>
            <div>
              <label style={S.label}>CDACC Skills Practiced</label>
              <textarea value={form.skills_practiced} onChange={e => set('skills_practiced',e.target.value)} style={{ ...S.inp, minHeight:60, resize:'vertical' }} placeholder='Which units from your programme did you apply this week?' />
            </div>
            <div>
              <label style={S.label}>Challenges Faced</label>
              <textarea value={form.challenges} onChange={e => set('challenges',e.target.value)} style={{ ...S.inp, minHeight:60, resize:'vertical' }} placeholder='Any difficulties or things you need support with?' />
            </div>
          </div>
          <button onClick={submit} disabled={submitting} style={{ ...S.btnFill('#3b82f6'), marginTop:14 }}>
            {submitting ? 'Submitting...' : '✓ Submit Report'}
          </button>
        </div>
      ) : (
        <div style={{ ...S.card, marginBottom:16, background:'rgba(74,96,128,0.08)', border:'1px solid rgba(74,96,128,0.2)' }}>
          <div style={{ fontSize:'0.78rem', color:'#4a6080' }}>
            You can submit reports once your attachment is confirmed and active.
          </div>
        </div>
      )}

      {/* Reports history */}
      <div>
        <div style={{ fontSize:'0.65rem', color:'#4a6080', letterSpacing:'0.1em', textTransform:'uppercase', marginBottom:12 }}>
          Submitted Reports ({reports.length})
        </div>
        {loading ? <div style={S.empty}>Loading reports...</div> : reports.length === 0 ? (
          <div style={S.empty}>No reports submitted yet.</div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {reports.map(r => (
              <div key={r.id} style={{ ...S.card, borderLeft:`3px solid ${r.report_type==='FINAL'?'#a78bfa':r.report_type==='MONTHLY'?'#3b82f6':'#00d4aa'}` }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                  <div>
                    <span style={S.tag(r.report_type==='FINAL'?'#a78bfa':r.report_type==='MONTHLY'?'#3b82f6':'#00d4aa')}>
                      {r.report_type}
                    </span>
                    {r.week_number && <span style={{ fontSize:'0.7rem', color:'#4a6080', marginLeft:8 }}>Week {r.week_number}</span>}
                  </div>
                  <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>
                    {new Date(r.submitted_at).toLocaleDateString('en-KE', { day:'numeric', month:'short', year:'numeric' })}
                  </span>
                </div>
                <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.6, marginBottom:6 }}>
                  <strong style={{ color:'#fff', fontSize:'0.7rem' }}>Activities:</strong> {r.activities}
                </div>
                {r.skills_practiced && (
                  <div style={{ fontSize:'0.72rem', color:'#4a6080' }}>
                    <strong style={{ color:'#3b82f6', fontSize:'0.65rem' }}>Skills:</strong> {r.skills_practiced}
                  </div>
                )}
                {r.supervisor_comment && (
                  <div style={{ marginTop:8, padding:'8px 12px', background:'rgba(99,102,241,0.08)', borderRadius:6 }}>
                    <div style={{ fontSize:'0.6rem', color:'#a78bfa', fontWeight:700, marginBottom:3 }}>SUPERVISOR COMMENT</div>
                    <div style={{ fontSize:'0.73rem', color:'#94a3b8' }}>{r.supervisor_comment}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// STAFF / HOD VIEW
// ─────────────────────────────────────────────────────────────
function StaffAttachmentView() {
  const [tab, setTab] = useState('placements');

  const tabs = [
    { id:'placements',  label:'👥 All Placements' },
    { id:'saturation',  label:'📊 Saturation Map' },
    { id:'assign',      label:'➕ Assign Student' },
    { id:'companies',   label:'🏢 Companies' },
  ];

  return (
    <div>
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding:'10px 20px', background:'none', border:'none', cursor:'pointer', fontSize:'0.82rem', whiteSpace:'nowrap', borderBottom: tab===t.id?'2px solid #3b82f6':'2px solid transparent', color: tab===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'placements' && <AllPlacements />}
      {tab === 'saturation' && <SaturationMap />}
      {tab === 'assign'     && <AssignStudent />}
      {tab === 'companies'  && <CompanyDirectory />}
    </div>
  );
}

function AllPlacements() {
  const [placements, setPlacements] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [filter, setFilter]         = useState('');
  const [statusFilter, setStatus]   = useState('ALL');

  useEffect(() => {
    const q = statusFilter !== 'ALL' ? `?status=${statusFilter}` : '';
    api.get(`/attachment/${q}`).then(r => setPlacements(r.data)).catch(() => []).finally(() => setLoading(false));
  }, [statusFilter]);

  const filtered = filter
    ? placements.filter(p => p.student_name?.toLowerCase().includes(filter.toLowerCase()) || p.company?.toLowerCase().includes(filter.toLowerCase()))
    : placements;

  return (
    <div>
      <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
        {['ALL','SEARCHING','CONFIRMED','ONGOING','COMPLETED'].map(s => (
          <button key={s} onClick={() => setStatus(s)}
            style={{ ...S.btn(statusFilter===s ? STATUS_COLOR[s]||'#3b82f6' : '#4a6080'), padding:'5px 12px', fontSize:'0.7rem' }}>
            {s}
          </button>
        ))}
        <input value={filter} onChange={e => setFilter(e.target.value)} style={{ ...S.inp, maxWidth:220 }} placeholder='Search name or company...' />
      </div>

      {loading ? <div style={S.empty}>Loading placements...</div> : filtered.length === 0 ? (
        <div style={S.empty}>No placements found.</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {filtered.map(p => (
            <div key={p.id} style={{ ...S.card, borderLeft:`3px solid ${STATUS_COLOR[p.status]||'#4a6080'}`, padding:'12px 20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                <div>
                  <div style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{p.student_name}</div>
                  <div style={{ fontSize:'0.7rem', color:'#4a6080', marginTop:2 }}>
                    {p.admission_number} · {p.programme} · {p.company || 'No company assigned'}
                    {p.county && ` · ${p.county}`}
                  </div>
                  <div style={{ fontSize:'0.65rem', color:'#2d4a6e', marginTop:2 }}>
                    {p.start_date && `${p.start_date} → ${p.end_date || 'ongoing'}`}
                  </div>
                </div>
                <div style={{ display:'flex', gap:8, alignItems:'center' }}>
                  {p.supervisor_score && <span style={S.tag('#a78bfa')}>{p.supervisor_score}/10</span>}
                  {p.was_hired_after === true  && <span style={S.tag('#00d4aa')}>Hired ✓</span>}
                  {p.was_hired_after === false && <span style={S.tag('#4a6080')}>Not hired</span>}
                  <span style={S.tag(STATUS_COLOR[p.status]||'#4a6080')}>{p.status}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SaturationMap() {
  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/attachment/saturation/').then(r => setData(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={S.empty}>Loading saturation data...</div>;
  if (!data)   return <div style={S.empty}>No data available.</div>;

  const maxCount = Math.max(...(data.by_county || []).map(c => c.count), 1);

  return (
    <div>
      <div style={{ ...S.card, marginBottom:16 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14 }}>
          <div style={S.title}>County Distribution</div>
          <span style={S.tag('#3b82f6')}>{data.total_on_attachment} students on attachment</span>
        </div>
        {data.by_county?.length === 0 ? (
          <div style={S.empty}>No ongoing placements yet.</div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {data.by_county?.map(c => (
              <div key={c.county}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                  <span style={{ fontSize:'0.78rem', color:'#94a3b8' }}>📍 {c.county}</span>
                  <span style={{ fontSize:'0.78rem', color:'#fff', fontWeight:600 }}>{c.count} student{c.count !== 1 ? 's' : ''}</span>
                </div>
                <div style={{ height:6, background:'#111e30', borderRadius:3 }}>
                  <div style={{ height:'100%', width:`${(c.count/maxCount)*100}%`, background: c.count >= 4 ? '#ef4444' : c.count >= 2 ? '#f59e0b' : '#00d4aa', borderRadius:3 }} />
                </div>
              </div>
            ))}
          </div>
        )}
        <div style={{ display:'flex', gap:12, marginTop:12 }}>
          {[['#00d4aa','1 student'],['#f59e0b','2-3 students'],['#ef4444','4+ students (high)']].map(([c,l]) => (
            <div key={l} style={{ display:'flex', gap:5, alignItems:'center' }}>
              <div style={{ width:10, height:10, borderRadius:2, background:c }} />
              <span style={{ fontSize:'0.62rem', color:'#4a6080' }}>{l}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Per company */}
      <div style={S.card}>
        <div style={{ ...S.title, marginBottom:14 }}>Company Occupancy</div>
        {data.by_company?.length === 0 ? (
          <div style={S.empty}>No ongoing placements yet.</div>
        ) : (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {data.by_company?.map(c => {
              const isFull = c.students.length >= c.capacity;
              return (
                <div key={c.company} style={{ ...S.card, borderLeft:`3px solid ${isFull?'#ef4444':'#00d4aa'}`, padding:'12px 16px' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                    <div>
                      <div style={{ fontSize:'0.82rem', fontWeight:700, color:'#fff' }}>{c.company}</div>
                      <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:2 }}>{c.county} · {SECTOR_LABELS[c.sector]||c.sector}</div>
                    </div>
                    <div style={{ textAlign:'right' }}>
                      <span style={S.tag(isFull?'#ef4444':'#00d4aa')}>{c.students.length}/{c.capacity}</span>
                      {isFull && <div style={{ fontSize:'0.6rem', color:'#ef4444', marginTop:3 }}>At capacity</div>}
                    </div>
                  </div>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                    {c.students.map((s, i) => (
                      <div key={i} style={{ padding:'3px 10px', borderRadius:6, background:'rgba(59,130,246,0.08)', border:'1px solid rgba(59,130,246,0.2)' }}>
                        <span style={{ fontSize:'0.68rem', color:'#94a3b8' }}>{s.name}</span>
                        <span style={{ fontSize:'0.62rem', color:'#3b82f6', marginLeft:6 }}>{s.programme}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function AssignStudent() {
  const [students, setStudents]   = useState([]);
  const [companies, setCompanies] = useState([]);
  const [form, setForm]           = useState({ student_id:'', company_id:'', start_date:'', end_date:'', expected_weeks:12, supervisor_name:'', supervisor_phone:'', supervisor_email:'', notes:'' });
  const [loading, setLoading]     = useState(false);
  const [msg, setMsg]             = useState('');
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(() => {
    api.get('/students/?status=ACTIVE').then(r => setStudents(r.data)).catch(() => {});
    api.get('/attachment/companies/').then(r => setCompanies(r.data)).catch(() => {});
  }, []);

  const submit = async () => {
    if (!form.student_id || !form.company_id) return setMsg('❌ Student and company required.');
    setLoading(true); setMsg('');
    try {
      const r = await api.post('/attachment/assign/', form);
      setMsg(`✅ ${r.data.message}`);
      setForm(f => ({...f, student_id:'', supervisor_name:'', supervisor_phone:'', supervisor_email:'', notes:''}));
    } catch(e) { setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setLoading(false);
  };

  const selectedCompany = companies.find(c => String(c.id) === String(form.company_id));

  return (
    <div style={{ maxWidth:560 }}>
      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
      <div style={S.card}>
        <div style={S.title}>Assign Student to Company</div>
        <div style={S.sub}>Manually confirm a student's attachment placement.</div>

        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          <div>
            <label style={S.label}>Student *</label>
            <select value={form.student_id} onChange={e => set('student_id',e.target.value)} style={S.sel}>
              <option value=''>Select student...</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.full_name} ({s.admission_number})</option>)}
            </select>
          </div>

          <div>
            <label style={S.label}>Company *</label>
            <select value={form.company_id} onChange={e => set('company_id',e.target.value)} style={S.sel}>
              <option value=''>Select company...</option>
              {companies.map(c => (
                <option key={c.id} value={c.id} disabled={c.is_saturated}>
                  {c.name} — {c.county} {c.is_saturated ? '(FULL)' : `(${c.current_students}/${c.max_students})`}
                </option>
              ))}
            </select>
            {selectedCompany && (
              <div style={{ marginTop:5, fontSize:'0.68rem', color: selectedCompany.is_saturated ? '#ef4444' : '#00d4aa' }}>
                {selectedCompany.is_saturated
                  ? `⚠ This company is at full capacity (${selectedCompany.max_students} students)`
                  : `✓ Space available — ${selectedCompany.max_students - selectedCompany.current_students} slot(s) remaining`}
              </div>
            )}
          </div>

          <div style={S.grid2}>
            <div>
              <label style={S.label}>Start Date</label>
              <input type='date' value={form.start_date} onChange={e => set('start_date',e.target.value)} style={S.inp} />
            </div>
            <div>
              <label style={S.label}>End Date</label>
              <input type='date' value={form.end_date} onChange={e => set('end_date',e.target.value)} style={S.inp} />
            </div>
          </div>

          <div>
            <label style={S.label}>Expected Duration (weeks)</label>
            <input type='number' value={form.expected_weeks} onChange={e => set('expected_weeks',e.target.value)} style={S.inp} />
          </div>

          <div style={{ borderTop:'1px solid #111e30', paddingTop:12 }}>
            <div style={{ fontSize:'0.65rem', color:'#4a6080', fontWeight:700, marginBottom:10 }}>SUPERVISOR DETAILS</div>
            <div style={S.grid2}>
              <div>
                <label style={S.label}>Supervisor Name</label>
                <input value={form.supervisor_name} onChange={e => set('supervisor_name',e.target.value)} style={S.inp} placeholder='John Ochieng' />
              </div>
              <div>
                <label style={S.label}>Supervisor Phone</label>
                <input value={form.supervisor_phone} onChange={e => set('supervisor_phone',e.target.value)} style={S.inp} placeholder='07XX XXX XXX' />
              </div>
            </div>
          </div>

          <div>
            <label style={S.label}>Notes</label>
            <textarea value={form.notes} onChange={e => set('notes',e.target.value)} style={{ ...S.inp, minHeight:60, resize:'vertical' }} placeholder='Any special notes about this placement...' />
          </div>
        </div>

        <button onClick={submit} disabled={loading} style={{ ...S.btnFill('#00d4aa'), marginTop:16, width:'100%' }}>
          {loading ? 'Assigning...' : '✓ Confirm Placement'}
        </button>
      </div>
    </div>
  );
}

function CompanyDirectory() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [showAdd, setShowAdd]     = useState(false);
  const [filter, setFilter]       = useState('');
  const [form, setForm]           = useState({ name:'', sector:'ELECTRICAL', county:'', town:'', contact_person:'', contact_phone:'', contact_email:'', website:'', max_students:2 });
  const [saving, setSaving]       = useState(false);
  const [msg, setMsg]             = useState('');
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const load = () => { api.get('/attachment/companies/').then(r => setCompanies(r.data)).catch(() => {}).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);

  const filtered = filter
    ? companies.filter(c => c.name.toLowerCase().includes(filter.toLowerCase()) || c.county.toLowerCase().includes(filter.toLowerCase()))
    : companies;

  const save = async () => {
    if (!form.name || !form.county) return setMsg('❌ Name and county required.');
    setSaving(true); setMsg('');
    try {
      await api.post('/attachment/companies/', form);
      setMsg('✅ Company added.');
      setShowAdd(false); load();
    } catch(e) { setMsg(`❌ ${e.response?.data?.error||'Failed.'}`); }
    setSaving(false);
  };

  return (
    <div>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:14, flexWrap:'wrap', gap:10 }}>
        <input value={filter} onChange={e => setFilter(e.target.value)} style={{ ...S.inp, maxWidth:260 }} placeholder='Search by name or county...' />
        <button onClick={() => setShowAdd(!showAdd)} style={S.btnFill('#3b82f6')}>
          {showAdd ? '✕ Cancel' : '+ Add Company'}
        </button>
      </div>

      {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

      {showAdd && (
        <div style={{ ...S.card, marginBottom:16, border:'1px solid rgba(59,130,246,0.3)' }}>
          <div style={{ ...S.title, marginBottom:14 }}>Add New Company</div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <div style={{ gridColumn:'1/-1' }}><label style={S.label}>Company Name *</label><input value={form.name} onChange={e=>set('name',e.target.value)} style={S.inp} placeholder='e.g. Kenya Power Eldoret' /></div>
            <div><label style={S.label}>Sector *</label>
              <select value={form.sector} onChange={e=>set('sector',e.target.value)} style={S.sel}>
                {Object.entries(SECTOR_LABELS).map(([v,l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div><label style={S.label}>County *</label><input value={form.county} onChange={e=>set('county',e.target.value)} style={S.inp} placeholder='e.g. Uasin Gishu' /></div>
            <div><label style={S.label}>Town</label><input value={form.town} onChange={e=>set('town',e.target.value)} style={S.inp} placeholder='e.g. Eldoret' /></div>
            <div><label style={S.label}>Contact Person</label><input value={form.contact_person} onChange={e=>set('contact_person',e.target.value)} style={S.inp} placeholder='HR Manager name' /></div>
            <div><label style={S.label}>Phone</label><input value={form.contact_phone} onChange={e=>set('contact_phone',e.target.value)} style={S.inp} placeholder='07XX XXX XXX' /></div>
            <div><label style={S.label}>Email</label><input value={form.contact_email} onChange={e=>set('contact_email',e.target.value)} style={S.inp} placeholder='hr@company.com' /></div>
            <div><label style={S.label}>Max Students</label><input type='number' value={form.max_students} onChange={e=>set('max_students',e.target.value)} style={S.inp} min='1' max='10' /></div>
            <div style={{ gridColumn:'1/-1' }}><label style={S.label}>Website</label><input value={form.website} onChange={e=>set('website',e.target.value)} style={S.inp} placeholder='https://...' /></div>
          </div>
          <button onClick={save} disabled={saving} style={{ ...S.btnFill('#00d4aa'), marginTop:14 }}>{saving?'Saving...':'✓ Add Company'}</button>
        </div>
      )}

      {loading ? <div style={S.empty}>Loading companies...</div> : filtered.length === 0 ? (
        <div style={S.empty}>No companies in directory yet. Add the first one above.</div>
      ) : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {filtered.map(c => (
            <div key={c.id} style={{ ...S.card, borderLeft:`3px solid ${c.is_saturated?'#ef4444':'#00d4aa'}`, padding:'12px 20px' }}>
              <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
                <div>
                  <div style={{ fontSize:'0.85rem', fontWeight:700, color:'#fff' }}>{c.name}</div>
                  <div style={{ fontSize:'0.7rem', color:'#4a6080', marginTop:2 }}>
                    📍 {c.town ? `${c.town}, ` : ''}{c.county} · {SECTOR_LABELS[c.sector]||c.sector}
                  </div>
                  {c.contact_person && <div style={{ fontSize:'0.65rem', color:'#2d4a6e', marginTop:2 }}>👤 {c.contact_person} · {c.contact_phone}</div>}
                  <div style={{ fontSize:'0.62rem', color:'#2d4a6e', marginTop:2 }}>
                    Hosted: {c.total_hosted} students · Hired after: {c.hire_after_count}
                  </div>
                </div>
                <div style={{ display:'flex', gap:8, alignItems:'center', flexDirection:'column' }}>
                  <span style={S.tag(c.is_saturated?'#ef4444':'#00d4aa')}>
                    {c.current_students}/{c.max_students} {c.is_saturated?'FULL':'available'}
                  </span>
                  {c.is_verified && <span style={S.tag('#3b82f6')}>✓ Verified</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}