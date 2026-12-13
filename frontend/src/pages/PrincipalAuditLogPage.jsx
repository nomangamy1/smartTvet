import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { authApi as api } from '../api';

const S = {
  card: { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:18, marginBottom:12 },
  table: { width:'100%', borderCollapse:'collapse', fontSize:'0.8rem' },
  th: { textAlign:'left', padding:10, borderBottom:'1px solid #111e30', fontWeight:700, color:'#a78bfa' },
  td: { padding:10, borderBottom:'1px solid #111e30', color:'#cbd5e1' },
  badge: (color) => ({ display:'inline-block', padding:'4px 12px', borderRadius:4, fontSize:'0.7rem', fontWeight:700, background:`${color}20`, color })
};

export default function PrincipalAuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.auditLogs().then(r => {
      setLogs(r.data || []);
    }).catch(e => {
      console.error('Failed to load audit logs:', e);
      setLogs([]);
    }).finally(() => setLoading(false));
  }, []);

  const navItems = [
    { icon: '⬡', label: 'Overview', path: '/dashboard/principal' },
    { icon: '👥', label: 'Students', path: '/dashboard/principal/students' },
    { icon: '🏫', label: 'Trainers', path: '/dashboard/principal/trainers' },
    { icon: '📊', label: 'Analytics', path: '/dashboard/principal/analytics' },
    { icon: '📋', label: 'Audit Log', path: '/dashboard/principal/audit' },
  ];

  const getActionColor = (action) => {
    if (action.includes('LOGIN') || action.includes('LOGOUT')) return '#3b82f6';
    if (action.includes('PASSWORD')) return '#f59e0b';
    if (action.includes('DELETE') || action.includes('REMOVE')) return '#ef4444';
    if (action.includes('CREATE') || action.includes('UPDATE')) return '#00d4aa';
    return '#a78bfa';
  };

  return (
    <DashboardLayout navItems={navItems} title="Audit Log" subtitle="System-wide activity tracking and security log">
      <div style={S.card}>
        <h2>Audit Trail ({logs.length} records)</h2>
        {loading ? (
          <p>Loading...</p>
        ) : logs.length === 0 ? (
          <p>No audit logs found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Timestamp</th>
                  <th style={S.th}>User</th>
                  <th style={S.th}>Action</th>
                  <th style={S.th}>IP Address</th>
                  <th style={S.th}>Details</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, idx) => (
                  <tr key={log.id || idx}>
                    <td style={S.td}>{new Date(log.timestamp).toLocaleString() || log.created_at || '—'}</td>
                    <td style={S.td}>{log.user || '(System)'}</td>
                    <td style={S.td}><span style={S.badge(getActionColor(log.action))}>{log.action}</span></td>
                    <td style={S.td}>{log.ip_address || '—'}</td>
                    <td style={S.td} title={JSON.stringify(log.details)}>{log.details ? JSON.stringify(log.details).substring(0, 30) + '...' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
