import { useEffect, useState } from 'react';
import api from '../api';
import ProtectedFile from './ProtectedFile';
import { useAuth } from '../context/AuthContext';

const field = { display: 'block', boxSizing: 'border-box', width: '100%', padding: 9, margin: '6px 0 12px', border: '1px solid #8eacc3', borderRadius: 6, color: '#17324d', background: '#fff' };
const button = { background: '#175b96', color: '#fff', border: 0, borderRadius: 6, padding: '9px 14px', cursor: 'pointer' };

function errorText(error) {
  const data = error.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (data && typeof data === 'object') return Object.entries(data).map(([key, value]) => `${key}: ${value}`).join('; ');
  return 'The request failed. Please try again.';
}

export default function UnitAssessments({ selection, isStudent, portfolioVersion, onLinked }) {
  const { user } = useAuth();
  const role = user?.role;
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
  const [assessmentKind, setAssessmentKind] = useState('CAT1');

  useEffect(() => {
    let active = true;
    api.get(`${url}assessments/`).then(response => {
      if (active) setData(response.data);
    }).catch(error => { if (active) setError(errorText(error)); });
    return () => { active = false; };
  }, [url, portfolioVersion]);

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
      assessment_kind: assessmentKind,
    }, 'Assessment created.')) {
      setTitle(''); setDate(''); setMaximum(''); setSelectedCriteria([]); setIsPractical(false); setAssessmentKind('CAT1');
    }
  };

  return <>
    <h3>Continuous assessments</h3>
    <p>Guideline: at least three continuous assessments per unit. The count below reflects distinct assessment records with marks, not verified evidence or coverage of performance criteria. It is not an official CDACC result.</p>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {!isStudent && <form onSubmit={create}>
      <h4>Create a class assessment</h4>
      {!(data?.criteria || []).length ? <p role="status">No curriculum criteria are configured for this unit. Ask an administrator to add the official unit criteria before creating assessments.</p> : <>
      <label>Assessment title<input style={field} required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label>Assessment type
        <select style={field} value={assessmentKind} onChange={event => setAssessmentKind(event.target.value)}>
          <option value="CAT1">CAT 1</option>
          <option value="CAT2">CAT 2</option>
          <option value="INTERNAL1">Internal exam 1</option>
          <option value="INTERNAL2">Internal exam 2</option>
          <option value="PRACTICAL">Practical assessment</option>
          <option value="OTHER">Other assessment</option>
        </select>
      </label>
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
      {!isStudent && data.assessments.map(assessment => (
        <ClassMarkGrid
          key={`grid-${assessment.id}`}
          assessment={assessment}
          students={data.students}
          busy={busy}
          onSave={async rows => perform(
            `assessments/${assessment.id}/marks/bulk/`,
            { rows },
            'Class marks saved and sent for HOD approval.',
          )}
        />
      ))}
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
            <p>{assessment.assessment_kind?.replace('INTERNAL', 'INTERNAL EXAM ') || 'Assessment'} type</p>
            <p>{assessment.is_practical ? 'Practical assessment' : 'Assessment'}{assessment.criteria?.length > 0
              ? ` · Criteria: ${assessment.criteria.map(item => item.code).join(', ')}` : ''}</p>
            {!isStudent && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <strong>Moderation: {assessment.moderation_status || 'DRAFT'}</strong>
              {(role === 'TRAINER' || role === 'HOD') && <button type="button" style={button} disabled={busy || assessment.moderation_status !== 'DRAFT'} onClick={() => perform(
                `assessments/${assessment.id}/moderation/`, { action: 'SUBMIT' }, 'Assessment submitted for moderation.',
              )}>Submit for moderation</button>}
              {role === 'HOD' && <button type="button" style={button} disabled={busy || assessment.moderation_status !== 'SUBMITTED'} onClick={() => perform(
                `assessments/${assessment.id}/moderation/`, { action: 'APPROVE' }, 'Assessment approved.',
              )}>Approve</button>}
              {role === 'HOD' && <button type="button" style={button} disabled={busy || assessment.moderation_status !== 'SUBMITTED'} onClick={() => perform(
                `assessments/${assessment.id}/moderation/`, { action: 'REVISION_REQUIRED', moderation_note: window.prompt('Moderation note') || '' }, 'Revision requested.',
              )}>Request revision</button>}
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
                {role === 'HOD' && mark.approval_status === 'PENDING_APPROVAL' && (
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

function ClassMarkGrid({ assessment, students, busy, onSave }) {
  const [values, setValues] = useState({});
  const [reasons, setReasons] = useState({});

  const setValue = (studentId, value) => setValues(current => ({ ...current, [studentId]: value }));
  const setReason = (studentId, value) => setReasons(current => ({ ...current, [studentId]: value }));

  const submit = async event => {
    event.preventDefault();
    const rows = students
      .filter(student => values[student.id] !== undefined && String(values[student.id]).trim() !== '')
      .map(student => ({
        student: student.id,
        score: values[student.id],
        reason: reasons[student.id] || '',
      }));
    if (!rows.length) return;
    if (await onSave(rows)) {
      setValues({});
      setReasons({});
    }
  };

  return <section style={{ margin: '16px 0', border: '1px solid #c8dcec', borderRadius: 10, padding: 14, background: '#f8fbfe' }}>
    <h4>Class register · {assessment.title}</h4>
    <p>Enter CAT or internal-exam marks for the whole class. Existing marks require a correction reason.</p>
    <form onSubmit={submit}>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: 8 }}>Student</th>
              <th style={{ textAlign: 'left', padding: 8 }}>Evidence</th>
              <th style={{ textAlign: 'left', padding: 8 }}>Score / {assessment.max_score}</th>
              <th style={{ textAlign: 'left', padding: 8 }}>Correction reason</th>
              <th style={{ textAlign: 'left', padding: 8 }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {students.map(student => {
              const record = student.records.find(item => item.assessment === assessment.id);
              const latest = record?.history?.[0];
              const evidence = record?.evidence || [];
              return <tr key={student.id} style={{ borderTop: '1px solid #d6e5f1' }}>
                <td style={{ padding: 8 }}>{student.name}<br /><small>{student.admission_number}</small></td>
                <td style={{ padding: 8 }}>
                  {evidence.length ? evidence.map(item => (
                    <div key={item.id}>
                      {item.title}
                      {(item.files || []).map(file => <span key={file.id}> · <ProtectedFile path={file.url} name={file.name} /></span>)}
                    </div>
                  )) : 'No evidence linked'}
                </td>
                <td style={{ padding: 8 }}>
                  <input
                    type="number"
                    min="0"
                    max={assessment.max_score}
                    step="0.01"
                    style={{ ...field, width: 120, margin: 0 }}
                    placeholder={latest ? latest.score : 'Score'}
                    value={values[student.id] ?? ''}
                    onChange={event => setValue(student.id, event.target.value)}
                  />
                </td>
                <td style={{ padding: 8 }}>
                  <input
                    type="text"
                    maxLength={500}
                    style={{ ...field, minWidth: 220, margin: 0 }}
                    placeholder={latest ? 'Required for correction' : 'Optional'}
                    value={reasons[student.id] ?? ''}
                    onChange={event => setReason(student.id, event.target.value)}
                  />
                </td>
                <td style={{ padding: 8 }}>{latest ? latest.approval_status : 'Not recorded'}</td>
              </tr>;
            })}
          </tbody>
        </table>
      </div>
      <button type="submit" style={{ ...button, marginTop: 12 }} disabled={busy || !students.length}>Save class marks</button>
    </form>
  </section>;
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
