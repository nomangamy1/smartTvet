import React, { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';

export default function JobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/student' },
    { icon: '💼', label: 'Jobs',      path: '/dashboard/student/jobs' },
    { icon: '🎓', label: 'Alumni',    path: '/dashboard/student/alumni' },
  ];

  useEffect(() => {
    fetch('/api/alumni/jobs/')
      .then(res => res.json())
      .then(data => { setJobs(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout navItems={navItems} title="Job Board" subtitle="CDACC-aligned career vacancies">
      {loading ? (
        <div style={{ color: '#4a6080' }}>Loading matching opportunities...</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {jobs.length === 0 ? (
            <div style={{ color: '#4a6080', fontSize: '0.85rem' }}>No active opportunities posted yet.</div>
          ) : jobs.map(job => (
            <div key={job.id} style={{ background: '#080e1c', border: '1px solid #111e30', borderRadius: '8px', padding: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h3 style={{ margin: 0, color: '#fff', fontSize: '1rem' }}>{job.title}</h3>
                  <p style={{ margin: '4px 0', color: '#3b82f6', fontSize: '0.85rem' }}>{job.company} — <span style={{ color: '#4a6080' }}>{job.location}</span></p>
                </div>
                <span style={{ background: '#10b98120', color: '#10b981', fontSize: '0.7rem', padding: '4px 8px', borderRadius: '4px', fontWeight: 600 }}>
                  {job.required_module} Matches
                </span>
              </div>
              <p style={{ color: '#94a3b8', fontSize: '0.8rem', marginTop: '8px' }}>{job.description}</p>
              <button style={{ background: '#2563eb', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', fontSize: '0.75rem', cursor: 'pointer', marginTop: '8px' }}>
                Apply Direct
              </button>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
