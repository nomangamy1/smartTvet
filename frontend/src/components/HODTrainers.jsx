import { useCallback, useEffect, useState } from 'react';
import api from '../api';

export default function HODTrainers() {
  const [trainers, setTrainers] = useState([]);
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await api.get('/auth/hod/trainers/');
    setTrainers(response.data);
  }, []);
  useEffect(() => { load().catch(e => setError(e.response?.data?.detail || 'Could not load trainers.')); }, [load]);

  const run = async action => {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await action();
      await load();
      setMessage(response.data.message);
      return true;
    } catch (e) {
      const data = e.response?.data;
      setError(data?.error || data?.detail || (data && Object.entries(data).map(([field, value]) => `${field}: ${value}`).join('; ')) || 'Request failed.');
      return false;
    } finally {
      setBusy(false);
    }
  };

  return <section style={{ color: '#e2e8f0', background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 16, padding: 20 }}>
    <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>Department trainers</h2>
    <p style={{ margin: '0 0 18px', color: '#94a3b8', fontSize: 13, lineHeight: 1.55 }}>Invite trainers by email. Deactivation ends their existing sessions; class-teacher assignments remain visible for replacement.</p>
    {error && <p role="alert" style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.22)', borderRadius: 9, padding: 12 }}>{error}</p>}
    {message && <p role="status" style={{ color: '#34d399', background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.22)', borderRadius: 9, padding: 12 }}>{message}</p>}
    <form style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end', marginBottom: 18, padding: 16, background: '#0d1526', border: '1px solid #20304a', borderRadius: 12 }} onSubmit={async e => {
      e.preventDefault();
      if (await run(() => api.post('/auth/hod/trainers/', form))) setForm({ first_name: '', last_name: '', email: '' });
    }}>
      {[
        ['first_name', 'First name', 'text'],
        ['last_name', 'Last name', 'text'],
        ['email', 'Email', 'email'],
      ].map(([field, title, type]) => <label key={field} style={{ display: 'grid', gap: 7, color: '#a8c3d9', fontSize: 12, fontWeight: 700 }}>{title}{' '}
        <input required type={type} value={form[field]} onChange={e => setForm({ ...form, [field]: e.target.value })} style={{ width: '100%', boxSizing: 'border-box', padding: '11px 12px', background: '#080e1c', border: '1px solid #334155', borderRadius: 9, color: '#fff' }} />
      </label>)}
      <button disabled={busy} style={{ minHeight: 42, padding: '10px 16px', background: '#2563eb', border: '1px solid #3b82f6', borderRadius: 9, color: '#fff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>Send invitation</button>
    </form>
    <div style={{ display: 'grid', gap: 10 }}>{trainers.map(trainer => <div key={trainer.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '14px 16px', background: '#0d1526', border: '1px solid #20304a', borderRadius: 12 }}>
      <div>
        <div style={{ fontWeight: 750 }}>{trainer.full_name}</div>
        <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 3 }}>{trainer.email}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ color: trainer.is_active ? '#34d399' : '#f87171', background: trainer.is_active ? 'rgba(52,211,153,0.08)' : 'rgba(248,113,113,0.08)', borderRadius: 999, padding: '5px 9px', fontSize: 11, fontWeight: 800 }}>{trainer.is_active ? 'ACTIVE' : 'INACTIVE'}</span>
      <button style={{ padding: '8px 10px', background: 'transparent', border: '1px solid #334155', borderRadius: 8, color: '#e2e8f0', cursor: 'pointer' }} disabled={busy} onClick={() => {
        if (window.confirm(`${trainer.is_active ? 'Deactivate' : 'Reactivate'} ${trainer.full_name}?`)) {
          run(() => api.patch(`/auth/hod/trainers/${trainer.id}/`, { is_active: !trainer.is_active }));
        }
      }}>{trainer.is_active ? 'Deactivate' : 'Reactivate'}</button>{' '}
      {trainer.is_active && <button disabled={busy} onClick={() => {
        if (window.confirm(`Send a password setup link to ${trainer.full_name}?`)) {
          run(() => api.post(`/auth/hod/trainers/${trainer.id}/reset-password/`));
        }
      }} style={{ padding: '8px 10px', background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.35)', borderRadius: 8, color: '#60a5fa', cursor: 'pointer' }}>Send password link</button>}
      </div>
    </div>)}</div>
  </section>;
}
