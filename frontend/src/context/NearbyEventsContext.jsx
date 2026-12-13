import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import api from '../api';

const NearbyEventsContext = createContext();

export function isDefinitelyNearby(event, position) {
  if (event.latitude == null || event.longitude == null || event.radius_metres == null) return false;
  const { latitude, longitude, accuracy } = position.coords;
  if (![latitude, longitude, accuracy].every(Number.isFinite) || accuracy < 0) return false;
  const radians = degrees => degrees * Math.PI / 180;
  const lat1 = radians(latitude);
  const lat2 = radians(Number(event.latitude));
  const dLat = lat2 - lat1;
  const dLon = radians(Number(event.longitude) - longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  const distance = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return distance + accuracy <= event.radius_metres;
}

export function NearbyEventsProvider({ children }) {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState('');
  const [networkError, setNetworkError] = useState('');
  const [visible, setVisible] = useState(!document.hidden);
  const [alerts, setAlerts] = useState([]);
  const seen = useRef(new Set());

  const enable = useCallback(() => {
    if (!navigator.geolocation) {
      setError('Location is unavailable in this browser. Events are still available below.');
      return;
    }
    setError('');
    setNetworkError('');
    setEnabled(true);
  }, []);

  const disable = useCallback(() => {
    setEnabled(false);
    setAlerts([]);
    setError('');
    setNetworkError('');
  }, []);

  useEffect(() => {
    setEnabled(false);
    setAlerts([]);
    setError('');
    setNetworkError('');
    seen.current = new Set();
  }, [user?.id]);

  useEffect(() => {
    const changeVisibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', changeVisibility);
    return () => document.removeEventListener('visibilitychange', changeVisibility);
  }, []);

  useEffect(() => {
    if (!enabled || !visible || user?.role !== 'STUDENT') return undefined;
    let active = true;
    let position = null;
    let events = [];
    let watchId;
    const onPosition = result => {
      if (!active) return;
      position = result;
      setError('');
      check();
    };
    const onLocationError = locationError => {
      if (!active) return;
      position = null;
      setError(locationError.code === 1
        ? 'Location permission was denied. Allow it in your browser settings to try again.'
        : 'Location is unavailable or inaccurate. Events are still available without it.');
      if (locationError.code === 1) setEnabled(false);
    };
    const check = () => {
      if (!active || document.hidden || !position || Date.now() - position.timestamp > 120000) return;
      const now = Date.now();
      const nearby = events.filter(event => Date.parse(event.ends_at) > now && !seen.current.has(event.id) && isDefinitelyNearby(event, position));
      if (nearby.length) {
        nearby.forEach(event => seen.current.add(event.id));
        setAlerts(previous => [...previous, ...nearby]);
      }
    };
    const refresh = async () => {
      try {
        const response = await api.get('/auth/campus-events/');
        if (!active) return;
        events = response.data;
        const current = new Map(events.map(event => [event.id, event]));
        setAlerts(previous => previous.filter(event => current.has(event.id)).map(event => current.get(event.id)));
        setNetworkError('');
        check();
      } catch {
        if (!active) return;
        events = [];
        setAlerts([]);
        setNetworkError('Could not refresh nearby events. Alerts will resume when the connection is restored.');
      }
    };
    try {
      watchId = navigator.geolocation.watchPosition(
        onPosition,
        onLocationError,
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 },
      );
    } catch {
      setError('Location could not be started in this browser.');
      setEnabled(false);
      return undefined;
    }
    refresh();
    const timer = window.setInterval(() => {
      navigator.geolocation.getCurrentPosition(onPosition, onLocationError, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
      refresh();
    }, 60000);
    return () => {
      active = false;
      position = null;
      navigator.geolocation.clearWatch(watchId);
      window.clearInterval(timer);
    };
  }, [enabled, visible, user?.id, user?.role]);

  return (
    <NearbyEventsContext.Provider value={{ enabled, enable, disable, error: error || networkError }}>
      {children}
      {alerts.length > 0 && <aside aria-live="polite" style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 1000, background: '#12304a', color: '#fff', padding: 16, borderRadius: 8, maxWidth: 350 }}>
        <strong>Nearby campus events</strong>
        {alerts.map(event => <p key={event.id}>{event.title} — {event.venue}</p>)}
        <button type="button" onClick={() => setAlerts([])}>Dismiss</button>
      </aside>}
    </NearbyEventsContext.Provider>
  );
}

export const useNearbyEvents = () => useContext(NearbyEventsContext);
