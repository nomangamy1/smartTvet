import { useState, useEffect } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const trainerNavItems = [
  { icon: '⬡', label: 'Overview',   path: '/dashboard/trainer' },
  { icon: '✅', label: 'Attendance',   path: '/dashboard/trainer/attendance'},
  { icon: '🏆', label: 'Competencies', path: '/dashboard/trainer/competencies'},
  { icon: '📝', label: 'Assessments',  path: '/dashboard/trainer/assessment'},
];

const VIEWS = { LIST: 'list', SUBMIT: 'submit', DETAIL: 'detail', GAPS: 'gaps' };

async function getAllPages(path) {
  let page = 1;
  const visited = new Set();
  const items = [];
  while (page) {
    if (visited.has(page)) throw new Error('Invalid pagination response.');
    visited.add(page);
    const response = await api.get(path, { params: { page } });
    const data = response.data;
    if (Array.isArray(data)) return [...items, ...data];
    if (!data || !Array.isArray(data.results)) throw new Error('Invalid competency response.');
    items.push(...data.results);
    if (!data.next) break;
    const nextPage = new URL(data.next, window.location.origin).searchParams.get('page');
    if (!nextPage || !/^[1-9]\d*$/.test(nextPage)) throw new Error('Invalid pagination response.');
    page = Number(nextPage);
  }
  return items;
}

export default function CompetencyTracker() {
  const { user } = useAuth();
  const [view, setView]               = useState(VIEWS.LIST);
  const [assessments, setAssessments] = useState([]);
  const [units, setUnits]             = useState([]);
  const [gaps, setGaps]               = useState([]);
  const [selected, setSelected]       = useState(null);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const isStudent = user?.role === 'STUDENT';
  const isTrainer = user?.role === 'TRAINER';
  const navItems = user?.role === 'HOD' ? [
    { icon: '⬡', label: 'HOD Dashboard', path: '/dashboard/hod' },
    { icon: '📋', label: 'Student Results', path: '/dashboard/hod/results' },
    { icon: '📚', label: 'Teaching Tools', path: '/dashboard/trainer' },
  ] : isStudent ? [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/student' },
    { icon: '🏆', label: 'Competencies', path: '/dashboard/student/competencies' },
  ] : trainerNavItems;

  useEffect(() => {
    Promise.all([
      getAllPages('/competency/assessments/'),
      getAllPages('/competency/units/'),
      isTrainer ? Promise.resolve([]) : getAllPages('/competency/skill-gaps/'),
    ]).then(([a, u, g]) => {
      setAssessments(a);
      setUnits(u);
      setGaps(g);
    }).catch(() => setError('Could not load competency data. Please try again.'))
      .finally(() => setLoading(false));
  }, [isTrainer]);

  const refresh = async () => {
    try {
      const [a, g] = await Promise.all([getAllPages('/competency/assessments/'), isTrainer ? Promise.resolve([]) : getAllPages('/competency/skill-gaps/')]);
      setAssessments(a); setGaps(g); setError('');
    } catch {
      setError('Could not refresh competency data. Please try again.');
    }
  };
  const resolveGap = async id => {
    try {
      await api.post(`/competency/skill-gaps/${id}/resolve/`);
      await refresh();
    } catch {
      setError('Could not resolve the skill gap. Please try again.');
    }
  };

  return (
    <DashboardLayout
      navItems={navItems}
      title="CBET Competency Tracker"
      subtitle="Assess, score and track student competencies"
    >
      {/* Tab bar */}
      <div style={tabs}>
        {[
          { id: VIEWS.LIST,   label: '📋 Assessments',    count: assessments.length },
          ...(!isStudent ? [{ id: VIEWS.SUBMIT, label: '➕ New Assessment', count: null }] : []),
          ...(!isTrainer ? [{ id: VIEWS.GAPS, label: '🧠 AI Skill Gaps', count: gaps.filter(g => !g.is_resolved).length }] : []),
        ].map(t => (
          <button key={t.id} onClick={() => setView(t.id)}
            style={{ ...tabBtn, borderBottom: view === t.id ? '2px solid #3b82f6' : '2px solid transparent', color: view === t.id ? '#fff' : '#4a6080' }}>
            {t.label}
            {t.count != null && <span style={countBadge}>{t.count}</span>}
          </button>
        ))}
      </div>

      {isTrainer && <p>Skill-gap reports are temporarily unavailable while class and unit access is being secured.</p>}
      {error && <div role="alert" style={errBox}>{error}</div>}
      {loading ? (
        <div style={centered}>Loading competency data...</div>
      ) : error && assessments.length === 0 && units.length === 0 && gaps.length === 0 ? null : (
        <>
          {view === VIEWS.LIST   && <AssessmentList assessments={assessments} units={units} onSelect={a => { setSelected(a); setView(VIEWS.DETAIL); }} />}
          {view === VIEWS.SUBMIT && <SubmitAssessment units={units} onSuccess={() => { refresh(); setView(VIEWS.LIST); }} />}
          {view === VIEWS.DETAIL && selected && <AssessmentDetail id={selected.id} onBack={() => setView(VIEWS.LIST)} />}
          {view === VIEWS.GAPS   && <SkillGaps gaps={gaps} onResolve={isStudent ? null : resolveGap} />}
        </>
      )}
    </DashboardLayout>
  );
}

