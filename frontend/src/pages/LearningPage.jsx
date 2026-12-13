import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import ProtectedFile from '../components/ProtectedFile';
import PortfolioWorkspace from '../components/PortfolioWorkspace';
import UnitCompletion from '../components/UnitCompletion';
import UnitAssessments from '../components/UnitAssessments';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const card = { background: '#fff', color: '#17324d', border: '1px solid #c8dcec', borderRadius: 10, padding: 18, marginBottom: 16 };
const field = { display: 'block', boxSizing: 'border-box', width: '100%', padding: 9, margin: '6px 0 12px', border: '1px solid #8eacc3', borderRadius: 6, color: '#17324d', background: '#fff' };
const button = { background: '#175b96', color: '#fff', border: 0, borderRadius: 6, padding: '9px 14px', cursor: 'pointer' };
const emptyForm = { title: '', instructions: '', due_at: '', previous_task: '' };
const labels = { not_submitted: 'Not submitted', submitted: 'Submitted — awaiting feedback', feedback_received: 'Feedback received' };

function errorText(error) {
  const data = error.response?.data;
  if (typeof data?.detail === 'string') return data.detail;
  if (data && typeof data === 'object') return Object.entries(data).map(([key, value]) => `${key}: ${value}`).join('; ');
  return 'The request failed. Please try again.';
}

function localDate(value) {
  return value ? new Date(value).toLocaleString() : 'No due date';
}

