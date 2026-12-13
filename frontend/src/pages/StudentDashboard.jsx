/**
 * StudentDashboard.jsx — SmartTVET (Module 7 update)
 * ====================================================
 * The student's home screen.
 * Loads a summary from all modules and feeds it to AIAdvisor
 * which generates a personalised daily briefing.
 *
 * The AI here acts as a general coach — it sees everything
 * (attendance risk, balance, results progress) and gives
 * the most important message for today.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import AIAdvisor from '../components/AIAdvisor';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const S = {
  card: { background: '#fff', border: '1px solid #d5e2ef', borderRadius: 12, padding: 18 },
  kpi: (c) => ({ fontSize: '1.6rem', fontWeight: 800, color: c, fontFamily: "system-ui, sans-serif", lineHeight: 1 }),
  label: { fontSize: '0.7rem', color: '#365a79', marginTop: 5 },
  tag: (c) => ({ padding: '2px 9px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 700, background: `${c}20`, color: c }),
  nav: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: 12, marginTop: 20 },
  navCard: (c) => ({ background: '#fff', border: `1px solid ${c}55`, borderRadius: 12, padding: '16px', cursor: 'pointer', textAlign: 'center', transition: 'border-color 0.2s' }),
};

const STATUS_COLOR = { ACTIVE: '#087a5b', PENDING: '#92600a', SUSPENDED: '#b91c1c' };
const RISK_COLOR = { LOW: '#087a5b', MEDIUM: '#92600a', HIGH: '#b91c1c', CRITICAL: '#b91c1c' };
const MODULES = [
  { label: 'My Learning', path: '/dashboard/learning', icon: '📘', color: '#174f83' },
  { label: 'My Results', path: '/dashboard/student/assessment', icon: '🎓', color: '#174f83' },
  { label: 'Attendance', path: '/dashboard/student/attendance', icon: '📅', color: '#174f83' },
  { label: 'Fee Account', path: '/dashboard/student/finance', icon: '💰', color: '#174f83' },
  { label: 'Timetable', path: '/dashboard/timetable', icon: '📅', color: '#174f83' },
];

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [riskProfile, setRiskProfile] = useState(null);
  const [completion, setCompletion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiData, setAiData] = useState(null);

  const navItems = [
    { icon: '⬡', label: 'Home', path: '/dashboard/student' },
    { icon: '📘', label: 'My Learning', path: '/dashboard/learning' },
    { icon: '📍', label: 'Campus Events', path: '/dashboard/events' },
    { icon: '🎓', label: 'Results', path: '/dashboard/student/assessment' },
    { icon: '📅', label: 'Attendance', path: '/dashboard/student/attendance' },
    { icon: '💰', label: 'Finance', path: '/dashboard/student/finance' },
    { icon: '📅', label: 'Timetable', path: '/dashboard/timetable' },
    { icon: '📚', label: 'Competency', path: '/dashboard/student/competencies' },
    { icon: '💼', label: 'Jobs', path: '/dashboard/student/jobs' },
    { icon: '📖', label: 'Knowledge', path: '/dashboard/student/knowledge' },
    { icon: '📁', label: 'Resources', path: '/dashboard/student/resources' },
    { icon: '🏢', label: 'Attachment', path: '/dashboard/student/attachment' },
    { icon: '👥', label: 'Alumni', path: '/dashboard/student/alumni' }
  ];

  useEffect(() => {
    Promise.allSettled([
      api.get('/students/me/'),
      api.get('/finance/my-ledger/'),
      api.get('/attendance/my-risk/'),
      api.get('/assessment/my-completion/'),
    ]).then(([prof, led, risk, comp]) => {
      const p = prof.status === 'fulfilled' ? prof.value.data : null;
      const l = led.status === 'fulfilled' ? led.value.data : null;
      const r = risk.status === 'fulfilled' ? risk.value.data : null;
      const c = comp.status === 'fulfilled' ? comp.value.data : null;

      setProfile(p);
      setLedger(l);
      setRiskProfile(r);
      setCompletion(c);

      // Build combined context for the AI daily briefing
      setAiData({
        student_name: p?.full_name || user?.first_name,
        programme: p?.programme_name,
        intake: p?.intake_label,
        admission_number: p?.admission_number,
        // Attendance
        attendance_rate: r?.attendance_rate,
        risk_level: r?.risk_level,
        risk_score: r?.risk_score,
        absences_this_term: r?.absences_this_term,
        // Finance
        fee_balance: l?.balance,
        fee_status: l?.status,
        total_paid: l?.total_paid,
        // Results
        completion_pct: c?.completion_percentage,
        units_passed: c?.units_passed,
        units_failed: c?.units_failed,
        units_pending: c?.units_pending,
        total_core_units: c?.total_core_units,
        completion_status: c?.status,
      });
    }).finally(() => setLoading(false));
  }, []);

  const firstName = user?.first_name || 'Student';
  const riskLevel = riskProfile?.risk_level;
  const balance = ledger?.balance == null ? null : Number(ledger.balance);

  return (
    <DashboardLayout navItems={navItems} title={`Hello, ${firstName} 👋`} subtitle={profile?.programme_name || ''} lightContent>
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#fff' }}>Loading your dashboard...</div>
      ) : (
        <>
          {/* ── AI Daily Briefing — always at the top ──── */}
          <div style={{ marginBottom: 20 }}>
            <AIAdvisor
              context='results'
              data={aiData}
              studentName={firstName}
              role='student'
            />
          </div>

          {/* ── KPI row ───────────────────────────────── */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(150px,1fr))', gap: 12, marginBottom: 20 }}>
            {/* Attendance */}
            <div style={{ ...S.card, borderTop: `2px solid ${RISK_COLOR[riskLevel] || '#4a6080'}` }}>
              <div style={S.kpi(RISK_COLOR[riskLevel] || '#4a6080')}>
                {riskProfile?.attendance_rate != null ? `${riskProfile.attendance_rate}%` : '—'}
              </div>
              <div style={S.label}>Attendance Rate</div>
              {riskLevel && <span style={{ ...S.tag(RISK_COLOR[riskLevel]), marginTop: 8, display: 'inline-block' }}>{riskLevel} RISK</span>}
            </div>

            {/* Fee balance */}
            <div style={{ ...S.card, borderTop: `2px solid ${balance == null ? '#4a6080' : balance > 0 ? '#92600a' : '#087a5b'}` }}>
              <div style={S.kpi(balance == null ? '#4a6080' : balance > 0 ? '#92600a' : '#087a5b')}>
                {balance == null ? '—' : `KES ${balance.toLocaleString()}`}
              </div>
              <div style={S.label}>Fee snapshot balance</div>
              {balance != null && <span style={{ ...S.tag('#365a79'), marginTop: 8, display: 'inline-block' }}>As of {ledger.as_of}</span>}
            </div>

            {/* Results progress */}
            <div style={{ ...S.card, borderTop: `2px solid #174f83` }}>
              <div style={S.kpi('#174f83')}>
                {completion ? `${completion.completion_percentage}%` : '—'}
              </div>
              <div style={S.label}>Programme Progress</div>
              {completion && (
                <div style={{ fontSize: '0.7rem', color: '#365a79', marginTop: 6 }}>
                  {completion.units_passed}/{completion.total_core_units} units passed
                </div>
              )}
            </div>

            {/* Student status */}
            <div style={{ ...S.card, borderTop: `2px solid ${STATUS_COLOR[profile?.status] || '#4a6080'}` }}>
              <div style={{ fontSize: '0.7rem', color: '#365a79', marginBottom: 4 }}>Admission No.</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#17324d', fontFamily: "system-ui, sans-serif" }}>
                {profile?.admission_number || 'Pending'}
              </div>
              {profile?.status && (
                <span style={{ ...S.tag(STATUS_COLOR[profile.status] || '#4a6080'), marginTop: 8, display: 'inline-block' }}>
                  {profile.status}
                </span>
              )}
            </div>
          </div>

          {/* ── Progress bar ─────────────────────────── */}
          {completion && (
            <div style={{ ...S.card, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: '0.72rem', color: '#365a79', fontWeight: 600 }}>CDACC Programme Completion</span>
                <span style={{ fontSize: '0.72rem', color: '#174f83', fontWeight: 700 }}>{completion.completion_percentage}%</span>
              </div>
              <div style={{ height: 8, background: '#d5e2ef', borderRadius: 4 }}>
                <div style={{
                  height: '100%',
                  width: `${completion.completion_percentage}%`,
                  background: completion.status === 'COMPLETE' ? '#087a5b' : '#174f83',
                  borderRadius: 4,
                  transition: 'width 0.8s ease',
                }} />
              </div>
              <div style={{ display: 'flex', gap: 16, marginTop: 10, fontSize: '0.7rem', color: '#365a79' }}>
                <span style={{ color: '#087a5b' }}>✓ {completion.units_passed} passed</span>
                {completion.units_failed > 0 && <span style={{ color: '#b91c1c' }}>✗ {completion.units_failed} failed</span>}
                <span>{completion.units_pending} pending</span>
              </div>
            </div>
          )}

          {/* ── Module navigation cards ───────────────── */}
          <div style={S.nav}>
            {MODULES.map(m => (
              <div key={m.path} onClick={() => navigate(m.path)} style={S.navCard(m.color)}>
                <div style={{ fontSize: '1.5rem', marginBottom: 8 }}>{m.icon}</div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#17324d' }}>{m.label}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </DashboardLayout>
  );
}