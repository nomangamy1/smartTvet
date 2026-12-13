import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const STATUS_STYLE = {
  PENDING: { color: '#b45309', background: '#fffbeb', title: 'Application under review' },
  REJECTED: { color: '#b91c1c', background: '#fef2f2', title: 'Application requires attention' },
  ACTIVE: { color: '#047857', background: '#ecfdf5', title: 'Application approved' },
};

export default function ApplicationStatusPage() {
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { logout } = useAuth();
  const navigate = useNavigate();

  const loadStatus = useCallback(async () => {
    setError('');
    try {
      const response = await api.get('/students/application-status/');
      setApplication(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.detail || 'Could not load your application status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  if (loading) {
    return <main style={styles.page}><section style={styles.card}>Loading application status…</section></main>;
  }

  if (error || !application) {
    return (
      <main style={styles.page}>
        <section style={styles.card}>
          <h1 style={styles.heading}>Application Status</h1>
          <p style={styles.body}>{error || 'No application information is available.'}</p>
          <button onClick={loadStatus} style={styles.secondaryButton}>Try again</button>
          <button onClick={signOut} style={styles.textButton}>Sign out</button>
        </section>
      </main>
    );
  }

  const status = STATUS_STYLE[application.status] || STATUS_STYLE.PENDING;

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={{ ...styles.statusBanner, color: status.color, background: status.background }}>
          {status.title}
        </div>
        <h1 style={styles.heading}>Welcome, {application.full_name}</h1>
        <p style={styles.body}>
          {application.status === 'PENDING'
            ? 'Your application is waiting for Registrar review. You can sign in here to check for updates.'
            : application.status === 'REJECTED'
              ? 'Please contact the Registrar if you need help with the decision or next steps.'
              : 'Your class assignment is ready. Sign in again to continue to your student dashboard.'}
        </p>

        <dl style={styles.details}>
          <div><dt>Admission number</dt><dd>{application.admission_number}</dd></div>
          <div><dt>Programme</dt><dd>{application.programme} ({application.programme_code})</dd></div>
          <div><dt>Department</dt><dd>{application.department}</dd></div>
          <div><dt>Intake</dt><dd>{application.intake_month} {application.intake_year}</dd></div>
          {application.class_code && <div><dt>Assigned class</dt><dd>{application.class_code}{application.module_name ? ` — ${application.module_name}` : ''}</dd></div>}
        </dl>

        {application.rejection_reason && (
          <div style={styles.rejection}>
            <strong>Registrar’s note:</strong> {application.rejection_reason}
          </div>
        )}

        {application.status === 'ACTIVE' && (
          <button onClick={signOut} style={styles.primaryButton}>Sign out, then sign in to continue</button>
        )}
        {application.status !== 'ACTIVE' && (
          <button onClick={loadStatus} style={styles.secondaryButton}>Refresh status</button>
        )}
        <button onClick={signOut} style={styles.textButton}>Sign out</button>
      </section>
    </main>
  );
}

const styles = {
  page: { minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#194e7d', fontFamily: 'Arial, sans-serif', color: '#0f172a' },
  card: { width: '100%', maxWidth: 560, boxSizing: 'border-box', padding: 32, background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, boxShadow: '0 12px 30px rgba(15, 23, 42, 0.08)' },
  statusBanner: { display: 'inline-block', padding: '7px 12px', borderRadius: 999, fontSize: 13, fontWeight: 700 },
  heading: { margin: '18px 0 8px', fontSize: 25 },
  body: { color: '#475569', lineHeight: 1.6, fontSize: 14 },
  details: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14, margin: '24px 0' },
  rejection: { padding: 14, marginBottom: 18, background: '#fef2f2', color: '#991b1b', borderRadius: 8, fontSize: 14, lineHeight: 1.5 },
  primaryButton: { width: '100%', padding: 12, marginTop: 8, border: 0, borderRadius: 8, background: '#0f4c81', color: '#fff', fontWeight: 700, cursor: 'pointer' },
  secondaryButton: { width: '100%', padding: 12, marginTop: 8, border: '1px solid #cbd5e1', borderRadius: 8, background: '#fff', color: '#0f172a', fontWeight: 700, cursor: 'pointer' },
  textButton: { display: 'block', margin: '16px auto 0', padding: 6, border: 0, background: 'transparent', color: '#64748b', cursor: 'pointer' },
};
