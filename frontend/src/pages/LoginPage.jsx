import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRoleDashboardPath } from '../components/ProtectedRoute';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpChallenge, setOtpChallenge] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      if (otpChallenge) {
        const user = await verifyOtp(otpChallenge, otp);
        navigate(
          user.must_change_password
            ? '/change-password'
            : getRoleDashboardPath(user.role)
        );
        return;
      }
      const loginResult = await login(email, password);
      if (loginResult?.otp_required) {
        setOtpChallenge(loginResult.challenge);
        setOtp('');
        setError('');
        return;
      }
      const user = loginResult;
      const attendanceCode = location.state?.attendanceCode;
      navigate(
        user.must_change_password
          ? '/change-password'
          : user.role === 'STUDENT' && user.student_status !== 'ACTIVE'
          ? '/application-status'
          : user.role === 'STUDENT' && /^[0-9A-F]{16}$/i.test(attendanceCode || '')
          ? `/dashboard/student/attendance#checkin=${attendanceCode}`
          : getRoleDashboardPath(user.role)
      );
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
          background: rgba(15, 54, 91, 0.72);
          z-index: 0;
        }

        .login-root > .login-card {
          position: relative;
          z-index: 1;
        }


        .login-card {
          width: 100%;
          max-width: 400px;
          background: #fff;
          border: 1px solid #d5e2ef;
          border-radius: 20px;
          padding: 32px 28px 28px;
          box-shadow: 0 24px 60px rgba(10,36,64,0.3);
          position: relative;
        }

        .back-btn {
          position: absolute;
          top: 20px;
          left: 20px;
          background: #eaf2fa;
          border: none;
          color: #365a79;
          border-radius: 50%;
          width: 44px;
          height: 44px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.1rem;
          transition: background 0.2s;
          flex-shrink: 0;
        }
        .back-btn:hover { background: #d5e2ef; }

        .login-header {
          text-align: center;
          margin-bottom: 24px;
          padding-top: 6px;
        }
        .login-header h2 {
          color: #17324d;
          margin: 0 0 4px;
          font-size: 1.55rem;
          font-weight: 800;
          letter-spacing: -0.02em;
        }
        .login-header p {
          color: #365a79;
          font-size: 0.82rem;
          margin: 0;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          font-weight: 500;
        }

        .error-box {
          background: rgba(239,68,68,0.08);
          color: #b91c1c;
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
          color: #365a79;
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
          color: #365a79;
          font-size: 0.7rem;
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.07em;
        }
        .reset-link {
          color: #174f83;
          font-size: 0.72rem;
          cursor: pointer;
          min-height: 44px;
          display: inline-flex;
          align-items: center;
          font-weight: 600;
          transition: color 0.15s;
        }
        .reset-link:hover { color: #0d3458; }

        .login-input {
          width: 100%;
          padding: 11px 14px;
          border-radius: 10px;
          border: 1px solid #b9cddd;
          background: #f8fbff;
          color: #17324d;
          font-size: 0.95rem;
          transition: border-color 0.2s;
        }
        .login-input:focus { border-color: #174f83; }
        .login-input::placeholder { color: #647b90; }

        .login-btn {
          padding: 13px;
          border-radius: 11px;
          border: none;
          background: #174f83;
          color: #fff;
          font-weight: 800;
          cursor: pointer;
          font-size: 0.95rem;
          margin-top: 4px;
          transition: background 0.2s, transform 0.1s;
          letter-spacing: 0.01em;
        }
        .login-btn:hover:not(:disabled) { background: #0d3458; }
        .login-btn:active:not(:disabled) { transform: scale(0.98); }
        .login-btn:disabled { opacity: 0.6; cursor: not-allowed; }

        .login-footer {
          margin-top: 22px;
          text-align: center;
          border-top: 1px solid #d5e2ef;
          padding-top: 18px;
        }
        .login-footer p {
          color: #365a79;
          font-size: 0.85rem;
          margin: 0;
        }
        .join-link {
          color: #174f83;
          cursor: pointer;
          font-weight: 700;
          transition: color 0.15s;
        }
        .join-link:hover { color: #0d3458; }

        @media (max-width: 480px) {
          .login-card {
            padding: 28px 20px 24px;
            border-radius: 16px;
          }
          .login-header h2 { font-size: 1.35rem; }
          .login-card { max-height: calc(100dvh - 32px); overflow-y: auto; }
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
            {!otpChallenge && <>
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
            </>}

            {!otpChallenge ? <>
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
            </> : <div className="field">
              <label>Verification code</label>
              <input
                className="login-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit code"
                required
                autoFocus
              />
              <p style={{ fontSize: '0.78rem', color: '#365a79', marginTop: 8 }}>
                Enter the code sent to your institutional email. It expires in 5 minutes.
              </p>
            </div>}

            <button className="login-btn" disabled={loading}>
              {loading ? 'Authenticating…' : otpChallenge ? 'Verify & Sign In →' : 'Sign In →'}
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