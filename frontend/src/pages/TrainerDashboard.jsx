import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const S = {
  card: { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 },
  title: { margin: '0 0 4px', fontSize: '0.88rem', fontWeight: 700, color: '#fff', fontFamily: "system-ui, sans-serif" },
  kpi: (c) => ({ fontSize: '2rem', fontWeight: 800, color: c, fontFamily: "system-ui, sans-serif", lineHeight: 1 }),
  label: { fontSize: '0.62rem', color: '#4a6080', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4, display: 'block' },
  inp: { background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%', boxSizing: 'border-box' },
  sel: { background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%' },
  btn: (c) => ({ padding: '9px 20px', borderRadius: 8, border: `1px solid ${c}40`, background: `${c}18`, color: c, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }),
  btnFill: (c) => ({ padding: '10px 24px', borderRadius: 8, border: 'none', background: c, color: '#fff', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700 }),
  tag: (c) => ({ padding: '2px 10px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 700, background: `${c}20`, color: c }),
  navCard: (c) => ({ background: `${c}08`, border: `1px solid ${c}25`, borderRadius: 12, padding: '18px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }),
  err: { padding: '10px 14px', background: 'rgba(239,68,68,0.08)', border: '1px solid #ef444430', borderRadius: 8, color: '#f87171', fontSize: '0.78rem', marginBottom: 12 },
  ok: { padding: '10px 14px', background: 'rgba(0,212,170,0.08)', border: '1px solid #00d4aa30', borderRadius: 8, color: '#00d4aa', fontSize: '0.78rem', marginBottom: 12 },
  empty: { textAlign: 'center', padding: '40px 20px', color: '#2d4a6e', fontSize: '0.82rem' },
  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 },
};

export default function TrainerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [assignments, setAssignments] = useState([]);
  const [assignmentError, setAssignmentError] = useState('');
  const [lessonContext, setLessonContext] = useState({ previous: null, current: null, next: null });
  const isHod = user?.role === 'HOD';
  const workshopPath = isHod ? '/dashboard/hod/workshop' : '/dashboard/trainer/workshop';

  useEffect(() => {
    if (!isHod) {
      api.get('/programmes/my-teaching-assignments/')
        .then(response => setAssignments(response.data))
        .catch(() => setAssignmentError('Could not load your teaching assignments.'));
      api.get('/programmes/timetable/lesson-context/')
        .then(response => setLessonContext(response.data))
        .catch(() => setLessonContext({ previous: null, current: null, next: null }));
    }
  }, [isHod]);

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: isHod ? '/dashboard/hod' : '/dashboard/trainer' },
    { icon: '📘', label: 'Learning', path: '/dashboard/learning' },
    ...(!isHod ? [{ icon: '📊', label: 'My Analytics', path: '/dashboard/trainer/analytics' }] : []),
    ...(isHod ? [{ icon: '🎓', label: 'Academic Management', path: '/dashboard/hod/academic' }] : []),
    { icon: '🎓', label: 'Competencies', path: '/dashboard/trainer/competencies' },
    { icon: '📅', label: 'Attendance', path: '/dashboard/trainer/attendance' },
    { icon: '📅', label: 'Timetable', path: '/dashboard/timetable' },
    ...(isHod ? [{ icon: '🔧', label: 'Workshop', path: workshopPath }, { icon: '📝', label: 'Assessment', path: '/dashboard/trainer/assessment' }] : []),
    { icon: '💼', label: 'Jobs', path: '/dashboard/trainer/jobs' },
    { icon: '📚', label: 'Knowledge', path: '/dashboard/trainer/knowledge' },
    { icon: '📁', label: 'Resources', path: '/dashboard/trainer/resources' },
  ];

  const FEATURES = [
    { label: 'Learning Tasks', path: '/dashboard/learning', icon: '📘', color: '#3b82f6', desc: 'Publish tasks and review student work' },
    { label: 'Track Competencies', path: '/dashboard/trainer/competencies', icon: '🎓', color: '#a78bfa', desc: 'Monitor student progress & skill gaps' },
    { label: 'Mark Attendance', path: '/dashboard/trainer/attendance', icon: '📅', color: '#f59e0b', desc: 'Record and review class attendance' },
    ...(isHod ? [
      { label: 'Workshop Sessions', path: workshopPath, icon: '🔧', color: '#f472b6', desc: 'Schedule equipment & practical training' },
      { label: 'Enter Results', path: '/dashboard/trainer/assessment', icon: '📝', color: '#00d4aa', desc: 'Record assessments & issue certificates' },
    ] : []),
    { label: 'Job Matching', path: '/dashboard/trainer/jobs', icon: '💼', color: '#3b82f6', desc: 'Review applications & post opportunities' },
    { label: 'Knowledge Hub', path: '/dashboard/trainer/knowledge', icon: '📚', color: '#f59e0b', desc: 'Share resources & moderate contributions' },
    { label: 'Resource Library', path: '/dashboard/trainer/resources', icon: '📁', color: '#a78bfa', desc: 'Upload materials & manage access' },
  ];

  const tabs = [
    { id: 'overview', label: '🏠 Overview' },
    { id: 'schedule', label: '📅 My Schedule' },
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      title={isHod ? 'Teaching Tools' : `Welcome, ${user?.display_name || user?.first_name || user?.full_name?.split(' ')[0] || 'User'} 👋`}
      subtitle={isHod ? 'Optional tools for HODs who also teach' : 'Training Dashboard — Competency Tracking & Student Progress'}
    >
      <div style={{ display: 'flex', borderBottom: '1px solid #111e30', marginBottom: 24, overflowX: 'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.82rem', whiteSpace: 'nowrap', borderBottom: tab === t.id ? '2px solid #3b82f6' : '2px solid transparent', color: tab === t.id ? '#fff' : '#4a6080' }}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          {!isHod && (
            <div style={{ ...S.card, marginBottom: 20 }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#3b82f6', marginBottom: 12 }}>LESSON HIGHLIGHT</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                {[
                  ['Previous', lessonContext.previous, '#94a3b8'],
                  ['Current', lessonContext.current, '#00d4aa'],
                  ['Next', lessonContext.next, '#3b82f6'],
                ].map(([label, lesson, color]) => (
                  <div key={label} style={{ border: `1px solid ${lesson ? color + '55' : '#1e2d40'}`, borderRadius: 10, padding: 13, background: `${color}08` }}>
                    <div style={{ color, fontSize: 11, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label} lesson</div>
                    {lesson ? (
                      <>
                        <div style={{ color: '#fff', fontWeight: 800, fontSize: 13, marginTop: 7 }}>{lesson.start}–{lesson.end}</div>
                        <div style={{ color: '#cbd5e1', fontSize: 12, marginTop: 4 }}>{lesson.class_code} · {lesson.unit_code}</div>
                        <div style={{ color: '#94a3b8', fontSize: 11, marginTop: 3 }}>{lesson.venue}</div>
                      </>
                    ) : (
                      <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 7 }}>No {label.toLowerCase()} lesson</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          {!isHod && <div style={{ ...S.card, marginBottom: 20 }}>
            <button type="button" onClick={() => navigate('/dashboard/trainer/analytics')} style={S.btn('#3b82f6')}>View my teaching analytics</button>
          </div>}

          {isHod ? (
            <div style={{ ...S.card, marginBottom: 20 }}>
              Use these tools when you teach. Your department management remains available from the dashboard.
            </div>
          ) : <div style={{ ...S.card, marginBottom: 20, background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.2)' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#3b82f6', marginBottom: 10 }}>🎯 YOUR RESPONSIBILITIES</div>
            <p>Workshop, official results and whole-student skill-gap reports are temporarily unavailable to trainers until their access can be scoped.</p>
            {['📊 Track assigned student competencies', '📅 Mark and review attendance for assigned classes', '📚 Moderate assigned knowledge contributions', '📁 Share resources with assigned classes'].map((item, i) => (
              <div key={i} style={{ fontSize: '0.75rem', color: '#94a3b8', padding: '6px 0', borderBottom: '1px solid #0a1220' }}>{item}</div>
            ))}
          </div>}

          <div style={{ fontSize: '0.65rem', color: '#4a6080', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Quick Access</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 12 }}>
            {FEATURES.map(f => (
              <div key={f.path} onClick={() => navigate(f.path)} style={S.navCard(f.color)}>
                <div style={{ fontSize: '1.5rem' }}>{f.icon}</div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#fff' }}>{f.label}</div>
                <div style={{ fontSize: '0.65rem', color: '#4a6080' }}>{f.desc}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'schedule' && (
        <div style={S.card}>
          <div style={S.title}>📅 My Teaching Schedule</div>
          {!isHod && <>
            <p>Classes and units assigned by your HOD:</p>
            {assignmentError && <p role="alert">{assignmentError}</p>}
            {!assignmentError && assignments.length === 0 && <p>No teaching assignments yet. Contact your HOD.</p>}
            <ul>{assignments.map(a => <li key={a.id}>{a.class_code} — {a.module_name}: {a.unit_code} {a.unit_name}</li>)}</ul>
          </>}
          <div style={S.empty}>
            <button type="button" style={S.btnFill('#3b82f6')} onClick={() => navigate('/dashboard/timetable')}>View my timetable</button>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}