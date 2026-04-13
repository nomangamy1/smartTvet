import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath } from '../components/ProtectedRoute';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const user = await login(email, password);
      navigate(getRoleDashboardPath(user.role));
    } catch (err) {
      setError('Access Denied. Please check your institutional credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#060b14', padding: '20px' }}>
      <div style={{ width: '100%', maxWidth: '420px', background: '#0f172a', padding: '50px 40px', borderRadius: '28px', position: 'relative', border: '1px solid #1e293b', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)' }}>
        
        {/* Professional Circle Back Button */}
        <button 
          onClick={() => navigate('/')}
          style={{ 
            position: 'absolute', top: '24px', left: '24px', background: '#1e293b', 
            border: 'none', color: '#94a3b8', borderRadius: '50%', width: '40px', height: '40px', 
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.2rem', transition: 'background 0.2s'
          }}
          onMouseOver={(e) => e.target.style.background = '#334155'}
          onMouseOut={(e) => e.target.style.background = '#1e293b'}
        >
          ←
        </button>

        <div style={{ textAlign: 'center', marginBottom: '40px', marginTop: '10px' }}>
          <h2 style={{ color: 'white', margin: 0, fontSize: '1.8rem', fontWeight: '800' }}>Campus Login</h2>
          <p style={{ color: '#64748b', fontSize: '0.95rem', marginTop: '8px' }}>Authorized Access Portal</p>
        </div>

        {error && <div style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', padding: '12px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '24px', textAlign: 'center', border: '1px solid rgba(239, 68, 68, 0.2)' }}>{error}</div>}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <div>
            <label style={{ color: '#94a3b8', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: '600', letterSpacing: '0.05em' }}>Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} style={S.input} placeholder="student@rvtti.ac.ke" required />
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ color: '#94a3b8', fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: '600' }}>Password</label>
              <span onClick={() => navigate('/change-password?forgot=1')} style={{ color: '#38bdf8', fontSize: '0.75rem', cursor: 'pointer' }}>Reset Password</span>
            </div>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} style={S.input} placeholder="••••••••" required />
          </div>
          <button disabled={loading} style={S.loginBtn}>{loading ? 'Authenticating...' : 'Sign In →'}</button>
        </form>

        <div style={{ marginTop: '40px', textAlign: 'center', borderTop: '1px solid #1e293b', paddingTop: '24px' }}>
          <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
            New Student? <span onClick={() => navigate('/register')} style={{ color: '#38bdf8', cursor: 'pointer', fontWeight: '700' }}>Join Digital School</span>
          </p>
        </div>
      </div>
    </div>
  );
}

const S = {
  input: { width: '100%', padding: '14px', marginTop: '8px', borderRadius: '12px', border: '1px solid #1e293b', background: '#020617', color: 'white', boxSizing: 'border-box', outline: 'none', fontSize: '1rem' },
  loginBtn: { padding: '16px', borderRadius: '12px', border: 'none', background: '#38bdf8', color: '#0f172a', fontWeight: '800', cursor: 'pointer', fontSize: '1rem', marginTop: '8px' }
};
