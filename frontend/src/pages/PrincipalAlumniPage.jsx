import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

export default function PrincipalAlumniPage() {
  const [page, setPage] = useState(1);
  const [registry, setRegistry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    api.get('/alumni/principal/completions/', { params: { page } })
      .then(response => { if (active) setRegistry(response.data); })
      .catch(() => { if (active) { setRegistry(null); setError('Could not load completion records. Please try again.'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  return <DashboardLayout title="Alumni and completions" subtitle="Read-only institutional overview"
    navItems={[{ icon: '⬡', label: 'Dashboard', path: '/dashboard/principal' }, { icon: '🎓', label: 'Alumni', path: '/dashboard/principal/alumni' }]}>
    <p>These are programme completion records marked complete, not independently verified graduation or employment records. Result processing still needs review.</p>
    {loading && <p>Loading completion records...</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && registry && <>
      <p>Recorded completions: <strong>{registry.count}</strong></p>
      {registry.results.length === 0 ? <p>No completion records available.</p> : <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', color: '#e2e8f0', textAlign: 'left', borderSpacing: '12px' }}>
          <thead><tr><th>Student</th><th>Admission number</th><th>Programme</th><th>Department</th><th>Completion date</th></tr></thead>
          <tbody>{registry.results.map(record => <tr key={record.id}>
            <td>{record.student_name}</td><td>{record.admission_number}</td><td>{record.programme}</td><td>{record.department}</td><td>{record.completion_date || 'Not recorded'}</td>
          </tr>)}</tbody>
        </table>
      </div>}
      <button disabled={!registry.previous} onClick={() => setPage(current => current - 1)}>Previous</button>{' '}
      <span>Page {page}</span>{' '}
      <button disabled={!registry.next} onClick={() => setPage(current => current + 1)}>Next</button>
    </>}
  </DashboardLayout>;
}
