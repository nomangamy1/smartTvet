import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath } from '../components/ProtectedRoute';

export default function LoginPage() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPass, setShowPass] = useState(false);
  const { login }   = useAuth();
  const navigate    = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const user = await login(email, password);
      navigate(getRoleDashboardPath(user.role));
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.detail || 'Incorrect email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={S.root}>
      {/* Subtle animated grid */}
      <div style={S.grid} />

      <div style={S.container}>

        {/* ── Left — Branding ─────────────────────────── */}
        <div style={S.left}>
          <div style={S.logoRow}>
            <svg width="44" height="44" viewBox="0 0 44 44" fill="none">
              <rect width="44" height="44" rx="10" fill="rgba(0,212,170,0.12)"/>
              <path d="M7 22L22 7L37 22L22 37L7 22Z" stroke="#00d4aa" strokeWidth="1.8" fill="none"/>
              <path d="M14 22L22 14L30 22L22 30L14 22Z" fill="#00d4aa"/>
              <circle cx="22" cy="22" r="3.5" fill="#060c18"/>
            </svg>
            <div>
              <div style={S.logoName}>SmartTVET</div>
              <div style={S.logoSub}>RVTTI · Eldoret</div>
            </div>
          </div>

          <div style={S.hero}>
            <div style={S.karibu}>KARIBU</div>
            <h1 style={S.headline}>
              The smartest way<br/>
              to learn a <span style={S.accent}>skill.</span>
            </h1>
            <p style={S.tagline}>
              From enrolment to employment —<br/>
              everything your TVET journey needs<br/>
              in one place.
            </p>
          </div>

          <div style={S.pillRow}>
            {['CDACC Aligned','Industrial Attachment','Job Matching','Alumni Tracking'].map(p => (
              <span key={p} style={S.pill}>{p}</span>
            ))}
          </div>
        </div>

        {/* ── Right — Login form ───────────────────────── */}
        <div style={S.right}>
          <div style={S.card}>

            <div style={S.cardHeader}>
              <div style={S.cardTitle}>Ingia / Sign in</div>
              <div style={S.cardSub}>Use your institutional email and password</div>
            </div>

            {error && (
              <div style={S.errorBox}>⚠ {error}</div>
            )}

            <form onSubmit={handleSubmit} style={S.form}>
              <div style={S.field}>
                <label style={S.label}>Email address</label>
                <div style={S.inputWrap}>
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@rvtti.ac.ke"
                    required
                    style={S.input}
                    onFocus={e  => e.target.parentElement.style.borderColor='#00d4aa'}
                    onBlur={e   => e.target.parentElement.style.borderColor='#1e2d40'}
                  />
                </div>
              </div>

              <div style={S.field}>
                <label style={S.label}>Password</label>
                <div style={S.inputWrap}>
                  <input
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    style={S.input}
                    onFocus={e  => e.target.parentElement.style.borderColor='#00d4aa'}
                    onBlur={e   => e.target.parentElement.style.borderColor='#1e2d40'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    style={S.eyeBtn}
                    tabIndex={-1}
                  >
                    {showPass ? '🙈' : '👁'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{ ...S.submitBtn, opacity: loading ? 0.7 : 1 }}
              >
                {loading ? 'Signing in...' : 'Sign in →'}
              </button>
            </form>

            <div style={S.divider}>
              <span style={S.dividerText}>New student?</span>
            </div>

            <button
              onClick={() => navigate('/register')}
              style={S.registerBtn}
            >
              Apply for admission
            </button>

            <div style={S.footer}>
              <span onClick={() => navigate('/change-password?forgot=1')} style={{ cursor:'pointer', color:'#3b82f6', textDecoration:'underline' }}>Forgot your password?</span> The Registrar can reset it for you.
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes gridDrift {
          from { transform: translateY(0); }
          to   { transform: translateY(60px); }
        }
        @keyframes fadeUp {
          from { opacity:0; transform:translateY(16px); }
          to   { opacity:1; transform:translateY(0); }
        }
        input::placeholder { color:#2d4a6e; }
        input:focus         { outline:none; }
      `}</style>
    </div>
  );
}

const S = {
  root: {
    minHeight:'100vh',
    background:'#060c18',
    fontFamily:"'DM Sans',sans-serif",
    display:'flex',
    alignItems:'center',
    justifyContent:'center',
    position:'relative',
    overflow:'hidden',
  },
  grid: {
    position:'absolute', inset:0,
    backgroundImage:`linear-gradient(rgba(0,212,170,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,170,0.03) 1px,transparent 1px)`,
    backgroundSize:'60px 60px',
    animation:'gridDrift 10s linear infinite',
    pointerEvents:'none',
  },
  container: {
    display:'flex',
    width:'100%',
    maxWidth:1000,
    minHeight:'100vh',
    position:'relative',
    zIndex:10,
    alignItems:'center',
  },

  // Left panel
  left: {
    flex:1,
    padding:'60px 50px',
    display:'flex',
    flexDirection:'column',
    justifyContent:'center',
    gap:44,
    animation:'fadeUp 0.7s ease both',
  },
  logoRow: {
    display:'flex', alignItems:'center', gap:14,
  },
  logoName: {
    fontSize:'1.5rem', fontWeight:800,
    fontFamily:"'Syne',sans-serif",
    color:'#fff', letterSpacing:'-0.02em',
  },
  logoSub: {
    fontSize:'0.65rem', color:'#00d4aa',
    letterSpacing:'0.18em', textTransform:'uppercase', marginTop:2,
  },
  hero: {
    display:'flex', flexDirection:'column', gap:14,
  },
  karibu: {
    fontSize:'0.7rem', fontWeight:700,
    letterSpacing:'0.3em', color:'#00d4aa',
    textTransform:'uppercase',
  },
  headline: {
    margin:0,
    fontSize:'2.8rem', fontWeight:800,
    fontFamily:"'Syne',sans-serif",
    color:'#fff', lineHeight:1.12,
    letterSpacing:'-0.03em',
  },
  accent: {
    color:'#00d4aa',
  },
  tagline: {
    margin:0,
    fontSize:'0.85rem', color:'#4a6080',
    lineHeight:1.8,
  },
  pillRow: {
    display:'flex', flexWrap:'wrap', gap:8,
  },
  pill: {
    padding:'5px 12px', borderRadius:20,
    border:'1px solid #1a2a3a',
    color:'#4a6080', fontSize:'0.68rem',
    letterSpacing:'0.05em',
    background:'rgba(0,212,170,0.03)',
  },

  // Right panel
  right: {
    width:400,
    display:'flex', alignItems:'center', justifyContent:'center',
    padding:'40px 32px',
  },
  card: {
    width:'100%',
    background:'rgba(8,14,28,0.95)',
    border:'1px solid #1a2a3a',
    borderRadius:16,
    padding:'36px 32px',
    animation:'fadeUp 0.5s 0.1s ease both',
  },
  cardHeader: {
    marginBottom:28,
  },
  cardTitle: {
    fontSize:'1.4rem', fontWeight:700,
    fontFamily:"'Syne',sans-serif",
    color:'#fff', marginBottom:6,
  },
  cardSub: {
    fontSize:'0.78rem', color:'#4a6080',
  },
  errorBox: {
    padding:'11px 14px',
    background:'rgba(239,68,68,0.08)',
    border:'1px solid rgba(239,68,68,0.25)',
    borderRadius:8, color:'#f87171',
    fontSize:'0.8rem', marginBottom:20,
  },
  form: {
    display:'flex', flexDirection:'column', gap:18,
  },
  field: {
    display:'flex', flexDirection:'column', gap:7,
  },
  label: {
    fontSize:'0.63rem', letterSpacing:'0.1em',
    color:'#4a6080', textTransform:'uppercase', fontWeight:500,
  },
  inputWrap: {
    display:'flex', alignItems:'center',
    border:'1px solid #1e2d40', borderRadius:8,
    background:'rgba(255,255,255,0.02)',
    transition:'border-color 0.2s',
    overflow:'hidden',
  },
  input: {
    flex:1, background:'none', border:'none',
    color:'#fff', fontSize:'0.92rem',
    padding:'13px 14px',
    fontFamily:"'DM Sans',sans-serif",
  },
  eyeBtn: {
    background:'none', border:'none',
    cursor:'pointer', padding:'0 14px',
    fontSize:'1rem', opacity:0.4,
  },
  submitBtn: {
    width:'100%', padding:'14px',
    background:'#00d4aa',
    border:'none', borderRadius:8,
    color:'#060c18',
    fontFamily:"'Syne',sans-serif",
    fontWeight:700, fontSize:'0.88rem',
    letterSpacing:'0.05em',
    cursor:'pointer',
    marginTop:4,
  },
  divider: {
    margin:'24px 0 16px',
    textAlign:'center',
    borderTop:'1px solid #111e30',
    paddingTop:20,
  },
  dividerText: {
    fontSize:'0.75rem', color:'#4a6080',
  },
  registerBtn: {
    width:'100%', padding:'13px',
    background:'transparent',
    border:'1px solid #1e2d40',
    borderRadius:8, color:'#94a3b8',
    fontFamily:"'DM Sans',sans-serif",
    fontSize:'0.85rem', cursor:'pointer',
  },
  footer: {
    marginTop:20,
    fontSize:'0.65rem', color:'#2d4a6e',
    textAlign:'center', lineHeight:1.6,
  },
};
