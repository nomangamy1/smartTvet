import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { authApi as api } from '../api';

const S = {
  card: { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:18, marginBottom:12 },
  table: { width:'100%', borderCollapse:'collapse', fontSize:'0.85rem' },
  th: { textAlign:'left', padding:10, borderBottom:'1px solid #111e30', fontWeight:700, color:'#a78bfa' },
  td: { padding:10, borderBottom:'1px solid #111e30', color:'#cbd5e1' },
  badge: (color) => ({ display:'inline-block', padding:'4px 12px', borderRadius:4, fontSize:'0.75rem', fontWeight:700, background:`${color}20`, color })
};

export default function PrincipalTrainersPage() {
  const navigate = useNavigate();
  const [trainers, setTrainers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/auth/trainers/').then(r => {
      setTrainers(r.data?.results || r.data || []);
    }).catch(e => {
      console.error('Failed to load trainers:', e);
      // Fallback: fetch from auth endpoint
      api.get('/auth/staff/').then(r => setTrainers(r.data?.filter(s => ['TRAINER','HOD'].includes(s.role)) || [])).catch(() => {});
    }).finally(() => setLoading(false));
  }, []);

  const navItems = [
    { icon: '⬡', label: 'Overview', path: '/dashboard/principal' },
    { icon: '👥', label: 'Students', path: '/dashboard/principal/students' },
    { icon: '🏫', label: 'Trainers', path: '/dashboard/principal/trainers' },
    { icon: '📊', label: 'Analytics', path: '/dashboard/principal/analytics' },
    { icon: '📋', label: 'Audit Log', path: '/dashboard/principal/audit' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="Trainer Management" subtitle="View and manage all trainer and HOD records">
      <div style={S.card}>
        <h2>All Trainers ({trainers.length})</h2>
        {loading ? (
          <p>Loading...</p>
        ) : trainers.length === 0 ? (
          <p>No trainers found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Name</th>
                  <th style={S.th}>Email</th>
                  <th style={S.th}>Role</th>
                  <th style={S.th}>Department</th>
                  <th style={S.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {trainers.map(t => (
                  <tr key={t.id}>
                    <td style={S.td}>{t.full_name || t.first_name}</td>
                    <td style={S.td}>{t.email}</td>
                    <td style={S.td}><span style={S.badge('#3b82f6')}>{t.role}</span></td>
                    <td style={S.td}>{t.department_name || '—'}</td>
                    <td style={S.td}><span style={S.badge(t.is_active ? '#00d4aa' : '#ef4444')}>{t.is_active ? 'ACTIVE' : 'INACTIVE'}</span></td>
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
