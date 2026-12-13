import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const fields = ['day', 'start', 'end', 'class_code', 'unit_code', 'trainer_email', 'venue'];
const labels = ['Day', 'Start', 'End', 'Class code', 'Unit code', 'Trainer email', 'Venue'];
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const card = { background: '#fff', color: '#17324d', border: '1px solid #cbdceb', borderRadius: 8, padding: 20, marginBottom: 16 };
const button = { background: '#174f83', color: '#fff', border: 0, borderRadius: 5, padding: '9px 14px', cursor: 'pointer', marginRight: 8 };
const input = { padding: 7, border: '1px solid #8da7bd', borderRadius: 4, minWidth: 100, color: '#17324d', background: '#fff' };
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
    <section style={card}>
      <h2>Weekly schedule</h2>
      <p>{hod ? 'Published lessons across your department.' : 'Only your published classes are shown.'}</p>
      {schedule && <div>
        <button style={button} type="button" onClick={() => setWeek(shiftDate(schedule.week_start, -7))}>Previous week</button>
        <button style={button} type="button" onClick={() => setWeek('')}>Current week</button>
        <button style={button} type="button" onClick={() => setWeek(shiftDate(schedule.week_start, 7))}>Next week</button>
        <label>View week containing <input type="date" style={input} value={week || schedule.week_start} onChange={event => setWeek(event.target.value)} /></label>
        <p>{schedule.week_start} to {schedule.week_end}</p>
      </div>}
      {error && <p role="alert">{error}</p>}
      {loading ? <p>Loading timetable…</p> : schedule && days.map((day, index) => {
        const date = shiftDate(schedule.week_start, index);
        const lessons = schedule.lessons.filter(lesson => lesson.date === date);
        return <div key={day} style={{ borderTop: '1px solid #d5e2ec', padding: '10px 0' }}>
          <strong>{date === today ? 'Today · ' : ''}{day} · {date}</strong>
          {lessons.length ? lessons.map((lesson, i) => <p key={`${lesson.start}-${lesson.class_code}-${i}`}>
            {lesson.start}–{lesson.end} · {lesson.unit_name} ({lesson.unit_code}) · {lesson.class_code} · {lesson.trainer} · {lesson.venue}
          </p>) : <p>No published classes.</p>}
        </div>;
      })}
    </section>
  </DashboardLayout>;
}

function TimetableImport({ onPublished }) {
  const [options, setOptions] = useState(null);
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
  }, []);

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

  return <section style={card}>
    <h2>Import department timetable</h2>
    <p>Upload a text-based PDF in the sample format below or the supported five-day, five-slot grid layout. SmartTVET processes it on its server without an external AI provider and does not retain the PDF. Scans, photographs and other layouts are not supported.</p>
    <p>Grid extraction is only a starting point: compare every cell with the original PDF, including blank or merged cells and repeated class labels. It cannot determine whether classes share a lesson or whether trainers co-teach.</p>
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
    <form onSubmit={preview}>
      <label>Timetable PDF <input type="file" accept=".pdf,application/pdf" disabled={busy} onChange={event => { setFile(event.target.files[0]); setRows([]); invalidateReview(); }} required /></label>{' '}
      <button style={button} type="submit" disabled={busy}>Preview PDF</button>
    </form>
    {error && <p role="alert" style={{ color: '#a32020' }}>{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {rows.length > 0 && <form onSubmit={publish}>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
      <h3>Review and correct every lesson</h3>
      <p>Use exact class and unit codes and select the trainer’s account by name and email. Names are only for selection; access still requires an assignment. For a combined class or co-taught lesson, duplicate its row and enter each class or trainer separately. Co-trainer rows must have the same class, unit, time and venue. Initial import warnings remain visible; check lessons after correcting them.</p>
      <datalist id="timetable-classes">{options?.classes.map(item => <option key={`${item.code}-${item.programme}`} value={item.code}>{item.programme}</option>)}</datalist>
      <datalist id="timetable-units">{options?.units.map(item => <option key={`${item.programme_id}-${item.code}`} value={item.code}>{item.name}</option>)}</datalist>
      <div style={{ overflowX: 'auto' }}><table>
        <thead><tr><th>PDF source</th>{labels.map(label => <th key={label} style={{ textAlign: 'left', padding: 6 }}>{label}</th>)}<th>Action</th></tr></thead>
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
