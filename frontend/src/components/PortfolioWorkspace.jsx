import { useEffect, useState } from 'react';
import api from '../api';
import ProtectedFile from './ProtectedFile';

const field = { display: 'block', boxSizing: 'border-box', width: '100%', padding: 9, margin: '6px 0 12px', border: '1px solid #8eacc3', borderRadius: 6, color: '#17324d', background: '#fff' };
const button = { background: '#175b96', color: '#fff', border: 0, borderRadius: 6, padding: '9px 14px', cursor: 'pointer' };
const types = { CAT: 'CAT', INTERNAL_EXAM: 'Internal exam', OTHER: 'Other evidence' };

function errorText(error) {
  const data = error.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (data && typeof data === 'object') return Object.entries(data).map(([key, value]) => `${key}: ${value}`).join('; ');
  return 'The request failed. Please try again.';
}

export default function PortfolioWorkspace({ selection, isStudent, history = false, search = false, onChanged, refreshVersion = 0 }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(!search);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState({ admission_number: '', class_code: '', unit_code: '' });
  const [searched, setSearched] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('CAT');
  const [date, setDate] = useState('');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [fileKey, setFileKey] = useState(0);

  useEffect(() => {
    if (search) return;
    let active = true;
    api.get(history ? '/learning/portfolio/' : `/learning/workspaces/${selection}/portfolio/`).then(response => {
      if (active) setEntries(response.data);
    }).catch(error => { if (active) setError(errorText(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selection, history, search, refreshVersion]);

  const findPortfolio = async event => {
    event.preventDefault();
    setLoading(true); setError(''); setMessage(''); setEntries([]); setSearched(false);
    try {
      const response = await api.get('/learning/portfolio/search/', { params: query });
      setEntries(response.data);
      setSearched(true);
    } catch (error) { setError(errorText(error)); }
    finally { setLoading(false); }
  };

  const changeQuery = (key, value) => {
    setQuery(current => ({ ...current, [key]: value }));
    setEntries([]); setSearched(false); setError(''); setMessage('');
  };

  const upload = async event => {
    event.preventDefault();
    if (!files.length) { setError('Select at least one file.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const data = new FormData();
      data.append('title', title); data.append('evidence_type', type);
      if (date) data.append('assessment_date', date);
      data.append('description', description);
      files.forEach(file => data.append('files', file));
      const response = await api.post(`/learning/workspaces/${selection}/portfolio/`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setEntries(current => [response.data, ...current]);
      setTitle(''); setType('CAT'); setDate(''); setDescription(''); setFiles([]); setFileKey(key => key + 1);
      setMessage('Evidence uploaded. It is not official verification.');
      if (onChanged) onChanged();
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  const review = async (id, comment, criteria) => {
    setBusy(true); setError(''); setMessage('');
    try {
      const payload = { comment };
      if (criteria.length) payload.criteria = criteria;
      const response = await api.post(`/learning/portfolio/${id}/reviews/`, payload);
      setEntries(current => current.map(entry => entry.id === id ? response.data : entry));
      setMessage('Review recorded. It is not an official CDACC result.');
      if (onChanged) onChanged();
      return true;
    } catch (error) { setError(errorText(error)); return false; }
    finally { setBusy(false); }
  };

  return <>
    <h3>{search ? 'Find a student portfolio' : history ? 'Portfolio history across modules' : 'CAT and internal exam portfolio'}</h3>
    <p>{search ? 'Search using the admission number, original class code and unit code. Results include matching modules you are permitted to access.' : history ? 'Previously uploaded evidence is grouped by its original class, module and unit.' : 'Upload evidence for the selected class, module and unit, including CAT papers and field work.'} Uploads and staff reviews do not establish an official CDACC result.</p>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {search && <form onSubmit={findPortfolio}>
      <label>Admission number<input required maxLength={50} disabled={loading || busy} style={field} value={query.admission_number} onChange={event => changeQuery('admission_number', event.target.value)} /></label>
      <label>Original class code<input required maxLength={20} disabled={loading || busy} style={field} value={query.class_code} onChange={event => changeQuery('class_code', event.target.value)} /></label>
      <label>Unit code<input required maxLength={30} disabled={loading || busy} style={field} value={query.unit_code} onChange={event => changeQuery('unit_code', event.target.value)} /></label>
      <button style={button} disabled={loading || busy}>Search portfolio</button>
    </form>}
    {isStudent && !history && <form onSubmit={upload}>
      <label>Evidence title<input required maxLength={200} style={field} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Evidence type<select style={field} value={type} onChange={event => setType(event.target.value)}>
        {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Assessment date (optional)<input type="date" style={field} value={date} onChange={event => setDate(event.target.value)} /></label>
      <label>Description (optional)<textarea maxLength={10000} style={field} value={description} onChange={event => setDescription(event.target.value)} /></label>
      <label>Pictures or PDFs<input key={fileKey} required type="file" multiple accept=".jpg,.jpeg,.png,.pdf" style={field} onChange={event => setFiles(Array.from(event.target.files))} /></label>
      <p>Choose up to 10 JPEG, PNG or PDF files; each up to 10 MiB and 50 MiB combined.</p>
      <button style={button} disabled={busy || loading}>Upload evidence</button>
    </form>}
    {loading ? <p>Loading portfolio…</p> : entries.length === 0 && !error && (!search || searched) ? <p>{search ? 'No accessible evidence matches this search.' : history ? 'No accessible portfolio evidence yet.' : 'No evidence uploaded for this unit yet.'}</p> :
      entries.map(entry => <PortfolioItem key={entry.id} entry={entry} isStudent={isStudent} busy={busy} onReview={review} history={history || search} />)}
  </>;
}

function PortfolioItem({ entry, isStudent, busy, onReview, history }) {
  const [comment, setComment] = useState('');
  const [criteria, setCriteria] = useState([]);
  return <article style={{ borderTop: '1px solid #c8dcec', padding: '12px 0' }}>
    <strong>{entry.title}</strong> · {types[entry.evidence_type]} · {entry.reviews.length ? 'Reviewed' : 'Not reviewed'}
    {history && <p>{entry.class_code} · Module {entry.module_number}: {entry.module_name} · {entry.unit_code} {entry.unit_name}</p>}
    {!isStudent && <p>{entry.student_name} ({entry.admission_number})</p>}
    {entry.assessment_date && <p>Assessment date: {entry.assessment_date}</p>}
    {entry.assessment_title && <p>Linked assessment: {entry.assessment_title}</p>}
    {entry.description && <p style={{ whiteSpace: 'pre-wrap' }}>{entry.description}</p>}
    <ul>{entry.files.map(file => <li key={file.id}>{file.name} <ProtectedFile path={file.url} name={file.name} /></li>)}</ul>
    {entry.reviews.map(review => <p key={review.id}>Reviewed by {review.author} on {new Date(review.created_at).toLocaleString()}
      {review.criteria?.length > 0 && ` · Criteria checked: ${review.criteria.map(item => item.code).join(', ')}`}
      {review.comment && `: ${review.comment}`}</p>)}
    {!isStudent && <form onSubmit={async event => {
      event.preventDefault();
      if (await onReview(entry.id, comment, criteria.map(Number))) { setComment(''); setCriteria([]); }
    }}>
      {entry.criteria?.length > 0 && <label>Criteria checked during this review
        <select multiple style={field} value={criteria} disabled={busy}
          onChange={event => setCriteria(Array.from(event.target.selectedOptions, option => option.value))}>
          {entry.criteria.map(item => <option key={item.id} value={item.id}>{item.code}: {item.statement}</option>)}
        </select>
      </label>}
      <label>Review comment (optional)<textarea maxLength={10000} style={field} value={comment} onChange={event => setComment(event.target.value)} /></label>
      <button style={button} disabled={busy}>Record review</button>
    </form>}
  </article>;
}
