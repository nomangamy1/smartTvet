import { useEffect, useState } from 'react';
import api from '../api';

const field = { display: 'block', boxSizing: 'border-box', width: '100%', padding: 9, margin: '6px 0 12px', border: '1px solid #8eacc3', borderRadius: 6, color: '#17324d', background: '#fff' };
const button = { background: '#175b96', color: '#fff', border: 0, borderRadius: 6, padding: '9px 14px', cursor: 'pointer' };

function errorText(error) {
  const data = error.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (data && typeof data === 'object') return Object.entries(data).map(([key, value]) => `${key}: ${value}`).join('; ');
  return 'The request failed. Please try again.';
}

export default function UnitAssessments({ selection, isStudent, portfolioVersion, onLinked }) {
  const url = `/learning/workspaces/${selection}/`;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [maximum, setMaximum] = useState('');
  const [selectedCriteria, setSelectedCriteria] = useState([]);
  const [isPractical, setIsPractical] = useState(false);
  const [poe, setPoe] = useState(null);

  useEffect(() => {
    let active = true;
    api.get(`${url}assessments/`).then(response => {
      if (active) setData(response.data);
    }).catch(error => { if (active) setError(errorText(error)); });
    if (!isStudent) {
      api.get(`${url}poe-summary/`)
        .then(response => { if (active) setPoe(response.data); })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [url, portfolioVersion, isStudent]);

  const refresh = async () => setData((await api.get(`${url}assessments/`)).data);
  const perform = async (path, body, success) => {
    setBusy(true); setError(''); setMessage('');
    try {
      await api.post(`${url}${path}`, body);
      setMessage(success);
      try { await refresh(); } catch (error) { setError(`Saved, but the list could not be refreshed: ${errorText(error)}`); }
      return true;
    } catch (error) { setError(errorText(error)); return false; }
    finally { setBusy(false); }
  };

  const create = async event => {
    event.preventDefault();
    if (!selectedCriteria.length) {
      setError('Select at least one curriculum criterion.');
      return;
    }
    if (await perform('assessments/', {
      title, assessment_date: date, max_score: maximum,
      criteria: selectedCriteria.map(Number), is_practical: isPractical,
    }, 'Assessment created.')) {
      setTitle(''); setDate(''); setMaximum(''); setSelectedCriteria([]); setIsPractical(false);
    }
  };

  return <>
    <h3>Continuous assessments</h3>
    <p>Guideline: at least three continuous assessments per unit. The count below reflects distinct assessment records with marks, not verified evidence or coverage of performance criteria. It is not an official CDACC result.</p>
    {!isStudent && poe && (
      <section style={{ border: '1px solid #c8dcec', borderRadius: 8, padding: 14, marginBottom: 14, background: '#f8fbfd' }}>
        <h4 style={{ marginTop: 0 }}>POE / evidence summary</h4>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
          {[
            ['Complete', poe.complete_count, poe.complete_percent, '#087a5b'],
            ['Partial', poe.partial_count, poe.partial_percent, '#92600a'],
            ['Missing', poe.missing_count, poe.missing_percent, '#b91c1c'],
          ].map(([label, count, percent, color]) => (
            <div key={label} style={{ border: `1px solid ${color}55`, borderRadius: 8, padding: 10, background: '#fff' }}>
              <strong style={{ color, display: 'block' }}>{percent == null ? '—' : `${percent}%`}</strong>
              <span style={{ color: '#17324d', fontSize: 12 }}>{label}: {count}/{poe.total}</span>
            </div>
          ))}
        </div>
        {(poe.partial.length > 0 || poe.missing.length > 0) && (
          <details style={{ marginTop: 10 }}>
            <summary>Show students needing attention</summary>
            {poe.partial.map(student => (
              <p key={student.student_id} style={{ color: '#92600a', fontSize: 12, margin: '6px 0' }}>
                <strong>{student.admission_number}</strong> · {student.name} · Partial — {student.reason}
              </p>
            ))}
            {poe.missing.map(student => (
              <p key={student.student_id} style={{ color: '#b91c1c', fontSize: 12, margin: '6px 0' }}>
                <strong>{student.admission_number}</strong> · {student.name} · Missing
              </p>
            ))}
          </details>
        )}
      </section>
    )}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!isStudent && <form onSubmit={create}>
      <h4>Create a class assessment</h4>
      {!(data?.criteria || []).length ? <p role="status">No curriculum criteria are configured for this unit. Ask an administrator to add the official unit criteria before creating assessments.</p> : <>
      <label>Assessment title<input style={field} required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Assessment date<input style={field} required type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
      <label>Maximum points<input style={field} required type="number" min="0.01" max="99999.99" step="0.01" value={maximum} onChange={event => setMaximum(event.target.value)} /></label>
      <label><input type="checkbox" checked={isPractical} onChange={event => setIsPractical(event.target.checked)} /> Practical assessment</label>
      <fieldset><legend>Curriculum criteria covered (select at least one)</legend>
        {(data?.criteria || []).map(criterion => <label key={criterion.id} style={{ display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={selectedCriteria.includes(String(criterion.id))}
            onChange={event => setSelectedCriteria(current => event.target.checked
              ? [...current, String(criterion.id)] : current.filter(id => id !== String(criterion.id)))} />
          {' '}{criterion.code}: {criterion.statement}
          {criterion.source_reference && <small> · Source: {criterion.source_reference}</small>}
        </label>)}
      </fieldset>
      <button style={button} disabled={busy || !data?.criteria?.length}>Create assessment</button>
      </>}
    </form>}
    {!data ? !error && <p>Loading assessments…</p> : <>
      {data.assessments.length === 0 && <p>No class assessments have been created yet.</p>}
      {data.criteria?.length > 0 && <section>
        <h4>Curriculum coverage map</h4>
        <p>Assessment mappings show planned coverage; they do not prove criteria were assessed or achieved.</p>
        <ul>{data.criteria.map(criterion => {
          const mapped = data.assessments.filter(item => item.criteria?.some(covered => covered.id === criterion.id)).length;
          return <li key={criterion.id}>{criterion.code}: {mapped} assessment{mapped === 1 ? '' : 's'} mapped
            {criterion.source_reference && ` · ${criterion.source_reference}`}</li>;
        })}</ul>
      </section>}
      {data.students.length === 0 && <p>No enrolled students are available for this unit.</p>}
      {data.students.map(student => <article key={student.id} style={{ borderTop: '1px solid #c8dcec', padding: '12px 0' }}>
        {!isStudent && <h4>{student.name} ({student.admission_number})</h4>}
        <p>Marked assessments: {student.records.filter(record => record.history.length).length} / 3 minimum</p>
        {data.assessments.map(assessment => {
          const record = student.records.find(item => item.assessment === assessment.id);
          return <div key={assessment.id}>
            <h4>{assessment.title} · {assessment.assessment_date}</h4>
            <p>{assessment.is_practical ? 'Practical assessment' : 'Assessment'}{assessment.criteria?.length > 0
              ? ` · Criteria: ${assessment.criteria.map(item => item.code).join(', ')}` : ''}</p>
            {!isStudent && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <strong>Moderation: {assessment.moderation_status || 'DRAFT'}</strong>
              <button type="button" style={button} disabled={busy || assessment.moderation_status !== 'DRAFT'} onClick={() => perform(
                `assessments/${assessment.id}/moderation/`, { action: 'SUBMIT' }, 'Assessment submitted for moderation.',
              )}>Submit for moderation</button>
              <button type="button" style={button} disabled={busy || assessment.moderation_status !== 'SUBMITTED'} onClick={() => perform(
                `assessments/${assessment.id}/moderation/`, { action: 'APPROVE' }, 'Assessment approved.',
              )}>Approve</button>
              <button type="button" style={button} disabled={busy || assessment.moderation_status !== 'SUBMITTED'} onClick={() => perform(
                `assessments/${assessment.id}/moderation/`, { action: 'REVISION_REQUIRED', moderation_note: window.prompt('Moderation note') || '' }, 'Revision requested.',
              )}>Request revision</button>
            </div>}
            {record.history.length ? <p>Latest mark: {record.history[0].score} / {assessment.max_score}
              {record.evidence.length === 0 && ' · No linked evidence'}</p> : <p>No mark recorded.</p>}
            {record.evidence.length > 0 && <ul>{record.evidence.map(item => <li key={item.id}>
              {item.title}{item.criteria?.length ? ` · Student-linked criteria: ${item.criteria.map(value => value.code).join(', ')}` : ''}
              {item.reviewed_criteria?.length ? ` · Staff checked: ${[...new Set(item.reviewed_criteria.map(value => value.code))].join(', ')}` : ' · No criteria check recorded'}
            </li>)}</ul>}
            {assessment.is_practical && (
              <details>
                <summary>Practical observation and signatures</summary>
                <form onSubmit={event => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  perform(
                    `assessments/${assessment.id}/practical/${student.id}/`,
                    {
                      checklist: Object.fromEntries(Array.from(form.entries()).filter(([key]) => key.startsWith('check_')).map(([key, value]) => [key, value === 'on'])),
                      assessor_comments: form.get('assessor_comments') || '',
                      assessor_signature: !isStudent ? (form.get('assessor_signature') || '') : '',
                      student_signature: isStudent ? (form.get('student_signature') || '') : '',
                      hod_signature: form.get('hod_signature') || '',
                      result: form.get('result') || 'NOT_ASSESSED',
                    },
                    'Practical observation saved.',
                  );
                }}>
                  {(assessment.criteria || []).map(criterion => (
                    <label key={criterion.id} style={{ display: 'block', marginBottom: 8 }}>
                      <input type="checkbox" name={`check_${criterion.id}`} /> {criterion.code}: {criterion.statement}
                    </label>
                  ))}
                  <label>Assessor comments<textarea style={{ ...field, minHeight: 70 }} name="assessor_comments" /></label>
                  {!isStudent && <label>Assessor signature<input style={field} name="assessor_signature" /></label>}
                  {isStudent && <label>Student signature<input style={field} name="student_signature" /></label>}
                  <label>HOD signature (HOD only)<input style={field} name="hod_signature" /></label>
                  <label>Practical result
                    <select style={field} name="result" defaultValue="NOT_ASSESSED">
                      <option value="NOT_ASSESSED">Not assessed</option>
                      <option value="COMPETENT">Competent</option>
                      <option value="NOT_YET_COMPETENT">Not yet competent</option>
                    </select>
                  </label>
                  <button type="submit" style={button} disabled={busy}>Save practical observation</button>
                </form>
              </details>
            )}
            {record.history.length > 0 && <details><summary>Mark history</summary><ul>
              {record.history.map((mark, index) => <li key={index}>
                {mark.score} / {assessment.max_score} · {mark.author} · {new Date(mark.created_at).toLocaleString()}
                {mark.reason && ` · ${mark.reason}`} · {mark.approval_status}
                {!isStudent && mark.approval_status === 'PENDING_APPROVAL' && (
                  <>
                    {' '}<button type="button" style={button} disabled={busy} onClick={() => perform(
                      `assessments/${assessment.id}/marks/${mark.id}/approval/`, { action: 'APPROVE' }, 'Mark approved.',
                    )}>Approve mark</button>
                    {' '}<button type="button" style={button} disabled={busy} onClick={() => perform(
                      `assessments/${assessment.id}/marks/${mark.id}/approval/`, { action: 'REJECT' }, 'Mark rejected.',
                    )}>Reject mark</button>
                  </>
                )}
              </li>)}
            </ul></details>}
            {!isStudent && <MarkForm key={`${student.id}-${assessment.id}`} busy={busy} correction={record.history.length > 0}
              maximum={assessment.max_score} onSubmit={(score, reason) => perform(
                `assessments/${assessment.id}/marks/`, { student: student.id, score, reason }, 'Mark recorded.',
              )} />}
          </div>;
        })}
        {isStudent && <>
          <h4>Link your portfolio evidence</h4>
          <p>Upload evidence in the portfolio below, then select the assessment it supports. Links can be changed.</p>
          {student.evidence.map(entry => <label key={entry.id}>{entry.title}
            <select style={field} disabled={busy} value={entry.assessment || ''} onChange={async event => {
              const assessment = event.target.value ? Number(event.target.value) : null;
              const criteria = assessment
                ? (data.assessments.find(item => item.id === assessment)?.criteria || []).map(item => item.id)
                : [];
              if (await perform('assessment-evidence/', { entry: entry.id, assessment, criteria }, 'Evidence link updated.') && onLinked) onLinked();
            }}>
              <option value="">Not linked</option>
              {data.assessments.map(item => <option key={item.id} value={item.id}>{item.title} · {item.assessment_date}</option>)}
            </select>
            {entry.assessment && <select multiple style={field} disabled={busy} aria-label={`Criteria for ${entry.title}`}
              value={(entry.criteria || []).map(item => String(item.id))} onChange={event => {
                const criteria = Array.from(event.target.selectedOptions, option => Number(option.value));
                perform('assessment-evidence/', { entry: entry.id, assessment: entry.assessment, criteria }, 'Evidence criteria updated.')
                  .then(saved => { if (saved && onLinked) onLinked(); });
              }}>
              {(data.assessments.find(item => item.id === entry.assessment)?.criteria || []).map(item =>
                <option key={item.id} value={item.id}>{item.code}: {item.statement}</option>)}
            </select>}
          </label>)}
        </>}
      </article>)}
    </>}
  </>;
}

function MarkForm({ busy, correction, maximum, onSubmit }) {
  const [score, setScore] = useState('');
  const [reason, setReason] = useState('');
  return <form onSubmit={async event => {
    event.preventDefault();
    if (await onSubmit(score, reason)) { setScore(''); setReason(''); }
  }}>
    <label>{correction ? 'Correct mark' : 'Mark'}<input style={field} required type="number" min="0" max={maximum} step="0.01" value={score} onChange={event => setScore(event.target.value)} /></label>
    {correction && <label>Reason for correction<input style={field} required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>}
    <button style={button} disabled={busy}>{correction ? 'Save correction' : 'Record mark'}</button>
  </form>;
}
