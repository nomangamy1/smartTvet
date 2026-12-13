import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api';

export default function SetPasswordPage() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const uid = params.get('uid');
  const token = params.get('token');
  const transfer = params.get('transfer');

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      if (transfer) {
        await api.post('/auth/principal-transfer/accept/', { token: transfer, password });
      } else {
        await api.post('/auth/set-password/', { uid, token, password });
      }
      setPassword('');
      setConfirmation('');
      setDone(true);
    } catch (requestError) {
      const message = requestError.response?.data?.error;
      setError(Array.isArray(message) ? message.join(' ') : message || 'Could not set your password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#194e7d', color: '#17324d', fontFamily: 'system-ui, sans-serif', padding: 20, boxSizing: 'border-box' }}>
      <section style={{ width: '100%', maxWidth: 420, boxSizing: 'border-box', padding: 30, background: '#fff', borderRadius: 12 }}>
        <h1>{transfer ? 'Accept Principal handover' : 'Set your password'}</h1>
        {done ? <p>{transfer ? 'Handover complete.' : 'Password set.'} <Link to="/login">Sign in</Link>.</p> : !transfer && (!uid || !token) ? (
          <p role="alert">This link is invalid. Ask the Principal to send another.</p>
        ) : (
          <form onSubmit={submit} style={{ display: 'grid', gap: 14 }}>
            <p>{transfer ? 'Set a password to accept the Principal role. The current Principal will be changed when you submit.' : 'Choose a password for your staff account.'}</p>
            {error && <p role="alert" style={{ color: '#b91c1c' }}>{error}</p>}
            <label>New password <input type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
            <label>Confirm password <input type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required /></label>
            <button disabled={loading}>{loading ? 'Saving…' : 'Set password'}</button>
          </form>
        )}
      </section>
    </main>
  );
}
