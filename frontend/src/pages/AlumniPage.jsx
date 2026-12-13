import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export default function AlumniPage() {
  const { user } = useAuth();
  const [alumni, setAlumni] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(null);
  const [employment, setEmployment] = useState([]);

  const navItems = [
    ...(user?.role === 'REGISTRAR'
      ? [
          { icon: '🏛️', label: 'Overview', path: '/dashboard/registrar' },
          { icon: '🎓', label: 'Alumni Tracking', path: '/dashboard/registrar/alumni' },
        ]
      : [
          { icon: '⬡', label: 'Dashboard', path: '/dashboard/student' },
          { icon: '💼', label: 'Jobs', path: '/dashboard/student/jobs' },
          { icon: '🎓', label: 'Alumni', path: '/dashboard/student/alumni' },
        ]),
  ];

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        if (user?.role === 'REGISTRAR') {
          const response = await api.get('/alumni/registrar/');
          setAlumni(response.data.results || []);
        } else {
          const response = await api.get('/alumni/alumni/');
          setAlumni(Array.isArray(response.data) ? response.data : []);
          if (user?.role === 'ALUMNI') {
            const [profileResponse, employmentResponse] = await Promise.allSettled([
              api.get('/alumni/profile/'),
              api.get('/alumni/employment/'),
            ]);
            if (profileResponse.status === 'fulfilled') setProfile(profileResponse.value.data);
            if (employmentResponse.status === 'fulfilled') setEmployment(employmentResponse.value.data);
          }
        }
      } catch (requestError) {
        setError(requestError.response?.data?.detail || 'Could not load alumni records.');
      } finally {
        setLoading(false);
      }
    };
    if (user) load();
  }, [user]);

  return (
    <DashboardLayout navItems={navItems} title="Alumni Registry" subtitle="Connect with TVET graduates in the industry">
      {loading ? (
        <div style={{ color: '#4a6080' }}>Loading network profile data...</div>
      ) : (
        <>
          {error && <div role="alert" style={{ color: '#f87171', marginBottom: 12 }}>{error}</div>}
          {user?.role === 'ALUMNI' && profile && (
            <div style={{ background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <h3 style={{ marginTop: 0 }}>My alumni profile</h3>
              <p>{profile.programme || 'Programme not recorded'} · Graduated {profile.graduation_year || '—'}</p>
              <p>{profile.current_role || 'Role not stated'}{profile.current_company ? ` at ${profile.current_company}` : ''}</p>
              {employment.length > 0 && <ul>{employment.map(item => <li key={item.id}>{item.position} — {item.company}{item.is_current ? ' (current)' : ''}</li>)}</ul>}
            </div>
              )}
            </>
          )}
          {user?.role === 'REGISTRAR' ? (
            <div style={{ overflowX: 'auto', background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 16 }}>
              {alumni.length === 0 ? (
                <p style={{ color: '#94a3b8' }}>No alumni records found.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', color: '#e2e8f0' }}>
                  <thead><tr>
                    {['Student', 'Admission number', 'Programme', 'Graduation date', 'Certificate', 'Employment'].map(title =>
                      <th key={title} style={{ textAlign: 'left', padding: 10, borderBottom: '1px solid #1e2d40', color: '#94a3b8' }}>{title}</th>
                    )}
                  </tr></thead>
                  <tbody>{alumni.map(person => (
                    <tr key={person.id}>
                      <td style={{ padding: 10, borderBottom: '1px solid #111e30' }}>{person.student_name}</td>
                      <td style={{ padding: 10, borderBottom: '1px solid #111e30' }}>{person.admission_number}</td>
                      <td style={{ padding: 10, borderBottom: '1px solid #111e30' }}>{person.programme}</td>
                      <td style={{ padding: 10, borderBottom: '1px solid #111e30' }}>{person.graduation_date || 'Not recorded'}</td>
                      <td style={{ padding: 10, borderBottom: '1px solid #111e30' }}>{person.certificate_number || 'Not recorded'}</td>
                      <td style={{ padding: 10, borderBottom: '1px solid #111e30' }}>{person.current_role || 'Not stated'}{person.current_company ? ` — ${person.current_company}` : ''}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '16px' }}>
          {alumni.length === 0 ? (
            <div style={{ color: '#4a6080', fontSize: '0.85rem' }}>No verified alumni listed yet.</div>
          ) : alumni.map(person => (
            <div key={person.id} style={{ background: '#080e1c', border: '1px solid #111e30', borderRadius: '8px', padding: '16px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: '#1e293b', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6', fontWeight: 'bold', marginBottom: '12px' }}>
                  {person.name.charAt(0)}
                </div>
                <h4 style={{ margin: 0, color: '#fff', fontSize: '0.9rem' }}>{person.name}</h4>
                <p style={{ margin: '4px 0', color: '#94a3b8', fontSize: '0.75rem' }}>{person.role} at <span style={{ color: '#fff' }}>{person.company}</span></p>
                <span style={{ display: 'inline-block', background: '#3b82f615', color: '#3b82f6', fontSize: '0.65rem', padding: '2px 6px', borderRadius: '4px', marginTop: '6px' }}>
                  {person.sector}
                </span>
              </div>
              {person.linkedin && (
                <a href={person.linkedin} target="_blank" rel="noreferrer" style={{ display: 'block', textAlign: 'center', background: '#111e30', color: '#3b82f6', textDecoration: 'none', fontSize: '0.75rem', padding: '6px', borderRadius: '4px', marginTop: '12px' }}>
                  View LinkedIn Profile
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
