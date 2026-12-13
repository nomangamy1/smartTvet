import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const card = { background: '#fff', color: '#17324d', border: '1px solid #cbdceb', borderRadius: 8, padding: 18, marginBottom: 16 };
const input = { padding: 7, margin: 4, maxWidth: '100%' };
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const types = ['LAB', 'WORKSHOP', 'STUDIO', 'KITCHEN', 'CLINIC', 'GARAGE', 'FARM', 'LIBRARY', 'CLASSROOM', 'FIELD'];
const conditions = ['EXCELLENT', 'GOOD', 'FAIR', 'POOR', 'CONDEMNED'];
const statuses = ['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'DECOMMISSIONED'];
const errorText = error => error.response?.data ? JSON.stringify(error.response.data) : 'Request failed. Please try again.';

export default function WorkshopManagementPage() {
  const { user } = useAuth();
  const hod = user?.role === 'HOD';
  const canEdit = hod || user?.role === 'TRAINER';
  const home = hod ? '/dashboard/hod' : user?.role === 'TRAINER' ? '/dashboard/trainer' : user?.role === 'REGISTRAR' ? '/dashboard/registrar' : '/dashboard/principal';
  const [spaces, setSpaces] = useState([]);
  const [assets, setAssets] = useState([]);
  const [faults, setFaults] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [space, setSpace] = useState({ name: '', code: '', workshop_type: 'LAB', capacity: 25, location: '' });
  const [editing, setEditing] = useState(null);
  const [asset, setAsset] = useState({ workshop: '', name: '', asset_number: '', condition: 'GOOD', status: 'AVAILABLE' });
  const [fault, setFault] = useState({ equipment: '', description: '' });
  const [links, setLinks] = useState({});
  const [warnings, setWarnings] = useState(null);
  const [confirmed, setConfirmed] = useState([]);
  const [resolutions, setResolutions] = useState({});

  const load = async () => {
    const responses = await Promise.all(['spaces', 'assets', 'faults', 'timetable-lessons'].map(path => api.get(`/workshop/${path}/`)));
    setSpaces(responses[0].data); setAssets(responses[1].data); setFaults(responses[2].data); setLessons(responses[3].data);
  };
  useEffect(() => {
    load().catch(err => setError(errorText(err))).finally(() => setLoading(false));
  }, []);
  const save = async action => {
    setBusy(true); setError(''); setNotice('');
    try { await action(); await load(); setNotice('Saved.'); }
    catch (err) { setError(errorText(err)); }
    finally { setBusy(false); }
  };
  const link = async (lessonId, workshopId, confirmations = []) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await api.post(`/workshop/timetable-lessons/${lessonId}/link/`, { workshop: workshopId, confirmed_conflicts: confirmations });
      setWarnings(null); setConfirmed([]); await load(); setNotice('Lesson linked to the space.');
    } catch (err) {
      if (Array.isArray(err.response?.data?.conflicts) && err.response.data.conflicts.length) {
        setWarnings({ lessonId, workshopId, ids: err.response.data.conflicts }); setConfirmed([]);
      } else setError(errorText(err));
    } finally { setBusy(false); }
  };

  return <DashboardLayout title="Labs and workshops" subtitle="Department spaces, equipment and timetable reservations" lightContent
    navItems={[{ icon: '⬡', label: 'Dashboard', path: home }, { icon: '🔧', label: 'Labs and workshops', path: `${home}/workshop` }]}>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {loading ? <p>Loading…</p> : <>
      <section style={card}><h2>Spaces</h2>
        <p>Spaces belong to one department. Shared spaces are not supported yet.</p>
        {spaces.length === 0 && <p>No accessible spaces.</p>}
        {spaces.map(item => <p key={item.id}><strong>{item.code} — {item.name}</strong> · {item.workshop_type} · capacity {item.capacity} · {item.location || 'Location not set'} · {item.is_active ? 'Active' : 'Inactive'}
          {hod && <button type="button" disabled={busy} onClick={() => setEditing({ id: item.id, name: item.name, code: item.code, workshop_type: item.workshop_type, capacity: item.capacity, location: item.location, description: item.description })}>Edit</button>}
          {hod && <button disabled={busy} onClick={() => save(() => api.patch(`/workshop/spaces/${item.id}/`, { is_active: !item.is_active }))}>{item.is_active ? 'Deactivate' : 'Reactivate'}</button>}</p>)}
        {editing && <form onSubmit={event => { event.preventDefault(); save(async () => { await api.patch(`/workshop/spaces/${editing.id}/`, editing); setEditing(null); }); }}>
          <h3>Edit space</h3>
          <label>Name <input style={input} required value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} /></label>
          <label>Code <input style={input} required value={editing.code} onChange={e => setEditing({ ...editing, code: e.target.value })} /></label>
          <label>Type <select style={input} value={editing.workshop_type} onChange={e => setEditing({ ...editing, workshop_type: e.target.value })}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
          <label>Capacity <input style={input} type="number" min="1" required value={editing.capacity} onChange={e => setEditing({ ...editing, capacity: e.target.value })} /></label>
          <label>Location <input style={input} value={editing.location} onChange={e => setEditing({ ...editing, location: e.target.value })} /></label>
          <button disabled={busy}>Save space</button> <button type="button" onClick={() => setEditing(null)}>Cancel</button>
        </form>}
        {hod && <form onSubmit={event => { event.preventDefault(); save(() => api.post('/workshop/spaces/', space)); }}>
          <h3>Add space</h3>
          <label>Name <input style={input} required value={space.name} onChange={e => setSpace({ ...space, name: e.target.value })} /></label>
          <label>Code <input style={input} required value={space.code} onChange={e => setSpace({ ...space, code: e.target.value })} /></label>
          <label>Type <select style={input} value={space.workshop_type} onChange={e => setSpace({ ...space, workshop_type: e.target.value })}>{types.map(type => <option key={type}>{type}</option>)}</select></label>
          <label>Capacity <input style={input} type="number" min="1" required value={space.capacity} onChange={e => setSpace({ ...space, capacity: e.target.value })} /></label>
          <label>Location <input style={input} value={space.location} onChange={e => setSpace({ ...space, location: e.target.value })} /></label>
          <button disabled={busy}>Add space</button>
        </form>}
      </section>
      <section style={card}><h2>Equipment</h2>
        {assets.length === 0 && <p>No equipment recorded.</p>}
        {assets.map(item => <p key={item.id}>{item.asset_number} · {item.name} · {spaces.find(s => s.id === item.workshop)?.name} · {item.condition} · {item.status}
          {canEdit && <label> Status <select style={input} disabled={busy} value={item.status} onChange={e => save(() => api.patch(`/workshop/assets/${item.id}/`, { status: e.target.value }))}>{statuses.map(value => <option key={value}>{value}</option>)}</select></label>}
          {canEdit && <label> Condition <select style={input} disabled={busy} value={item.condition} onChange={e => save(() => api.patch(`/workshop/assets/${item.id}/`, { condition: e.target.value }))}>{conditions.map(value => <option key={value}>{value}</option>)}</select></label>}
        </p>)}
        {canEdit && <form onSubmit={event => { event.preventDefault(); save(() => api.post('/workshop/assets/', asset)); }}>
          <h3>Add equipment</h3>
          <label>Space <select style={input} required value={asset.workshop} onChange={e => setAsset({ ...asset, workshop: e.target.value })}><option value="">Select</option>{spaces.filter(s => s.is_active).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <label>Name <input style={input} required value={asset.name} onChange={e => setAsset({ ...asset, name: e.target.value })} /></label>
          <label>Asset number <input style={input} required value={asset.asset_number} onChange={e => setAsset({ ...asset, asset_number: e.target.value })} /></label>
          <button disabled={busy}>Add equipment</button>
        </form>}
      </section>
      <section style={card}><h2>Timetable reservations</h2>
        <p>Published lessons linked by the HOD reserve a space for their weekly term dates. Replacing a timetable requires linking its new lessons again.</p>
        {lessons.length === 0 && <p>No lessons available.</p>}
        {lessons.map(item => <div key={item.id} style={{ borderTop: '1px solid #d5e2ec', padding: 8 }}>
          {days[item.weekday]} {item.start.slice(0, 5)}–{item.end.slice(0, 5)} · {item.class_code} · {item.unit} · {item.trainer} · PDF venue: {item.venue} · {item.starts_on} to {item.ends_on}
          <div>Linked space: {spaces.find(s => s.id === item.workshop)?.name || 'Not linked'}</div>
          {hod && <><select aria-label={`Space for lesson ${item.id}`} style={input} value={links[item.id] || ''} onChange={e => { setLinks({ ...links, [item.id]: e.target.value }); setWarnings(null); setConfirmed([]); }}>
            <option value="">Select space</option>{spaces.filter(s => s.is_active).map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}</select>
            <button type="button" disabled={busy || !links[item.id]} onClick={() => link(item.id, links[item.id])}>Link lesson</button>
            {item.workshop && <button type="button" disabled={busy} onClick={() => save(async () => { await api.delete(`/workshop/timetable-lessons/${item.id}/link/`); setWarnings(null); setConfirmed([]); })}>Unlink lesson</button>}</>}
        </div>)}
        {warnings && <div role="alert"><p>Confirm each intentional overlap before linking:</p>{warnings.ids.map(id => {
          const other = lessons.find(item => item.id === id);
          return <p key={id}><label><input type="checkbox" checked={confirmed.includes(id)} onChange={e => setConfirmed(e.target.checked ? [...confirmed, id] : confirmed.filter(value => value !== id))} /> Lesson {id}: {other ? `${other.class_code}, ${other.unit}, ${days[other.weekday]} ${other.start.slice(0, 5)}–${other.end.slice(0, 5)}` : 'overlapping reservation'} is an intentional overlap.</label></p>;
        })}<button disabled={busy || warnings.ids.some(id => !confirmed.includes(id))} onClick={() => link(warnings.lessonId, warnings.workshopId, confirmed)}>Confirm and link</button></div>}
      </section>
      <section style={card}><h2>Maintenance faults</h2>
        <p>A fault report does not automatically change an equipment status. Review safety and set its status separately.</p>
        {faults.length === 0 && <p>No faults recorded.</p>}
        {faults.map(item => <div key={item.id} style={{ borderTop: '1px solid #d5e2ec', padding: 8 }}>
          <p>{assets.find(a => a.id === item.equipment)?.name} · {item.description} · Reported by {item.reporter} · {item.resolved_at ? `Resolved: ${item.resolution}` : 'Open'}</p>
          {hod && !item.resolved_at && <form onSubmit={event => { event.preventDefault(); save(() => api.post(`/workshop/faults/${item.id}/resolve/`, { resolution: resolutions[item.id] })); }}>
            <label>Resolution <input style={input} required value={resolutions[item.id] || ''} onChange={e => setResolutions({ ...resolutions, [item.id]: e.target.value })} /></label><button disabled={busy}>Resolve</button>
          </form>}
        </div>)}
        {canEdit && <form onSubmit={event => { event.preventDefault(); save(() => api.post('/workshop/faults/', fault)); }}>
          <h3>Report fault</h3>
          <label>Equipment <select style={input} required value={fault.equipment} onChange={e => setFault({ ...fault, equipment: e.target.value })}><option value="">Select</option>{assets.map(item => <option key={item.id} value={item.id}>{item.asset_number} — {item.name}</option>)}</select></label>
          <label>Description <input style={input} required maxLength={2000} value={fault.description} onChange={e => setFault({ ...fault, description: e.target.value })} /></label>
          <button disabled={busy}>Report fault</button>
        </form>}
      </section>
    </>}
  </DashboardLayout>;
}