export default function LearningPage() {
  const { user } = useAuth();
  const isStudent = user?.role === 'STUDENT';
  const [workspaces, setWorkspaces] = useState([]);
  const [selection, setSelection] = useState('');
  const [workspace, setWorkspace] = useState(null);
  const [selectedTask, setSelectedTask] = useState(null);
  const [task, setTask] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [learningPlans, setLearningPlans] = useState([]);
  const [sessionPlans, setSessionPlans] = useState([]);
  const [planFile, setPlanFile] = useState(null);
  const [planTitle, setPlanTitle] = useState('');

  const home = isStudent ? '/dashboard/student' : user?.role === 'HOD' ? '/dashboard/hod' : '/dashboard/trainer';
  const materialsPath = isStudent ? '/dashboard/student/resources' : '/dashboard/trainer/resources';
  const nav = [
    { icon: '⬡', label: 'Dashboard', path: home },
    { icon: '📘', label: 'Learning', path: '/dashboard/learning' },
    { icon: '📁', label: 'Resources', path: materialsPath },
  ];

  useEffect(() => {
    let active = true;
    api.get('/learning/workspaces/').then(response => {
      if (active) setWorkspaces(response.data);
    }).catch(error => { if (active) setError(errorText(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setWorkspace(null); setSelectedTask(null); setTask(null); setError(''); setMessage(''); setForm(emptyForm);
    if (!selection) return;
    let active = true;
    api.get(`/learning/workspaces/${selection}/`).then(response => {
      if (active) setWorkspace(response.data);
    }).catch(error => { if (active) setError(errorText(error)); });
    if (!isStudent) {
      const [scheduleId, unitId] = selection.split('/');
      Promise.all([
        api.get('/programmes/learning-plans/', { params: { schedule: scheduleId, unit: unitId } }),
        api.get('/programmes/session-plans/', { params: { schedule: scheduleId, unit: unitId } }),
      ]).then(([plansResponse, sessionsResponse]) => {
        if (active) {
          setLearningPlans(Array.isArray(plansResponse.data) ? plansResponse.data : []);
          setSessionPlans(Array.isArray(sessionsResponse.data) ? sessionsResponse.data : []);
        }
      }).catch(() => {});
    }
    return () => { active = false; };
  }, [selection, isStudent]);

  useEffect(() => {
    if (!selectedTask) return;
    let active = true;
    setTask(null); setError(''); setMessage(''); setText(''); setFile(null); setFileKey(key => key + 1);
    api.get(`/learning/tasks/${selectedTask}/`).then(response => {
      if (active) setTask(response.data);
    }).catch(error => { if (active) setError(errorText(error)); });
    return () => { active = false; };
  }, [selectedTask]);

  const refresh = async taskId => {
    const [workspaceResponse, taskResponse] = await Promise.all([
      api.get(`/learning/workspaces/${selection}/`), api.get(`/learning/tasks/${taskId}/`),
    ]);
    setWorkspace(workspaceResponse.data);
    setTask(taskResponse.data);
  };

  const createTask = async event => {
    event.preventDefault();
    const selected = workspaces.find(item => `${item.schedule}/${item.unit}` === selection);
    if (!selected) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await api.post('/learning/tasks/', {
        schedule: selected.schedule, unit: selected.unit, title: form.title,
        instructions: form.instructions, due_at: form.due_at ? new Date(form.due_at).toISOString() : null,
        previous_task: form.previous_task || null,
      });
      setForm(emptyForm);
      setWorkspace((await api.get(`/learning/workspaces/${selection}/`)).data);
      setSelectedTask(response.data.id);
      setMessage('Task published.');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  const submitWork = async event => {
    event.preventDefault();
    if (!text.trim() && !file) { setError('Enter a response or select a file.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const data = new FormData();
      data.append('text', text);
      if (file) data.append('file', file);
      await api.post(`/learning/tasks/${task.id}/submissions/`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setText(''); setFile(null); setFileKey(key => key + 1);
      await refresh(task.id);
      setMessage('Your work was submitted. Earlier attempts remain available.');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  const addFeedback = async (submissionId, feedback) => {
    setBusy(true); setError(''); setMessage('');
    try {
      await api.post(`/learning/submissions/${submissionId}/feedback/`, { text: feedback });
      await refresh(task.id);
      setMessage('Feedback sent.');
      return true;
    } catch (error) { setError(errorText(error)); return false; }
    finally { setBusy(false); }
  };

  const uploadLearningPlan = async event => {
    event.preventDefault();
    if (!planFile || !planTitle.trim()) {
      setError('Title and learning-plan PDF are required.');
      return;
    }
    const [scheduleId, unitId] = selection.split('/');
    const data = new FormData();
    data.append('schedule', scheduleId);
    data.append('unit', unitId);
    data.append('title', planTitle.trim());
    data.append('file', planFile);
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await api.post('/programmes/learning-plans/', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      setPlanTitle(''); setPlanFile(null);
      setLearningPlans(previous => [response.data, ...previous]);
      setMessage('Learning plan uploaded. Review the extracted objectives before generating a session plan.');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  const createSessionPlan = async learningPlan => {
    const [scheduleId, unitId] = selection.split('/');
    const lessonDate = window.prompt('Session date (YYYY-MM-DD)');
    const startTime = window.prompt('Start time (HH:MM)', '08:00');
    const endTime = window.prompt('End time (HH:MM)', '10:00');
    if (!lessonDate || !startTime || !endTime) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await api.post('/programmes/session-plans/', {
        learning_plan: learningPlan.id,
        planned_date: lessonDate,
        starts_at: startTime,
        ends_at: endTime,
        title: learningPlan.title,
        objectives: learningPlan.objectives,
      });
      setSessionPlans(previous => [response.data, ...previous]);
      setMessage('Draft session plan generated. Review and publish it before notification.');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  const publishSessionPlan = async plan => {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await api.post(`/programmes/session-plans/${plan.id}/publish/`);
      setSessionPlans(previous => previous.map(item => item.id === plan.id ? { ...item, status: 'PUBLISHED' } : item));
      setMessage(`${response.data.message} ${response.data.student_notifications} students notified.`);
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  return <DashboardLayout navItems={nav} title="Learning" subtitle="Materials, practical tasks and feedback for your class" lightContent>
    <section style={card}>
      <label htmlFor="learning-workspace"><strong>Class, module and unit</strong></label>
      <select id="learning-workspace" style={field} disabled={busy || loading} value={selection} onChange={event => setSelection(event.target.value)}>
        <option value="">Select a unit</option>
        {workspaces.map(item => <option key={`${item.schedule}/${item.unit}`} value={`${item.schedule}/${item.unit}`}>
          {item.class_code} — {item.module_name} — {item.unit_code} {item.unit_name}
        </option>)}
      </select>
      {loading ? <p>Loading your units…</p> : !workspaces.length && !error && <p>No units are available yet. Contact your HOD.</p>}
    </section>
    {error && <p role="alert" style={{ ...card, borderColor: '#b91c1c', color: '#991b1b' }}>{error}</p>}
    {message && <p role="status" style={card}>{message}</p>}
    {!isStudent && <section style={card}>
      <PortfolioWorkspace isStudent={false} search />
    </section>}
    <section style={card}>
      <button type="button" onClick={() => setShowHistory(value => !value)}>
        {showHistory ? 'Hide portfolio history' : 'View portfolio history across modules'}
      </button>
      {showHistory && <PortfolioWorkspace key={historyVersion} isStudent={isStudent} history />}
    </section>
    {selection && !workspace && !error && <p>Loading unit…</p>}
    {workspace && <>
      <section style={card}>
        <h2>{workspace.unit_code} — {workspace.unit_name}</h2>
        <p>{workspace.class_code} · {workspace.module_name}</p>
        <UnitCompletion key={selection} selection={selection} isStudent={isStudent} />
        <h3>Study materials</h3>
        {workspace.resources.length === 0 ? <p>No materials published for this class yet.</p> : <ul>
          {workspace.resources.map(resource => <li key={resource.id}>
            <strong>{resource.title}</strong>{resource.description && ` — ${resource.description}`}{' '}
            {resource.file_url && <ProtectedFile path={resource.file_url} name={resource.file_name} />}
            {resource.external_url && <a href={resource.external_url} target="_blank" rel="noreferrer">Open link</a>}
          </li>)}
        </ul>}
        {!isStudent && <p>Manage study materials in the Resources section.</p>}
      </section>

      {!isStudent && (
        <section style={card}>
          <h3>Unit learning plan and session plans</h3>
          <p>Upload a unit learning plan as PDF. SmartTVET will extract a reviewable objective draft; it does not publish AI-generated plans without trainer approval.</p>
          <form onSubmit={uploadLearningPlan}>
            <label>Learning plan title<input required maxLength={200} style={field} value={planTitle} onChange={event => setPlanTitle(event.target.value)} placeholder="Module 1 learning plan" /></label>
            <label>PDF file<input required type="file" accept=".pdf,application/pdf" style={field} onChange={event => setPlanFile(event.target.files[0] || null)} /></label>
            <button type="submit" style={button} disabled={busy}>Upload learning plan</button>
          </form>
          {learningPlans.length > 0 && <div style={{ marginTop: 12 }}>
            <h4>Uploaded learning plans</h4>
            {learningPlans.map(plan => (
              <article key={plan.id} style={{ borderTop: '1px solid #c8dcec', padding: '10px 0' }}>
                <strong>{plan.title}</strong> · {plan.reviewed ? 'Objectives reviewed' : 'Review objectives'}
                {plan.objectives?.length > 0 && <ul>{plan.objectives.map((objective, index) => <li key={index}>{objective}</li>)}</ul>}
                <button type="button" style={button} disabled={busy} onClick={() => createSessionPlan(plan)}>Generate draft session plan</button>
              </article>
            ))}
          </div>}
          {sessionPlans.length > 0 && <div style={{ marginTop: 12 }}>
            <h4>Session plans</h4>
            {sessionPlans.map(plan => (
              <article key={plan.id} style={{ borderTop: '1px solid #c8dcec', padding: '10px 0' }}>
                <strong>{plan.title}</strong> · {plan.planned_date} · {plan.starts_at}–{plan.ends_at} · {plan.status}
                {plan.objectives?.length > 0 && <ul>{plan.objectives.map((objective, index) => <li key={index}>{objective}</li>)}</ul>}
                {plan.status !== 'PUBLISHED' && <button type="button" style={button} disabled={busy} onClick={() => publishSessionPlan(plan)}>Publish to class</button>}
              </article>
            ))}
          </div>}
        </section>
      )}

      <section style={card}>
        <UnitAssessments key={selection} selection={selection} isStudent={isStudent} portfolioVersion={historyVersion}
          onLinked={() => setHistoryVersion(value => value + 1)} />
      </section>

      <section style={card}>
        <PortfolioWorkspace key={selection} selection={selection} isStudent={isStudent} refreshVersion={historyVersion}
          onChanged={() => setHistoryVersion(value => value + 1)} />
      </section>

      <section style={card}>
        <h3>Practical tasks</h3>
        {isStudent && <p>These statuses track submissions and feedback, not competency mastery.</p>}
        {!workspace.tasks.length ? <p>No tasks have been published yet.</p> : <ul>
          {workspace.tasks.map(item => <li key={item.id} style={{ marginBottom: 10 }}>
            <button type="button" disabled={busy} onClick={() => setSelectedTask(item.id)}>{item.title}</button>
            {' '}· Due: {localDate(item.due_at)}
            {isStudent && <> · {labels[item.status]}</>}
            {item.previous_title && <> · Builds on: {item.previous_title}</>}
          </li>)}
        </ul>}
        {!isStudent && <form onSubmit={createTask}>
          <h3>Publish a task</h3>
          <label>Title<input required maxLength={200} style={field} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
          <label>Instructions<textarea required maxLength={10000} style={field} value={form.instructions} onChange={event => setForm({ ...form, instructions: event.target.value })} /></label>
          <label>Due date and time (optional)<input type="datetime-local" style={field} value={form.due_at} onChange={event => setForm({ ...form, due_at: event.target.value })} /></label>
          <label>Builds on (optional)<select style={field} value={form.previous_task} onChange={event => setForm({ ...form, previous_task: event.target.value })}>
            <option value="">None</option>
            {workspace.tasks.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select></label>
          <p>Linked tasks do not lock earlier or later work. Late submissions are accepted and labelled.</p>
          <button style={button} disabled={busy}>Publish task</button>
        </form>}
      </section>

      {selectedTask && !task && !error && <p>Loading task…</p>}
      {task && <section style={card}>
        <h3>{task.title}</h3>
        <p style={{ whiteSpace: 'pre-wrap' }}>{task.instructions}</p>
        <p>Due: {localDate(task.due_at)}{task.previous_title && <> · Builds on: {task.previous_title}</>}</p>
        {isStudent && <form onSubmit={submitWork}>
          <h4>Submit or revise your work</h4>
          <label>Written response<textarea maxLength={10000} style={field} value={text} onChange={event => setText(event.target.value)} /></label>
          <label>File (optional; up to 25 MB)<input key={fileKey} type="file" style={field} onChange={event => setFile(event.target.files[0] || null)} /></label>
          <p>Provide a written response, a file, or both. Earlier attempts and feedback are retained.</p>
          <button style={button} disabled={busy}>Submit work</button>
        </form>}
        <h4>{isStudent ? 'Your submissions and feedback' : 'Student submissions'}</h4>
        {task.submissions.length === 0 ? <p>No submissions yet.</p> : task.submissions.map(submission =>
          <Submission key={submission.id} submission={submission} isStudent={isStudent} busy={busy} onFeedback={addFeedback} />)}
      </section>}
    </>}
  </DashboardLayout>;
}

function Submission({ submission, isStudent, busy, onFeedback }) {
  const [feedback, setFeedback] = useState('');
  return <article style={{ borderTop: '1px solid #c8dcec', padding: '12px 0' }}>
    <strong>{!isStudent && `${submission.student_name} (${submission.admission_number}) — `}Attempt {submission.attempt}</strong>
    {' '}· {localDate(submission.submitted_at)}{submission.is_late && ' · Late'}
    {submission.text && <p style={{ whiteSpace: 'pre-wrap' }}>{submission.text}</p>}
    {submission.file_url && <ProtectedFile path={submission.file_url} name={submission.file_name} />}
    {submission.feedback.map(item => <p key={item.id}><strong>{item.author}:</strong> {item.text} <small>({localDate(item.created_at)})</small></p>)}
    {!isStudent && <form onSubmit={async event => {
      event.preventDefault();
      if (await onFeedback(submission.id, feedback)) setFeedback('');
    }}>
      <label>Feedback<textarea required maxLength={10000} style={field} value={feedback} onChange={event => setFeedback(event.target.value)} /></label>
      <button style={button} disabled={busy}>Send feedback</button>
    </form>}
  </article>;
}
