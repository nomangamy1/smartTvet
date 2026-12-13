import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const card = { background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20 };

export default function AnalyticsDashboard() {
  const { user } = useAuth();
  const role = user?.role;
  const home = role === 'HOD' ? '/dashboard/hod' : role === 'TRAINER' ? '/dashboard/trainer' : '/dashboard/principal';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [usage, setUsage] = useState(null);
  const [usageError, setUsageError] = useState('');

  useEffect(() => {
    api.get('/analytics/summary/')
      .then(response => setData(response.data))
      .catch(e => setError(e.response?.data?.detail || 'Could not load analytics. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!['PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(role)) return;
    api.get('/ai/usage/')
      .then(response => setUsage(response.data))
      .catch(() => setUsageError('Could not load AI history usage.'));
  }, [role]);

  return <DashboardLayout
    navItems={[{ icon: '⬡', label: 'Dashboard', path: home }]}
    title={role === 'HOD' ? 'Department Analytics' : role === 'TRAINER' ? 'My Teaching Analytics' : 'Institution Analytics'}
    subtitle="Recorded information only"
  >
    {loading && <p>Loading analytics...</p>}
    {error && <p role="alert">{error}</p>}
    {data && <>
      <p>{data.scope === 'trainer' ? `Your recorded sessions and assessments in ${data.department}` : data.department || 'All departments'}</p>
      {data.scope !== 'trainer' && <section style={{ ...card, marginBottom: 16 }}>
        <h2>Current enrolment</h2>
        <p>Active students: <strong>{data.active_students}</strong></p>
        <p>Active classes: <strong>{data.active_classes}</strong></p>
        <p>Students count active student accounts with an active application. Classes count active class records.</p>
      </section>}
      <section style={{ ...card, marginBottom: 16 }}>
        <h2>Attendance: {data.attendance.start_date} to {data.attendance.end_date}</h2>
        <p>Attendance rate: <strong>{data.attendance.rate == null ? 'No records' : `${data.attendance.rate}%`}</strong></p>
        <p>Present: {data.attendance.present} · Late: {data.attendance.late} · Absent: {data.attendance.absent} · Excused: {data.attendance.excused}</p>
        <p>{data.attendance.total} recorded student-session entries. Rate = present and late divided by all recorded entries, including excused. Cancelled and unlinked sessions are excluded. Departmental figures use the student's current programme.</p>
      </section>
      <section style={card}>
        <h2>Approved competency assessments</h2>
        <p>Competent: {data.competency.competent} · Not yet competent: {data.competency.not_yet_competent}</p>
        <p>{data.competency.total} scored, approved assessment attempts across all dates. Retakes count separately; these are not official CDACC results.</p>
      </section>
      <p>Finance, predictions and other reports are not included until their data and access rules are verified.</p>
      {data.scope === 'institution' && <section style={card}>
        <h2>AI history usage</h2>
        {usageError ? <p role="alert">{usageError}</p> : usage
          ? <p>Saved-conversation view requests in the last {usage.retention_days} days: {usage.history_views}. This is not a count of users or AI conversations.</p>
          : <p>Loading usage...</p>}
      </section>}
    </>}
  </DashboardLayout>;
}
