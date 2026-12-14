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
  const [learningPlanData, setLearningPlanData] = useState(null);
  const [portfolioSummary, setPortfolioSummary] = useState(null);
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
    setLearningPlanData(null); setLearningPlans([]); setSessionPlans([]); setPortfolioSummary(null);
    setPlanFile(null); setPlanTitle('');
    if (!selection) return;
    let active = true;
    api.get(`/learning/workspaces/${selection}/`).then(response => {
      if (active) setWorkspace(response.data);
    }).catch(error => { if (active) setError(errorText(error)); });
    const [scheduleId, unitId] = selection.split('/');
    const planPromise = api.get(`/learning/workspaces/${scheduleId}/${unitId}/learning-plan/`);
    const summaryPromise = !isStudent
      ? api.get(`/learning/workspaces/${scheduleId}/${unitId}/portfolio-summary/`)
      : Promise.resolve(null);
    Promise.all([planPromise, summaryPromise]).then(([plansResponse, summaryResponse]) => {
        if (active) {
          setLearningPlanData(plansResponse.data);
          setLearningPlans(plansResponse.data?.learning_plan ? [plansResponse.data.learning_plan] : []);
          setSessionPlans(plansResponse.data?.session_plans || []);
          if (summaryResponse) setPortfolioSummary(summaryResponse.data);
        }
      }).catch(error => {
        if (active) setError(errorText(error));
      });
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
    if (!planFile) {
      setError('Select a PDF learning plan.');
      return;
    }
    setBusy(true); setError(''); setMessage('');
    try {
      const data = new FormData();
      data.append('title', planTitle);
      data.append('file', planFile);
      await api.post(`/learning/workspaces/${selection}/learning-plan/`, data, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const [scheduleId, unitId] = selection.split('/');
      const response = await api.get(`/learning/workspaces/${scheduleId}/${unitId}/learning-plan/`);
      setLearningPlanData(response.data);
      setLearningPlans(response.data?.learning_plan ? [response.data.learning_plan] : []);
      setSessionPlans(response.data?.session_plans || []);
      setPlanFile(null); setPlanTitle('');
      setMessage('Learning plan uploaded. Session plans were generated and are ready for review.');
    } catch (error) { setError(errorText(error)); }
    finally { setBusy(false); }
  };

  const approveSessionPlan = async planId => {
    setBusy(true); setError(''); setMessage('');
    try {
      await api.post(`/learning/workspaces/${selection}/session-plans/${planId}/approve/`);
      const [scheduleId, unitId] = selection.split('/');
      const response = await api.get(`/learning/workspaces/${scheduleId}/${unitId}/learning-plan/`);
      setLearningPlanData(response.data);
      setSessionPlans(response.data?.session_plans || []);
      setMessage('Session plan approved. It can now be shared one hour before class.');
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

      {!isStudent && portfolioSummary && <PoeClassSummary summary={portfolioSummary} />}
      <SessionPlanning
        isStudent={isStudent}
        learningPlanData={learningPlanData}
        sessionPlans={sessionPlans}
        planTitle={planTitle}
        setPlanTitle={setPlanTitle}
        planFile={planFile}
        setPlanFile={setPlanFile}
        busy={busy}
        uploadLearningPlan={uploadLearningPlan}
        approveSessionPlan={approveSessionPlan}
      />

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

function PoeClassSummary({ summary }) {
  const items = [
    ['Fully uploaded', summary.summary.fully_uploaded, summary.summary.fully_uploaded_percent, '#15803d'],
    ['Partially uploaded', summary.summary.partially_uploaded, summary.summary.partially_uploaded_percent, '#b45309'],
    ['Missing uploads', summary.summary.missing, summary.summary.missing_percent, '#b91c1c'],
  ];
  return <section style={{ ...card, background: '#f8fbfe' }}>
    <h3>POE / CAT class progress</h3>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 12, marginBottom: 16 }}>
      {items.map(([label, count, percent, color]) => <article key={label} style={{ border: '1px solid #d6e5f1', borderRadius: 10, padding: 14, background: '#fff' }}>
        <small style={{ color: '#5b7185', fontWeight: 700 }}>{label}</small>
        <div style={{ fontSize: '1.55rem', fontWeight: 800, color }}>{count}</div>
        <div style={{ color: '#52677a', fontSize: '0.78rem' }}>{percent}% of {summary.summary.total} students</div>
      </article>)}
    </div>
    {summary.needs_attention.length === 0
      ? <p style={{ color: '#15803d', fontWeight: 700 }}>All enrolled students have complete portfolio evidence.</p>
      : <details>
        <summary>Students needing attention ({summary.needs_attention.length})</summary>
        <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
          {summary.needs_attention.map(student => <div key={student.student_id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', borderRadius: 8, background: '#edf4fa' }}>
            <span>{student.full_name} · {student.admission_number}</span>
            <strong style={{ textTransform: 'capitalize' }}>{student.status.replaceAll('_', ' ')}</strong>
          </div>)}
        </div>
      </details>}
  </section>;
}

function SessionPlanning({ isStudent, learningPlanData, sessionPlans, planTitle, setPlanTitle, planFile, setPlanFile, busy, uploadLearningPlan, approveSessionPlan }) {
  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return <section style={{ ...card, background: '#f8fbfe' }}>
    <h3>Session planning</h3>
    {!isStudent && <form onSubmit={uploadLearningPlan}>
      <h4>Upload unit learning plan</h4>
      <p>Upload an approved PDF. SmartTVET extracts session objectives locally and never sends the document to an external AI provider.</p>
      <label>Plan title<input required maxLength={200} style={field} value={planTitle} onChange={event => setPlanTitle(event.target.value)} /></label>
      <label>PDF learning plan<input key={planFile?.name || 'empty'} type="file" accept=".pdf,application/pdf" style={field} onChange={event => setPlanFile(event.target.files[0] || null)} /></label>
      <button type="submit" style={button} disabled={busy}>Upload and generate drafts</button>
    </form>}

    {learningPlanData?.learning_plan && <article style={{ marginTop: 16, borderTop: '1px solid #d6e5f1', paddingTop: 12 }}>
      <h4>{learningPlanData.learning_plan.title}</h4>
      <p><strong>{learningPlanData.learning_plan.file_name}</strong></p>
      {learningPlanData.learning_plan.objectives?.length > 0 && <ul>
        {learningPlanData.learning_plan.objectives.map((objective, index) => <li key={index}>{objective}</li>)}
      </ul>}
    </article>}

    {sessionPlans.length === 0 && <p>No generated session plans yet.</p>}
    {sessionPlans.map(plan => {
      if (isStudent && plan.status !== 'APPROVED' && plan.status !== 'SENT') return null;
      return <article key={plan.id} style={{ marginTop: 12, border: '1px solid #d6e5f1', borderRadius: 10, padding: 14, background: '#fff' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h4 style={{ margin: 0 }}>{plan.title}</h4>
          <strong>{plan.status}</strong>
        </div>
        <p>{dayNames[plan.weekday]} · {plan.starts_at}–{plan.ends_at} · {plan.venue}</p>
        {plan.objectives?.length > 0 && <ul>{plan.objectives.map((objective, index) => <li key={index}>{objective}</li>)}</ul>}
        {!isStudent && plan.status === 'DRAFT' && <button type="button" style={button} disabled={busy} onClick={() => approveSessionPlan(plan.id)}>Approve for delivery</button>}
      </article>;
    })}
  </section>;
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
