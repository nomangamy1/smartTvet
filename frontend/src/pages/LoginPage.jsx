import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath } from '../components/ProtectedRoute';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(getRoleDashboardPath(user.role));
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.detail || 'Login failed. Check your credentials.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('SmartTVET@2024');
  };

  return (
    <div style={styles.root}>
      {/* Animated background grid */}
      <div style={styles.gridOverlay} />
      <div style={styles.glowOrb1} />
      <div style={styles.glowOrb2} />

      <div style={styles.container}>
        {/* Left panel - branding */}
        <div style={styles.leftPanel}>
          <div style={styles.brand}>
            <div style={styles.logoMark}>
              <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                <rect width="48" height="48" rx="12" fill="#00d4aa" fillOpacity="0.15" />
                <path d="M8 24L24 8L40 24L24 40L8 24Z" stroke="#00d4aa" strokeWidth="2" fill="none" />
                <path d="M16 24L24 16L32 24L24 32L16 24Z" fill="#00d4aa" />
                <circle cx="24" cy="24" r="4" fill="#0a0f1e" />
              </svg>
            </div>
            <div>
              <h1 style={styles.logoText}>SmartTVET</h1>
              <p style={styles.logoTagline}>AI Intelligence Ecosystem</p>
            </div>
          </div>

          <div style={styles.taglineBlock}>
            <h2 style={styles.headline}>
              The future of<br />
              <span style={styles.headlineAccent}>skills training</span><br />
              is data-driven.
            </h2>
            <p style={styles.subheadline}>
              Admission · Training · Competency · Assessment · Employment · Impact
            </p>
          </div>

          <div style={styles.statsRow}>
            {[
              { val: '9', label: 'Smart Modules' },
              { val: 'AI', label: 'Powered Engine' },
              { val: '100%', label: 'CBET Aligned' },
            ].map((s) => (
              <div key={s.label} style={styles.stat}>
                <div style={styles.statVal}>{s.val}</div>
                <div style={styles.statLabel}>{s.label}</div>
              </div>
            ))}
          </div>

          <div style={styles.roleChips}>
            {['Principal', 'Trainer', 'Student', 'Registrar', 'Finance'].map((r) => (
              <span key={r} style={styles.chip}>{r}</span>
            ))}
          </div>
        </div>

        {/* Right panel - login form */}
        <div style={styles.rightPanel}>
          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <div style={styles.formBadge}>SECURE LOGIN</div>
              <h3 style={styles.formTitle}>System Access</h3>
              <p style={styles.formSub}>Enter your institutional credentials</p>
            </div>

            {error && (
              <div style={styles.errorBox}>
                <span style={{ marginRight: 8 }}>⚠</span>{error}
              </div>
            )}

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.field}>
                <label style={styles.label}>EMAIL ADDRESS</label>
                <div style={styles.inputWrap}>
                  <span style={styles.inputIcon}>✉</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@institution.ac.ke"
                    required
                    style={styles.input}
                    onFocus={(e) => e.target.parentElement.style.borderColor = '#00d4aa'}
                    onBlur={(e) => e.target.parentElement.style.borderColor = '#1e2d40'}
                  />
                </div>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>PASSWORD</label>
                <div style={styles.inputWrap}>
                  <span style={styles.inputIcon}>🔒</span>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    style={styles.input}
                    onFocus={(e) => e.target.parentElement.style.borderColor = '#00d4aa'}
                    onBlur={(e) => e.target.parentElement.style.borderColor = '#1e2d40'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    style={styles.showPassBtn}
                  >
                    {showPass ? '🙈' : '👁'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{ ...styles.submitBtn, opacity: loading ? 0.7 : 1 }}
              >
                {loading ? (
                  <span style={styles.loadingDots}>AUTHENTICATING<span className="dots">...</span></span>
                ) : (
                  '→ ACCESS SYSTEM'
                )}
              </button>
            </form>

            {/* Demo quick-access */}
            <div style={styles.demoSection}>
              <div style={styles.demoLabel}>DEMO ACCOUNTS</div>
              <div style={styles.demoButtons}>
                {[
                  { label: 'Principal', email: 'principal@smarttvet.ac.ke', color: '#f59e0b' },
                  { label: 'Trainer', email: 'trainer@smarttvet.ac.ke', color: '#3b82f6' },
                  { label: 'Student', email: 'student@smarttvet.ac.ke', color: '#00d4aa' },
                ].map((d) => (
                  <button
                    key={d.label}
                    onClick={() => demoLogin(d.email)}
                    style={{ ...styles.demoBtn, borderColor: d.color, color: d.color }}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <p style={styles.demoNote}>Password: SmartTVET@2024</p>
            </div>

            <div style={styles.securityNote}>
              <span style={{ color: '#00d4aa' }}>🔐</span>
              &nbsp;JWT Secured · Role-Based Access · Full Audit Logging
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes gridMove {
          0% { transform: translateY(0); }
          100% { transform: translateY(60px); }
        }
        @keyframes orb1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(30px, -20px) scale(1.1); }
        }
        @keyframes orb2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          50% { transform: translate(-20px, 30px) scale(0.9); }
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .dots { animation: blink 1.2s infinite; }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        input::placeholder { color: #2d4a6e; }
        input:focus { outline: none; }
        button:hover { filter: brightness(1.1); }
      `}</style>
    </div>
  );
}

const styles = {
  root: {
    minHeight: '100vh',
    background: '#060c18',
    fontFamily: "'DM Sans', sans-serif",
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  gridOverlay: {
    position: 'absolute', inset: 0,
    backgroundImage: `
      linear-gradient(rgba(0,212,170,0.04) 1px, transparent 1px),
      linear-gradient(90deg, rgba(0,212,170,0.04) 1px, transparent 1px)
    `,
    backgroundSize: '60px 60px',
    animation: 'gridMove 8s linear infinite',
    pointerEvents: 'none',
  },
  glowOrb1: {
    position: 'absolute', top: '15%', left: '20%',
    width: 400, height: 400, borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(0,212,170,0.08) 0%, transparent 70%)',
    animation: 'orb1 12s ease-in-out infinite',
    pointerEvents: 'none',
  },
  glowOrb2: {
    position: 'absolute', bottom: '10%', right: '15%',
    width: 500, height: 500, borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(59,130,246,0.06) 0%, transparent 70%)',
    animation: 'orb2 15s ease-in-out infinite',
    pointerEvents: 'none',
  },
  container: {
    display: 'flex', width: '100%', maxWidth: 1100,
    minHeight: '100vh', position: 'relative', zIndex: 10,
  },
  leftPanel: {
    flex: 1, padding: '60px 50px',
    display: 'flex', flexDirection: 'column', justifyContent: 'center',
    gap: 40,
  },
  brand: {
    display: 'flex', alignItems: 'center', gap: 16,
  },
  logoMark: { flexShrink: 0 },
  logoText: {
    margin: 0, fontSize: '1.8rem', fontWeight: 800,
    fontFamily: "'Syne', sans-serif",
    color: '#fff', letterSpacing: '-0.02em',
  },
  logoTagline: {
    margin: 0, fontSize: '0.7rem', color: '#00d4aa',
    letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 500,
  },
  taglineBlock: { animation: 'fadeUp 0.8s ease forwards' },
  headline: {
    margin: '0 0 16px', fontSize: '3rem', fontWeight: 800,
    fontFamily: "'Syne', sans-serif", color: '#fff', lineHeight: 1.1,
    letterSpacing: '-0.03em',
  },
  headlineAccent: {
    color: '#00d4aa',
    textDecoration: 'underline', textDecorationColor: 'rgba(0,212,170,0.3)',
  },
  subheadline: {
    margin: 0, fontSize: '0.78rem', color: '#4a6080',
    letterSpacing: '0.08em', lineHeight: 1.8,
  },
  statsRow: {
    display: 'flex', gap: 32,
    animation: 'fadeUp 0.8s 0.2s ease both',
  },
  stat: { display: 'flex', flexDirection: 'column', gap: 4 },
  statVal: {
    fontSize: '2rem', fontWeight: 800, color: '#00d4aa',
    fontFamily: "'Syne', sans-serif",
  },
  statLabel: { fontSize: '0.7rem', color: '#4a6080', letterSpacing: '0.1em', textTransform: 'uppercase' },
  roleChips: {
    display: 'flex', flexWrap: 'wrap', gap: 8,
    animation: 'fadeUp 0.8s 0.4s ease both',
  },
  chip: {
    padding: '4px 12px', borderRadius: 4,
    border: '1px solid #1e2d40', color: '#4a8090',
    fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase',
    background: 'rgba(0,212,170,0.03)',
  },
  rightPanel: {
    width: 440, display: 'flex', alignItems: 'center',
    justifyContent: 'center', padding: '40px 40px',
  },
  formCard: {
    width: '100%', background: 'rgba(10,15,30,0.9)',
    border: '1px solid #1e2d40', borderRadius: 16,
    padding: '40px 36px',
    backdropFilter: 'blur(20px)',
    boxShadow: '0 0 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.03)',
    animation: 'fadeUp 0.6s ease both',
  },
  formHeader: { marginBottom: 32 },
  formBadge: {
    display: 'inline-block', padding: '4px 10px',
    background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.3)',
    borderRadius: 4, color: '#00d4aa', fontSize: '0.65rem',
    letterSpacing: '0.15em', fontWeight: 600, marginBottom: 12,
  },
  formTitle: {
    margin: '0 0 8px', fontSize: '1.6rem', fontWeight: 700,
    fontFamily: "'Syne', sans-serif", color: '#fff',
  },
  formSub: { margin: 0, fontSize: '0.85rem', color: '#4a6080' },
  errorBox: {
    padding: '12px 16px', background: 'rgba(239,68,68,0.1)',
    border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8,
    color: '#f87171', fontSize: '0.85rem', marginBottom: 20,
  },
  form: { display: 'flex', flexDirection: 'column', gap: 20 },
  field: { display: 'flex', flexDirection: 'column', gap: 8 },
  label: {
    fontSize: '0.65rem', letterSpacing: '0.15em', color: '#4a6080',
    fontWeight: 600, textTransform: 'uppercase',
  },
  inputWrap: {
    display: 'flex', alignItems: 'center',
    border: '1px solid #1e2d40', borderRadius: 8,
    background: 'rgba(255,255,255,0.02)',
    transition: 'border-color 0.2s',
    overflow: 'hidden',
  },
  inputIcon: { padding: '0 12px', fontSize: '0.9rem', opacity: 0.5 },
  input: {
    flex: 1, background: 'none', border: 'none',
    color: '#fff', fontSize: '0.95rem', padding: '14px 0',
    fontFamily: "'DM Sans', sans-serif",
  },
  showPassBtn: {
    background: 'none', border: 'none', cursor: 'pointer',
    padding: '0 14px', fontSize: '1rem', opacity: 0.5,
  },
  submitBtn: {
    width: '100%', padding: '15px',
    background: 'linear-gradient(135deg, #00d4aa, #00a88a)',
    border: 'none', borderRadius: 8, color: '#060c18',
    fontFamily: "'Syne', sans-serif", fontWeight: 700,
    fontSize: '0.9rem', letterSpacing: '0.1em', cursor: 'pointer',
    transition: 'all 0.2s', marginTop: 4,
    boxShadow: '0 4px 20px rgba(0,212,170,0.3)',
  },
  demoSection: {
    marginTop: 28, paddingTop: 24,
    borderTop: '1px solid #111e30',
  },
  demoLabel: {
    fontSize: '0.62rem', letterSpacing: '0.15em', color: '#2d4a6e',
    fontWeight: 600, marginBottom: 12, textTransform: 'uppercase',
  },
  demoButtons: { display: 'flex', gap: 8, marginBottom: 8 },
  demoBtn: {
    flex: 1, padding: '8px 4px',
    background: 'none', border: '1px solid',
    borderRadius: 6, cursor: 'pointer',
    fontSize: '0.75rem', fontWeight: 500, letterSpacing: '0.05em',
    fontFamily: "'DM Sans', sans-serif", transition: 'all 0.2s',
  },
  demoNote: {
    margin: 0, fontSize: '0.7rem', color: '#2d4a6e',
    textAlign: 'center', fontStyle: 'italic',
  },
  securityNote: {
    marginTop: 24, textAlign: 'center',
    fontSize: '0.68rem', color: '#2d4a6e',
    letterSpacing: '0.05em',
  },
};