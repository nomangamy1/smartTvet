import { useCallback, useEffect, useState } from 'react';
import api from '../api';

export default function TeachingAssignments() {
  const [schedules, setSchedules] = useState([]);
  const [units, setUnits] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [form, setForm] = useState({ schedule: '', unit: '', trainer: '' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [s, u, t, a] = await Promise.all([
      api.get('/programmes/hod/schedules/'),
      api.get('/programmes/hod/units/'),
      api.get('/auth/hod/trainers/'),
      api.get('/programmes/hod/teaching-assignments/'),
    ]);
    setSchedules(s.data);
    setUnits(u.data);
    setTrainers(t.data);
    setAssignments(a.data);
  }, []);

  useEffect(() => { load().catch(() => setError('Could not load teaching assignments.')); }, [load]);
  const selected = schedules.find(schedule => String(schedule.id) === form.schedule);
  const availableUnits = units.filter(unit => selected?.units.includes(unit.id));
  const run = async action => {
    setBusy(true); setError(''); setMessage('');
    try {
      await action();
      await load();
      setMessage('Assignment updated.');
    } catch (e) {
      const data = e.response?.data;
      setError(data?.detail || (data && Object.entries(data).map(([field, value]) => `${field}: ${value}`).join('; ')) || 'Could not update assignments.');
    } finally {
      setBusy(false);
    }
  };

  return <section style={{ color: '#e2e8f0', background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 16, padding: 20 }}>
    <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>Class and unit trainers</h2>
    <p style={{ margin: '0 0 18px', color: '#94a3b8', fontSize: 13, lineHeight: 1.55 }}>Assign one or more trainers to a scheduled unit. Class teachers remain a separate role.</p>
    {error && <p role="alert" style={{ color: '#f87171', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.22)', borderRadius: 9, padding: 12 }}>{error}</p>}
    {message && <p role="status" style={{ color: '#34d399', background: 'rgba(52,211,153,0.08)', border: '1px solid rgba(52,211,153,0.22)', borderRadius: 9, padding: 12 }}>{message}</p>}
    <form style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end', marginBottom: 18, padding: 16, background: '#0d1526', border: '1px solid #20304a', borderRadius: 12 }} onSubmit={e => { e.preventDefault(); run(() => api.post('/programmes/hod/teaching-assignments/', form)); }}>
      <label style={{ display: 'grid', gap: 7, color: '#a8c3d9', fontSize: 12, fontWeight: 700 }}>Class and module{' '}
        <select required value={form.schedule} onChange={e => setForm({ ...form, schedule: e.target.value, unit: '' })} style={{ width: '100%', padding: '11px 12px', background: '#080e1c', border: '1px solid #334155', borderRadius: 9, color: '#fff' }}>
          <option value="">Select a schedule</option>
          {schedules.map(s => <option key={s.id} value={s.id}>{s.class_code} — {s.module_name}</option>)}
        </select>
      </label>{' '}
      <label style={{ display: 'grid', gap: 7, color: '#a8c3d9', fontSize: 12, fontWeight: 700 }}>Unit{' '}
        <select required value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })} style={{ width: '100%', padding: '11px 12px', background: '#080e1c', border: '1px solid #334155', borderRadius: 9, color: '#fff' }}>
          <option value="">Select a unit</option>
          {availableUnits.map(u => <option key={u.id} value={u.id}>{u.unit_code} — {u.unit_name}</option>)}
        </select>
      </label>{' '}
      <label style={{ display: 'grid', gap: 7, color: '#a8c3d9', fontSize: 12, fontWeight: 700 }}>Trainer{' '}
        <select required value={form.trainer} onChange={e => setForm({ ...form, trainer: e.target.value })} style={{ width: '100%', padding: '11px 12px', background: '#080e1c', border: '1px solid #334155', borderRadius: 9, color: '#fff' }}>
          <option value="">Select a trainer</option>
          {trainers.filter(t => t.is_active).map(t => <option key={t.id} value={t.id}>{t.full_name || t.email}</option>)}
        </select>
      </label>{' '}
      <button disabled={busy} style={{ minHeight: 42, padding: '10px 16px', background: '#2563eb', border: '1px solid #3b82f6', borderRadius: 9, color: '#fff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer' }}>Assign trainer</button>
    </form>
    {!schedules.length && <p style={{ color: '#94a3b8', background: '#0d1526', border: '1px solid #20304a', borderRadius: 12, padding: 14 }}>Set up a class module and its units before assigning trainers.</p>}
    <h3 style={{ margin: '20px 0 10px', fontSize: 15 }}>Current assignments</h3>
    {!assignments.length && <p style={{ color: '#94a3b8', textAlign: 'center', padding: 24, border: '1px dashed #20304a', borderRadius: 12 }}>No assignments yet.</p>}
    <div style={{ display: 'grid', gap: 10 }}>{assignments.map(a => <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '14px 16px', background: '#0d1526', border: '1px solid #20304a', borderRadius: 12 }}>
      <div>
        <strong>{a.class_code} — {a.module_name}</strong>
        <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 4 }}>{a.unit_code} · {a.unit_name} · {a.trainer_name}{!a.trainer_active ? ' (inactive)' : ''}</div>
      </div>
      <button disabled={busy} style={{ padding: '8px 11px', background: 'rgba(248,113,113,0.08)', border: '1px solid rgba(248,113,113,0.28)', borderRadius: 8, color: '#f87171', cursor: 'pointer' }} onClick={() => {
        if (window.confirm(`Remove this assignment for ${a.trainer_name}?`)) {
          run(() => api.delete(`/programmes/hod/teaching-assignments/${a.id}/`));
        }
      }}>Remove</button>
    </div>)}</div>
  </section>;
}
