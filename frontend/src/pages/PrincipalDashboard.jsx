import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { authApi } from '../api';

const navItems = [
  { icon: '⬡', label: 'Overview', path: '/dashboard/principal' },
  { icon: '👥', label: 'Students', path: '/dashboard/principal/students' },
  { icon: '🏫', label: 'Trainers', path: '/dashboard/principal/trainers' },
  { icon: '📊', label: 'Analytics', path: '/dashboard/principal' },
  { icon: '📋', label: 'Audit Log', path: '/dashboard/principal/audit' },
];

export default function PrincipalDashboard() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [stats, setStats] = useState({
    total_students: 0,
    total_trainers: 0,
    total_hods: 0,
    department_stats: []
  });

  useEffect(() => {
    // Fetch Audit Logs
    authApi.auditLogs().then(r => setAuditLogs(r.data)).catch(() => {});
    
    // Fetch Real-time Summary Stats
    authApi.getSummary()
      .then(r => setStats(r.data))
      .catch(err => console.error("Stats fetch failed:", err));
  }, []);

  const kpis = [
    { label: 'Total Students', value: stats.total_students, change: 'Live', icon: '👥', color: '#f59e0b' },
    { label: 'Total Trainers', value: stats.total_trainers, change: 'Active', icon: '🏫', color: '#00d4aa' },
    { label: 'Total HODs', value: stats.total_hods, change: 'Active', icon: '💼', color: '#3b82f6' },
    { label: 'Dropout Risk (AI)', value: '23', change: '-8', icon: '⚠', color: '#f87171' },
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      title="Principal Dashboard"
      subtitle="Institutional Intelligence Overview — SmartTVET AI Engine" 
      extra={<button onClick={() => window.location.reload()} style={refreshBtn}>↻ Refresh Data</button>}
    >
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
            <div style={{ ...kpiChange, color: '#00d4aa' }}>
              {kpi.change} data
            </div>
          </div>
        ))}
      </div>

      <div style={grid2}>
        <div style={card}>
          <div style={cardHeader}>
            <h3 style={cardTitle}>Department Enrollment</h3>
            <span style={badge}>LIVE</span>
          </div>
          <table style={table}>
            <thead>
              <tr>{['Department', 'Students'].map(h => <th key={h} style={th}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {stats.department_stats.map((dept) => (
                <tr key={dept.name} style={{ borderBottom: '1px solid #111e30' }}>
                  <td style={td}>{dept.name}</td>
                  <td style={td}>{dept.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div style={card}>
          <div style={cardHeader}>
            <h3 style={cardTitle}>System Audit Log</h3>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, overflowY: 'auto', maxHeight: 320 }}>
            {auditLogs.slice(0, 5).map((log, i) => (
              <div key={i} style={logEntry}>
                <div style={{ ...logDot, background: log.action === 'LOGIN' ? '#00d4aa' : '#f87171' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>{log.user} — {log.action}</div>
                  <div style={{ fontSize: '0.65rem', color: '#2d4a6e' }}>{new Date(log.timestamp).toLocaleTimeString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

// Reuse your existing styles below (omitted for brevity in this command)
const grid4 = { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 };
const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 20 };
const kpiCard = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 };
const kpiLabel = { fontSize: '0.7rem', color: '#4a6080', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 };
const kpiValue = { fontSize: '2rem', fontWeight: 800 };
const kpiIcon = { width: 40, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' };
const kpiChange = { fontSize: '0.72rem', marginTop: 8 };
const card = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 24 };
const cardHeader = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 };
const cardTitle = { margin: 0, fontSize: '0.9rem', color: '#fff' };
const badge = { fontSize: '0.6rem', color: '#00d4aa', background: 'rgba(0,212,170,0.1)', padding: '3px 8px', borderRadius: 4 };
const table = { width: '100%', borderCollapse: 'collapse' };
const th = { fontSize: '0.65rem', color: '#2d4a6e', textAlign: 'left', padding: '0 8px 10px 0' };
const td = { fontSize: '0.82rem', color: '#94a3b8', padding: '10px 8px' };
const logEntry = { display: 'flex', alignItems: 'flex-start', gap: 10, padding: '8px 0' };
const logDot = { width: 8, height: 8, borderRadius: '50%', marginTop: 5 };
const refreshBtn = { background: '#111e30', border: '1px solid #1d2d44', color: '#00d4aa', borderRadius: 6, padding: '4px 12px', cursor: 'pointer', fontSize: '0.75rem' };
