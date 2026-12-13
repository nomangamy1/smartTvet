import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

const card = {
  background: '#080e1c',
  border: '1px solid #1e2d40',
  borderRadius: 16,
  padding: 20,
  marginBottom: 16,
};

export default function RegistrarIntakeSchedule() {
  const [intakes, setIntakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const navItems = [
    { icon: '🏛️', label: 'Overview', path: '/dashboard/registrar' },
    { icon: '📋', label: 'Review Applications', path: '/dashboard/registrar/applications' },
    { icon: '📅', label: 'Intake Schedule', path: '/dashboard/registrar/schedule' },
  ];

  useEffect(() => {
    api.get('/programmes/registrar/intake-schedule/')
      .then(response => setIntakes(response.data.intakes || []))
      .catch(requestError => setError(requestError.response?.data?.error || 'Could not load the intake schedule.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout
      navItems={navItems}
      title="Intake Schedule"
      subtitle="Application periods and class assignment readiness"
    >
      {error && <p role="alert" style={{ ...card, color: '#f87171' }}>{error}</p>}
      {loading ? (
        <p style={{ color: '#94a3b8' }}>Loading intake schedule…</p>
      ) : intakes.length === 0 ? (
        <section style={{ ...card, color: '#94a3b8', textAlign: 'center' }}>
          No application intakes have been configured yet.
        </section>
      ) : (
        <div style={{ display: 'grid', gap: 14 }}>
          {intakes.map(intake => (
            <section key={intake.id} style={{
              ...card,
              borderTop: `3px solid ${intake.is_open ? '#34d399' : '#64748b'}`,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ color: '#60a5fa', fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    {intake.department}
                  </div>
                  <h2 style={{ margin: '5px 0 3px', color: '#f8fafc', fontSize: 18 }}>
                    {intake.programme_code} — {intake.programme}
                  </h2>
                  <div style={{ color: '#94a3b8', fontSize: 13 }}>
                    {intake.month} {intake.year} · {intake.level}
                  </div>
                </div>
                <span style={{
                  alignSelf: 'flex-start',
                  color: intake.is_open ? '#34d399' : '#94a3b8',
                  background: intake.is_open ? 'rgba(52,211,153,0.08)' : 'rgba(148,163,184,0.08)',
                  border: `1px solid ${intake.is_open ? 'rgba(52,211,153,0.25)' : 'rgba(148,163,184,0.25)'}`,
                  borderRadius: 999,
                  padding: '6px 10px',
                  fontSize: 11,
                  fontWeight: 800,
                }}>
                  {intake.is_open ? 'APPLICATIONS OPEN' : 'APPLICATIONS CLOSED'}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 16 }}>
                {[
                  ['Application period', `${intake.opens_on} to ${intake.closes_on}`],
                  ['Pending applications', intake.pending_count],
                  ['Active students', intake.active_count],
                  ['Classes', intake.classes.length],
                ].map(([label, value]) => (
                  <div key={label} style={{ background: '#0d1526', border: '1px solid #20304a', borderRadius: 10, padding: 12 }}>
                    <div style={{ color: '#94a3b8', fontSize: 11 }}>{label}</div>
                    <div style={{ color: '#e2e8f0', fontWeight: 800, marginTop: 5 }}>{value}</div>
                  </div>
                ))}
              </div>

              {intake.classes.length > 0 ? (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
                  {intake.classes.map(item => (
                    <span key={item.id} style={{
                      color: item.is_active ? '#60a5fa' : '#94a3b8',
                      background: item.is_active ? 'rgba(96,165,250,0.08)' : 'rgba(148,163,184,0.08)',
                      border: '1px solid #20304a',
                      borderRadius: 8,
                      padding: '8px 10px',
                      fontSize: 12,
                    }}>
                      {item.code} · {item.student_count} student{item.student_count === 1 ? '' : 's'}
                    </span>
                  ))}
                </div>
              ) : (
                <p style={{ color: '#f59e0b', fontSize: 13, marginTop: 14 }}>
                  No class code is configured. The Registrar cannot approve applications for this intake until the HOD creates a class.
                </p>
              )}
            </section>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
