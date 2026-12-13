import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../api';

export default function StudentCheckIn() {
  const location = useLocation();
  const [code, setCode] = useState(() => new URLSearchParams(location.hash.slice(1)).get('checkin') || '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const response = await api.post('/attendance/check-in/', { code: code.trim() });
      setMessage(response.data.message);
      setCode('');
      window.history.replaceState(window.history.state, '', `${location.pathname}${location.search}`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not check in. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ background:'#080e1c', border:'1px solid #1e2d40', borderRadius:12, padding:20, marginBottom:20 }}>
      <h2>Class check-in</h2>
      <p>Scan the trainer’s QR code or enter the code shown in class. Your trainer must review the register.</p>
      <label htmlFor="attendance-code">Check-in code</label>
      <input id="attendance-code" value={code} onChange={event => setCode(event.target.value)} autoComplete="off" maxLength={16} style={{ display:'block', margin:'8px 0', padding:10 }} />
      <button type="submit" disabled={saving || !code.trim()}>{saving ? 'Checking in...' : 'Check in'}</button>
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
