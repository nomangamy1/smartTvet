import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useNearbyEvents } from '../context/NearbyEventsContext';
import api from '../api';

const emptyForm = {
  title: '', description: '', venue: '', starts_at: '', ends_at: '',
  latitude: '', longitude: '', radius_metres: '', audience_all: true, departments: [],
};
const inputStyle = { display: 'block', margin: '6px 0 14px', padding: 8, maxWidth: '100%', width: 400 };
const buttonStyle = { padding: '8px 14px', marginRight: 8, marginBottom: 8, cursor: 'pointer' };

function localDateTime(value) {
  const date = new Date(value);
  const pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function errorText(error) {
  const data = error.response?.data;
  if (!data) return 'The request failed. Please try again.';
  if (typeof data === 'string') return data;
  return Object.entries(data).map(([field, value]) => `${field}: ${Array.isArray(value) ? value.join(', ') : value}`).join(' ');
}

export default function CampusEventsPage() {
  const { user } = useAuth();
  const nearby = useNearbyEvents();
  const isStudent = user?.role === 'STUDENT';
  const isHod = user?.role === 'HOD';
  const home = isStudent ? '/dashboard/student' : isHod ? '/dashboard/hod' : user?.role === 'REGISTRAR' ? '/dashboard/registrar' : '/dashboard/principal';
  const [events, setEvents] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [listError, setListError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadEvents = useCallback(async () => {
    try {
      const response = await api.get('/auth/campus-events/');
      setEvents(response.data);
      setListError('');
    } catch (requestError) {
      setEvents([]);
      setListError(errorText(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
    const timer = window.setInterval(loadEvents, 60000);
    return () => window.clearInterval(timer);
  }, [loadEvents]);

  useEffect(() => {
    if (isStudent) return;
    api.get('/auth/campus-events/departments/')
      .then(response => {
        setDepartments(response.data);
        if (isHod && response.data.length === 1) {
          setForm(previous => ({ ...previous, audience_all: false, departments: [response.data[0].id] }));
        }
      })
      .catch(requestError => setError(errorText(requestError)));
  }, [isStudent, isHod]);

  const reset = () => {
    setEditing(null);
    setForm({ ...emptyForm, audience_all: !isHod, departments: isHod ? departments.map(department => department.id) : [] });
  };
  const edit = event => {
    setEditing(event.id);
    setForm({
      title: event.title, description: event.description, venue: event.venue,
      starts_at: localDateTime(event.starts_at), ends_at: localDateTime(event.ends_at),
      latitude: event.latitude ?? '', longitude: event.longitude ?? '',
      radius_metres: event.radius_metres ?? '', audience_all: event.audience_all, departments: event.departments,
    });
  };
  const submit = async event => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      ...form,
      starts_at: new Date(form.starts_at).toISOString(),
      ends_at: new Date(form.ends_at).toISOString(),
      latitude: form.latitude === '' ? null : form.latitude,
      longitude: form.longitude === '' ? null : form.longitude,
      radius_metres: form.radius_metres === '' ? null : form.radius_metres,
      departments: form.audience_all ? [] : form.departments,
    };
    try {
      if (editing) await api.put(`/auth/campus-events/${editing}/`, payload);
      else await api.post('/auth/campus-events/', payload);
      reset();
      await loadEvents();
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };
  const cancel = async id => {
    if (!window.confirm('Cancel this event? It will disappear from students’ event lists.')) return;
    try {
      await api.post(`/auth/campus-events/${id}/cancel/`);
      if (editing === id) reset();
      await loadEvents();
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };
  const change = event => setForm(previous => ({ ...previous, [event.target.name]: event.target.value }));
  const toggleDepartment = id => setForm(previous => ({
    ...previous, departments: previous.departments.includes(id)
      ? previous.departments.filter(item => item !== id) : [...previous.departments, id],
  }));
  const nav = [{ icon: '⬡', label: 'Dashboard', path: home }, { icon: '📍', label: 'Campus Events', path: '/dashboard/events' }];

  return <DashboardLayout navItems={nav} title="Campus Events" subtitle="Events for your campus and department">
    {isStudent && <section>
      <h2>Nearby event alerts</h2>
      <p>Optional: check your location on this device for nearby events. Your coordinates are not sent to SmartTVET or stored. Alerts appear once per event while this app is open and visible; they are not background notifications or proof of attendance. Location accuracy varies.</p>
      <button style={buttonStyle} type="button" onClick={nearby.enabled ? nearby.disable : nearby.enable}>
        {nearby.enabled ? 'Stop nearby alerts' : 'Enable nearby alerts'}
      </button>
      {nearby.error && <p role="alert">{nearby.error}</p>}
      {nearby.enabled && <p>Nearby alerts are enabled for this visit.</p>}
    </section>}
    {!isStudent && <section>
      <h2>{editing ? 'Edit event' : 'Publish an event'}</h2>
      <p>Location is optional. For nearby alerts, enter the event venue coordinates and radius in metres. Only enter public event-location information.</p>
      <form onSubmit={submit}>
        <label>Title<input style={inputStyle} name="title" value={form.title} onChange={change} maxLength={150} required /></label>
        <label>Description<textarea style={inputStyle} name="description" value={form.description} onChange={change} maxLength={2000} /></label>
        <label>Venue<input style={inputStyle} name="venue" value={form.venue} onChange={change} maxLength={150} required /></label>
        <label>Starts<input style={inputStyle} type="datetime-local" name="starts_at" value={form.starts_at} onChange={change} required /></label>
        <label>Ends<input style={inputStyle} type="datetime-local" name="ends_at" value={form.ends_at} onChange={change} required /></label>
        <label>Event latitude<input style={inputStyle} type="number" step="0.000001" min="-90" max="90" name="latitude" value={form.latitude} onChange={change} /></label>
        <label>Event longitude<input style={inputStyle} type="number" step="0.000001" min="-180" max="180" name="longitude" value={form.longitude} onChange={change} /></label>
        <label>Radius in metres<input style={inputStyle} type="number" min="20" max="10000" name="radius_metres" value={form.radius_metres} onChange={change} /></label>
        {!isHod && <fieldset>
          <legend>Audience</legend>
          <label><input type="radio" name="audience" checked={form.audience_all} onChange={() => setForm(previous => ({ ...previous, audience_all: true }))} /> All students</label>{' '}
          <label><input type="radio" name="audience" checked={!form.audience_all} onChange={() => setForm(previous => ({ ...previous, audience_all: false }))} /> Selected departments</label>
          {!form.audience_all && departments.map(department => <label key={department.id} style={{ display: 'block' }}>
            <input type="checkbox" checked={form.departments.includes(department.id)} onChange={() => toggleDepartment(department.id)} /> {department.name}
          </label>)}
        </fieldset>}
        {isHod && <p>Audience: your department only.</p>}
        <button style={buttonStyle} type="submit" disabled={saving || (isHod && departments.length !== 1)}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Publish'}</button>
        {editing && <button style={buttonStyle} type="button" onClick={reset}>Discard changes</button>}
      </form>
    </section>}
    {error && <p role="alert" style={{ color: '#f87171' }}>{error}</p>}
    {listError && <p role="alert" style={{ color: '#f87171' }}>{listError}</p>}
    <section>
      <h2>Upcoming and current events</h2>
      {loading ? <p>Loading events…</p> : events.length === 0 ? <p>No events available.</p> : events.map(event => <article key={event.id} style={{ border: '1px solid #1e2d40', padding: 16, marginBottom: 12, borderRadius: 8 }}>
        <h3>{event.title}</h3>
        <p>{event.description}</p>
        <p>{event.venue} · {new Date(event.starts_at).toLocaleString()} – {new Date(event.ends_at).toLocaleString()}</p>
        <p>Audience: {event.audience_all ? 'All students' : event.department_names.join(', ')}</p>
        {event.can_manage && <><button style={buttonStyle} type="button" onClick={() => edit(event)}>Edit</button><button style={buttonStyle} type="button" onClick={() => cancel(event.id)}>Cancel event</button></>}
      </article>)}
    </section>
  </DashboardLayout>;
}
