import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const fields = ['day', 'start', 'end', 'class_code', 'unit_code', 'trainer_email', 'venue'];
const labels = ['Day', 'Start', 'End', 'Class code', 'Unit code', 'Trainer email', 'Venue'];
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const card = {
  background: '#fff', color: '#17324d', border: '1px solid #dbe7f2',
  borderRadius: 14, padding: 22, marginBottom: 18,
  boxShadow: '0 10px 28px rgba(15, 76, 129, 0.08)',
};
const button = {
  background: '#174f83', color: '#fff', border: 0, borderRadius: 8,
  padding: '9px 14px', cursor: 'pointer', marginRight: 8,
  fontWeight: 700, boxSizing: 'border-box',
};
const secondaryButton = {
  ...button, background: '#fff', color: '#174f83',
  border: '1px solid #b7cbe0',
};
const input = {
  padding: '9px 10px', border: '1px solid #b6c9dd', borderRadius: 7,
  minWidth: 100, color: '#17324d', background: '#fff', boxSizing: 'border-box',
};
const emptyRow = { day: 'Monday', start: '', end: '', class_code: '', unit_code: '', trainer_email: '', venue: '' };

function message(error) {
  const data = error.response?.data;
  return data ? JSON.stringify(data) : 'The request failed. Please try again.';
}

function shiftDate(value, daysToAdd) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + daysToAdd);
  return date.toISOString().slice(0, 10);
}

