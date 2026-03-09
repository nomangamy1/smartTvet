import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { authApi } from '../api';

const navItems = [
  { icon: '⬡', label: 'Overview', path: '/dashboard/principal' },
  { icon: '👥', label: 'Students', path: '/dashboard/principal/students' },
  { icon: '🏫', label: 'Trainers', path: '/dashboard/principal/trainers' },
  { icon: '📊', label: 'Analytics', path: '/dashboard/principal/analytics' },
  { icon: '🔬', label: 'AI Insights', path: '/dashboard/principal/ai' },
  { icon: '📋', label: 'Audit Log', path: '/dashboard/principal/audit' },
  { icon: '⚙', label: 'Settings', path: '/dashboard/principal/settings' },
];

const kpis = [
  { label: 'Total Students', value: '1,248', change: '+12%', icon: '👥', color: '#f59e0b' },
  { label: 'Completion Rate', value: '84.2%', change: '+3.1%', icon: '🎯', color: '#00d4aa' },
  { label: 'Employment Rate', value: '76.8%', change: '+5.4%', icon: '💼', color: '#3b82f6' },
  { label: 'Dropout Risk (AI)', value: '23', change: '-8', icon: '⚠', color: '#f87171' },
];

const programs = [
  { name: 'Electrical & Electronics', students: 312, completion: 88, demand: 'High' },
  { name: 'Automotive Engineering', students: 245, completion: 82, demand: 'High' },
  { name: 'ICT & Computing', students: 198, completion: 91, demand: 'Critical' },
  { name: 'Plumbing & Gas', students: 167, completion: 79, demand: 'Medium' },
  { name: 'Hospitality & Tourism', students: 143, completion: 85, demand: 'Medium' },
  { name: 'Fashion & Design', students: 183, completion: 76, demand: 'Low' },
];

