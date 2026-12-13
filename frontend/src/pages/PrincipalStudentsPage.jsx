import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import DashboardLayout from "../components/DashboardLayout";
import api from "../api";
import { useAuth } from "../context/AuthContext";
 
const S = {
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' },
  th: { textAlign: 'left', padding: 10, borderBottom: '1px solid #111e30', fontWeight: 700, color: '#a78bfa' },
  td: { padding: 10, borderBottom: '1px solid #111e30', color: '#cbd5e1' },
  badge: (color) => ({ display: 'inline-block', padding: '4px 12px', borderRadius: 4, fontSize: '0.75rem', fontWeight: 700, background: `${color}20`, color })
};

export default function PrincipalStudentsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/students/').then(r => {
      setStudents(r.data?.results || r.data || []);
    }).catch(e => console.error('Failed to load students:', e)).finally(() => setLoading(false));
  }, []);

  const navItems = user?.role === 'DEAN_OF_STUDENTS'
    ? [
        { icon: '👥', label: 'Students', path: '/dashboard/principal/students' },
        { icon: '📍', label: 'Campus Events', path: '/dashboard/events' },
      ]
    : [
        { icon: '⬡', label: 'Overview', path: '/dashboard/principal' },
        { icon: '👥', label: 'Students', path: '/dashboard/principal/students' },
        { icon: '🏫', label: 'Trainers', path: '/dashboard/principal/trainers' },
        { icon: '📊', label: 'Analytics', path: '/dashboard/principal/analytics' },
        { icon: '📋', label: 'Audit Log', path: '/dashboard/principal/audit' },
      ];

  return (
    <DashboardLayout navItems={navItems} title="Student Management" subtitle="View and manage all student records">
      <div style={S.card}>
        <h2>All Students ({students.length})</h2>
        {loading ? (
          <p>Loading...</p>
        ) : students.length === 0 ? (
          <p>No students found.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Admission #</th>
                  <th style={S.th}>Name</th>
                  <th style={S.th}>Email</th>
                  <th style={S.th}>Programme</th>
                  <th style={S.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {students.map(s => (
                  <tr key={s.id}>
                    <td style={S.td}>{s.admission_number || s.id}</td>
                    <td style={S.td}>{s.full_name || s.first_name}</td>
                    <td style={S.td}>{s.email}</td>
                    <td style={S.td}>{s.programme_name || s.programme || '—'}</td>
                    <td style={S.td}><span style={S.badge('#00d4aa')}>{s.status || 'ACTIVE'}</span></td>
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
