/**
 * NotificationBell.jsx
 * Bell icon shown in DashboardLayout navbar.
 * Polls every 30 seconds for new notifications.
 * Clicking opens a dropdown with all notifications.
 */
import { useState, useEffect, useRef, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const TYPE_ICON = {
  RESULT:      '🎓',
  ATTACHMENT:  '🏭',
  APPLICATION: '📋',
  FEE:         '💰',
  KNOWLEDGE:   '🧠',
  PASSWORD:    '🔐',
  ATTENDANCE:  '📅',
  SYSTEM:      '⚙️',
  GENERAL:     '🔔',
};

const TYPE_COLOR = {
  RESULT:      '#3b82f6',
  ATTACHMENT:  '#00d4aa',
  APPLICATION: '#a78bfa',
  FEE:         '#f472b6',
  KNOWLEDGE:   '#f59e0b',
  PASSWORD:    '#ef4444',
  ATTENDANCE:  '#f59e0b',
  SYSTEM:      '#4a6080',
  GENERAL:     '#4a6080',
};

export default function NotificationBell() {
  const [data, setData]         = useState({ unread_count: 0, notifications: [] });
  const [open, setOpen]         = useState(false);
  const [loading, setLoading]   = useState(false);
  const dropRef                 = useRef();
  const navigate                = useNavigate();
  const { user }                = useContext(AuthContext);

  const load = () => {
    api.get('/auth/notifications/').then(r => setData(r.data)).catch(() => {});
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const markRead = async (notif) => {
    if (!notif.is_read) {
      await api.post(`/auth/notifications/${notif.id}/read/`).catch(() => {});
      load();
    }
    if (notif.link) {
      navigate(notif.link);
      setOpen(false);
    }
  };

  const markAllRead = async () => {
    await api.post('/auth/notifications/mark-all-read/').catch(() => {});
    load();
  };

  const timeAgo = (iso) => {
    const diff = Date.now() - new Date(iso).getTime();
    const m    = Math.floor(diff / 60000);
    const h    = Math.floor(m / 60);
    const d    = Math.floor(h / 24);
    if (m < 1)  return 'just now';
    if (m < 60) return `${m}m ago`;
    if (h < 24) return `${h}h ago`;
    return `${d}d ago`;
  };

  return (
    <div ref={dropRef} style={{ position:'relative' }}>
      {/* Bell button */}
      <button
        onClick={() => { setOpen(!open); if (!open) load(); }}
        style={{ position:'relative', background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'7px 10px', cursor:'pointer', color:'#94a3b8', fontSize:'1rem', display:'flex', alignItems:'center' }}
      >
        🔔
        {data.unread_count > 0 && (
          <span style={{ position:'absolute', top:-4, right:-4, background:'#ef4444', color:'#fff', borderRadius:'50%', width:18, height:18, fontSize:'0.6rem', fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center' }}>
            {data.unread_count > 9 ? '9+' : data.unread_count}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div style={{ position:'absolute', right:0, top:'calc(100% + 8px)', width:340, background:'#080e1c', border:'1px solid #1e2d40', borderRadius:12, boxShadow:'0 8px 32px rgba(0,0,0,0.5)', zIndex:1000, overflow:'hidden' }}>
          {/* Header */}
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 16px', borderBottom:'1px solid #111e30' }}>
            <span style={{ fontSize:'0.82rem', fontWeight:700, color:'#fff' }}>Notifications {data.unread_count > 0 && <span style={{ color:'#ef4444' }}>({data.unread_count})</span>}</span>
            {data.unread_count > 0 && (
              <button onClick={markAllRead} style={{ background:'none', border:'none', cursor:'pointer', fontSize:'0.68rem', color:'#3b82f6' }}>Mark all read</button>
            )}
          </div>

          {/* List */}
          <div style={{ maxHeight:360, overflowY:'auto' }}>
            {data.notifications.length === 0 ? (
              <div style={{ padding:'30px 16px', textAlign:'center', fontSize:'0.78rem', color:'#4a6080' }}>
                No notifications yet
              </div>
            ) : (
              data.notifications.map(n => (
                <div key={n.id} onClick={() => markRead(n)}
                  style={{ padding:'12px 16px', borderBottom:'1px solid #0a1220', cursor: n.link ? 'pointer' : 'default', background: n.is_read ? 'transparent' : 'rgba(59,130,246,0.05)', display:'flex', gap:10, alignItems:'flex-start' }}
                >
                  <span style={{ fontSize:'1rem', flexShrink:0 }}>{TYPE_ICON[n.type] || '🔔'}</span>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', gap:8 }}>
                      <span style={{ fontSize:'0.75rem', fontWeight: n.is_read ? 500 : 700, color: n.is_read ? '#94a3b8' : '#fff', lineHeight:1.3 }}>{n.title}</span>
                      {!n.is_read && <div style={{ width:7, height:7, borderRadius:'50%', background:'#3b82f6', flexShrink:0, marginTop:3 }} />}
                    </div>
                    {n.body && <div style={{ fontSize:'0.68rem', color:'#4a6080', marginTop:3, lineHeight:1.4, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{n.body}</div>}
                    <div style={{ fontSize:'0.62rem', color:'#2d4a6e', marginTop:4 }}>{timeAgo(n.created_at)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
