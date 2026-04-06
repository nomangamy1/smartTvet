import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
  card: { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 },
  title: { margin: '0 0 4px', fontSize: '0.88rem', fontWeight: 700, color: '#fff', fontFamily: "'Syne',sans-serif" },
  kpi: (c) => ({ fontSize: '2rem', fontWeight: 800, color: c, fontFamily: "'Syne',sans-serif", lineHeight: 1 }),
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
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/trainer' },
    { icon: '🎓', label: 'Competencies', path: '/dashboard/trainer/competencies' },
    { icon: '📅', label: 'Attendance', path: '/dashboard/trainer/attendance' },
    { icon: '🔧', label: 'Workshop', path: '/dashboard/trainer/workshop' },
    { icon: '📝', label: 'Assessment', path: '/dashboard/trainer/assessment' },
    { icon: '💼', label: 'Jobs', path: '/dashboard/trainer/jobs' },
    { icon: '📚', label: 'Knowledge', path: '/dashboard/trainer/knowledge' },
    { icon: '📁', label: 'Resources', path: '/dashboard/trainer/resources' },
  ];

  const FEATURES = [
    { label: 'Track Competencies', path: '/dashboard/trainer/competencies', icon: '🎓', color: '#a78bfa', desc: 'Monitor student progress & skill gaps' },
    { label: 'Mark Attendance', path: '/dashboard/trainer/attendance', icon: '📅', color: '#f59e0b', desc: 'Record sessions & track dropout risk' },
    { label: 'Workshop Sessions', path: '/dashboard/trainer/workshop', icon: '🔧', color: '#f472b6', desc: 'Schedule equipment & practical training' },
    { label: 'Enter Results', path: '/dashboard/trainer/assessment', icon: '📝', color: '#00d4aa', desc: 'Record assessments & issue certificates' },
    { label: 'Job Matching', path: '/dashboard/trainer/jobs', icon: '💼', color: '#3b82f6', desc: 'Review applications & post opportunities' },
    { label: 'Knowledge Hub', path: '/dashboard/trainer/knowledge', icon: '📚', color: '#f59e0b', desc: 'Share resources & moderate contributions' },
    { label: 'Resource Library', path: '/dashboard/trainer/resources', icon: '📁', color: '#a78bfa', desc: 'Upload materials & manage access' },
  ];

  const loadStats = () => {
    // Load trainer-specific stats
    api.get('/competency/summary/me/').then(r => setStats(r.data)).catch(() => { });
  };

  useEffect(() => { loadStats(); }, []);

  const tabs = [
    { id: 'overview', label: '🏠 Overview' },
    { id: 'schedule', label: '📅 My Schedule' },
  ];

  return (
    <DashboardLayout navItems={navItems} title={`Welcome, ${user?.first_name || 'Trainer'} 👋`} subtitle="Training Dashboard — Competency Tracking & Student Progress">
      <div style={{ display: 'flex', borderBottom: '1px solid #111e30', marginBottom: 24, overflowX: 'auto' }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ padding: '10px 20px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.82rem', whiteSpace: 'nowrap', borderBottom: tab === t.id ? '2px solid #3b82f6' : '2px solid transparent', color: tab === t.id ? '#fff' : '#4a6080' }}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(140px,1fr))', gap: 12, marginBottom: 24 }}>
            {[['Students', stats?.total_students || '...', '#3b82f6'], ['Competencies', stats?.total_competencies || '...', '#a78bfa'], ['Assessments', stats?.pending_assessments || '...', '#f59e0b'], ['Sessions', stats?.upcoming_sessions || '...', '#00d4aa']].map(([k, v, c]) => (
              <div key={k} style={S.card}>
                <div style={S.kpi(c)}>{v}</div>
                <div style={{ fontSize: '0.6rem', color: '#4a6080', marginTop: 6 }}>{k}</div>
              </div>
            ))}
          </div>

          <div style={{ ...S.card, marginBottom: 20, background: 'rgba(59,130,246,0.05)', border: '1px solid rgba(59,130,246,0.2)' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#3b82f6', marginBottom: 10 }}>🎯 YOUR RESPONSIBILITIES</div>
            {['📊 Track student competency progress and identify skill gaps', '📅 Mark attendance and monitor dropout risk patterns', '🔧 Schedule workshop sessions and manage equipment', '📝 Enter assessment results and issue certificates', '💼 Review job applications and post opportunities', '📚 Moderate knowledge hub contributions', '📁 Upload and organize learning resources'].map((item, i) => (
              <div key={i} style={{ fontSize: '0.75rem', color: '#94a3b8', padding: '6px 0', borderBottom: '1px solid #0a1220' }}>{item}</div>
            ))}
          </div>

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
          <div style={S.empty}>
            Schedule integration coming soon. For now, use the Workshop module to manage your sessions.
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}