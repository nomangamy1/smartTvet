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
    <>
      <style>{`
        * { box-sizing: border-box; }

        .login-root {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          background-image: url('/I1.png');
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
          position: relative;
          overflow: hidden;
        }

        .login-root::before {
          content: '';
          position: absolute;
          inset: 0;
          background: rgba(6, 11, 20, 0.72);
          z-index: 0;
        }

        .login-root > .login-card {
          position: relative;
          z-index: 1;
        }


        .login-card {
          width: 100%;
          max-width: 400px;
          background: #0d1526;
          border: 1px solid #1a2640;
          border-radius: 20px;
          padding: 32px 28px 28px;
          box-shadow: 0 24px 60px rgba(0,0,0,0.55);
          position: relative;
        }

        .back-btn {
          position: absolute;
          top: 20px;
          left: 20px;
          background: #1a2640;
          border: none;
          color: #94a3b8;
          border-radius: 50%;
          width: 36px;
          height: 36px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          transition: background 0.2s;
          flex-shrink: 0;
        }
        .back-btn:hover { background: #243351; }

        .login-header {
          text-align: center;
          margin-bottom: 24px;
          padding-top: 6px;
        }
        .login-header h2 {
          color: #f1f5f9;
          margin: 0 0 4px;
          font-size: 1.55rem;
          font-weight: 800;
          letter-spacing: -0.02em;
        }
        .login-header p {
          color: #4f6580;
          font-size: 0.82rem;
          margin: 0;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          font-weight: 500;
        }

        .error-box {
          background: rgba(239,68,68,0.08);
          color: #f87171;
          padding: 10px 14px;
          border-radius: 10px;
          font-size: 0.82rem;
          margin-bottom: 18px;
          text-align: center;
          border: 1px solid rgba(239,68,68,0.18);
        }

        .login-form {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .field label {
          display: block;
          color: #64748b;
          font-size: 0.7rem;
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.07em;
          margin-bottom: 6px;
        }
        .field-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 6px;
        }
        .field-row label {
          color: #64748b;
          font-size: 0.7rem;
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.07em;
        }
        .reset-link {
          color: #38bdf8;
          font-size: 0.72rem;
          cursor: pointer;
          font-weight: 600;
          transition: color 0.15s;
        }
        .reset-link:hover { color: #7dd3fc; }

        .login-input {
          width: 100%;
          padding: 11px 14px;
          border-radius: 10px;
          border: 1px solid #1a2640;
          background: #060b14;
          color: #f1f5f9;
          outline: none;
          font-size: 0.95rem;
          transition: border-color 0.2s;
        }
        .login-input:focus { border-color: #38bdf8; }
        .login-input::placeholder { color: #2d4060; }

        .login-btn {
          padding: 13px;
          border-radius: 11px;
          border: none;
          background: #38bdf8;
          color: #060f1e;
          font-weight: 800;
          cursor: pointer;
          font-size: 0.95rem;
          margin-top: 4px;
          transition: background 0.2s, transform 0.1s;
          letter-spacing: 0.01em;
        }
        .login-btn:hover:not(:disabled) { background: #7dd3fc; }
        .login-btn:active:not(:disabled) { transform: scale(0.98); }
        .login-btn:disabled { opacity: 0.6; cursor: not-allowed; }

        .login-footer {
          margin-top: 22px;
          text-align: center;
          border-top: 1px solid #1a2640;
          padding-top: 18px;
        }
        .login-footer p {
          color: #4f6580;
          font-size: 0.85rem;
          margin: 0;
        }
        .join-link {
          color: #38bdf8;
          cursor: pointer;
          font-weight: 700;
          transition: color 0.15s;
        }
        .join-link:hover { color: #7dd3fc; }

        @media (max-width: 480px) {
          .login-card {
            padding: 28px 20px 24px;
            border-radius: 16px;
          }
          .login-header h2 { font-size: 1.35rem; }
        }
      `}</style>

      <div className="login-root">
        <div className="login-card">

          <button className="back-btn" onClick={() => navigate('/')}>←</button>

          <div className="login-header">
            <h2>Campus Login</h2>
            <p>Authorized Access Portal</p>
          </div>

          {error && <div className="error-box">{error}</div>}

          <form className="login-form" onSubmit={handleLogin}>
            <div className="field">
              <label>Email</label>
              <input
                className="login-input"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="student@rvtti.ac.ke"
                required
              />
            </div>

            <div className="field">
              <div className="field-row">
                <label>Password</label>
                <span className="reset-link" onClick={() => navigate('/change-password?forgot=1')}>
                  Reset Password
                </span>
              </div>
              <input
                className="login-input"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            <button className="login-btn" disabled={loading}>
              {loading ? 'Authenticating…' : 'Sign In →'}
            </button>
          </form>

          <div className="login-footer">
            <p>
              New Student?{' '}
              <span className="join-link" onClick={() => navigate('/register')}>
                Join Digital School
              </span>
            </p>
          </div>

        </div>
      </div>
    </>
  );
}