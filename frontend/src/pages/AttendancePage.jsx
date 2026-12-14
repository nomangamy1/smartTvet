import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import AIAdvisor from '../components/AIAdvisor';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { QRCodeSVG } from 'qrcode.react';
import StudentCheckIn from '../components/StudentCheckIn';

const VIEWS = { SESSIONS: 'sessions', REGISTER: 'register', RISK: 'risk', NEW_SESSION: 'new_session' };

const RISK_COLOR  = { LOW: '#00d4aa', MEDIUM: '#f59e0b', HIGH: '#f87171', CRITICAL: '#ef4444' };
const RISK_BG     = { LOW: 'rgba(0,212,170,0.08)', MEDIUM: 'rgba(245,158,11,0.08)', HIGH: 'rgba(248,113,113,0.08)', CRITICAL: 'rgba(239,68,68,0.12)' };
const STATUS_COLOR = { PRESENT: '#00d4aa', LATE: '#f59e0b', ABSENT: '#f87171', EXCUSED: '#3b82f6' };
const S = {
  label: { fontSize:'0.62rem', color:'#94a3b8', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  inp: { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box' },
  btn: (c) => ({ padding:'9px 20px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.78rem', fontWeight:600 }),
};

export default function AttendancePage({ departmentView = false }) {
  const { user } = useAuth();
  const role = user?.role;

  // Students see their own attendance view with AI advisor
  if (role === 'STUDENT') return <StudentAttendanceView />;

  // Trainers/HOD see the class register management view
  return <TrainerAttendanceView departmentView={departmentView} />;
}

// ─────────────────────────────────────────────────────────────
// STUDENT VIEW — own attendance + AI advisor
// ─────────────────────────────────────────────────────────────
function StudentAttendanceView() {
  const { user } = useAuth();
  const [myData, setMyData]     = useState(null);
  const [loading, setLoading]   = useState(true);
  const [issueSession, setIssueSession] = useState('');
  const [issueCategory, setIssueCategory] = useState('LESSON_NOT_HELD');
  const [issueDescription, setIssueDescription] = useState('');
  const [issueMessage, setIssueMessage] = useState('');
  const [issueError, setIssueError] = useState('');

  useEffect(() => {
    Promise.allSettled([
      api.get('/attendance/my-risk/'),
      api.get('/attendance/my-sessions/'),
    ]).then(([risk, sessions]) => {
      const r = risk.status === 'fulfilled' ? risk.value.data : null;
      const s = sessions.status === 'fulfilled' ? sessions.value.data : [];
      setMyData({
        attendance_rate:     r?.attendance_rate,
        risk_level:          r?.risk_level,
        risk_score:          r?.risk_score,
        risk_factors:        r?.risk_factors,
        consecutive_absences:r?.consecutive_absences,
        absences_this_term:  r?.absences_this_term,
        sessions_attended:   r?.sessions_attended,
        total_sessions:      r?.total_sessions,
        weekly_breakdown:    s?.weekly_breakdown || [],
        recent_sessions:     Array.isArray(s) ? s.slice(0, 10) : [],
      });
    }).finally(() => setLoading(false));
  }, []);

  const navItems = [
    { icon:'⬡', label:'Dashboard',   path:'/dashboard/student' },
    { icon:'📅', label:'Attendance',  path:'/dashboard/student/attendance' },
    { icon:'🎓', label:'Results',     path:'/dashboard/student/assessment' },
    { icon:'💰', label:'Finance',     path:'/dashboard/student/finance' },
  ];

  const submitLessonIssue = async event => {
    event.preventDefault();
    setIssueError(''); setIssueMessage('');
    try {
      await api.post('/attendance/lesson-issues/', {
        session: Number(issueSession),
        category: issueCategory,
        description: issueDescription,
      });
      setIssueSession('');
      setIssueDescription('');
      setIssueMessage('Your lesson issue was submitted for review.');
    } catch (requestError) {
      setIssueError(requestError.response?.data?.error || 'Could not submit the lesson issue.');
    }
  };

  const rateColor = !myData?.attendance_rate ? '#4a6080'
    : myData.attendance_rate >= 80 ? '#00d4aa'
    : myData.attendance_rate >= 60 ? '#f59e0b'
    : '#ef4444';

  return (
    <DashboardLayout navItems={navItems} title="My Attendance" subtitle="Attendance record & risk status">
      <StudentCheckIn />
      {loading ? (
        <div style={centered}>Loading your attendance...</div>
      ) : (
        <>
          {/* ── AI Advisor — always visible at top ── */}
          {myData && (
            <div style={{ marginBottom: 20 }}>
              <AIAdvisor
                context="attendance"
                data={myData}
                studentName={user?.first_name}
                role="student"
              />
            </div>
          )}

          {/* ── Attendance KPI cards ── */}
          <div className="attendance-kpis" style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(160px,1fr))', gap:12, marginBottom:20 }}>
            <div style={{ ...card, borderTop:`2px solid ${rateColor}`, textAlign:'center' }}>
              <div style={{ fontSize:'2rem', fontWeight:800, color:rateColor, fontFamily:"system-ui, sans-serif" }}>
                {myData?.attendance_rate != null ? `${myData.attendance_rate}%` : '—'}
              </div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>Attendance Rate</div>
            </div>
            <div style={{ ...card, borderTop:`2px solid ${RISK_COLOR[myData?.risk_level] || '#4a6080'}`, textAlign:'center' }}>
              <div style={{ fontSize:'1.2rem', fontWeight:800, color:RISK_COLOR[myData?.risk_level]||'#4a6080', fontFamily:"system-ui, sans-serif" }}>
                {myData?.risk_level || '—'}
              </div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>Dropout Risk</div>
              {myData?.risk_score != null && (
                <div style={{ fontSize:'0.7rem', color:'#4a6080', marginTop:4 }}>{myData.risk_score}% risk score</div>
              )}
            </div>
            <div style={{ ...card, textAlign:'center' }}>
              <div style={{ fontSize:'2rem', fontWeight:800, color:'#ef4444', fontFamily:"system-ui, sans-serif" }}>
                {myData?.consecutive_absences ?? '—'}
              </div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>Consecutive Absences</div>
            </div>
            <div style={{ ...card, textAlign:'center' }}>
              <div style={{ fontSize:'1.4rem', fontWeight:800, color:'#3b82f6', fontFamily:"system-ui, sans-serif" }}>
                {myData?.sessions_attended != null ? `${myData.sessions_attended}/${myData.total_sessions}` : '—'}
              </div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:6 }}>Sessions Attended</div>
            </div>
          </div>

          {/* ── Progress bar ── */}
          {myData?.attendance_rate != null && (
            <div style={{ ...card, marginBottom:20 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                <span style={{ fontSize:'0.72rem', color:'#94a3b8', fontWeight:600 }}>Attendance Rate</span>
                <span style={{ fontSize:'0.72rem', color:rateColor, fontWeight:700 }}>{myData.attendance_rate}%</span>
              </div>
              <div style={{ height:8, background:'#111e30', borderRadius:4 }}>
                <div style={{ height:'100%', width:`${myData.attendance_rate}%`, background:rateColor, borderRadius:4, transition:'width 0.8s ease' }} />
              </div>
              <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:8 }}>
                TVET minimum attendance requirement: <strong style={{ color:'#f59e0b' }}>75%</strong>
                {myData.attendance_rate < 75 && <span style={{ color:'#ef4444', marginLeft:8 }}>⚠️ Below minimum</span>}
              </div>
            </div>
          )}

          {/* ── Risk factors ── */}
          {myData?.risk_factors?.length > 0 && (
            <div style={{ ...card, borderLeft:'3px solid #ef4444', marginBottom:20 }}>
              <div style={{ fontSize:'0.75rem', fontWeight:700, color:'#f87171', marginBottom:10 }}>⚠️ Risk Factors Detected</div>
              {myData.risk_factors.map((f, i) => (
                <div key={i} style={{ fontSize:'0.75rem', color:'#94a3b8', padding:'4px 0', borderBottom:'1px solid #0a1220', display:'flex', gap:8 }}>
                  <span style={{ color:'#ef4444' }}>▸</span> {f}
                </div>
              ))}
            </div>
          )}

          {/* ── Recent sessions ── */}
          {myData?.recent_sessions?.length > 0 && (
            <div style={card}>
              <div style={cardTitle}>Recent Sessions</div>
              <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                {myData.recent_sessions.map((s, i) => (
                  <div key={i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'8px 12px', borderRadius:8, background:'rgba(255,255,255,0.02)', border:'1px solid #111e30' }}>
                    <div>
                      <div style={{ fontSize:'0.78rem', color:'#e2e8f0', fontWeight:600 }}>{s.unit_code || s.topic || 'Session'}</div>
                      <div style={{ fontSize:'0.62rem', color:'#4a6080' }}>{s.date}</div>
                    </div>
                    {s.status && (
                      <span style={{ padding:'2px 9px', borderRadius:4, fontSize:'0.62rem', fontWeight:700, background:`${STATUS_COLOR[s.status]||'#4a6080'}20`, color:STATUS_COLOR[s.status]||'#4a6080' }}>
                        {s.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <form onSubmit={submitLessonIssue} style={{ ...card, marginTop:20 }}>
            <div style={cardTitle}>Report a lesson issue</div>
            <p style={{ fontSize:'0.72rem', color:'#94a3b8' }}>
              Formal reports supplement automatic missed/rescheduled lesson records. They are reviewed by the assigned trainer and HOD.
            </p>
            {issueMessage && <div role="status" style={{ color:'#00d4aa', marginBottom:10 }}>{issueMessage}</div>}
            {issueError && <div role="alert" style={{ color:'#f87171', marginBottom:10 }}>{issueError}</div>}
            <label style={{ display:'block', marginBottom:12 }}>
              <span style={{ ...S.label }}>Lesson</span>
              <select required value={issueSession} onChange={event => setIssueSession(event.target.value)} style={S.inp}>
                <option value="">Select a recent lesson</option>
                {(myData?.recent_sessions || []).map(session => (
                  <option key={session.session_id} value={session.session_id}>
                    {session.date} · {session.unit_code} · {session.topic || 'Session'}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ display:'block', marginBottom:12 }}>
              <span style={{ ...S.label }}>Issue type</span>
              <select value={issueCategory} onChange={event => setIssueCategory(event.target.value)} style={S.inp}>
                <option value="LESSON_NOT_HELD">Lesson not held</option>
                <option value="TRAINER_ABSENT">Trainer absent</option>
                <option value="WRONG_VENUE">Wrong venue</option>
                <option value="WRONG_TIME">Wrong time</option>
                <option value="RESCHEDULE_NOT_RECEIVED">Reschedule notice not received</option>
                <option value="OTHER">Other issue</option>
              </select>
            </label>
            <label style={{ display:'block', marginBottom:12 }}>
              <span style={{ ...S.label }}>Description</span>
              <textarea required minLength={10} maxLength={2000} value={issueDescription}
                onChange={event => setIssueDescription(event.target.value)} style={{ ...S.inp, minHeight:90 }} />
            </label>
            <button type="submit" style={S.btn('#3b82f6')}>Submit issue</button>
          </form>
        </>
      )}
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// TRAINER / HOD VIEW — class register management
// ─────────────────────────────────────────────────────────────
function TrainerAttendanceView({ departmentView }) {
  const { user } = useAuth();
  const [view, setView]           = useState(VIEWS.SESSIONS);
  const [sessions, setSessions]   = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [roster, setRoster]       = useState(null);
  const [loading, setLoading]     = useState(true);
  const [saving, setSaving]       = useState(false);
  const [markStatus, setMarkStatus] = useState({});
  const [error, setError] = useState('');
  const [riskList, setRiskList] = useState([]);
  const [riskSummary, setRiskSummary] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [checkin, setCheckin] = useState(null);
  const [minutes, setMinutes] = useState(5);
  const isHod = user?.role === 'HOD';

  const navItems = isHod ? [
    { icon: '⬡', label: 'HOD Dashboard', path: '/dashboard/hod' },
    { icon: '🎓', label: 'Academic Management', path: '/dashboard/hod/academic' },
    { icon: '📅', label: 'Department Attendance', path: '/dashboard/hod/attendance' },
    { icon: '📚', label: 'Teaching Tools', path: '/dashboard/trainer' },
  ] : [
    { icon: '⬡', label: 'Overview',      path: '/dashboard/trainer' },
    { icon: '✅', label: 'Attendance',    path: '/dashboard/trainer/attendance' },
    { icon: '🏆', label: 'Competencies', path: '/dashboard/trainer/competencies' },
    { icon: '📝', label: 'Assessments',  path: '/dashboard/trainer/assessment' },
  ];

  const loadSessions = async () => {
    const response = await api.get(departmentView ? '/attendance/department/' : '/attendance/sessions/');
    setSessions(response.data);
    setLoadFailed(false);
  };

  useEffect(() => {
    api.get(departmentView ? '/attendance/department/' : '/attendance/sessions/')
      .then(response => setSessions(response.data))
      .catch(() => { setLoadFailed(true); setError('Could not load attendance sessions. Please try again.'); })
      .finally(() => setLoading(false));
  }, [departmentView, isHod]);

  useEffect(() => {
    if (view !== VIEWS.RISK) return;
    Promise.all([
      api.get('/attendance/dropout-risk/'),
      api.get('/attendance/dropout-risk/summary/'),
    ]).then(([listResponse, summaryResponse]) => {
      const data = listResponse.data;
      setRiskList(Array.isArray(data) ? data : (data.results || []));
      setRiskSummary(summaryResponse.data);
      setError('');
    }).catch(requestError => {
      setRiskList([]);
      setRiskSummary(null);
      setError(requestError.response?.data?.detail || 'Could not load dropout risk data.');
    });
  }, [view]);

  const openRegister = async (session) => {
    setError('');
    try {
      const res = await api.get(`/attendance/sessions/${session.id}/roster/`);
      setActiveSession(session);
      setRoster(res.data);
      const pre = {};
      res.data.roster.forEach(s => {
        if (s.current_status) pre[s.student_id] = s.current_status;
        else if (s.checked_in_at) pre[s.student_id] = 'PRESENT';
      });
      setMarkStatus(pre);
      setView(VIEWS.REGISTER);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not load this register.');
    }
  };

  const submitAttendance = async () => {
    if (!roster) return;
    setSaving(true);
    const records = roster.roster.map(s => ({
      student_id: s.student_id,
      status: markStatus[s.student_id],
    }));
    setError('');
    try {
      await api.post('/attendance/mark/', { session_id: activeSession.id, checkin_revision: roster.checkin_revision ?? null, records });
      await loadSessions();
      setView(VIEWS.SESSIONS);
    } catch (requestError) {
      const details = requestError.response?.data;
      setError(details ? JSON.stringify(details) : 'Could not save attendance. Please try again.');
    }
    setSaving(false);
  };

  const openCheckin = async () => {
    setError('');
    try {
      const response = await api.post(`/attendance/sessions/${activeSession.id}/check-in-window/`, { minutes: Number(minutes) });
      setCheckin(response.data);
      await openRegister(activeSession);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not open check-in. Use 1 to 60 minutes.');
    }
  };

  const closeCheckin = async () => {
    setError('');
    try {
      await api.delete(`/attendance/sessions/${activeSession.id}/check-in-window/`);
      setCheckin(null);
      await openRegister(activeSession);
    } catch { setError('Could not close check-in. Please try again.'); }
  };

  const updateLessonStatus = async (session, action) => {
    setError('');
    try {
      if (action === 'RESCHEDULE') {
        const date = window.prompt('Replacement date (YYYY-MM-DD)');
        const startTime = window.prompt('Replacement start time (HH:MM)');
        const endTime = window.prompt('Replacement end time (HH:MM)');
        const reason = window.prompt('Reason for rescheduling (at least 10 characters)');
        if (!date || !startTime || !endTime || !reason) return;
        await api.post(`/attendance/sessions/${session.id}/status/`, {
          action,
          date,
          start_time: startTime,
          end_time: endTime,
          reason,
          venue: session.venue,
          topic: session.topic,
        });
      } else {
        const reason = action === 'MISSED'
          ? window.prompt('Reason for missing this lesson (at least 10 characters)')
          : '';
        if (action === 'MISSED' && !reason) return;
        await api.post(`/attendance/sessions/${session.id}/status/`, { action, reason });
      }
      await loadSessions();
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update lesson status.');
    }
  };

  return (
    <DashboardLayout navItems={navItems} title={departmentView ? 'Department Attendance' : 'Smart Attendance'} subtitle={departmentView ? 'Recorded class registers for your department' : 'Class attendance registers'}>
      <style>{`
        @media (max-width: 640px) {
          .attendance-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)) !important; }
          .attendance-session-card { align-items: flex-start !important; flex-wrap: wrap; }
          .attendance-session-card > div:nth-child(2) { min-width: calc(100% - 68px); }
          .attendance-status-actions { width: 100%; }
          .attendance-status-actions button { min-height: 44px; flex: 1; }
          .attendance-table-wrap { overflow-x: auto; width: 100%; }
        }
      `}</style>
      {error && <div role="alert" style={errBox}>{error}</div>}
      <div style={tabs}>
        {[
          { id: VIEWS.SESSIONS,    label: '📅 Sessions',     count: sessions.length },
          { id: VIEWS.RISK, label: '🧠 Dropout Risk', count: null },
          ...(!departmentView ? [{ id: VIEWS.NEW_SESSION, label: '➕ New Session', count: null }] : []),
        ].map(t => (
          <button key={t.id} onClick={() => setView(t.id)}
            style={{ ...tabBtn, borderBottom: view === t.id ? '2px solid #3b82f6' : '2px solid transparent', color: view === t.id ? '#fff' : '#4a6080' }}>
            {t.label}
            {t.count != null && t.count > 0 && <span style={badge}>{t.count}</span>}
          </button>
        ))}
      </div>

      {loading ? <div style={centered}>Loading attendance data...</div> : (
        <>
          {view === VIEWS.SESSIONS && departmentView && !loadFailed && (
            <div style={{ ...card, marginBottom: 20 }}>
              <h2>Recorded attendance</h2>
              <p>Counts represent recorded student-session entries, not individual students. Sessions without records and legacy sessions without a class schedule are excluded.</p>
              <p>{['present', 'late', 'absent', 'excused'].map(status => `${status}: ${sessions.reduce((sum, session) => sum + session[status], 0)}`).join(' · ')}</p>
            </div>
          )}
          {view === VIEWS.SESSIONS && !loadFailed && <SessionsView sessions={sessions} onOpen={session => { setCheckin(null); openRegister(session); }} onStatus={updateLessonStatus} departmentView={departmentView} />}
          {view === VIEWS.REGISTER    && roster && (
            <RegisterView
              session={activeSession} roster={roster}
              markStatus={markStatus} setMarkStatus={setMarkStatus}
              onSubmit={submitAttendance} onBack={() => setView(VIEWS.SESSIONS)}
              saving={saving} checkin={checkin} minutes={minutes} setMinutes={setMinutes}
              onOpenCheckin={openCheckin} onCloseCheckin={closeCheckin}
              onRefresh={() => openRegister(activeSession)}
            />
          )}
          {view === VIEWS.RISK        && <RiskView riskList={riskList} summary={riskSummary} error={error} />}
          {view === VIEWS.NEW_SESSION && <NewSessionView onSuccess={async () => { try { await loadSessions(); setView(VIEWS.SESSIONS); } catch { setError('Session created, but the list could not be refreshed.'); } }} />}
        </>
      )}
    </DashboardLayout>
  );
}

// ── Sessions List ─────────────────────────────────────────────
function SessionsView({ sessions, onOpen, onStatus, departmentView }) {
  if (sessions.length === 0) return (
    <div style={emptyState}>{departmentView ? 'No attendance has been recorded for your department yet.' : 'No sessions yet. Create one using "＋ New Session".'}</div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {sessions.map(s => (
        <div className="attendance-session-card" key={s.id} style={{ ...card, display: 'flex', alignItems: 'center', gap: 20, padding: '16px 20px' }}>
          <div style={{ width: 48, height: 48, borderRadius: 10, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', flexShrink: 0 }}>
            {s.session_type === 'PRACTICAL' ? '🔧' : s.session_type === 'EXAM' ? '📝' : '📖'}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <span style={{ color: '#fff', fontWeight: 600, fontSize: '0.88rem' }}>{s.unit_code} — {s.topic || s.session_type_display}</span>
              <span style={{ padding: '1px 7px', borderRadius: 4, fontSize: '0.6rem', background: 'rgba(59,130,246,0.15)', color: '#3b82f6', fontWeight: 600 }}>{s.session_type_display}</span>
              {s.is_cancelled && <span style={{ padding: '1px 7px', borderRadius: 4, fontSize: '0.6rem', background: 'rgba(248,113,113,0.15)', color: '#f87171' }}>CANCELLED</span>}
              {s.delivery_status && s.delivery_status !== 'SCHEDULED' && <span style={{ padding: '1px 7px', borderRadius: 4, fontSize: '0.6rem', background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>{s.delivery_status}</span>}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#4a6080' }}>
              {new Date(s.date).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' })} &nbsp;·&nbsp;
              {s.start_time?.slice(0,5)} – {s.end_time?.slice(0,5)} &nbsp;·&nbsp;
              {s.venue || 'No venue'} &nbsp;·&nbsp;
              {s.class_code || 'Legacy session: no class'} {s.module_name && `· ${s.module_name}`} &nbsp;·&nbsp;
              {s.trainer_name || 'Trainer unavailable'} &nbsp;·&nbsp;
              <span style={{ color: s.attendance_count > 0 ? '#00d4aa' : '#2d4a6e' }}>{s.attendance_count} marked</span>
              {departmentView && <div>Present: {s.present} · Late: {s.late} · Absent: {s.absent} · Excused: {s.excused}</div>}
            </div>
          </div>
          <button onClick={() => onOpen(s)}
            style={{ padding: '8px 18px', background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: 8, color: '#3b82f6', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
            {s.attendance_count > 0 ? '✏ Edit Register' : '✅ Mark Attendance'}
          </button>
          {!departmentView && s.delivery_status === 'SCHEDULED' && <div className="attendance-status-actions" style={{ display: 'flex', gap: 6 }}>
            <button type="button" onClick={() => onStatus(s, 'MISSED')}
              style={{ padding: '8px 10px', background: 'rgba(248,113,113,0.12)', border: '1px solid rgba(248,113,113,0.25)', borderRadius: 8, color: '#f87171', cursor: 'pointer', fontSize: '0.72rem' }}>
              Missed
            </button>
            <button type="button" onClick={() => onStatus(s, 'RESCHEDULE')}
              style={{ padding: '8px 10px', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)', borderRadius: 8, color: '#f59e0b', cursor: 'pointer', fontSize: '0.72rem' }}>
              Reschedule
            </button>
          </div>}
        </div>
      ))}
    </div>
  );
}

// ── Class Register ────────────────────────────────────────────
function RegisterView({ session, roster, markStatus, setMarkStatus, onSubmit, onBack, saving, checkin, minutes, setMinutes, onOpenCheckin, onCloseCheckin, onRefresh }) {
  const students     = roster.roster;
  const total        = students.length;
  const marked       = Object.keys(markStatus).length;
  const presentCount = Object.values(markStatus).filter(s => s === 'PRESENT').length;
  const absentCount  = Object.values(markStatus).filter(s => s === 'ABSENT').length;

  const markAll = (status) => {
    const all = {};
    students.forEach(s => { all[s.student_id] = status; });
    setMarkStatus(all);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button onClick={onBack} style={backBtn}>← Back</button>
        <div>
          <div style={{ color: '#fff', fontWeight: 600 }}>{session.unit_code} — {session.topic || session.session_type_display}</div>
          <div style={{ fontSize: '0.72rem', color: '#4a6080' }}>
            {new Date(session.date).toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long' })} · {session.venue}
          </div>
        </div>
      </div>

      <div style={{ ...card, marginBottom:20 }}>
        <h2>Student check-in</h2>
        <p>Check-ins are suggestions only until you review and save the complete register. Unchecked students remain unmarked.</p>
        <p>Opening a replacement code invalidates the previous code.</p>
        <label htmlFor="checkin-minutes">Window (1–60 minutes)</label>{' '}
        <input id="checkin-minutes" type="number" min="1" max="60" value={minutes} onChange={e => setMinutes(e.target.value)} />
        {' '}<button onClick={onOpenCheckin} disabled={!Number.isInteger(Number(minutes)) || Number(minutes) < 1 || Number(minutes) > 60}>Open or replace code</button>
        {' '}<button onClick={onRefresh}>Refresh register</button>
        {roster.checkin_open && <> {' '}<button onClick={onCloseCheckin}>Close check-in</button><p>Close check-in and refresh before saving.</p></>}
        {checkin && roster.checkin_open && <>
          <p>Expires: {new Date(checkin.expires_at).toLocaleString()}</p>
          <QRCodeSVG value={`${window.location.origin}/dashboard/student/attendance#checkin=${checkin.code}`} size={180} />
          <p>Manual code: <strong>{checkin.code}</strong></p>
          <p>Students need a network-accessible app address. This code can be shared, so the trainer must verify attendance.</p>
        </>}
      </div>

      <div className="attendance-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'Total',   val: total,        color: '#3b82f6' },
          { label: 'Marked',  val: marked,       color: '#f59e0b' },
          { label: 'Present', val: presentCount, color: '#00d4aa' },
          { label: 'Absent',  val: absentCount,  color: '#f87171' },
        ].map(s => (
          <div key={s.label} style={{ ...card, padding: '14px 18px', textAlign: 'center' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color: s.color, fontFamily: "system-ui, sans-serif" }}>{s.val}</div>
            <div style={{ fontSize: '0.65rem', color: '#4a6080', letterSpacing: '0.1em', textTransform: 'uppercase' }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <span style={{ fontSize: '0.72rem', color: '#4a6080', alignSelf: 'center' }}>Mark all:</span>
        {['PRESENT','ABSENT','LATE','EXCUSED'].map(s => (
          <button key={s} onClick={() => markAll(s)}
            style={{ padding: '5px 14px', borderRadius: 6, border: `1px solid ${STATUS_COLOR[s]}40`, background: `${STATUS_COLOR[s]}10`, color: STATUS_COLOR[s], cursor: 'pointer', fontSize: '0.72rem', fontWeight: 600 }}>
            {s}
          </button>
        ))}
      </div>

      {total === 0 && <p>No active students are enrolled in this unit for the selected class and module.</p>}
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
              {['#', 'Student', 'Adm No.', 'Overall Att.', 'Risk', 'Status', ''].map(h => (
                <th key={h} style={th}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {students.map((s, i) => {
              const currentStatus = markStatus[s.student_id];
              return (
                <tr key={s.student_id} style={{ borderBottom: '1px solid #0a1020', background: currentStatus === 'ABSENT' ? 'rgba(248,113,113,0.03)' : 'none' }}>
                  <td style={{ ...td, color: '#2d4a6e', fontSize: '0.72rem', width: 32 }}>{i + 1}</td>
                  <td style={td}>
                    <div style={{ color: '#fff', fontWeight: 500, fontSize: '0.82rem' }}>{s.full_name}</div>
                    {s.checked_in_at && <div style={{ color:'#00d4aa', fontSize:'0.7rem' }}>Checked in {new Date(s.checked_in_at).toLocaleTimeString()}</div>}
                    {s.changes?.length > 0 && <details><summary>Attendance history</summary>{s.changes.map((change, index) =>
                      <div key={index}>{change.previous_status || 'Unmarked'} → {change.new_status} · {change.actor} · {new Date(change.changed_at).toLocaleString()}</div>
                    )}</details>}
                    <div style={{ fontSize: '0.65rem', color: '#2d4a6e' }}>{s.phone}</div>
                  </td>
                  <td style={{ ...td, color: '#3b82f6', fontSize: '0.72rem' }}>{s.admission_number}</td>
                  <td style={td}>
                    {s.attendance_rate != null ? (
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 60, height: 4, background: '#111e30', borderRadius: 2 }}>
                            <div style={{ height: '100%', width: `${s.attendance_rate}%`, background: s.attendance_rate >= 75 ? '#00d4aa' : '#f87171', borderRadius: 2 }} />
                          </div>
                          <span style={{ fontSize: '0.7rem', color: s.attendance_rate >= 75 ? '#00d4aa' : '#f87171' }}>{s.attendance_rate}%</span>
                        </div>
                      </div>
                    ) : <span style={{ color: '#2d4a6e', fontSize: '0.72rem' }}>New</span>}
                  </td>
                  <td style={td}>
                    {s.risk_level ? (
                      <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.62rem', fontWeight: 700, background: RISK_BG[s.risk_level], color: RISK_COLOR[s.risk_level] }}>
                        {s.risk_level}
                      </span>
                    ) : <span style={{ color: '#2d4a6e', fontSize: '0.7rem' }}>—</span>}
                  </td>
                  <td style={td}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {['PRESENT','LATE','ABSENT','EXCUSED'].map(st => (
                        <button key={st} onClick={() => setMarkStatus(prev => ({ ...prev, [s.student_id]: st }))}
                          style={{
                            padding: '4px 8px', borderRadius: 5, border: '1px solid',
                            borderColor: currentStatus === st ? STATUS_COLOR[st] : '#1e2d40',
                            background: currentStatus === st ? `${STATUS_COLOR[st]}20` : 'none',
                            color: currentStatus === st ? STATUS_COLOR[st] : '#2d4a6e',
                            cursor: 'pointer', fontSize: '0.6rem', fontWeight: 700,
                            transition: 'all 0.15s',
                          }}>
                          {st === 'PRESENT' ? '✓' : st === 'ABSENT' ? '✗' : st === 'LATE' ? '⏰' : 'E'}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td style={td}>
                    {currentStatus && (
                      <span style={{ fontSize: '0.65rem', color: STATUS_COLOR[currentStatus], fontWeight: 600 }}>{currentStatus}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16, gap: 12 }}>
        <button onClick={onBack} style={backBtn}>Cancel</button>
        <button onClick={onSubmit} disabled={saving || roster.checkin_open || total === 0 || marked !== total}
          style={{ padding: '12px 28px', background: 'linear-gradient(135deg, #3b82f6, #2563eb)', border: 'none', borderRadius: 8, color: '#fff', fontFamily: "system-ui, sans-serif", fontWeight: 700, cursor: 'pointer', opacity: saving || total === 0 || marked !== total ? 0.6 : 1 }}>
          {saving ? 'Saving...' : `✅ Save Attendance (${marked}/${total})`}
        </button>
      </div>
    </div>
  );
}

// ── Dropout Risk View ─────────────────────────────────────────
function RiskView({ riskList = [], summary = null, error }) {
  const [filter, setFilter] = useState('ALL');
  if (error) return <div role="alert" style={errBox}>{error}</div>;
  const filtered = filter === 'ALL' ? riskList : riskList.filter(r => r.risk_level === filter);

  return (
    <div>
      {summary && (
        <div className="attendance-kpis" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 24 }}>
          {[
            { label: 'Total Tracked', val: summary.total,    color: '#3b82f6' },
            { label: 'Critical',      val: summary.critical, color: '#ef4444' },
            { label: 'High Risk',     val: summary.high,     color: '#f87171' },
            { label: 'Medium Risk',   val: summary.medium,   color: '#f59e0b' },
            { label: 'Avg Risk %',    val: `${summary.avg_risk}%`, color: '#94a3b8' },
          ].map(s => (
            <div key={s.label} style={{ ...card, padding: '16px', textAlign: 'center' }}>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: s.color, fontFamily: "system-ui, sans-serif" }}>{s.val}</div>
              <div style={{ fontSize: '0.62rem', color: '#4a6080', letterSpacing: '0.1em', textTransform: 'uppercase', marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {['ALL','CRITICAL','HIGH','MEDIUM'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: '0.72rem', fontFamily: "system-ui, sans-serif", background: filter === f ? RISK_BG[f] || 'rgba(59,130,246,0.15)' : 'none', color: filter === f ? (RISK_COLOR[f] || '#3b82f6') : '#4a6080', border: `1px solid ${filter === f ? (RISK_COLOR[f] || '#3b82f6') : '#1e2d40'}` }}>
            {f}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div style={emptyState}>
          <div style={{ fontSize: '2.5rem', marginBottom: 12 }}>🎉</div>
          No {filter !== 'ALL' ? filter.toLowerCase() + ' risk ' : ''}students detected.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(r => (
            <div key={r.id} style={{ ...card, borderLeft: `4px solid ${RISK_COLOR[r.risk_level]}`, padding: '16px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                    <span style={{ color: '#fff', fontWeight: 600, fontSize: '0.88rem' }}>{r.student_name}</span>
                    <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.62rem', fontWeight: 700, background: RISK_BG[r.risk_level], color: RISK_COLOR[r.risk_level] }}>
                      {r.risk_level_display}
                    </span>
                    {r.mentor_assigned && <span style={{ fontSize: '0.62rem', color: '#00d4aa' }}>✓ Mentor Assigned</span>}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#4a6080' }}>{r.admission_number}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '2rem', fontWeight: 800, color: RISK_COLOR[r.risk_level], fontFamily: "system-ui, sans-serif" }}>
                    {parseFloat(r.risk_percentage).toFixed(0)}%
                  </div>
                  <div style={{ fontSize: '0.62rem', color: '#4a6080' }}>DROPOUT RISK</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 20, marginBottom: 12 }}>
                {[
                  { label: 'Attendance',       val: `${r.attendance_rate}%`,     warn: r.attendance_rate < 75 },
                  { label: 'Consec. Absences', val: r.consecutive_absences,       warn: r.consecutive_absences >= 3 },
                  { label: 'Competency Avg',   val: r.avg_competency_score ? `${r.avg_competency_score}%` : '—', warn: r.avg_competency_score && r.avg_competency_score < 55 },
                  { label: 'Skill Gaps',       val: r.has_skill_gaps ? 'Yes' : 'None', warn: r.has_skill_gaps },
                ].map(m => (
                  <div key={m.label}>
                    <div style={{ fontSize: '0.62rem', color: '#4a6080', marginBottom: 2 }}>{m.label}</div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 600, color: m.warn ? '#f87171' : '#cbd5e1' }}>{m.val}</div>
                  </div>
                ))}
              </div>
              {r.risk_factors?.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: '0.62rem', color: '#4a6080', letterSpacing: '0.1em', marginBottom: 6 }}>RISK FACTORS</div>
                  {r.risk_factors.map((f, i) => (
                    <div key={i} style={{ fontSize: '0.72rem', color: '#94a3b8', padding: '3px 0', borderBottom: '1px solid #0a1020', display: 'flex', gap: 8 }}>
                      <span style={{ color: RISK_COLOR[r.risk_level] }}>▸</span> {f}
                    </div>
                  ))}
                </div>
              )}
              {r.recommendations?.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.62rem', color: '#00d4aa', letterSpacing: '0.1em', marginBottom: 6 }}>💡 AI RECOMMENDATIONS</div>
                  {r.recommendations.map((rec, i) => (
                    <div key={i} style={{ fontSize: '0.72rem', color: '#4a8090', padding: '3px 0', display: 'flex', gap: 8 }}>
                      <span>→</span> {rec}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── New Session Form ──────────────────────────────────────────
function NewSessionView({ onSuccess }) {
  const [schedules, setSchedules] = useState([]);
  const [form, setForm]     = useState({ schedule: '', unit: '', session_type: 'THEORY', date: new Date().toISOString().split('T')[0], start_time: '08:00', end_time: '10:00', venue: '', topic: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState('');
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const selectedSchedule = schedules.find(schedule => String(schedule.id) === form.schedule);

  useEffect(() => {
    api.get('/attendance/teaching-options/')
      .then(response => setSchedules(response.data))
      .catch(() => setOptionsError('Could not load class schedules. Please try again.'))
      .finally(() => setOptionsLoading(false));
  }, []);

  const submit = async () => {
    if (!form.schedule) { setError('Please select a class and module.'); return; }
    if (!form.unit) { setError('Please select a unit.'); return; }
    setSaving(true); setError('');
    try {
      const res = await api.post('/attendance/sessions/', form);
      onSuccess(res.data);
    } catch (e) {
      setError(JSON.stringify(e.response?.data) || 'Failed to create session.');
    }
    setSaving(false);
  };

  return (
    <div style={{ maxWidth: 560 }}>
      <div style={card}>
        <h3 style={cardTitle}>Create New Session</h3>
        {error && <div role="alert" style={errBox}>{error}</div>}
        {optionsError && <div role="alert" style={errBox}>{optionsError}</div>}
        <div style={fg}><label style={lbl}>Class and module *</label>
          <select style={sel} value={form.schedule} onChange={e => setForm(f => ({ ...f, schedule: e.target.value, unit: '' }))}>
            <option value="">— Select class and module —</option>
            {schedules.map(schedule => <option key={schedule.id} value={schedule.id}>{schedule.class_code} — {schedule.module_name}</option>)}
          </select>
          {!optionsLoading && !optionsError && schedules.length === 0 && <span>No class schedules are available. An HOD must assign a module and units to a class first.</span>}
        </div>
        <div style={fg}><label style={lbl}>Unit *</label>
          <select style={sel} value={form.unit} onChange={e => set('unit', e.target.value)}>
            <option value="">— Select unit —</option>
            {(selectedSchedule?.units || []).map(u => <option key={u.id} value={u.id}>{u.code} — {u.name}</option>)}
          </select>
        </div>
        <div style={fg}><label style={lbl}>Session Type</label>
          <select style={sel} value={form.session_type} onChange={e => set('session_type', e.target.value)}>
            {[['THEORY','Theory Class'],['PRACTICAL','Practical / Workshop'],['FIELD','Field Trip'],['ONLINE','Online'],['EXAM','Examination']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <div style={fg}><label style={lbl}>Date</label><input style={inp} type="date" value={form.date} onChange={e => set('date', e.target.value)} /></div>
          <div style={fg}><label style={lbl}>Start</label><input style={inp} type="time" value={form.start_time} onChange={e => set('start_time', e.target.value)} /></div>
          <div style={fg}><label style={lbl}>End</label><input style={inp} type="time" value={form.end_time} onChange={e => set('end_time', e.target.value)} /></div>
        </div>
        <div style={fg}><label style={lbl}>Venue</label><input style={inp} value={form.venue} onChange={e => set('venue', e.target.value)} placeholder="e.g. EEE Lab 1" /></div>
        <div style={fg}><label style={lbl}>Topic / Title</label><input style={inp} value={form.topic} onChange={e => set('topic', e.target.value)} placeholder="e.g. Ladder Logic Programming" /></div>
        <button onClick={submit} disabled={saving} style={{ width: '100%', padding: '13px', marginTop: 8, background: 'linear-gradient(135deg, #3b82f6, #2563eb)', border: 'none', borderRadius: 8, color: '#fff', fontFamily: "system-ui, sans-serif", fontWeight: 700, cursor: 'pointer', opacity: saving ? 0.7 : 1 }}>
          {saving ? 'Creating...' : '+ Create Session'}
        </button>
      </div>
    </div>
  );
}

// ── Shared styles ─────────────────────────────────────────────
const tabs       = { display: 'flex', borderBottom: '1px solid #111e30', marginBottom: 24 };
const tabBtn     = { padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "system-ui, sans-serif", fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 8 };
const badge      = { background: 'rgba(248,113,113,0.2)', color: '#f87171', borderRadius: 10, padding: '1px 7px', fontSize: '0.65rem', fontWeight: 700 };
const card       = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 };
const cardTitle  = { margin: '0 0 16px', fontSize: '0.88rem', fontWeight: 700, color: '#fff', fontFamily: "system-ui, sans-serif" };
const th         = { fontSize: '0.62rem', letterSpacing: '0.1em', color: '#2d4a6e', textTransform: 'uppercase', textAlign: 'left', padding: '10px 12px 10px 0' };
const td         = { padding: '11px 12px 11px 0', verticalAlign: 'middle' };
const fg         = { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 };
const lbl        = { fontSize: '0.62rem', letterSpacing: '0.12em', color: '#4a6080', textTransform: 'uppercase', fontWeight: 600 };
const inp        = { background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d40', borderRadius: 8, padding: '11px 14px', color: '#fff', fontSize: '0.88rem', fontFamily: "system-ui, sans-serif", width: '100%', boxSizing: 'border-box' };
const sel        = { ...inp, cursor: 'pointer' };
const backBtn    = { padding: '8px 16px', background: 'none', border: '1px solid #1e2d40', borderRadius: 8, color: '#4a6080', cursor: 'pointer', fontSize: '0.78rem', fontFamily: "system-ui, sans-serif" };
const emptyState = { textAlign: 'center', padding: '60px 20px', color: '#4a6080', fontSize: '0.82rem' };
const centered   = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: '#4a6080' };
const errBox     = { padding: '10px 14px', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: 8, color: '#f87171', fontSize: '0.78rem', marginBottom: 14 };