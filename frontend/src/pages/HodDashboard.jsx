import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const navItems = [
  { icon: '⬡', label: 'Dashboard', path: '/dashboard/hod' },
  { icon: '📘', label: 'Learning', path: '/dashboard/learning' },
  { icon: '📍', label: 'Campus Events', path: '/dashboard/events' },
  { icon: '📅', label: 'Timetable', path: '/dashboard/timetable' },
  { icon: '🎓', label: 'Academic Management', path: '/dashboard/hod/academic' },
  { icon: '📅', label: 'Department Attendance', path: '/dashboard/hod/attendance' },
  { icon: '📋', label: 'Student Results', path: '/dashboard/hod/results' },
  { icon: '📊', label: 'Analytics', path: '/dashboard/hod/analytics' },
  { icon: '📚', label: 'Teaching Tools', path: '/dashboard/trainer' },
];

export default function HodDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [department, setDepartment] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [accountability, setAccountability] = useState([]);

  useEffect(() => {
    api.get('/auth/departments/my/')
      .then(response => setDepartment(response.data))
      .catch(requestError => setError(requestError.response?.data?.error || 'Could not load your department. Please try again later.'))
      .finally(() => setLoading(false));
    api.get('/attendance/trainer-accountability/')
      .then(response => setAccountability(response.data.trainers || []))
      .catch(() => setAccountability([]));
  }, []);

  return (
    <DashboardLayout navItems={navItems} title={`Welcome, ${user?.display_name || user?.first_name || user?.full_name?.split(' ')[0] || 'User'}`} subtitle="Head of Department Dashboard">
      <style>{`
        @media (max-width: 640px) {
          .accountability-row { grid-template-columns: 1fr 1fr !important; }
          .accountability-row > div:first-child { grid-column: 1 / -1; }
        }
      `}</style>
      {loading && <p>Loading your department…</p>}
      {error && <p role="alert" style={{ color: '#f87171' }}>{error}</p>}
      {department && <h2>{department.name} ({department.code})</h2>}

      <section style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <h2>Trainer lesson accountability — 30 days</h2>
        {accountability.length === 0
          ? <p>No lesson-delivery records are available yet.</p>
          : <div style={{ display: 'grid', gap: 10 }}>
            {accountability.map(trainer => (
              <article className="accountability-row" key={trainer.trainer_id} style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1fr) repeat(4, minmax(90px, auto))', gap: 10, alignItems: 'center', padding: 12, border: '1px solid #1e2d40', borderRadius: 8 }}>
                <div>
                  <strong>{trainer.trainer_name}</strong>
                  <div style={{ color: trainer.reliability === 'CONCERN' ? '#ef4444' : trainer.reliability === 'WATCH' ? '#f59e0b' : '#00d4aa', fontSize: '0.75rem' }}>{trainer.reliability}</div>
                </div>
                <span>Delivered {trainer.delivered}</span>
                <span>Missed {trainer.missed}</span>
                <span>Rescheduled {trainer.rescheduled}</span>
                <strong>{trainer.attendance_rate}% delivery</strong>
              </article>
            ))}
          </div>}
      </section>

      <section style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <h2>Academic Management</h2>
        <p>Manage your department's courses, application intakes, classes, units and module schedules.</p>
        <p>The Registrar approves applications and assigns students to a class.</p>
        <button type="button" onClick={() => navigate('/dashboard/hod/academic')} style={{ padding: '10px 18px', background: '#2563eb', color: '#fff', border: 0, borderRadius: 6, cursor: 'pointer' }}>
          Manage courses and classes
        </button>
      </section>

      <section style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <h2>Student Results</h2>
        <p>Review competency assessments and official CDACC results for students in your department.</p>
        <button type="button" onClick={() => navigate('/dashboard/hod/results')} style={{ padding: '10px 18px', background: '#2563eb', color: '#fff', border: 0, borderRadius: 6, cursor: 'pointer' }}>
          Review student results
        </button>
      </section>

      <section style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20, marginBottom: 16 }}>
        <h2>Department Attendance</h2>
        <p>Review and update attendance recorded for your department's classes.</p>
        <button type="button" onClick={() => navigate('/dashboard/hod/attendance')} style={{ padding: '10px 18px', background: '#2563eb', color: '#fff', border: 0, borderRadius: 6, cursor: 'pointer' }}>
          Review attendance
        </button>
      </section>

      <section style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20 }}>
        <h2>Teaching Tools (optional)</h2>
        <p>If you also teach, use these tools with your HOD account.</p>
        <button type="button" onClick={() => navigate('/dashboard/trainer')} style={{ padding: '10px 18px', background: '#1e2d40', color: '#fff', border: 0, borderRadius: 6, cursor: 'pointer' }}>
          Open teaching tools
        </button>
      </section>
    </DashboardLayout>
  );
}
