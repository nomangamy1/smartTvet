import { useCallback, useEffect, useState } from 'react';
import api from '../api';

const card = { background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 16, padding: 20, marginBottom: 16, color: '#e2e8f0', boxShadow: '0 14px 35px rgba(2,8,23,0.12)' };
const input = { width: '100%', padding: '11px 12px', background: '#0d1526', border: '1px solid #334155', borderRadius: 9, color: '#fff', boxSizing: 'border-box', outline: 'none' };
const button = { padding: '10px 16px', background: '#2563eb', color: '#fff', border: '1px solid #3b82f6', borderRadius: 9, cursor: 'pointer', fontWeight: 700 };
const fields = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 14, marginBottom: 14 };
const label = { display: 'grid', gap: 7, color: '#a8c3d9', fontSize: 12, fontWeight: 700 };
const sectionTitle = { margin: '0 0 4px', fontSize: 18, color: '#f8fafc' };
const sectionSubtitle = { margin: '0 0 16px', color: '#94a3b8', fontSize: 13, lineHeight: 1.55 };

function errorText(error) {
  const data = error.response?.data;
  if (!data) return 'Request failed. Please try again.';
  if (typeof data === 'string') return data;
  return Object.entries(data).map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(' ') : value}`).join('; ');
}

export default function HODAdmissions() {
  const [courses, setCourses] = useState([]);
  const [intakes, setIntakes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [units, setUnits] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [course, setCourse] = useState({ name: '', code: '', level: '', entry_requirement: '' });
  const [intake, setIntake] = useState({ programme: '', month: 'JAN', year: '', opens_on: '', closes_on: '' });
  const [classForm, setClassForm] = useState({ intake: '', code: '' });
  const [unitForm, setUnitForm] = useState({ programme: '', unit_code: '', unit_name: '', unit_level: '' });
  const [scheduleForm, setScheduleForm] = useState({
    class_group: '', module_number: '', module_name: '', description: '', skills_summary: '',
    start_date: '', end_date: '', exam_deadline: '', units: [],
    phases: [
      { phase: '1', name: 'Phase 1', starts_on: '', ends_on: '' },
      { phase: '2', name: 'Phase 2', starts_on: '', ends_on: '' },
      { phase: '3', name: 'Phase 3', starts_on: '', ends_on: '' },
    ],
  });
  const [editCourse, setEditCourse] = useState(null);
  const [editIntake, setEditIntake] = useState(null);
  const [editClass, setEditClass] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [courseResponse, intakeResponse, classResponse, unitResponse, scheduleResponse, trainerResponse] = await Promise.all([
        api.get('/programmes/hod/courses/'),
        api.get('/programmes/hod/intakes/'),
        api.get('/programmes/hod/classes/'),
        api.get('/programmes/hod/units/'),
        api.get('/programmes/hod/schedules/'),
        api.get('/auth/hod/trainers/'),
      ]);
      setCourses(courseResponse.data);
      setIntakes(intakeResponse.data);
      setClasses(classResponse.data);
      setUnits(unitResponse.data);
      setSchedules(scheduleResponse.data);
      setTrainers(trainerResponse.data);
      setError('');
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (request, success, afterSave) => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await request();
      if (afterSave) afterSave();
      await load();
      setMessage(success);
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };

  const submit = (event, endpoint, data, success, afterSave) => {
    event.preventDefault();
    save(() => api.post(`/programmes/hod/${endpoint}/`, data), success, afterSave);
  };

  if (loading) return <div style={card}>Loading courses and classes…</div>;

  const selectedClass = classes.find(item => String(item.id) === scheduleForm.class_group);
  const selectedIntake = intakes.find(item => item.id === selectedClass?.intake);
  const availableUnits = units.filter(item => item.programme === selectedIntake?.programme);

  return (
    <div>
      {error && <div role="alert" style={{ ...card, color: '#f87171' }}>{error} <button type="button" onClick={load}>Retry loading</button></div>}
      {message && <div role="status" style={{ ...card, color: '#34d399' }}>{message}</div>}
      <section style={card}>
        <h2 style={sectionTitle}>Courses</h2>
        <p style={sectionSubtitle}>Create and maintain the programmes offered by this department.</p>
        <form onSubmit={event => submit(event, 'courses', course, 'Course created.', () => setCourse({ name: '', code: '', level: '', entry_requirement: '' }))}>
          <div style={fields}>
            <label style={label}>Course name<input required style={input} value={course.name} onChange={e => setCourse({ ...course, name: e.target.value })} /></label>
            <label style={label}>Course code<input required style={input} value={course.code} onChange={e => setCourse({ ...course, code: e.target.value })} /></label>
            <label style={label}>Level<input required style={input} value={course.level} onChange={e => setCourse({ ...course, level: e.target.value })} placeholder="e.g. Level 6" /></label>
            <label style={label}>Entry requirement<input style={input} value={course.entry_requirement} onChange={e => setCourse({ ...course, entry_requirement: e.target.value })} placeholder="e.g. C- or Pass in Level 5" /></label>
          </div>
          <button style={button} disabled={saving}>Add course</button>
        </form>
        {courses.map(item => (
          <div key={item.id} style={{ borderTop: '1px solid #1e2d40', marginTop: 12, paddingTop: 12 }}>
            {editCourse?.id === item.id ? (
              <form onSubmit={event => {
                event.preventDefault();
                save(() => api.patch(`/programmes/hod/courses/${item.id}/`, { name: editCourse.name, code: editCourse.code, level: editCourse.level, entry_requirement: editCourse.entry_requirement }), 'Course updated.', () => setEditCourse(null));
              }}>
                <div style={fields}>
                  <label style={label}>Course name<input required style={input} value={editCourse.name} onChange={e => setEditCourse({ ...editCourse, name: e.target.value })} /></label>
                  <label style={label}>Course code<input required style={input} value={editCourse.code} onChange={e => setEditCourse({ ...editCourse, code: e.target.value })} /></label>
                  <label style={label}>Level<input required style={input} value={editCourse.level} onChange={e => setEditCourse({ ...editCourse, level: e.target.value })} /></label>
                  <label style={label}>Entry requirement<input style={input} value={editCourse.entry_requirement || ''} onChange={e => setEditCourse({ ...editCourse, entry_requirement: e.target.value })} /></label>
                </div>
                <button style={button} disabled={saving}>Save course</button>{' '}
                <button type="button" onClick={() => setEditCourse(null)}>Cancel</button>
              </form>
            ) : <div>{item.code} — {item.name} ({item.level}){item.entry_requirement ? ` — Entry: ${item.entry_requirement}` : ''}
              {' '}<span style={{ color: item.is_active === false ? '#f87171' : '#34d399' }}>{item.is_active === false ? 'Archived' : 'Active'}</span>
              {' '}<button onClick={() => setEditCourse(item)}>Edit</button>
              {' '}<button type="button" onClick={() => save(() => api.patch(`/programmes/hod/courses/${item.id}/`, { is_active: item.is_active === false }), item.is_active === false ? 'Programme restored.' : 'Programme archived.')}>
                {item.is_active === false ? 'Restore' : 'Archive'}
              </button>
            </div>}
          </div>
        ))}
      </section>
      <section style={card}>
        <h2 style={sectionTitle}>Application intakes</h2>
        <p style={sectionSubtitle}>Applications are accepted between the opening and closing dates, inclusive. Classes and modules can be added later.</p>
        <form onSubmit={event => submit(event, 'intakes', intake, 'Intake created.', () => setIntake({ programme: '', month: 'JAN', year: '', opens_on: '', closes_on: '' }))}>
          <div style={fields}>
            <label style={label}>Course<select required style={input} value={intake.programme} onChange={e => setIntake({ ...intake, programme: e.target.value })}>
              <option value="">Select course</option>{courses.map(item => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}
            </select></label>
            <label style={label}>Intake month<select style={input} value={intake.month} onChange={e => setIntake({ ...intake, month: e.target.value })}>
              <option value="JAN">January</option><option value="MAR">March</option><option value="JUL">July</option><option value="SEP">September</option>
            </select></label>
            <label style={label}>Intake year<input required type="number" min="2000" max="2100" style={input} value={intake.year} onChange={e => setIntake({ ...intake, year: e.target.value })} /></label>
            <label style={label}>Applications open<input required type="date" style={input} value={intake.opens_on} onChange={e => setIntake({ ...intake, opens_on: e.target.value })} /></label>
            <label style={label}>Applications close<input required type="date" style={input} value={intake.closes_on} onChange={e => setIntake({ ...intake, closes_on: e.target.value })} /></label>
          </div>
          <button style={button} disabled={saving || !courses.length}>Add intake</button>
        </form>
        {intakes.map(item => (
          <div key={item.id} style={{ borderTop: '1px solid #1e2d40', marginTop: 12, paddingTop: 12 }}>
            <div>{item.programme_name} — {item.month} {item.year} ({item.is_open ? 'enabled' : 'disabled'})</div>
            {editIntake?.id === item.id ? (
              <form onSubmit={event => {
                event.preventDefault();
                save(() => api.patch(`/programmes/hod/intakes/${item.id}/`, { opens_on: editIntake.opens_on, closes_on: editIntake.closes_on }), 'Application dates updated.', () => setEditIntake(null));
              }}>
                <div style={fields}>
                  <label style={label}>Opens<input type="date" required style={input} value={editIntake.opens_on} onChange={e => setEditIntake({ ...editIntake, opens_on: e.target.value })} /></label>
                  <label style={label}>Closes<input type="date" required style={input} value={editIntake.closes_on} onChange={e => setEditIntake({ ...editIntake, closes_on: e.target.value })} /></label>
                </div>
                <button style={button} disabled={saving}>Save dates</button>{' '}
                <button type="button" onClick={() => setEditIntake(null)}>Cancel</button>
              </form>
            ) : <p>{item.opens_on} to {item.closes_on} <button onClick={() => setEditIntake(item)}>Edit dates</button></p>}
            <button disabled={saving} onClick={() => save(() => api.patch(`/programmes/hod/intakes/${item.id}/`, { is_open: !item.is_open }), 'Intake updated.')}>
              {item.is_open ? 'Disable applications' : 'Enable applications'}
            </button>
          </div>
        ))}
      </section>
      <section style={card}>
        <h2 style={sectionTitle}>Classes</h2>
        <p style={sectionSubtitle}>Create the class codes that the Registrar will use during student approval.</p>
        <form onSubmit={event => submit(event, 'classes', classForm, 'Class created.', () => setClassForm({ intake: '', code: '' }))}>
          <div style={fields}>
            <label style={label}>Course and intake<select required style={input} value={classForm.intake} onChange={e => setClassForm({ ...classForm, intake: e.target.value })}>
              <option value="">Select intake</option>{intakes.map(item => <option key={item.id} value={item.id}>{item.programme_name} — {item.month} {item.year}</option>)}
            </select></label>
            <label style={label}>Class code<input required style={input} value={classForm.code} onChange={e => setClassForm({ ...classForm, code: e.target.value })} placeholder="e.g. CCSB27S" /></label>
          </div>
          <button style={button} disabled={saving || !intakes.length}>Add class</button>
        </form>
        <ul>{classes.map(item => <li key={item.id}>
          {editClass?.id === item.id ? (
            <form onSubmit={event => {
              event.preventDefault();
              save(() => api.patch(`/programmes/hod/classes/${item.id}/`, {
                code: editClass.code,
                attendance_threshold_percent: editClass.attendance_threshold_percent,
              }), 'Class updated.', () => setEditClass(null));
            }}>
              <label style={label}>Class code<input required style={input} value={editClass.code} onChange={e => setEditClass({ ...editClass, code: e.target.value })} /></label>
              <label style={label}>Attendance threshold %<input required type="number" min="50" max="100" style={input} value={editClass.attendance_threshold_percent ?? 75} onChange={e => setEditClass({ ...editClass, attendance_threshold_percent: e.target.value })} /></label>
              <button style={button} disabled={saving}>Save code</button>{' '}
              <button type="button" onClick={() => setEditClass(null)}>Cancel</button>
            </form>
          ) : <span>{item.code} — {item.intake_label} ({item.is_active ? 'active' : 'inactive'}){' '}
            <button onClick={() => setEditClass(item)}>Edit code</button>{' '}
            <button disabled={saving} onClick={() => save(() => api.patch(`/programmes/hod/classes/${item.id}/`, { is_active: !item.is_active }), 'Class updated.')}>{item.is_active ? 'Deactivate' : 'Activate'}</button>
          </span>}
        </li>)}</ul>
      </section>
      <section style={card}>
        <h2 style={sectionTitle}>Course units</h2>
        <p style={sectionSubtitle}>Configure the competency units available for each course.</p>
        <form onSubmit={event => submit(event, 'units', unitForm, 'Unit created.', () => setUnitForm({ programme: '', unit_code: '', unit_name: '', unit_level: '' }))}>
          <div style={fields}>
            <label style={label}>Course<select required style={input} value={unitForm.programme} onChange={e => setUnitForm({ ...unitForm, programme: e.target.value })}>
              <option value="">Select course</option>{courses.map(item => <option key={item.id} value={item.id}>{item.code} — {item.name}</option>)}
            </select></label>
            <label style={label}>Unit code<input required style={input} value={unitForm.unit_code} onChange={e => setUnitForm({ ...unitForm, unit_code: e.target.value })} /></label>
            <label style={label}>Unit name<input required style={input} value={unitForm.unit_name} onChange={e => setUnitForm({ ...unitForm, unit_name: e.target.value })} /></label>
            <label style={label}>Unit level<input required style={input} value={unitForm.unit_level} onChange={e => setUnitForm({ ...unitForm, unit_level: e.target.value })} /></label>
          </div>
          <button style={button} disabled={saving || !courses.length}>Add unit</button>
        </form>
        <ul>{units.map(item => <li key={item.id}>
          {item.unit_code} — {item.unit_name} ({courses.find(courseItem => courseItem.id === item.programme)?.code})
          {' '}<span style={{ color: item.is_active ? '#34d399' : '#f87171' }}>{item.is_active ? 'Active' : 'Archived'}</span>
          {' '}<button type="button" onClick={() => save(
            () => api.patch(`/programmes/hod/units/${item.id}/`, { is_active: !item.is_active }),
            item.is_active ? 'Unit archived.' : 'Unit restored.',
          )}>{item.is_active ? 'Archive' : 'Restore'}</button>
        </li>)}</ul>
      </section>
      <section style={card}>
        <h2 style={sectionTitle}>Assign modules to classes</h2>
        <p style={sectionSubtitle}>Set the module dates and units for a class. Existing active students are enrolled automatically.</p>
        <form onSubmit={event => submit(event, 'schedules', scheduleForm, 'Module assigned and students enrolled.', () => setScheduleForm({
          class_group: '', module_number: '', module_name: '', description: '', skills_summary: '',
          start_date: '', end_date: '', exam_deadline: '', units: [],
          phases: [
            { phase: '1', name: 'Phase 1', starts_on: '', ends_on: '' },
            { phase: '2', name: 'Phase 2', starts_on: '', ends_on: '' },
            { phase: '3', name: 'Phase 3', starts_on: '', ends_on: '' },
          ],
        }))}>
          <div style={fields}>
            <label style={label}>Class<select required style={input} value={scheduleForm.class_group} onChange={e => setScheduleForm({ ...scheduleForm, class_group: e.target.value, units: [] })}>
              <option value="">Select class</option>{classes.filter(item => item.is_active).map(item => <option key={item.id} value={item.id}>{item.code} — {item.intake_label}</option>)}
            </select></label>
            <label style={label}>Module number<input required type="number" min="1" style={input} value={scheduleForm.module_number} onChange={e => setScheduleForm({ ...scheduleForm, module_number: e.target.value })} /></label>
            <label style={label}>Module name<input required style={input} value={scheduleForm.module_name} onChange={e => setScheduleForm({ ...scheduleForm, module_name: e.target.value })} /></label>
            <label style={label}>Module description<textarea style={{ ...input, minHeight: 72, resize: 'vertical' }} value={scheduleForm.description} onChange={e => setScheduleForm({ ...scheduleForm, description: e.target.value })} /></label>
            <label style={label}>Skills summary<textarea style={{ ...input, minHeight: 72, resize: 'vertical' }} value={scheduleForm.skills_summary} onChange={e => setScheduleForm({ ...scheduleForm, skills_summary: e.target.value })} /></label>
            <label style={label}>Start date<input required type="date" style={input} value={scheduleForm.start_date} onChange={e => setScheduleForm({ ...scheduleForm, start_date: e.target.value })} /></label>
            <label style={label}>End date<input required type="date" style={input} value={scheduleForm.end_date} onChange={e => setScheduleForm({ ...scheduleForm, end_date: e.target.value })} /></label>
            <label style={label}>Exam deadline<input required type="date" style={input} value={scheduleForm.exam_deadline} onChange={e => setScheduleForm({ ...scheduleForm, exam_deadline: e.target.value })} /></label>
          </div>
          <fieldset style={{ border: '1px solid #20304a', borderRadius: 10, padding: 14, marginBottom: 14 }}>
            <legend>Module phases</legend>
            {scheduleForm.phases.map((phase, index) => (
              <div key={phase.phase} style={{ ...fields, marginBottom: 10 }}>
                <label style={label}>Phase {phase.phase} name<input required style={input} value={phase.name} onChange={e => setScheduleForm(current => ({
                  ...current,
                  phases: current.phases.map((item, itemIndex) => itemIndex === index ? { ...item, name: e.target.value } : item),
                }))} /></label>
                <label style={label}>Start date<input required type="date" style={input} value={phase.starts_on} onChange={e => setScheduleForm(current => ({
                  ...current,
                  phases: current.phases.map((item, itemIndex) => itemIndex === index ? { ...item, starts_on: e.target.value } : item),
                }))} /></label>
                <label style={label}>End date<input required type="date" style={input} value={phase.ends_on} onChange={e => setScheduleForm(current => ({
                  ...current,
                  phases: current.phases.map((item, itemIndex) => itemIndex === index ? { ...item, ends_on: e.target.value } : item),
                }))} /></label>
              </div>
            ))}
          </fieldset>
          <fieldset><legend>Units for this class</legend>
            {!availableUnits.length && <p>Add units for the selected course first.</p>}
            {availableUnits.map(item => <label key={item.id} style={{ display: 'block' }}>
              <input type="checkbox" checked={scheduleForm.units.includes(item.id)} onChange={e => setScheduleForm({ ...scheduleForm, units: e.target.checked ? [...scheduleForm.units, item.id] : scheduleForm.units.filter(id => id !== item.id) })} /> {item.unit_code} — {item.unit_name}
            </label>)}
          </fieldset>
          <button style={button} disabled={saving || !scheduleForm.units.length}>Assign module</button>
        </form>
        <ul>{schedules.map(item => <li key={item.id}>{item.class_code} — Module {item.module_number}: {item.module_name}</li>)}</ul>
      </section>
    </div>
  );
}