export default function PrincipalDashboard() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    authApi.auditLogs().then(r => setAuditLogs(r.data)).catch(() => {});
  }, []);

  return (
    <DashboardLayout
      navItems={navItems}
      title="Principal Dashboard"
      subtitle="Institutional Intelligence Overview — SmartTVET AI Engine"
    >
      {/* KPI Cards */}
      <div style={grid4}>
        {kpis.map((kpi) => (
          <div key={kpi.label} style={kpiCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={kpiLabel}>{kpi.label}</div>
                <div style={{ ...kpiValue, color: kpi.color }}>{kpi.value}</div>
              </div>
              <div style={{ ...kpiIcon, background: `${kpi.color}15`, color: kpi.color }}>
                {kpi.icon}
              </div>
            </div>
            <div style={{ ...kpiChange, color: kpi.change.startsWith('+') ? '#00d4aa' : kpi.change.startsWith('-') && kpi.label.includes('Risk') ? '#00d4aa' : '#f87171' }}>
              {kpi.change} this term
            </div>
          </div>
        ))}
      </div>

      {/* AI Alert Banner */}
      <div style={alertBanner}>
        <span style={{ color: '#f59e0b', fontSize: '1rem' }}>🧠</span>
        <div>
          <strong style={{ color: '#f59e0b', fontSize: '0.82rem' }}>AI ALERT: </strong>
          <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>
            23 students identified at high dropout risk (&gt;70%). Automated mentor assignment in progress. 
            ICT Department shows critical skill gap in Cloud Computing — recommend micro-certification.
          </span>
        </div>
        <button style={alertBtn}>View Details →</button>
      </div>

      {/* Programs table + Audit Log */}
      <div style={grid2}>
        {/* Programs */}
        <div style={card}>
          <div style={cardHeader}>
            <h3 style={cardTitle}>Program Performance</h3>
            <span style={badge}>LIVE</span>
          </div>
          <table style={table}>
            <thead>
              <tr>
                {['Program', 'Students', 'Completion', 'Demand'].map(h => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {programs.map((p) => (
                <tr key={p.name} style={{ borderBottom: '1px solid #111e30' }}>
                  <td style={td}>{p.name}</td>
                  <td style={td}>{p.students}</td>
                  <td style={td}>
                    <div style={progressWrap}>
                      <div style={{ ...progressBar, width: `${p.completion}%`, background: p.completion > 85 ? '#00d4aa' : p.completion > 78 ? '#f59e0b' : '#f87171' }} />
                      <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{p.completion}%</span>
                    </div>
                  </td>
                  <td style={td}>
                    <span style={{
                      ...demandBadge,
                      background: p.demand === 'Critical' ? 'rgba(248,113,113,0.15)' : p.demand === 'High' ? 'rgba(0,212,170,0.15)' : 'rgba(74,96,128,0.15)',
                      color: p.demand === 'Critical' ? '#f87171' : p.demand === 'High' ? '#00d4aa' : '#4a6080',
                    }}>{p.demand}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Audit Log */}
        <div style={card}>
          <div style={cardHeader}>
            <h3 style={cardTitle}>System Audit Log</h3>
            <span style={{ fontSize: '0.65rem', color: '#2d4a6e', letterSpacing: '0.1em' }}>LAST 50 EVENTS</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 320 }}>
            {auditLogs.length > 0 ? auditLogs.map((log, i) => (
              <div key={i} style={logEntry}>
                <div style={{
                  ...logDot,
                  background: log.action === 'LOGIN' ? '#00d4aa' : log.action === 'FAILED_LOGIN' ? '#f87171' : '#4a6080'
                }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>{log.user} — <span style={{ color: '#4a8090' }}>{log.action}</span></div>
                  <div style={{ fontSize: '0.65rem', color: '#2d4a6e' }}>{log.ip_address} · {new Date(log.timestamp).toLocaleTimeString('en-KE')}</div>
                </div>
              </div>
            )) : (
              <div style={{ color: '#2d4a6e', fontSize: '0.82rem', textAlign: 'center', padding: '40px 0' }}>
                No audit logs yet. Activity will appear here.
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

// Styles
const grid4 = { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 };
const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 20 };
const kpiCard = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 };
const kpiLabel = { fontSize: '0.7rem', color: '#4a6080', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 };
const kpiValue = { fontSize: '2rem', fontWeight: 800, fontFamily: "'Syne', sans-serif" };
const kpiIcon = { width: 40, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.1rem' };
const kpiChange = { fontSize: '0.72rem', marginTop: 8 };
const alertBanner = { display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 18px', background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 10 };
const alertBtn = { background: 'none', border: '1px solid rgba(245,158,11,0.4)', borderRadius: 6, color: '#f59e0b', fontSize: '0.72rem', padding: '5px 12px', cursor: 'pointer', whiteSpace: 'nowrap' };
const card = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 24 };
const cardHeader = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 };
const cardTitle = { margin: 0, fontSize: '0.9rem', fontWeight: 600, color: '#fff', fontFamily: "'Syne', sans-serif" };
const badge = { fontSize: '0.6rem', letterSpacing: '0.15em', color: '#00d4aa', background: 'rgba(0,212,170,0.1)', padding: '3px 8px', borderRadius: 4, border: '1px solid rgba(0,212,170,0.2)' };
const table = { width: '100%', borderCollapse: 'collapse' };
const th = { fontSize: '0.65rem', letterSpacing: '0.1em', color: '#2d4a6e', textTransform: 'uppercase', textAlign: 'left', padding: '0 8px 10px 0' };
const td = { fontSize: '0.82rem', color: '#94a3b8', padding: '10px 8px 10px 0', verticalAlign: 'middle' };
const progressWrap = { display: 'flex', alignItems: 'center', gap: 8 };
const progressBar = { height: 4, borderRadius: 2, flex: 1 };
const demandBadge = { padding: '2px 8px', borderRadius: 4, fontSize: '0.68rem', fontWeight: 600 };
const logEntry = { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0', borderBottom: '1px solid #0a1020' };
const logDot = { width: 8, height: 8, borderRadius: '50%', marginTop: 5, flexShrink: 0 };