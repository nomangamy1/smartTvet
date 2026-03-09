import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { icon: '⬡', label: 'My Overview', path: '/dashboard/student' },
  { icon: '📚', label: 'My Units', path: '/dashboard/student/units' },
  { icon: '✅', label: 'Attendance', path: '/dashboard/student/attendance' },
  { icon: '🏆', label: 'Skill Passport', path: '/dashboard/student/passport' },
  { icon: '💼', label: 'Job Matches', path: '/dashboard/student/jobs' },
  { icon: '💳', label: 'Fee Status', path: '/dashboard/student/fees' },
];

const myUnits = [
  { name: 'Circuit Analysis', score: 82, status: 'Competent', evidence: 3 },
  { name: 'PLC Programming', score: 61, status: 'In Progress', evidence: 1 },
  { name: 'Fault Diagnosis', score: 75, status: 'Competent', evidence: 2 },
  { name: 'Electrical Installations', score: 0, status: 'Not Started', evidence: 0 },
  { name: 'Industrial Safety', score: 90, status: 'Competent', evidence: 4 },
];

const jobMatches = [
  { title: 'Electrical Technician', company: 'Kenya Power & Lighting', match: 87, location: 'Nairobi' },
  { title: 'Automation Engineer (Trainee)', company: 'Bamburi Cement', match: 74, location: 'Mombasa' },
  { title: 'PLC Technician', company: 'Del Monte Kenya', match: 69, location: 'Thika' },
];

