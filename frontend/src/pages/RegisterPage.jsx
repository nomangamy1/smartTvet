import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

/* ─── Field Components ────────────────────────────────────────── */
function Field({ label, id, type = 'text', placeholder = '', value, onChange }) {
  return (
    <div className="rg-field">
      <label className="rg-label">{label}</label>
      <input
        className="rg-input"
        id={id}
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  );
}


function PasswordField({ label, value, onChange }) {
  const [show, setShow] = useState(false);
  return (
    <div className="rg-field">
      <label className="rg-label">{label}</label>
      <div style={{ position: 'relative' }}>
        <input
          className="rg-input"
          type={show ? 'text' : 'password'}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
        <button
          type="button"
          aria-label={show ? 'Hide password' : 'Show password'}
          onClick={() => setShow(v => !v)}
          style={{
            position: 'absolute', right: 8, top: '50%',
            transform: 'translateY(-50%)', background: 'none',
            border: 'none', color: '#38bdf8', cursor: 'pointer',
            fontSize: '1.1rem', padding: 0,
          }}
        >
          {show ? '🙈' : '👁️'}
        </button>
      </div>
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────────── */
export default function RegisterPage() {
  const navigate  = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [success, setSuccess] = useState(false);

  const [p, setP_] = useState({
    first_name: '', last_name: '', email: '', password: '',
    confirm_password: '', phone_number: '',
  });

  const setP = (k, v) => setP_(prev => ({ ...prev, [k]: v }));

  const validate = () => {
    setError('');
    if (!p.first_name || !p.last_name || !p.email || !p.password || !p.phone_number) {
      setError('Please fill in all required fields.');
      return false;
    }
    if (!/\S+@\S+\.\S+/.test(p.email)) {
      setError('Please enter a valid email address.');
      return false;
    }
    if (p.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return false;
    }
    if (p.password !== p.confirm_password) {
      setError('Passwords do not match.');
      return false;
    }
    return true;
  };

  const submit = async () => {
    if (!validate()) return;
    setLoading(true);
    setError('');
    try {
      await api.post('/students/register/', {
        first_name:   p.first_name,
        last_name:    p.last_name,
        email:        p.email,
        password:     p.password,
        phone_number: p.phone_number,
      });
      setSuccess(true);
      // Redirect to login after short delay so user sees the success message
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      const detail = err?.response?.data?.detail || err?.response?.data?.email?.[0];
      setError(detail || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /* ── Success screen ── */
  if (success) return (
    <div className="rg-success-root">
      <style>{CSS}</style>
      <div className="rg-success-card">
        <div className="rg-success-icon">🎉</div>
        <h2 className="rg-success-title">Account created!</h2>
        <p className="rg-success-sub">
          Your account has been created successfully.<br />
          Redirecting you to the login page…
        </p>
        <div className="rg-redirect-bar">
          <div className="rg-redirect-fill" />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <style>{CSS}</style>
      <div className="rg-root">

        {/* ── Left panel ── */}
        <div className="rg-left">
          <div className="rg-left-inner">
            <div className="rg-brand-badge">Admission Portal</div>
            <h1 className="rg-left-title">Start your<br />academic<br />journey.</h1>
            <p className="rg-left-sub">
              Create an account to begin your application. Your details are
              used only for processing your admission.
            </p>

            {/* Decorative checklist */}
            <div className="rg-checklist">
              {['Full name', 'Email & phone', 'Secure password'].map(item => (
                <div key={item} className="rg-check-item">
                  <span className="rg-check-dot">✓</span>
                  <span className="rg-check-text">{item}</span>
                </div>
              ))}
            </div>

            <div className="rg-left-footer">
              Already have an account?{' '}
              <span className="rg-link" onClick={() => navigate('/login')}>
                Login to dashboard
              </span>
            </div>
          </div>
        </div>

        {/* ── Right panel ── */}
        <div className="rg-right">

          {/* Mobile header */}
          <div className="rg-mobile-header">
            <div className="rg-mobile-brand">Admission Portal</div>
          </div>

          {/* Step header */}
          <div className="rg-step-header">
            <div className="rg-step-icon">👤</div>
            <div>
              <div className="rg-step-title">Create your account</div>
              <div className="rg-step-sub">Fill in your details to get started</div>
            </div>
          </div>

          {/* Form body */}
          <div className="rg-form-body">

            <div className="rg-section-divider">Personal details</div>
            <div className="rg-grid2">
              <Field label="First name *" value={p.first_name} onChange={v => setP('first_name', v)} placeholder="e.g. Grace" />
              <Field label="Last name *"  value={p.last_name}  onChange={v => setP('last_name', v)}  placeholder="e.g. Wanjiku" />
            </div>
            <div className="rg-grid2">
              <Field label="Email address *" type="email" value={p.email}        onChange={v => setP('email', v)}        placeholder="name@gmail.com" />
              <Field label="Phone number *"              value={p.phone_number}  onChange={v => setP('phone_number', v)}  placeholder="07XXXXXXXX" />
            </div>
            <div className="rg-grid2">
              <PasswordField label="Password *"         value={p.password}         onChange={v => setP('password', v)} />
              <PasswordField label="Confirm password *" value={p.confirm_password} onChange={v => setP('confirm_password', v)} />
            </div>

          </div>

          {/* Footer */}
          <div className="rg-form-footer">
            {error && <div className="rg-error-msg">{error}</div>}
            <div className="rg-footer-actions">
              <span className="rg-footer-note">
                Already registered?{' '}
                <span className="rg-link" onClick={() => navigate('/login')}>Sign in</span>
              </span>
              <button
                className="rg-btn-submit"
                onClick={submit}
                disabled={loading}
              >
                {loading ? 'Creating account…' : 'Create account ✓'}
              </button>
            </div>
          </div>

        </div>
      </div>
    </>
  );
}

/* ─── CSS (original dark color scheme preserved) ──────────────── */
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500;600;700&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:        #060b14;
    --surface:   #0d1829;
    --border:    #1a2640;
    --accent:    #38bdf8;
    --accent-dim:rgba(56,189,248,0.12);
    --green:     #00d4aa;
    --green-dim: rgba(0,212,170,0.10);
    --red:       #f87171;
    --txt:       #f1f5f9;
    --muted:     #64748b;
    --soft:      #94a3b8;
  }

  /* ── Layout ── */
  .rg-root {
    display: flex;
    min-height: 100vh;
    background: var(--bg);
    font-family: 'DM Sans', sans-serif;
    color: var(--txt);
  }

  /* ── Left panel ── */
  .rg-left {
    width: 300px;
    flex-shrink: 0;
    background: linear-gradient(160deg, #0d1829 0%, #060b14 100%);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    position: sticky;
    top: 0;
    height: 100vh;
    overflow: hidden;
  }
  .rg-left::before {
    content: '';
    position: absolute;
    top: -80px; right: -80px;
    width: 280px; height: 280px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(56,189,248,0.07) 0%, transparent 70%);
    pointer-events: none;
  }
  .rg-left-inner {
    padding: 2.5rem 1.75rem;
    display: flex;
    flex-direction: column;
    height: 100%;
    position: relative;
    z-index: 1;
  }
  .rg-brand-badge {
    display: inline-block;
    padding: 4px 10px;
    background: var(--accent-dim);
    border: 1px solid rgba(56,189,248,0.25);
    border-radius: 999px;
    color: var(--accent);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: .1em;
    text-transform: uppercase;
    margin-bottom: 1.5rem;
    width: fit-content;
  }
  .rg-left-title {
    font-family: 'DM Serif Display', serif;
    font-size: 2.1rem;
    line-height: 1.15;
    color: var(--txt);
    margin-bottom: 1rem;
  }
  .rg-left-sub {
    font-size: 12.5px;
    color: var(--muted);
    line-height: 1.7;
    margin-bottom: 2rem;
  }

  /* Checklist */
  .rg-checklist { display: flex; flex-direction: column; gap: 12px; margin-bottom: auto; }
  .rg-check-item { display: flex; align-items: center; gap: 10px; }
  .rg-check-dot {
    width: 22px; height: 22px;
    border-radius: 50%;
    background: var(--green-dim);
    border: 1px solid rgba(0,212,170,0.3);
    color: var(--green);
    font-size: 10px;
    display: flex; align-items: center; justify-content: center;
    flex-shrink: 0;
  }
  .rg-check-text { font-size: 13px; color: var(--soft); }

  .rg-left-footer {
    padding-top: 1.5rem;
    border-top: 1px solid var(--border);
    font-size: 12px;
    color: var(--muted);
    margin-top: 2rem;
  }
  .rg-link { color: var(--accent); font-weight: 700; cursor: pointer; }
  .rg-link:hover { color: #7dd3fc; }

  /* ── Right panel ── */
  .rg-right {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    overflow-y: auto;
  }

  /* Mobile header */
  .rg-mobile-header {
    display: none;
    padding: 16px 20px;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
    align-items: center;
  }
  .rg-mobile-brand {
    font-size: 11px; font-weight: 700;
    color: var(--accent); letter-spacing:.08em; text-transform: uppercase;
  }

  /* Step header */
  .rg-step-header {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 1.25rem 1.75rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }
  .rg-step-icon {
    width: 42px; height: 42px;
    border-radius: 12px;
    background: var(--accent-dim);
    display: flex; align-items: center; justify-content: center;
    font-size: 20px;
    flex-shrink: 0;
  }
  .rg-step-title { font-size: 15px; font-weight: 700; color: var(--txt); }
  .rg-step-sub   { font-size: 12px; color: var(--muted); margin-top: 2px; }

  /* Form body */
  .rg-form-body {
    flex: 1;
    padding: 1.5rem 1.75rem;
    overflow-y: auto;
  }

  /* Grid */
  .rg-grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-bottom: 12px;
  }

  /* Fields */
  .rg-field { display: flex; flex-direction: column; gap: 5px; }
  .rg-label {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: .07em;
    text-transform: uppercase;
    color: var(--soft);
  }
  .rg-input {
    padding: 10px 13px;
    border-radius: 10px;
    border: 1px solid var(--border);
    background: #060b14;
    color: var(--txt);
    font-size: 13px;
    font-family: 'DM Sans', sans-serif;
    outline: none;
    width: 100%;
    transition: border-color 0.2s;
  }
  .rg-input:focus { border-color: var(--accent); }
  .rg-input::placeholder { color: #2a3d5a; }

  /* Section divider */
  .rg-section-divider {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: .09em;
    color: var(--accent);
    margin: 18px 0 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--border);
  }

  /* Footer */
  .rg-form-footer {
    padding: 1rem 1.75rem;
    border-top: 1px solid var(--border);
    background: var(--surface);
    flex-shrink: 0;
  }
  .rg-error-msg { font-size: 12px; color: var(--red); margin-bottom: 10px; }
  .rg-footer-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .rg-footer-note { font-size: 12px; color: var(--muted); }
  .rg-btn-submit {
    padding: 10px 22px; border-radius: 10px; border: none;
    background: var(--green); color: #060b14;
    cursor: pointer; font-size: 13px; font-weight: 700;
    font-family: 'DM Sans', sans-serif;
    transition: background 0.2s, transform 0.1s;
    white-space: nowrap;
  }
  .rg-btn-submit:hover:not(:disabled)  { background: #00f5c5; }
  .rg-btn-submit:active:not(:disabled) { transform: scale(0.98); }
  .rg-btn-submit:disabled { opacity: 0.6; cursor: not-allowed; }

  /* Success screen */
  .rg-success-root {
    min-height: 100vh;
    background: var(--bg);
    display: flex; align-items: center; justify-content: center;
    font-family: 'DM Sans', sans-serif;
  }
  .rg-success-card {
    text-align: center;
    padding: 3rem 2rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 20px;
    max-width: 400px;
    width: 90%;
  }
  .rg-success-icon  { font-size: 48px; margin-bottom: 1rem; }
  .rg-success-title {
    font-family: 'DM Serif Display', serif;
    font-size: 1.6rem; color: var(--txt); margin-bottom: .5rem;
  }
  .rg-success-sub {
    font-size: 13px; color: var(--muted);
    margin-bottom: 1.5rem; line-height: 1.6;
  }

  /* Redirect progress bar */
  .rg-redirect-bar {
    height: 3px;
    background: var(--border);
    border-radius: 999px;
    overflow: hidden;
  }
  .rg-redirect-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--accent), var(--green));
    border-radius: 999px;
    animation: rg-fill 2s linear forwards;
  }
  @keyframes rg-fill {
    from { width: 0%; }
    to   { width: 100%; }
  }

  /* ── Responsive ── */
  @media (max-width: 860px) {
    .rg-left { display: none; }
    .rg-mobile-header { display: flex; }
    .rg-right { min-height: 100vh; }
    .rg-grid2 { grid-template-columns: 1fr; }
    .rg-form-body  { padding: 1.25rem 1rem; }
    .rg-step-header { padding: 1rem; }
    .rg-form-footer { padding: 1rem; }
    .rg-footer-note { display: none; }
  }

  @media (max-width: 480px) {
    .rg-step-icon { display: none; }
    .rg-step-title { font-size: 14px; }
    .rg-btn-submit { font-size: 12px; padding: 9px 16px; }
  }
`;