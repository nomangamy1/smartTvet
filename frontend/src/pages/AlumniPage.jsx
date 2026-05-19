import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';

export default function AlumniPage() {
  const [alumni, setAlumni] = useState([]);
  const [loading, setLoading] = useState(true);

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/student' },
    { icon: '💼', label: 'Jobs',      path: '/dashboard/student/jobs' },
    { icon: '🎓', label: 'Alumni',    path: '/dashboard/student/alumni' },
  ];

  useEffect(() => {
    fetch('/api/alumni/alumni/')
      .then(res => res.json())
      .then(data => { setAlumni(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout navItems={navItems} title="Alumni Registry" subtitle="Connect with TVET graduates in the industry">
      {loading ? (
        <div style={{ color: '#4a6080' }}>Loading network profile data...</div>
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