export default function StudentDashboard() {
  const { user } = useAuth();

  const completedUnits = myUnits.filter(u => u.status === 'Competent').length;
  const totalUnits = myUnits.length;
  const overallProgress = Math.round((completedUnits / totalUnits) * 100);

  return (
    <DashboardLayout
      navItems={navItems}
      title={`Welcome, ${user?.first_name || 'Student'}`}
      subtitle="Your CBET Journey — Electrical & Electronic Engineering Level 5"
    >
      {/* Progress hero */}
      <div style={hero}>
        <div style={heroLeft}>
          <div style={heroLabel}>OVERALL COMPETENCY PROGRESS</div>
          <div style={heroValue}>{overallProgress}%</div>
          <div style={heroSub}>{completedUnits} of {totalUnits} units achieved</div>
          <div style={heroBarWrap}>
            <div style={{ ...heroBar, width: `${overallProgress}%` }} />
          </div>
          <div style={{ fontSize: '0.72rem', color: '#4a6080', marginTop: 8 }}>
            Graduation Readiness: <span style={{ color: overallProgress > 70 ? '#00d4aa' : '#f59e0b' }}>
              {overallProgress > 80 ? 'On Track ✓' : overallProgress > 60 ? 'Needs Focus' : 'At Risk'}
            </span>
          </div>
        </div>
        <div style={heroRight}>
          {/* AI Placement */}
          <div style={aiCard}>
            <div style={aiCardTitle}>🧠 AI COURSE PLACEMENT</div>
            <div style={{ color: '#fff', fontSize: '0.82rem', marginBottom: 8 }}>
              <strong>Electrical & Electronic Engineering L5</strong>
            </div>
            <div style={{ color: '#4a6080', fontSize: '0.72rem', lineHeight: 1.6 }}>
              Based on: Math B+, Physics B, Electronics interest
              <br />Confidence: <span style={{ color: '#00d4aa' }}>94%</span>
            </div>
          </div>
          {/* Attendance */}
          <div style={aiCard}>
            <div style={aiCardTitle}>📅 ATTENDANCE</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: '#00d4aa', fontFamily: "'Syne', sans-serif" }}>84%</div>
              <div style={{ fontSize: '0.72rem', color: '#f59e0b', marginBottom: 6 }}>↓ Below 85% threshold</div>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#4a6080' }}>Attend 4 more sessions to clear flag</div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 16, marginTop: 20 }}>
        {/* Units of Competency */}
        <div style={card}>
          <h3 style={cardTitle}>Units of Competency</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {myUnits.map((u) => (
              <div key={u.name} style={unitRow}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <div style={{ fontSize: '0.83rem', color: '#cbd5e1' }}>{u.name}</div>
                  <span style={{
                    padding: '2px 8px', borderRadius: 4, fontSize: '0.62rem', fontWeight: 600,
                    background: u.status === 'Competent' ? 'rgba(0,212,170,0.15)' : u.status === 'In Progress' ? 'rgba(245,158,11,0.15)' : 'rgba(74,96,128,0.1)',
                    color: u.status === 'Competent' ? '#00d4aa' : u.status === 'In Progress' ? '#f59e0b' : '#4a6080',
                  }}>{u.status}</span>
                </div>
                {u.score > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, height: 4, background: '#111e30', borderRadius: 2 }}>
                      <div style={{ height: '100%', width: `${u.score}%`, background: u.score >= 75 ? '#00d4aa' : '#f59e0b', borderRadius: 2 }} />
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#4a6080', minWidth: 32 }}>{u.score}%</span>
                    <span style={{ fontSize: '0.65rem', color: '#2d4a6e' }}>{u.evidence} evidence</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Job Matches */}
        <div style={card}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={cardTitle}>AI Job Matches</h3>
            <span style={{ fontSize: '0.65rem', color: '#00d4aa', background: 'rgba(0,212,170,0.1)', padding: '3px 8px', borderRadius: 4 }}>NLP Matched</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {jobMatches.map((j) => (
              <div key={j.title} style={{ padding: 14, background: 'rgba(0,212,170,0.03)', border: '1px solid #111e30', borderRadius: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                  <div style={{ fontSize: '0.83rem', color: '#fff', fontWeight: 500 }}>{j.title}</div>
                  <div style={{ fontSize: '0.75rem', color: '#00d4aa', fontWeight: 700 }}>{j.match}%</div>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#4a6080' }}>{j.company}</div>
                <div style={{ fontSize: '0.7rem', color: '#2d4a6e', marginTop: 4 }}>📍 {j.location}</div>
                <div style={{ height: 3, background: '#111e30', borderRadius: 2, marginTop: 8 }}>
                  <div style={{ height: '100%', width: `${j.match}%`, background: 'linear-gradient(90deg, #00d4aa, #00a88a)', borderRadius: 2 }} />
                </div>
              </div>
            ))}
            <button style={{ padding: '10px', background: 'none', border: '1px solid #1e2d40', borderRadius: 8, color: '#4a6080', fontSize: '0.78rem', cursor: 'pointer' }}>
              View All Matches →
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

const hero = {
  display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16,
  padding: 24, background: '#080e1c', border: '1px solid #111e30',
  borderRadius: 14, marginBottom: 4,
};
const heroLeft = { display: 'flex', flexDirection: 'column' };
const heroLabel = { fontSize: '0.65rem', letterSpacing: '0.15em', color: '#2d4a6e', textTransform: 'uppercase', marginBottom: 8 };
const heroValue = { fontSize: '3.5rem', fontWeight: 800, color: '#00d4aa', fontFamily: "'Syne', sans-serif", lineHeight: 1 };
const heroSub = { fontSize: '0.8rem', color: '#4a6080', marginTop: 6, marginBottom: 12 };
const heroBarWrap = { height: 8, background: '#111e30', borderRadius: 4, overflow: 'hidden' };
const heroBar = { height: '100%', background: 'linear-gradient(90deg, #00d4aa, #00a88a)', borderRadius: 4, transition: 'width 1s ease' };
const heroRight = { display: 'flex', flexDirection: 'column', gap: 12 };
const aiCard = { padding: 14, background: 'rgba(0,212,170,0.04)', border: '1px solid rgba(0,212,170,0.15)', borderRadius: 10 };
const aiCardTitle = { fontSize: '0.62rem', letterSpacing: '0.15em', color: '#00d4aa', fontWeight: 600, marginBottom: 8 };
const card = { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 24 };
const cardTitle = { margin: '0 0 16px', fontSize: '0.9rem', color: '#fff', fontFamily: "'Syne', sans-serif", fontWeight: 600 };
const unitRow = { padding: '10px 0', borderBottom: '1px solid #0a1020' };