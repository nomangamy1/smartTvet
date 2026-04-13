import { useState } from 'react';
import NotificationBell from './NotificationBell';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ROLE_COLORS = {
  PRINCIPAL: { primary: '#f59e0b', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.2)' },
  TRAINER:   { primary: '#3b82f6', bg: 'rgba(59,130,246,0.1)', border: 'rgba(59,130,246,0.2)' },
  STUDENT:   { primary: '#00d4aa', bg: 'rgba(0,212,170,0.1)',  border: 'rgba(0,212,170,0.2)'  },
  REGISTRAR: { primary: '#a78bfa', bg: 'rgba(167,139,250,0.1)', border: 'rgba(167,139,250,0.2)' },
};

export default function DashboardLayout({ children, navItems, title, subtitle }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const roleColor = ROLE_COLORS[user?.role] || ROLE_COLORS.STUDENT;

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div style={styles.root}>
      {/* Sidebar */}
      <div style={{ ...styles.sidebar, width: collapsed ? 72 : 240 }}>
        <div style={styles.sidebarTop}>
          <div style={styles.brandMini}>
            <div style={{
              ...styles.logoIcon,
              background: roleColor.bg, border: `1px solid ${roleColor.border}`
            }}>
              <svg width="20" height="20" viewBox="0 0 48 48" fill="none">
                <path d="M8 24L24 8L40 24L24 40L8 24Z" stroke={roleColor.primary} strokeWidth="2.5" fill="none" />
                <path d="M16 24L24 16L32 24L24 32L16 24Z" fill={roleColor.primary} />
              </svg>
            </div>
            {!collapsed && (
              <div>
                <div style={styles.brandName}>SmartTVET</div>
                <div style={{ ...styles.roleBadge, color: roleColor.primary }}>
                  {user?.role?.replace('_', ' ')}
                </div>
              </div>
            )}
          </div>
          <button onClick={() => setCollapsed(!collapsed)} style={styles.collapseBtn}>
            {collapsed ? '→' : '←'}
          </button>
        </div>

        <nav style={styles.nav}>
          {(navItems || []).map((item) => (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              style={{
                ...styles.navItem,
                background: window.location.pathname === item.path ? roleColor.bg : 'none',
                borderLeft: window.location.pathname === item.path ? `3px solid ${roleColor.primary}` : '3px solid transparent',
              }}
              title={collapsed ? item.label : ''}
            >
              <span style={styles.navIcon}>{item.icon}</span>
              {!collapsed && <span style={styles.navLabel}>{item.label}</span>}
            </button>
          ))}
        </nav>

        <div style={styles.sidebarBottom}>
          {!collapsed && (
            <div style={styles.userCard}>
              <div style={{
                ...styles.avatar,
                background: roleColor.bg, color: roleColor.primary,
                border: `1px solid ${roleColor.border}`,
              }}>
                {user?.full_name?.charAt(0) || '?'}
              </div>
              <div>
                <div style={styles.userName}>{user?.full_name}</div>
                <div style={styles.userEmail}>{user?.email}</div>
              </div>
            </div>
          )}
          <button onClick={handleLogout} style={styles.logoutBtn} title="Logout">
            <span>⏻</span>
            {!collapsed && <span style={{ marginLeft: 8 }}>Logout</span>}
          </button>
        </div>
      </div>

      {/* Main content */}
      <div style={styles.main}>
        {/* Top bar */}
        <div style={styles.topBar}>
          <div>
            <h1 style={styles.pageTitle}>{title}</h1>
            <p style={styles.pageSubtitle}>{subtitle}</p>
          </div>
          <div style={styles.topBarRight}>
            <NotificationBell />
            <div style={styles.liveIndicator}>
              <span style={styles.liveDot} />
              LIVE
            </div>
            <div style={{ ...styles.timeBadge, borderColor: roleColor.border, color: roleColor.primary }}>
              {new Date().toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>

        {/* Page content */}
        <div style={styles.content}>{children}</div>
      </div>

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        button:hover { filter: brightness(1.15); }
      `}</style>
    </div>
  );
}

const styles = {
  root: {
    display: 'flex', height: '100vh',
    background: '#070d1a',
    fontFamily: "'DM Sans', sans-serif",
    color: '#cbd5e1', overflow: 'hidden',
  },
  sidebar: {
    background: '#080e1c', borderRight: '1px solid #111e30',
    display: 'flex', flexDirection: 'column',
    transition: 'width 0.25s ease', flexShrink: 0, overflow: 'hidden',
  },
  sidebarTop: {
    padding: '24px 16px 20px',
    borderBottom: '1px solid #111e30',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  },
  brandMini: { display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' },
  logoIcon: {
    width: 36, height: 36, borderRadius: 8,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  brandName: {
    fontFamily: "'Syne', sans-serif", fontWeight: 800, fontSize: '0.95rem', color: '#fff',
  },
  roleBadge: {
    fontSize: '0.6rem', letterSpacing: '0.12em', fontWeight: 600, textTransform: 'uppercase',
  },
  collapseBtn: {
    background: 'none', border: '1px solid #1e2d40', borderRadius: 4,
    color: '#4a6080', cursor: 'pointer', width: 24, height: 24,
    fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  nav: {
    flex: 1, padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto',
  },
  navItem: {
    display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px',
    border: 'none', cursor: 'pointer', color: '#4a6080', fontSize: '0.85rem',
    fontFamily: "'DM Sans', sans-serif", transition: 'all 0.15s',
    textAlign: 'left', width: '100%',
  },
  navIcon: { fontSize: '1.1rem', flexShrink: 0, width: 20, textAlign: 'center' },
  navLabel: { whiteSpace: 'nowrap', overflow: 'hidden' },
  sidebarBottom: {
    padding: 16, borderTop: '1px solid #111e30',
    display: 'flex', flexDirection: 'column', gap: 12,
  },
  userCard: {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '10px 12px', borderRadius: 8, background: 'rgba(255,255,255,0.02)',
  },
  avatar: {
    width: 32, height: 32, borderRadius: 8,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, fontSize: '0.9rem', flexShrink: 0,
  },
  userName: { fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 500, whiteSpace: 'nowrap' },
  userEmail: { fontSize: '0.65rem', color: '#2d4a6e', whiteSpace: 'nowrap', overflow: 'hidden' },
  logoutBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '9px 12px', background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.2)', borderRadius: 8,
    color: '#f87171', cursor: 'pointer', fontSize: '0.8rem',
    fontFamily: "'DM Sans', sans-serif", transition: 'all 0.15s',
  },
  main: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  topBar: {
    padding: '20px 32px', borderBottom: '1px solid #111e30',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    background: 'rgba(8,14,28,0.6)', backdropFilter: 'blur(10px)',
  },
  pageTitle: {
    margin: '0 0 4px', fontFamily: "'Syne', sans-serif", fontSize: '1.3rem',
    fontWeight: 700, color: '#fff',
  },
  pageSubtitle: { margin: 0, fontSize: '0.78rem', color: '#4a6080' },
  topBarRight: { display: 'flex', alignItems: 'center', gap: 12 },
  liveIndicator: {
    display: 'flex', alignItems: 'center', gap: 6,
    fontSize: '0.65rem', color: '#00d4aa', letterSpacing: '0.15em', fontWeight: 600,
  },
  liveDot: {
    width: 6, height: 6, borderRadius: '50%',
    background: '#00d4aa', animation: 'pulse 2s infinite',
  },
  timeBadge: {
    padding: '5px 12px', border: '1px solid',
    borderRadius: 6, fontSize: '0.72rem', letterSpacing: '0.05em',
  },
  content: { flex: 1, overflowY: 'auto', padding: '28px 32px' },
};