function todayInNairobi() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const part = name => parts.find(item => item.type === name).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export default function TimetablePage() {
  const { user } = useAuth();
  const hod = user?.role === 'HOD';
  const home = hod ? '/dashboard/hod' : user?.role === 'TRAINER' ? '/dashboard/trainer' : '/dashboard/student';
  const [week, setWeek] = useState('');
  const [schedule, setSchedule] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const today = todayInNairobi();

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/programmes/timetable/my-week/', { params: week ? { week } : {} })
      .then(response => { if (active) { setSchedule(response.data); setError(''); } })
      .catch(requestError => { if (active) { setSchedule(null); setError(message(requestError)); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [week, revision]);

  return <DashboardLayout title="Timetable" subtitle={hod ? 'Department weekly timetable' : 'Your weekly timetable'} lightContent
    navItems={[{ icon: '⬡', label: 'Dashboard', path: home }, { icon: '📅', label: 'Timetable', path: '/dashboard/timetable' }]}>
    {hod && <TimetableImport onPublished={() => setRevision(value => value + 1)} />}
    {hod && <TimetableSearch />}
    <section style={{ ...card, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
        <div>
          <div style={{ color: '#174f83', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 5 }}>
            Weekly schedule
          </div>
          <h2 style={{ margin: 0, color: '#17324d', fontSize: 21 }}>
            {schedule ? `${schedule.week_start} — ${schedule.week_end}` : 'Department timetable'}
          </h2>
          <p style={{ margin: '6px 0 0', color: '#64748b', fontSize: 13 }}>
            {hod ? 'Published lessons across your department.' : 'Only your published classes are shown.'}
          </p>
        </div>
        {schedule && <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button style={secondaryButton} type="button" onClick={() => setWeek(shiftDate(schedule.week_start, -7))}>← Previous</button>
          <button style={button} type="button" onClick={() => setWeek('')}>Current week</button>
          <button style={secondaryButton} type="button" onClick={() => setWeek(shiftDate(schedule.week_start, 7))}>Next week</button>
          <label style={{ color: '#64748b', fontSize: 12, marginLeft: 4 }}>
            View week
            <input type="date" style={{ ...input, display: 'block', marginTop: 5 }} value={week || schedule.week_start} onChange={event => setWeek(event.target.value)} />
          </label>
        </div>}
      </div>
      {error && <p role="alert">{error}</p>}
      {loading ? <p style={{ color: '#64748b' }}>Loading timetable…</p> : schedule && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>{days.map((day, index) => {
        const date = shiftDate(schedule.week_start, index);
        const lessons = schedule.lessons.filter(lesson => lesson.date === date);
        return <div key={day} style={{
          minHeight: 120, border: '1px solid #dbe7f2', borderRadius: 12,
          background: date === today ? '#eff6ff' : '#f8fafc', overflow: 'hidden',
        }}>
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '10px 12px', borderBottom: '1px solid #dbe7f2',
            background: date === today ? '#174f83' : '#eef4f9',
          }}>
            <strong style={{ color: date === today ? '#fff' : '#17324d', fontSize: 13 }}>
              {date === today ? 'Today · ' : ''}{day} · {date}
            </strong>
          </div>
          <div style={{ padding: 10 }}>
            {lessons.length ? lessons.map((lesson, i) => <div key={`${lesson.start}-${lesson.class_code}-${i}`} style={{
              borderLeft: '3px solid #174f83', background: '#fff', borderRadius: 8,
              border: '1px solid #dbe7f2', padding: '9px 10px', marginBottom: 8,
            }}>
              <div style={{ color: '#174f83', fontWeight: 800, fontSize: 12 }}>{lesson.start}–{lesson.end}</div>
              <div style={{ color: '#17324d', fontWeight: 700, fontSize: 12, marginTop: 4 }}>{lesson.unit_name}</div>
              <div style={{ color: '#64748b', fontSize: 11, marginTop: 3 }}>{lesson.class_code} · {lesson.venue}</div>
              <div style={{ color: '#64748b', fontSize: 11, marginTop: 2 }}>{lesson.trainer}</div>
            </div>) : <p style={{ color: '#94a3b8', fontSize: 12, margin: '12px 4px' }}>No published classes</p>}
          </div>
        </div>;
      })}</div>}
    </section>
  </DashboardLayout>;
}

function TimetableSearch() {
  const [query, setQuery] = useState('');
  const [trainer, setTrainer] = useState('');
  const [classCode, setClassCode] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [options, setOptions] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/programmes/timetable/options/')
      .then(response => setOptions(response.data))
      .catch(() => setError('Could not load timetable search options.'));
  }, []);

  const runSearch = async event => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/programmes/timetable/search/', {
        params: {
          q: query,
          trainer,
          class_code: classCode,
          unit_code: unitCode,
        },
      });
      setResult(response.data);
    } catch (requestError) {
      setResult(null);
      setError(requestError.response?.data?.detail || 'Could not search the timetable.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section style={{ ...card, background: '#fbfdff' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 16 }}>
        <div>
          <div style={{ color: '#174f83', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 5 }}>Timetable intelligence</div>
          <h2 style={{ margin: '0 0 5px', color: '#17324d', fontSize: 19 }}>Find trainer, unit and class load</h2>
          <p style={{ margin: 0, color: '#64748b', fontSize: 12 }}>Search published lessons and compare teaching load.</p>
        </div>
      </div>
      <form onSubmit={runSearch} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, alignItems: 'end' }}>
        <label style={{ color: '#64748b', fontSize: 12, fontWeight: 700 }}>Search
          <input style={{ ...input, width: '100%', marginTop: 6 }} value={query} onChange={event => setQuery(event.target.value)} placeholder="Trainer, class, unit or venue" />
        </label>
        <label style={{ color: '#64748b', fontSize: 12, fontWeight: 700 }}>Trainer
          <select style={{ ...input, width: '100%', marginTop: 6 }} value={trainer} onChange={event => setTrainer(event.target.value)}>
            <option value="">All trainers</option>
            {(options?.trainers || []).map(item => <option key={item.email} value={item.email}>{item.name || item.email}</option>)}
          </select>
        </label>
        <label style={{ color: '#64748b', fontSize: 12, fontWeight: 700 }}>Class
          <select style={{ ...input, width: '100%', marginTop: 6 }} value={classCode} onChange={event => setClassCode(event.target.value)}>
            <option value="">All classes</option>
            {(options?.classes || []).map(item => <option key={item.code} value={item.code}>{item.code}</option>)}
          </select>
        </label>
        <label style={{ color: '#64748b', fontSize: 12, fontWeight: 700 }}>Unit
          <select style={{ ...input, width: '100%', marginTop: 6 }} value={unitCode} onChange={event => setUnitCode(event.target.value)}>
            <option value="">All units</option>
            {(options?.units || []).map(item => <option key={item.code} value={item.code}>{item.code} — {item.name}</option>)}
          </select>
        </label>
        <button type="submit" style={{ ...button, marginRight: 0, minHeight: 40 }} disabled={loading}>{loading ? 'Searching…' : 'Search timetable'}</button>
      </form>
      {error && <p role="alert" style={{ color: '#b91c1c', marginTop: 12 }}>{error}</p>}
      {result && (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            {(Array.isArray(result.trainers) ? result.trainers : []).map(item => (
              <div key={item.id} style={{ border: '1px solid #dbe7f2', borderRadius: 10, padding: 12, background: '#fff' }}>
                <strong style={{ color: '#17324d', fontSize: 13 }}>{item.name || item.email}</strong>
                <div style={{ color: '#64748b', fontSize: 11, marginTop: 4 }}>{item.lesson_count} lessons · {item.unit_codes.length} units · {item.class_codes.length} classes</div>
                <div style={{ color: '#174f83', fontSize: 11, marginTop: 6 }}>{item.class_codes.join(', ') || 'No classes'}</div>
              </div>
            ))}
          </div>
          {(Array.isArray(result.trainers) ? result.trainers : []).length === 0 && <p style={{ color: '#64748b' }}>No matching published lessons.</p>}
          {(Array.isArray(result.lessons) ? result.lessons : []).length > 0 && (
            <details style={{ marginTop: 14 }}>
              <summary style={{ cursor: 'pointer', color: '#174f83', fontWeight: 700 }}>View {(result.lessons || []).length} matching lessons</summary>
              <div style={{ overflowX: 'auto', marginTop: 10 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 760 }}>
                  <thead><tr>{['Day', 'Time', 'Class', 'Unit', 'Trainer', 'Venue'].map(title => <th key={title} style={{ textAlign: 'left', padding: 8, color: '#64748b', borderBottom: '1px solid #dbe7f2' }}>{title}</th>)}</tr></thead>
                  <tbody>{(result.lessons || []).map((lesson, index) => (
                    <tr key={index}><td style={{ padding: 8 }}>{lesson.day}</td><td style={{ padding: 8 }}>{lesson.start}–{lesson.end}</td><td style={{ padding: 8 }}>{lesson.class_code}</td><td style={{ padding: 8 }}>{lesson.unit_code}</td><td style={{ padding: 8 }}>{lesson.trainer_name}</td><td style={{ padding: 8 }}>{lesson.venue}</td></tr>
                  ))}</tbody>
                </table>
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

function TimetableImport({ onPublished }) {
  const [options, setOptions] = useState(null);
  const [aliases, setAliases] = useState([]);
  const [aliasFile, setAliasFile] = useState(null);
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [conflicts, setConflicts] = useState(null);
  const [confirmed, setConfirmed] = useState([]);

  const invalidateReview = () => {
    setConflicts(null); setConfirmed([]); setReviewed(false);
  };

  useEffect(() => {
    api.get('/programmes/timetable/options/').then(response => setOptions(response.data))
      .catch(requestError => setError(message(requestError)));
    api.get('/programmes/timetable/trainer-aliases/')
      .then(response => setAliases(Array.isArray(response.data) ? response.data : []))
      .catch(() => setAliases([]));
  }, []);

  const importAliases = async event => {
    event.preventEvent?.();
    event.preventDefault();
    if (!aliasFile) return;
    setBusy(true);
    setError('');
    setNotice('');
    const data = new FormData();
    data.append('file', aliasFile);
    try {
      const response = await api.post('/programmes/timetable/trainer-aliases/', data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setNotice(response.data.message);
      setAliasFile(null);
      const aliasesResponse = await api.get('/programmes/timetable/trainer-aliases/');
      setAliases(Array.isArray(aliasesResponse.data) ? aliasesResponse.data : []);
    } catch (requestError) {
      const data = requestError.response?.data;
      setError(Array.isArray(data?.errors) ? data.errors.join(' ') : message(requestError));
    } finally {
      setBusy(false);
    }
  };

  const removeAlias = async aliasId => {
    if (!window.confirm('Remove this trainer shortform mapping?')) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/programmes/timetable/trainer-aliases/${aliasId}/`);
      setAliases(previous => previous.filter(alias => alias.id !== aliasId));
      setNotice('Trainer alias removed.');
    } catch (requestError) {
      setError(message(requestError));
    } finally {
      setBusy(false);
    }
  };

  const preview = async event => {
    event.preventDefault();
    if (!file) return;
    const data = new FormData();
    data.append('file', file);
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await api.post('/programmes/timetable/preview/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setRows(response.data.rows);
      invalidateReview();
    } catch (requestError) {
      setRows([]);
      setError(message(requestError));
    } finally { setBusy(false); }
  };
  const changeRow = (index, key, value) => {
    setRows(previous => previous.map((row, i) => i === index ? { ...row, values: { ...row.values, [key]: value } } : row));
    invalidateReview();
  };
  const checkLessons = async event => {
    if (!event.currentTarget.form.reportValidity()) return;
    setBusy(true); setError(''); setNotice('');
    invalidateReview();
    try {
      const response = await api.post('/programmes/timetable/validate/', {
        starts_on: start, ends_on: end, rows: rows.map(row => row.values),
      });
      setConflicts(response.data.conflicts);
    } catch (requestError) { setError(message(requestError)); }
    finally { setBusy(false); }
  };
  const publish = async event => {
    event.preventDefault();
    if (!reviewed || conflicts === null || conflicts.some(conflict => !confirmed.includes(conflict.id))
      || !window.confirm('Publish this entire department timetable? A published timetable with the same term dates will be replaced.')) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post('/programmes/timetable/publish/', {
        starts_on: start, ends_on: end, rows: rows.map(row => row.values), confirmed_conflicts: confirmed,
      });
      setNotice('Timetable published. Students and trainers can now see their classes.');
      setRows([]); setFile(null); invalidateReview();
      onPublished();
    } catch (requestError) { setError(message(requestError)); invalidateReview(); }
    finally { setBusy(false); }
  };

  return <section style={{ ...card, background: '#fbfdff' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
      <div>
        <div style={{ color: '#174f83', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 5 }}>Timetable publishing</div>
        <h2 style={{ margin: '0 0 6px', color: '#17324d', fontSize: 21 }}>Import department timetable</h2>
        <p style={{ margin: 0, color: '#64748b', fontSize: 13, maxWidth: 760, lineHeight: 1.55 }}>
          Upload a text-based PDF, review every extracted lesson, confirm clashes and publish once.
        </p>
      </div>
      <span style={{ background: '#eaf2f8', color: '#174f83', border: '1px solid #cbdceb', borderRadius: 999, padding: '7px 10px', fontSize: 11, fontWeight: 800 }}>
        HOD REVIEW REQUIRED
      </span>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 18 }}>
      {[
        ['1', 'Preview', 'Upload a supported text-based PDF'],
        ['2', 'Correct', 'Match classes, units, trainers and venues'],
        ['3', 'Validate', 'Review clashes and intentional overlaps'],
        ['4', 'Publish', 'Replace or publish the department term'],
      ].map(([number, title, text]) => (
        <div key={number} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#fff', border: '1px solid #dbe7f2', borderRadius: 10, padding: 12 }}>
          <span style={{ width: 26, height: 26, borderRadius: 8, background: '#174f83', color: '#fff', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 800, flexShrink: 0 }}>{number}</span>
          <div><strong style={{ display: 'block', color: '#17324d', fontSize: 13 }}>{title}</strong><span style={{ color: '#64748b', fontSize: 11 }}>{text}</span></div>
        </div>
      ))}
    </div>
    <p style={{ color: '#64748b', fontSize: 12, lineHeight: 1.55 }}>
      SmartTVET processes the PDF on its server and does not retain it. Grid extraction is a starting point: compare every cell with the original PDF, including blank or merged cells and repeated class labels.
    </p>
    <pre style={{ whiteSpace: 'pre-wrap', background: '#eef5fb', padding: 12, overflowWrap: 'anywhere' }}>{`SMARTTVET WEEKLY TIMETABLE
Day | Start | End | Class | Unit | Trainer | Venue
Monday | 09:00 | 10:30 | AGR27A | AGR101 | trainer@example.test | Farm`}</pre>
    <details><summary>Department codes and trainers</summary>
      {!options ? <p>Loading department options…</p> : <>
        <p>Classes: {options.classes.map(item => `${item.code} (${item.programme})`).join(', ') || 'None'}</p>
        <p>Units: {options.units.map(item => `${item.code} (${item.name})`).join(', ') || 'None'}</p>
        <p>Trainers: {options.trainers.map(item => `${item.name}: ${item.email}`).join(', ') || 'None'}</p>
      </>}
    </details>
    <form onSubmit={preview} style={{ background: '#f1f6fa', border: '1px dashed #91aec9', borderRadius: 12, padding: 16, marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <label style={{ flex: '1 1 320px', color: '#17324d', fontSize: 13, fontWeight: 700 }}>
          Timetable PDF
          <input type="file" accept=".pdf,application/pdf" disabled={busy} onChange={event => { setFile(event.target.files[0]); setRows([]); invalidateReview(); }} required style={{ display: 'block', marginTop: 8, width: '100%' }} />
        </label>
        <button style={{ ...button, marginRight: 0, minHeight: 40 }} type="submit" disabled={busy}>{busy ? 'Processing…' : 'Preview PDF'}</button>
      </div>
    </form>
    <div style={{ background: '#f8fafc', border: '1px solid #dbe7f2', borderRadius: 12, padding: 16, margin: '16px 0' }}>
      <h3 style={{ margin: '0 0 5px', color: '#17324d', fontSize: 16 }}>Trainer shortform mapping</h3>
      <p style={{ margin: '0 0 12px', color: '#64748b', fontSize: 12, lineHeight: 1.55 }}>
        Upload CSV columns: <strong>name,shortform,email</strong>. Preview will match exact unique names or shortforms and fill trainer accounts automatically.
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <input type="file" accept=".csv,text/csv" disabled={busy} onChange={event => setAliasFile(event.target.files[0] || null)} />
        <button type="button" onClick={importAliases} style={{ ...button, marginRight: 0 }} disabled={busy || !aliasFile}>Import mapping</button>
      </div>
      {aliases.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, marginTop: 12 }}>
          {aliases.map(alias => (
            <div key={alias.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center', background: '#fff', border: '1px solid #dbe7f2', borderRadius: 9, padding: 10 }}>
              <div>
                <strong style={{ color: '#17324d', fontSize: 12 }}>{alias.shortform}</strong>
                <div style={{ color: '#64748b', fontSize: 11, marginTop: 2 }}>{alias.name || alias.trainer_name}</div>
                <div style={{ color: '#64748b', fontSize: 10 }}>{alias.email}</div>
              </div>
              <button type="button" onClick={() => removeAlias(alias.id)} disabled={busy} style={{ ...secondaryButton, marginRight: 0, padding: '7px 9px', color: '#b91c1c', borderColor: '#fecaca' }}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </div>
    {error && <p role="alert" style={{ color: '#a32020' }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {rows.length > 0 && <form onSubmit={publish}>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: '0 0 5px', color: '#17324d' }}>Review and correct every lesson</h3>
          <p style={{ margin: 0, color: '#64748b', fontSize: 12, maxWidth: 900 }}>
            Use exact class and unit codes and select the trainer’s account by name and email. Initial import warnings remain visible until lessons are checked again.
          </p>
        </div>
        <span style={{ background: '#fff7ed', color: '#9a6700', border: '1px solid #fed7aa', borderRadius: 999, padding: '6px 9px', fontSize: 11, fontWeight: 800 }}>
          {rows.length} lessons
        </span>
      </div>
      <datalist id="timetable-classes">{options?.classes.map(item => <option key={`${item.code}-${item.programme}`} value={item.code}>{item.programme}</option>)}</datalist>
      <datalist id="timetable-units">{options?.units.map(item => <option key={`${item.programme_id}-${item.code}`} value={item.code}>{item.name}</option>)}</datalist>
      <div style={{ overflowX: 'auto', border: '1px solid #dbe7f2', borderRadius: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 1180, background: '#fff' }}>
        <thead style={{ background: '#eef4f9' }}><tr><th style={{ textAlign: 'left', padding: 10, color: '#64748b', fontSize: 11 }}>PDF source</th>{labels.map(label => <th key={label} style={{ textAlign: 'left', padding: 10, color: '#64748b', fontSize: 11 }}>{label}</th>)}<th style={{ textAlign: 'left', padding: 10, color: '#64748b', fontSize: 11 }}>Action</th></tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>
          <td style={{ whiteSpace: 'pre-wrap', minWidth: 140 }}>{row.source ? `Page ${row.source.page} · row ${row.source.row} · ${row.source.class_label}\n${row.source.text}` : 'Manual or sample row'}</td>
          {fields.map((field, i) => <td key={field} style={{ padding: 4 }}>
            {field === 'day' ? <select aria-label={`${labels[i]} row ${index + 1}`} style={input} value={row.values[field]} onChange={event => changeRow(index, field, event.target.value)}>
              {!days.includes(row.values[field]) && <option value={row.values[field]}>Unrecognized: {row.values[field]}</option>}
              {days.map(day => <option key={day}>{day}</option>)}
            </select> : field === 'trainer_email' && options ? <select aria-label={`${labels[i]} row ${index + 1}`} style={input} value={row.values[field]} onChange={event => changeRow(index, field, event.target.value)} required>
              <option value="">Select trainer</option>
              {row.values[field] && !options.trainers.some(trainer => trainer.email === row.values[field]) && <option value={row.values[field]}>Unmatched: {row.values[field]}</option>}
              {options.trainers.map(trainer => <option key={trainer.email} value={trainer.email}>{trainer.name || trainer.email} ({trainer.email})</option>)}
            </select> : <input aria-label={`${labels[i]} row ${index + 1}`} style={input} type={field === 'start' || field === 'end' ? 'time' : 'text'} list={field === 'class_code' ? 'timetable-classes' : field === 'unit_code' ? 'timetable-units' : undefined} value={row.values[field]} onChange={event => changeRow(index, field, event.target.value)} required />}
          </td>)}
          <td><button type="button" onClick={() => { setRows(previous => [...previous.slice(0, index + 1), { ...row, values: { ...row.values }, errors: {} }, ...previous.slice(index + 1)]); invalidateReview(); }}>Duplicate</button>{' '}
            <button type="button" onClick={() => { setRows(previous => previous.filter((_, i) => i !== index)); invalidateReview(); }}>Remove</button></td>
        </tr>)}</tbody>
      </table></div>
      {rows.map((row, index) => Object.keys(row.errors).length > 0 && <p key={index} style={{ color: '#a32020' }}>Row {index + 1}: {JSON.stringify(row.errors)}</p>)}
      <button type="button" style={button} onClick={() => { setRows(previous => [...previous, { values: { ...emptyRow }, errors: {} }]); invalidateReview(); }}>Add lesson</button>
      <p><label>Term starts <input type="date" style={input} value={start} onChange={event => { setStart(event.target.value); invalidateReview(); }} required /></label>{' '}
        <label>Term ends <input type="date" style={input} value={end} onChange={event => { setEnd(event.target.value); invalidateReview(); }} required /></label></p>
      <button type="button" style={button} disabled={busy} onClick={checkLessons}>Check lessons and clashes</button>
      {conflicts !== null && <div>
        <p>{conflicts.length ? 'Confirm each intentional overlap or correct the affected rows and check again.' : 'No trainer or venue clashes found within this department.'} Checks do not cover other departments.</p>
        {conflicts.map(conflict => <p key={conflict.id}><label><input type="checkbox" checked={confirmed.includes(conflict.id)} onChange={event => {
          setConfirmed(previous => event.target.checked ? [...previous, conflict.id] : previous.filter(id => id !== conflict.id));
          setReviewed(false);
        }} /> {conflict.detail} This overlap is intentional.</label></p>)}
      </div>}
      <p><label><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} /> I compared the complete timetable with the original PDF and reviewed every class, unit, trainer, time and venue.</label></p>
      <p><button style={button} type="submit" disabled={!reviewed || busy || conflicts === null || conflicts.some(conflict => !confirmed.includes(conflict.id))}>Publish timetable</button></p>
      </fieldset>
    </form>}
  </section>;
}
