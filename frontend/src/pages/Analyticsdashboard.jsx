/**
 * AnalyticsDashboard.jsx — SmartTVET Module 7 (v2)
 *
 * Uses AIAdvisor component for all narratives.
 * AI tone differs per role:
 *   HOD       → "Here's your department's problem and what to do"
 *   Principal → "Here's the institution headline and strategic recommendation"
 */
import { useState, useEffect, useContext, useCallback } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import AIAdvisor from '../components/AIAdvisor';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
  card:  { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title: { margin:'0 0 4px', fontSize:'0.82rem', fontWeight:700, color:'#fff', fontFamily:"'Syne',sans-serif" },
  sub:   { fontSize:'0.65rem', color:'#4a6080', marginBottom:16 },
  kpi:   (c='#fff') => ({ fontSize:'1.8rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif", lineHeight:1 }),
  tag:   (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.6rem', fontWeight:700, background:`${c}20`, color:c }),
  empty: { textAlign:'center', padding:'30px 20px', color:'#2d4a6e', fontSize:'0.78rem' },
};

const SECTION_COLOR = {
  enrolment: '#3b82f6', finance: '#00d4aa',
  attendance:'#f59e0b', assessment:'#a78bfa', workshop:'#f472b6',
};

function BarChart({ data, valueKey, labelKey, color, unit='' }) {
  const max = Math.max(...data.map(d => d[valueKey] || 0), 1);
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
      {data.map((d, i) => (
        <div key={i}>
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
            <span style={{ fontSize:'0.68rem', color:'#94a3b8', maxWidth:180, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d[labelKey]}</span>
            <span style={{ fontSize:'0.68rem', color:'#fff', fontWeight:600 }}>{d[valueKey] != null ? `${d[valueKey]}${unit}` : '—'}</span>
          </div>
          <div style={{ height:5, background:'#111e30', borderRadius:3 }}>
            <div style={{ height:'100%', width:`${((d[valueKey]||0)/max)*100}%`, background:color, borderRadius:3 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function DonutKPI({ value, label, color }) {
  const pct  = Math.min(100, Math.max(0, value || 0));
  const r    = 28, circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  return (
    <div style={{ display:'flex', alignItems:'center', gap:12 }}>
      <svg width='72' height='72' viewBox='0 0 72 72'>
        <circle cx='36' cy='36' r={r} fill='none' stroke='#111e30' strokeWidth='7' />
        <circle cx='36' cy='36' r={r} fill='none' stroke={color} strokeWidth='7'
          strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap='round'
          transform='rotate(-90 36 36)' />
        <text x='36' y='40' textAnchor='middle' fontSize='13' fontWeight='800' fill={color} fontFamily="'Syne',sans-serif">
          {value != null ? `${value}%` : '—'}
        </text>
      </svg>
      <div style={{ fontSize:'0.72rem', color:'#94a3b8' }}>{label}</div>
    </div>
  );
}

export default function AnalyticsDashboard() {
  const { user } = useContext(AuthContext);
  const role     = user?.role;
  const isHOD    = role === 'HOD';
  const aiRole   = isHOD ? 'hod' : 'principal';

  const navItems = [
    { icon:'⬡', label:'Dashboard',  path: isHOD ? '/dashboard/trainer'    : '/dashboard/principal' },
    { icon:'📊', label:'Analytics',  path: isHOD ? '/dashboard/hod/analytics' : '/dashboard/principal/analytics' },
    { icon:'💰', label:'Finance',    path: isHOD ? '/dashboard/hod/finance' : '/dashboard/principal/finance' },
    { icon:'🎓', label:'Assessment', path: isHOD ? '/dashboard/trainer/assessment' : '/dashboard/principal/assessment' },
  ];

  const [summary,    setSummary]    = useState(null);
  const [sectionData,setSectionData]= useState({});
  const [loadingSec, setLoadingSec] = useState({});
  const [activeSection, setSection] = useState('enrolment');

  useEffect(() => {
    api.get('/analytics/summary/').then(r => setSummary(r.data)).catch(() => {});
  }, []);

  const loadSection = useCallback(async (section) => {
    setSection(section);
    if (sectionData[section] || loadingSec[section]) return;
    setLoadingSec(s => ({...s, [section]: true}));
    try {
      const r = await api.get(`/analytics/${section}/`);
      setSectionData(s => ({...s, [section]: r.data}));
    } catch {}
    setLoadingSec(s => ({...s, [section]: false}));
  }, [sectionData, loadingSec]);

  useEffect(() => { loadSection('enrolment'); }, []);

  const tabs = [
    { id:'enrolment',  label:'👥 Enrolment' },
    { id:'finance',    label:'💰 Finance' },
    { id:'attendance', label:'📅 Attendance' },
    { id:'assessment', label:'🎓 Assessment' },
    { id:'workshop',   label:'🔧 Workshop' },
  ];

  const data = sectionData[activeSection];
  const secLoading = loadingSec[activeSection];

  return (
    <DashboardLayout
      navItems={navItems}
      title={isHOD ? 'Department Analytics' : 'Institution Analytics'}
      subtitle={isHOD ? 'Your department · AI-powered' : 'Institution-wide · AI-powered'}
    >
      {/* KPI scorecard */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:12, marginBottom:24 }}>
        {[
          { label:'Active Students',   value:summary?.active_students,    color:'#3b82f6', fmt:v=>v },
          { label:'Collection Rate',   value:summary?.collection_rate,    color:'#00d4aa', fmt:v=>`${v}%` },
          { label:'Attendance (7d)',    value:summary?.attendance_rate_7d, color:'#f59e0b', fmt:v=>v?`${v}%`:'—' },
          { label:'Critical Risk',     value:summary?.critical_risk,      color:'#ef4444', fmt:v=>v, warn:v=>v>0 },
          { label:'Completion Rate',   value:summary?.completion_rate,    color:'#a78bfa', fmt:v=>`${v}%` },
          { label:'Equipment Health',  value:summary?.equipment_health,   color:'#f472b6', fmt:v=>v?`${v}%`:'—' },
        ].map(({ label, value, color, fmt, warn }) => {
          const isWarn = warn && warn(value);
          return (
            <div key={label} style={{ ...S.card, borderTop:`2px solid ${isWarn?'#ef4444':color}` }}>
              <div style={S.kpi(isWarn?'#ef4444':color)}>{value!=null?fmt(value):'—'}</div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>{label}</div>
              {isWarn && <div style={{ fontSize:'0.58rem', color:'#ef4444', marginTop:2 }}>⚠️ Needs attention</div>}
            </div>
          );
        })}
      </div>

      {/* Section tabs */}
      <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => loadSection(t.id)}
            style={{ padding:'10px 20px', background:'none', border:'none', cursor:'pointer', fontSize:'0.8rem',
              whiteSpace:'nowrap', borderBottom:activeSection===t.id?`2px solid ${SECTION_COLOR[t.id]}`:'2px solid transparent',
              color:activeSection===t.id?'#fff':'#4a6080' }}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Section content */}
      {secLoading && <div style={S.empty}>Loading data...</div>}

      {!secLoading && data && (
        <>
          {/* AI Advisor — appears at top of every section */}
          {/* HOD gets department-specific actionable advice */}
          {/* Principal gets executive headline + recommendation */}
          <div style={{ marginBottom:20 }}>
            <AIAdvisor
              context={activeSection}
              data={data}
              role={aiRole}
              autoLoad={true}
            />
          </div>

          {/* Section charts */}
          {activeSection === 'enrolment'  && <EnrolmentCharts  data={data} />}
          {activeSection === 'finance'    && <FinanceCharts     data={data} />}
          {activeSection === 'attendance' && <AttendanceCharts  data={data} />}
          {activeSection === 'assessment' && <AssessmentCharts  data={data} />}
          {activeSection === 'workshop'   && <WorkshopCharts    data={data} />}
        </>
      )}

      {!secLoading && !data && <div style={S.empty}>No data available yet.</div>}
    </DashboardLayout>
  );
}

// ── Section chart components ──────────────────────────────────

function EnrolmentCharts({ data }) {
  const c = SECTION_COLOR.enrolment;
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
      <div style={S.card}>
        <div style={S.title}>Enrolment by Intake</div>
        <div style={S.sub}>Last 8 intakes</div>
        <BarChart data={data.by_intake||[]} valueKey='count' labelKey='label' color={c} />
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        <div style={S.card}>
          <div style={S.title}>By Programme</div>
          <BarChart data={data.by_programme||[]} valueKey='count' labelKey='code' color={c} />
        </div>
        <div style={S.card}>
          <div style={S.title}>Status Breakdown</div>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginTop:6 }}>
            {Object.entries(data.status_breakdown||{}).map(([s,v]) => (
              <div key={s} style={{ textAlign:'center', padding:'8px 14px', borderRadius:8, background:'rgba(255,255,255,0.03)', border:'1px solid #111e30' }}>
                <div style={{ fontSize:'1.2rem', fontWeight:800, color:c, fontFamily:"'Syne',sans-serif" }}>{v}</div>
                <div style={{ fontSize:'0.58rem', color:'#4a6080', marginTop:2 }}>{s}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function FinanceCharts({ data }) {
  const c = SECTION_COLOR.finance;
  const rateColor = data.collection_rate >= 80 ? '#00d4aa' : data.collection_rate >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
      <div style={S.card}>
        <div style={S.title}>Collection Overview</div>
        <div style={{ display:'flex', gap:14, alignItems:'center', marginBottom:16 }}>
          <DonutKPI value={data.collection_rate} label='Collection Rate' color={rateColor} />
          <div style={{ flex:1 }}>
            {[['Charged',data.total_charged,'#ef4444'],['Collected',data.total_paid,'#00d4aa'],['Outstanding',data.outstanding,'#f59e0b']].map(([k,v,col]) => (
              <div key={k} style={{ marginBottom:8 }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:2 }}>
                  <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{k}</span>
                  <span style={{ fontSize:'0.72rem', fontWeight:600, color:col }}>KES {((v||0)/1000).toFixed(0)}K</span>
                </div>
                <div style={{ height:3, background:'#111e30', borderRadius:2 }}>
                  <div style={{ height:'100%', width:`${Math.min(100,((v||0)/(data.total_charged||1))*100)}%`, background:col, borderRadius:2 }} />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {Object.entries(data.status_breakdown||{}).map(([s,v]) => {
            const col = s==='CLEAR'?'#00d4aa':s==='OWING'?'#f59e0b':'#ef4444';
            return (
              <div key={s} style={{ textAlign:'center', padding:'6px 12px', borderRadius:8, background:`${col}10`, border:`1px solid ${col}30` }}>
                <div style={{ fontSize:'1rem', fontWeight:800, color:col, fontFamily:"'Syne',sans-serif" }}>{v}</div>
                <div style={{ fontSize:'0.56rem', color:'#4a6080' }}>{s}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        <div style={S.card}>
          <div style={S.title}>Monthly Collections</div>
          <div style={S.sub}>Last 6 months</div>
          <BarChart data={data.monthly_trend||[]} valueKey='collected' labelKey='month' color={c} />
        </div>
        <div style={S.card}>
          <div style={S.title}>By Payment Method</div>
          <div style={S.sub}>Last 90 days</div>
          <BarChart data={(data.method_breakdown||[]).map(m=>({label:m.payment_method.replace(/_/g,' '),value:m.count}))} valueKey='value' labelKey='label' color={c} />
        </div>
      </div>
    </div>
  );
}

function AttendanceCharts({ data }) {
  const c = SECTION_COLOR.attendance;
  const riskColor = { LOW:'#00d4aa', MEDIUM:'#f59e0b', HIGH:'#ef4444', CRITICAL:'#dc2626' };
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
      <div style={S.card}>
        <div style={S.title}>Attendance Rate — Last 30 Days</div>
        <div style={{ display:'flex', gap:20, alignItems:'center', marginBottom:20 }}>
          <DonutKPI value={data.attendance_rate_30d} label='Attendance Rate' color={c} />
          <div>{Object.entries(data.status_breakdown||{}).map(([s,v]) => (
            <div key={s} style={{ display:'flex', justifyContent:'space-between', gap:20, marginBottom:4 }}>
              <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{s}</span>
              <span style={{ fontSize:'0.72rem', fontWeight:600, color:'#fff' }}>{v}</span>
            </div>
          ))}</div>
        </div>
        <div style={S.title}>Weekly Trend</div>
        <BarChart data={data.weekly_trend||[]} valueKey='rate' labelKey='week' color={c} unit='%' />
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        <div style={S.card}>
          <div style={S.title}>Dropout Risk Distribution</div>
          <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginTop:10 }}>
            {Object.entries(data.risk_distribution||{}).map(([level,count]) => (
              <div key={level} style={{ flex:1, minWidth:80, textAlign:'center', padding:10, borderRadius:8, background:`${riskColor[level]||'#4a6080'}10`, border:`1px solid ${riskColor[level]||'#4a6080'}30` }}>
                <div style={{ fontSize:'1.4rem', fontWeight:800, color:riskColor[level]||'#fff', fontFamily:"'Syne',sans-serif" }}>{count}</div>
                <div style={{ fontSize:'0.58rem', color:'#4a6080', marginTop:3 }}>{level}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={S.card}>
          <div style={S.title}>⚠️ Top At-Risk Students</div>
          <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
            {(data.top_at_risk||[]).length === 0
              ? <div style={S.empty}>No critical-risk students 🎉</div>
              : (data.top_at_risk||[]).map((s,i) => (
                <div key={i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'7px 10px', borderRadius:7, background:'rgba(239,68,68,0.05)', border:'1px solid rgba(239,68,68,0.15)' }}>
                  <div>
                    <div style={{ fontSize:'0.75rem', color:'#fff', fontWeight:600 }}>{s['student__user__first_name']} {s['student__user__last_name']}</div>
                    <div style={{ fontSize:'0.6rem', color:'#4a6080' }}>{s['student__admission_number']}</div>
                  </div>
                  <span style={{ padding:'2px 8px', borderRadius:4, fontSize:'0.58rem', fontWeight:700, background:`${riskColor[s.risk_level]||'#4a6080'}20`, color:riskColor[s.risk_level]||'#fff' }}>
                    {s.risk_level} · {s.risk_score}%
                  </span>
                </div>
              ))
            }
          </div>
        </div>
      </div>
    </div>
  );
}

function AssessmentCharts({ data }) {
  const c = SECTION_COLOR.assessment;
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
      <div style={S.card}>
        <div style={S.title}>Programme Completion</div>
        <div style={{ display:'flex', gap:14, alignItems:'center', marginBottom:16 }}>
          <DonutKPI value={data.completion_rate} label='Completion Rate' color={c} />
          <div style={{ flex:1 }}>
            {[['Complete',data.complete,'#00d4aa'],['In Progress',data.in_progress,'#f59e0b'],['Failed Units',data.has_failed_units,'#ef4444'],['Certs Issued',data.certs_issued,'#a78bfa']].map(([k,v,col]) => (
              <div key={k} style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{k}</span>
                <span style={{ fontSize:'0.78rem', fontWeight:700, color:col }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <BarChart data={data.by_programme||[]} valueKey='rate' labelKey='programme_code' color={c} unit='%' />
      </div>
      <div style={S.card}>
        <div style={S.title}>⚠️ Flagged Units — Below 50% Pass Rate</div>
        <div style={S.sub}>Core units needing intervention</div>
        {(data.flagged_units||[]).length === 0
          ? <div style={S.empty}>No units below 50% 🎉</div>
          : (data.flagged_units||[]).map((u,i) => (
            <div key={i} style={{ marginBottom:10 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:3 }}>
                <div>
                  <span style={{ fontSize:'0.6rem', color:'#4a6080', fontFamily:'monospace', marginRight:6 }}>{u.unit_code}</span>
                  <span style={{ fontSize:'0.72rem', color:'#e2e8f0' }}>{u.unit_name}</span>
                </div>
                <span style={{ fontSize:'0.78rem', fontWeight:700, color:'#ef4444' }}>{u.pass_rate}%</span>
              </div>
              <div style={{ height:4, background:'#111e30', borderRadius:2 }}>
                <div style={{ height:'100%', width:`${u.pass_rate}%`, background:'#ef4444', borderRadius:2 }} />
              </div>
              <div style={{ fontSize:'0.58rem', color:'#4a6080', marginTop:2 }}>{u.passed}/{u.total} passed · {u.programme_code}</div>
            </div>
          ))
        }
      </div>
    </div>
  );
}

function WorkshopCharts({ data }) {
  const c = SECTION_COLOR.workshop;
  const healthColor = data.equipment_health >= 80 ? '#00d4aa' : data.equipment_health >= 60 ? '#f59e0b' : '#ef4444';
  return (
    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
      <div style={S.card}>
        <div style={S.title}>Equipment Health</div>
        <div style={{ display:'flex', gap:14, alignItems:'center', marginBottom:16 }}>
          <DonutKPI value={data.equipment_health} label='Operational Rate' color={healthColor} />
          <div style={{ flex:1 }}>
            {[['Operational',data.operational,'#00d4aa'],['Under Repair',data.under_repair,'#f59e0b'],['Decommissioned',data.decommissioned,'#4a6080']].map(([k,v,col]) => (
              <div key={k} style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>{k}</span>
                <span style={{ fontSize:'0.78rem', fontWeight:700, color:col }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={S.title}>Sessions This Month</div>
        <div style={{ display:'flex', gap:10, marginTop:8, flexWrap:'wrap' }}>
          {[['Total',data.sessions_this_month,c],['Completed',data.completed_sessions,'#00d4aa'],['Cancelled',data.cancelled_sessions,'#ef4444']].map(([k,v,col]) => (
            <div key={k} style={{ textAlign:'center', padding:'8px 16px', borderRadius:8, background:'rgba(255,255,255,0.03)', border:'1px solid #111e30' }}>
              <div style={{ fontSize:'1.2rem', fontWeight:800, color:col, fontFamily:"'Syne',sans-serif" }}>{v}</div>
              <div style={{ fontSize:'0.58rem', color:'#4a6080' }}>{k}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        {(data.overdue_maintenance||[]).length > 0 && (
          <div style={{ ...S.card, borderLeft:'3px solid #f59e0b' }}>
            <div style={S.title}>🔧 Overdue Maintenance ({data.overdue_maintenance.length})</div>
            <div style={{ display:'flex', flexDirection:'column', gap:6, marginTop:8 }}>
              {data.overdue_maintenance.map((e,i) => (
                <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'6px 10px', borderRadius:6, background:'rgba(245,158,11,0.06)', border:'1px solid rgba(245,158,11,0.2)' }}>
                  <div>
                    <div style={{ fontSize:'0.72rem', color:'#fff', fontWeight:600 }}>{e.name}</div>
                    <div style={{ fontSize:'0.58rem', color:'#4a6080' }}>{e['workshop__name']} · {e.asset_number}</div>
                  </div>
                  <div style={{ fontSize:'0.65rem', color:'#f59e0b', fontWeight:600 }}>Due: {new Date(e.next_maintenance_date).toLocaleDateString('en-KE')}</div>
                </div>
              ))}
            </div>
          </div>
        )}
        <div style={S.card}>
          <div style={S.title}>Workshop Utilisation</div>
          <div style={S.sub}>Sessions this month</div>
          <BarChart data={data.workshop_utilisation||[]} valueKey='sessions' labelKey='name' color={c} />
        </div>
      </div>
    </div>
  );
}