// ── Assessment List ───────────────────────────────────────────

function AssessmentList({ assessments, onSelect }) {
  const [filter, setFilter] = useState('ALL');

  const filtered = filter === 'ALL' ? assessments
    : assessments.filter(a => filter === 'COMPETENT' ? a.is_competent : !a.is_competent && a.is_competent !== null);

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {['ALL','COMPETENT','NOT YET'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ ...filterBtn, background: filter === f ? 'rgba(59,130,246,0.2)' : 'none', color: filter === f ? '#3b82f6' : '#4a6080', border: `1px solid ${filter === f ? '#3b82f6' : '#1e2d40'}` }}>
            {f}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#4a6080', alignSelf: 'center' }}>
          {filtered.length} records
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ ...emptyState }}>No assessments yet. Click "New Assessment" to begin.</div>
      ) : (
        <div style={tableWrap}>
          <table style={table}>
            <thead>
              <tr>
                {['Student', 'Unit', 'Date', 'Attempt', 'Score', 'Result', 'Status', ''].map(h => (
                  <th key={h} style={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(a => (
                <tr key={a.id} style={tr}>
                  <td style={td}>
                    <div style={{ color: '#fff', fontWeight: 500, fontSize: '0.82rem' }}>{a.student_name}</div>
                    <div style={{ color: '#2d4a6e', fontSize: '0.65rem' }}>{a.admission_number}</div>
                  </td>
                  <td style={td}>
                    <span style={{ color: '#3b82f6', fontSize: '0.72rem' }}>{a.unit_code}</span>
                    <div style={{ color: '#4a6080', fontSize: '0.72rem' }}>{a.unit_name}</div>
                  </td>
                  <td style={{ ...td, fontSize: '0.75rem', color: '#4a6080' }}>
                    {new Date(a.assessment_date).toLocaleDateString('en-KE')}
                  </td>
                  <td style={{ ...td, fontSize: '0.75rem', color: '#4a6080', textAlign: 'center' }}>{a.attempt_number}</td>
                  <td style={td}>
                    {a.total_score != null ? (
                      <span style={{ color: a.total_score >= 70 ? '#00d4aa' : '#f87171', fontWeight: 700, fontFamily: "system-ui, sans-serif" }}>
                        {parseFloat(a.total_score).toFixed(1)}%
                      </span>
                    ) : <span style={{ color: '#2d4a6e' }}>—</span>}
                  </td>
                  <td style={td}>
                    {a.is_competent === null ? (
                      <span style={resultBadge('#4a6080', 'rgba(74,96,128,0.1)')}>Pending</span>
                    ) : a.is_competent ? (
                      <span style={resultBadge('#00d4aa', 'rgba(0,212,170,0.1)')}>✓ Competent</span>
                    ) : (
                      <span style={resultBadge('#f87171', 'rgba(248,113,113,0.1)')}>✗ Not Yet</span>
                    )}
                  </td>
                  <td style={td}>
                    <span style={{
                      padding: '2px 8px', borderRadius: 4, fontSize: '0.62rem', fontWeight: 600,
                      background: a.status === 'APPROVED' ? 'rgba(0,212,170,0.1)' : a.status === 'SUBMITTED' ? 'rgba(245,158,11,0.1)' : 'rgba(74,96,128,0.1)',
                      color: a.status === 'APPROVED' ? '#00d4aa' : a.status === 'SUBMITTED' ? '#f59e0b' : '#4a6080',
                    }}>{a.status}</span>
                  </td>
                  <td style={td}>
                    <button onClick={() => onSelect(a)} style={viewBtn}>View →</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Submit Assessment ─────────────────────────────────────────

function SubmitAssessment({ units, onSuccess }) {
  const { user } = useAuth();
  const [students, setStudents] = useState([]);
  const [studentsError, setStudentsError] = useState('');
  const [form, setForm]         = useState({ student_id: '', competency_unit_id: '', attempt_number: 1, assessment_date: new Date().toISOString().split('T')[0], venue: '', trainer_remarks: '' });
  const [selectedUnit, setSelUnit] = useState(null);
  const [scores, setScores]     = useState({});
  const [submitting, setSub]    = useState(false);
  const [error, setError]       = useState('');
  const [result, setResult]     = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    if (user?.role === 'HOD' || user?.role === 'TRAINER') {
      getAllPages(user.role === 'HOD' ? '/competency/department/students/' : '/competency/my-students/')
        .then(setStudents)
        .catch(() => setStudentsError('Could not load available students.'));
    }
  }, [user?.role]);

  const pickUnit = (id) => {
    set('competency_unit_id', id);
    const u = units.find(u => u.id === parseInt(id));
    setSelUnit(u || null);
    setScores({});
  };

  const setScore = (criteriaId, val) => setScores(s => ({ ...s, [criteriaId]: { ...s[criteriaId], score: val } }));
  const setComment = (criteriaId, val) => setScores(s => ({ ...s, [criteriaId]: { ...s[criteriaId], comment: val } }));

  const submit = async () => {
    if (!form.student_id || !form.competency_unit_id) {
      setError('Student ID and unit are required.'); return;
    }
    if (!selectedUnit?.criteria.length || selectedUnit.criteria.some(c => scores[c.id]?.score === undefined || scores[c.id]?.score === '')) {
      setError('Please score all rubric criteria.'); return;
    }
    setSub(true); setError('');
    try {
      const payload = {
        ...form,
        student_id: parseInt(form.student_id),
        competency_unit_id: parseInt(form.competency_unit_id),
        scores: Object.entries(scores).map(([id, v]) => ({
          criteria_id: parseInt(id),
          score: parseFloat(v.score),
          assessor_comment: v.comment || '',
        })),
      };
      const res = await api.post('/competency/assessments/submit/', payload);
      setResult(res.data);
    } catch (e) {
      setError(e.response?.data?.detail || JSON.stringify(e.response?.data) || 'Submission failed.');
    }
    setSub(false);
  };

  if (result) return (
    <div style={{ maxWidth: 500, margin: '40px auto', textAlign: 'center' }}>
      <div style={{ fontSize: '3rem', marginBottom: 16 }}>{result.is_competent ? '🏆' : '📋'}</div>
      <div style={{ fontSize: '0.65rem', letterSpacing: '0.15em', color: result.is_competent ? '#00d4aa' : '#f87171', marginBottom: 8 }}>ASSESSMENT RESULT</div>
      <h2 style={{ color: '#fff', fontFamily: "system-ui, sans-serif", marginBottom: 4 }}>{result.result}</h2>
      <div style={{ fontSize: '2rem', fontWeight: 800, color: result.is_competent ? '#00d4aa' : '#f87171', fontFamily: "system-ui, sans-serif", marginBottom: 24 }}>
        {parseFloat(result.total_score).toFixed(1)}%
      </div>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
        <button onClick={() => { setResult(null); setForm({ student_id: '', competency_unit_id: '', attempt_number: 1, assessment_date: new Date().toISOString().split('T')[0], venue: '', trainer_remarks: '' }); setScores({}); setSelUnit(null); }}
          style={submitBtnStyle}>+ New Assessment</button>
        <button onClick={onSuccess} style={{ ...submitBtnStyle, background: 'none', border: '1px solid #1e2d40', color: '#4a6080' }}>← Back to List</button>
      </div>
    </div>
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 24 }}>
      {/* Left — assessment details */}
      <div style={card}>
        <h3 style={cardTitle}>Assessment Details</h3>
        {error && <div style={errBox}>{error}</div>}
        {studentsError && <div role="alert" style={errBox}>{studentsError}</div>}

        <div style={fieldGroup}>
          <label style={lbl}>Student *</label>
          {user?.role === 'HOD' || user?.role === 'TRAINER' ? (
            <select style={sel} value={form.student_id} onChange={e => set('student_id', e.target.value)}>
              <option value="">— Select student —</option>
              {students.map(student => <option key={student.id} value={student.id}>{student.name} — {student.admission_number}</option>)}
            </select>
          ) : (
            <>
              <input style={inp} type="number" value={form.student_id} onChange={e => set('student_id', e.target.value)} placeholder="Enter student profile ID" />
              <span style={{ fontSize: '0.65rem', color: '#2d4a6e' }}>From student registration record</span>
            </>
          )}
        </div>

        <div style={fieldGroup}>
          <label style={lbl}>Competency Unit *</label>
          <select style={sel} value={form.competency_unit_id} onChange={e => pickUnit(e.target.value)}>
            <option value="">— Select unit —</option>
            {units.map(u => <option key={u.id} value={u.id}>{u.unit_code} — {u.unit_name}</option>)}
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={fieldGroup}>
            <label style={lbl}>Assessment Date</label>
            <input style={inp} type="date" value={form.assessment_date} onChange={e => set('assessment_date', e.target.value)} />
          </div>
          <div style={fieldGroup}>
            <label style={lbl}>Attempt #</label>
            <select style={sel} value={form.attempt_number} onChange={e => set('attempt_number', parseInt(e.target.value))}>
              <option value={1}>1st Attempt</option>
              <option value={2}>2nd Attempt</option>
              <option value={3}>3rd Attempt</option>
            </select>
          </div>
        </div>

        <div style={fieldGroup}>
          <label style={lbl}>Venue / Workshop</label>
          <input style={inp} value={form.venue} onChange={e => set('venue', e.target.value)} placeholder="e.g. EEE Lab 2" />
        </div>

        <div style={fieldGroup}>
          <label style={lbl}>Trainer Remarks</label>
          <textarea style={{ ...inp, minHeight: 80, resize: 'vertical' }} value={form.trainer_remarks} onChange={e => set('trainer_remarks', e.target.value)} placeholder="Overall observation notes..." />
        </div>
      </div>

      {/* Right — rubric scoring */}
      <div style={card}>
        <h3 style={cardTitle}>Rubric Scoring</h3>
        {!selectedUnit ? (
          <div style={emptyState}>Select a competency unit on the left to load the rubric.</div>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16, padding: '10px 14px', background: 'rgba(59,130,246,0.06)', borderRadius: 8, border: '1px solid rgba(59,130,246,0.15)' }}>
              <div style={{ fontSize: '0.78rem', color: '#3b82f6' }}>{selectedUnit.unit_name}</div>
              <div style={{ fontSize: '0.72rem', color: '#4a6080' }}>Passing: {selectedUnit.passing_score}%</div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 420, overflowY: 'auto', paddingRight: 4 }}>
              {selectedUnit.criteria.map(c => {
                const s = scores[c.id];
                const pct = s?.score ? Math.min(100, (parseFloat(s.score) / c.max_score) * 100) : 0;
                return (
                  <div key={c.id} style={{ padding: 14, background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid #111e30' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div>
                        <div style={{ fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 500 }}>{c.name}</div>
                        <div style={{ fontSize: '0.65rem', color: '#4a6080', marginTop: 2 }}>{c.category_display} · Weight: {c.weight}x</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <input
                          type="number" min="0" max={c.max_score}
                          value={s?.score || ''}
                          onChange={e => setScore(c.id, e.target.value)}
                          style={{ ...inp, width: 70, textAlign: 'center', padding: '6px 8px', color: pct >= 70 ? '#00d4aa' : pct >= 50 ? '#f59e0b' : '#f87171' }}
                          placeholder={`/ ${c.max_score}`}
                        />
                      </div>
                    </div>
                    {s?.score && (
                      <div style={{ height: 3, background: '#111e30', borderRadius: 2, marginBottom: 8 }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: pct >= 70 ? '#00d4aa' : pct >= 50 ? '#f59e0b' : '#f87171', borderRadius: 2, transition: 'width 0.3s' }} />
                      </div>
                    )}
                    <input style={{ ...inp, fontSize: '0.72rem', padding: '6px 10px' }} value={s?.comment || ''} onChange={e => setComment(c.id, e.target.value)} placeholder="Comment (optional)" />
                  </div>
                );
              })}
            </div>

            <button onClick={submit} disabled={submitting} style={{ ...submitBtnStyle, marginTop: 16, opacity: submitting ? 0.7 : 1 }}>
              {submitting ? 'Submitting...' : '→ Submit Assessment'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Assessment Detail ─────────────────────────────────────────

function AssessmentDetail({ id, onBack }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/competency/assessments/${id}/`).then(r => setData(r.data))
      .catch(() => setError('Could not load this assessment.'));
  }, [id]);

  if (error) return <div><button onClick={onBack}>← Back to list</button><div role="alert" style={errBox}>{error}</div></div>;
  if (!data) return <div style={centered}>Loading...</div>;

  return (
    <div>
      <button onClick={onBack} style={{ ...filterBtn, marginBottom: 20, border: '1px solid #1e2d40', color: '#4a6080' }}>← Back to list</button>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 20 }}>
        <div style={card}>
          <h3 style={cardTitle}>Assessment Summary</h3>
          {[
            ['Student',    data.student_name],
            ['Adm No.',    data.admission_number],
            ['Unit',       `${data.unit_code} — ${data.unit_name}`],
            ['Trainer',    data.trainer_name],
            ['Date',       new Date(data.assessment_date).toLocaleDateString('en-KE')],
            ['Attempt',    data.attempt_number],
            ['Venue',      data.venue || '—'],
            ['Status',     data.status_display],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #0a1020', fontSize: '0.8rem' }}>
              <span style={{ color: '#4a6080' }}>{k}</span>
              <span style={{ color: '#cbd5e1' }}>{v}</span>
            </div>
          ))}
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', fontWeight: 800, color: data.is_competent ? '#00d4aa' : '#f87171', fontFamily: "system-ui, sans-serif" }}>
              {data.total_score != null ? `${parseFloat(data.total_score).toFixed(1)}%` : '—'}
            </div>
            <div style={{ fontSize: '0.8rem', color: data.is_competent ? '#00d4aa' : '#f87171', fontWeight: 600, marginTop: 4 }}>
              {data.is_competent === null ? 'Pending' : data.is_competent ? '✓ COMPETENT' : '✗ NOT YET COMPETENT'}
            </div>
          </div>
        </div>

        <div style={card}>
          <h3 style={cardTitle}>Rubric Breakdown</h3>
          {data.rubric_scores.map(s => (
            <div key={s.id} style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <div>
                  <span style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>{s.criteria_name}</span>
                  <span style={{ fontSize: '0.62rem', color: '#4a6080', marginLeft: 8 }}>{s.criteria_category}</span>
                </div>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: s.percentage >= 70 ? '#00d4aa' : s.percentage >= 50 ? '#f59e0b' : '#f87171' }}>
                  {s.score}/{s.max_score} ({s.percentage}%)
                </span>
              </div>
              <div style={{ height: 4, background: '#111e30', borderRadius: 2 }}>
                <div style={{ height: '100%', width: `${s.percentage}%`, background: s.percentage >= 70 ? '#00d4aa' : s.percentage >= 50 ? '#f59e0b' : '#f87171', borderRadius: 2 }} />
              </div>
              {s.assessor_comment && <div style={{ fontSize: '0.68rem', color: '#2d4a6e', marginTop: 4, fontStyle: 'italic' }}>"{s.assessor_comment}"</div>}
            </div>
          ))}
          {data.trainer_remarks && (
            <div style={{ marginTop: 16, padding: 12, background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid #111e30' }}>
              <div style={{ fontSize: '0.62rem', color: '#4a6080', marginBottom: 4, letterSpacing: '0.1em' }}>TRAINER REMARKS</div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.6 }}>{data.trainer_remarks}</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Skill Gaps ────────────────────────────────────────────────

function SkillGaps({ gaps, onResolve }) {
  const severityColor = { HIGH: '#f87171', MEDIUM: '#f59e0b', LOW: '#3b82f6' };
  const severityBg    = { HIGH: 'rgba(248,113,113,0.1)', MEDIUM: 'rgba(245,158,11,0.1)', LOW: 'rgba(59,130,246,0.1)' };

  if (gaps.length === 0) return (
    <div style={{ ...emptyState, padding: 60 }}>
      <div style={{ fontSize: '3rem', marginBottom: 12 }}>🧠</div>
      <div style={{ color: '#4a6080' }}>No active skill gaps recorded.</div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', gap: 16, marginBottom: 8 }}>
        {['HIGH','MEDIUM','LOW'].map(s => (
          <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: severityColor[s] }} />
            <span style={{ color: '#4a6080' }}>{s}: {gaps.filter(g => g.severity === s).length}</span>
          </div>
        ))}
      </div>

      {gaps.map(g => (
        <div key={g.id} style={{ padding: 18, background: severityBg[g.severity], border: `1px solid ${severityColor[g.severity]}40`, borderRadius: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                <span style={{ padding: '2px 8px', borderRadius: 4, fontSize: '0.62rem', fontWeight: 700, background: severityBg[g.severity], color: severityColor[g.severity], border: `1px solid ${severityColor[g.severity]}60` }}>
                  {g.severity_display}
                </span>
                <span style={{ fontSize: '0.72rem', color: '#4a6080' }}>{g.category}</span>
              </div>
              <div style={{ fontSize: '0.88rem', color: '#fff', fontWeight: 500 }}>{g.student_name}</div>
              <div style={{ fontSize: '0.68rem', color: '#4a6080' }}>{g.admission_number}</div>
            </div>
            {onResolve && <button onClick={() => onResolve(g.id)}
              style={{ padding: '6px 14px', background: 'none', border: '1px solid #1e2d40', borderRadius: 6, color: '#4a6080', fontSize: '0.72rem', cursor: 'pointer' }}>
              Mark Resolved
            </button>}
          </div>
          <div style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.6, marginBottom: 8 }}>{g.description}</div>
          <div style={{ fontSize: '0.72rem', color: severityColor[g.severity], lineHeight: 1.6 }}>
            💡 {g.recommendation}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Shared styles ─────────────────────────────────────────────
const tabs       = { display: 'flex', borderBottom: '1px solid #111e30', marginBottom: 24, gap: 0 };
const tabBtn     = { padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer', fontFamily: "system-ui, sans-serif", fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 8, transition: 'color 0.2s' };
const countBadge = { background: 'rgba(59,130,246,0.2)', color: '#3b82f6', borderRadius: 10, padding: '1px 7px', fontSize: '0.65rem', fontWeight: 700 };
const card       = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 24 };
const cardTitle  = { margin: '0 0 20px', fontSize: '0.92rem', fontWeight: 600, color: '#fff', fontFamily: "system-ui, sans-serif" };
const tableWrap  = { overflowX: 'auto' };
const table      = { width: '100%', borderCollapse: 'collapse' };
const th         = { fontSize: '0.62rem', letterSpacing: '0.1em', color: '#2d4a6e', textTransform: 'uppercase', textAlign: 'left', padding: '0 12px 10px 0', whiteSpace: 'nowrap' };
const tr         = { borderBottom: '1px solid #0a1020' };
const td         = { padding: '12px 12px 12px 0', verticalAlign: 'middle' };
const fieldGroup = { display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 };
const lbl        = { fontSize: '0.62rem', letterSpacing: '0.12em', color: '#4a6080', textTransform: 'uppercase', fontWeight: 600 };
const inp        = { background: 'rgba(255,255,255,0.03)', border: '1px solid #1e2d40', borderRadius: 8, padding: '11px 14px', color: '#fff', fontSize: '0.88rem', fontFamily: "system-ui, sans-serif", width: '100%', boxSizing: 'border-box', transition: 'border-color 0.2s' };
const sel        = { ...inp, cursor: 'pointer' };
const filterBtn  = { padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontSize: '0.75rem', fontFamily: "system-ui, sans-serif", transition: 'all 0.15s' };
const viewBtn    = { padding: '5px 12px', background: 'none', border: '1px solid #1e2d40', borderRadius: 6, color: '#3b82f6', cursor: 'pointer', fontSize: '0.72rem' };
const submitBtnStyle = { width: '100%', padding: '13px', background: 'linear-gradient(135deg, #3b82f6, #2563eb)', border: 'none', borderRadius: 8, color: '#fff', fontFamily: "system-ui, sans-serif", fontWeight: 700, fontSize: '0.88rem', cursor: 'pointer', letterSpacing: '0.05em' };
const emptyState = { textAlign: 'center', padding: 40, color: '#4a6080', fontSize: '0.82rem' };
const centered   = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200, color: '#4a6080', fontSize: '0.82rem' };
const errBox     = { padding: '10px 14px', background: 'rgba(248,113,113,0.1)', border: '1px solid rgba(248,113,113,0.3)', borderRadius: 8, color: '#f87171', fontSize: '0.78rem', marginBottom: 14 };
const resultBadge = (color, bg) => ({ padding: '3px 10px', borderRadius: 4, fontSize: '0.68rem', fontWeight: 700, background: bg, color });