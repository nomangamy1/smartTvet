import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

const navItems = [
  { icon: '⬡', label: 'HOD Dashboard', path: '/dashboard/hod' },
  { icon: '🎓', label: 'Academic Management', path: '/dashboard/hod/academic' },
  { icon: '📋', label: 'Student Results', path: '/dashboard/hod/results' },
  { icon: '📚', label: 'Teaching Tools', path: '/dashboard/trainer' },
];
const card = { background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 12, padding: 20, marginBottom: 16 };
const button = { background: '#1e40af', color: '#fff', border: 0, borderRadius: 6, padding: '8px 14px', cursor: 'pointer' };

export default function HODStudentResults() {
  const [students, setStudents] = useState([]);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [next, setNext] = useState(false);
  const [selected, setSelected] = useState(null);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/competency/department/students/', { params: { page, search: query } })
      .then(response => {
        if (!Array.isArray(response.data?.results)) throw new Error('Invalid student list');
        if (active) { setStudents(response.data.results); setNext(Boolean(response.data.next)); }
      })
      .catch(() => { if (active) setError('Could not load department students. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, query]);

  const openStudent = async student => {
    setSelected(student);
    setResults(null);
    setError('');
    setLoading(true);
    try {
      const response = await api.get(`/competency/department/students/${student.id}/results/`);
      if (!response.data?.student || !Array.isArray(response.data.competency_assessments) || !Array.isArray(response.data.cdacc_results)) {
        throw new Error('Invalid student results');
      }
      setResults(response.data);
    } catch {
      setError('Could not load this student’s results. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout navItems={navItems} title="Department Student Results" subtitle="Competency assessments and official CDACC results">
      {error && <div role="alert" style={{ ...card, color: '#f87171' }}>{error}</div>}
      {selected ? (
        <>
          <button type="button" style={button} onClick={() => { setSelected(null); setResults(null); setError(''); }}>← Students</button>
          {loading ? <p>Loading student results…</p> : results && (
            <>
              <h2>{results.student.name} — {results.student.admission_number}</h2>
              <p>{results.student.programme_name} · Class: {results.student.class_code || 'Not assigned'}</p>
              <section style={card}>
                <h3>Competency assessments</h3>
                {results.competency_assessments.length === 0 ? <p>No competency assessments recorded.</p> : (
                  <ul>{results.competency_assessments.map(item => (
                    <li key={item.id}>
                      {item.unit_code} — {item.unit_name} · {item.assessment_date} · Attempt {item.attempt_number} ·
                      {' '}{item.total_score == null ? 'Score pending' : `${item.total_score}%`} ·
                      {' '}{item.is_competent == null ? 'Pending' : item.is_competent ? 'Competent' : 'Not yet competent'} · {item.status}
                    </li>
                  ))}</ul>
                )}
              </section>
              <section style={card}>
                <h3>Official CDACC results</h3>
                {results.cdacc_results.length === 0 ? <p>No CDACC results recorded.</p> : (
                  <ul>{results.cdacc_results.map(item => (
                    <li key={item.id}>{item.unit_code} — {item.unit_name} · {item.series} · {item.grade_display} ({item.grade}){item.score != null ? ` · Score ${item.score}` : ''}</li>
                  ))}</ul>
                )}
              </section>
            </>
          )}
        </>
      ) : (
        <>
          <p>Active students in your department. Select a student to review their recorded results.</p>
          <form onSubmit={event => { event.preventDefault(); setPage(1); setQuery(search.trim()); }} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <label>Search by name or admission number{' '}<input value={search} onChange={event => setSearch(event.target.value)} /></label>
            <button type="submit" style={button}>Search</button>
          </form>
          {loading ? <p>Loading students…</p> : !error && (
            students.length === 0 ? <p>No active students found.</p> : (
              <div style={card}>
                {students.map(student => (
                  <div key={student.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid #1e2d40' }}>
                    <span>{student.name} · {student.admission_number} · {student.programme_code} · {student.class_code || 'No class'}</span>
                    <button type="button" style={button} onClick={() => openStudent(student)}>View results</button>
                  </div>
                ))}
              </div>
            )
          )}
          {!loading && !error && <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" style={button} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page}</span>
            <button type="button" style={button} disabled={!next} onClick={() => setPage(page + 1)}>Next</button>
          </div>}
        </>
      )}
    </DashboardLayout>
  );
}
