import { useState } from 'react';
import NotificationBell from './NotificationBell';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const accent = { primary: '#fff', bg: '#2c6795', border: '#8eb8d8' };

export default function DashboardLayout({ children, navItems, title, subtitle, lightContent = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);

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
              background: accent.bg, border: `1px solid ${accent.border}`
            }}>
              <svg width="20" height="20" viewBox="0 0 48 48" fill="none">
                <path d="M8 24L24 8L40 24L24 40L8 24Z" stroke={accent.primary} strokeWidth="2.5" fill="none" />
                <path d="M16 24L24 16L32 24L24 32L16 24Z" fill={accent.primary} />
              </svg>
            </div>
            {!collapsed && (
              <div>
                <div style={styles.brandName}>SmartTVET</div>
                <div style={styles.roleBadge}>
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
                background: window.location.pathname === item.path ? accent.bg : 'none',
                borderLeft: window.location.pathname === item.path ? `3px solid ${accent.primary}` : '3px solid transparent',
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
                background: accent.bg, color: accent.primary,
                border: `1px solid ${accent.border}`,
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
            <div style={styles.timeBadge}>
              {new Date().toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>

        {/* Page content */}
        <div style={{ ...styles.content, ...(lightContent ? styles.lightContent : {}) }}>{children}</div>
      </div>

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        button:hover { filter: brightness(0.95); }
      `}</style>
    </div>
  );
}

const styles = {
  root: {
    display: 'flex', height: '100vh',
    background: '#103a60',
    fontFamily: 'system-ui, sans-serif',
    color: '#e4f0fa', overflow: 'hidden',
  },
  sidebar: {
    background: '#103a60', borderRight: '1px solid #37698f',
    display: 'flex', flexDirection: 'column',
    transition: 'width 0.25s ease', flexShrink: 0, overflow: 'hidden',
  },
  sidebarTop: {
    padding: '24px 16px 20px',
    borderBottom: '1px solid #37698f',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
  },
  brandMini: { display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' },
  logoIcon: {
    width: 36, height: 36, borderRadius: 8,
    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  brandName: {
    fontFamily: 'system-ui, sans-serif', fontWeight: 800, fontSize: '0.95rem', color: '#fff',
  },
  roleBadge: {
    fontSize: '0.6rem', color: '#cde2f5', letterSpacing: '0.12em', fontWeight: 600, textTransform: 'uppercase',
  },
  collapseBtn: {
    background: 'none', border: '1px solid #8eb8d8', borderRadius: 4,
    color: '#fff', cursor: 'pointer', width: 24, height: 24,
    fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  nav: {
    flex: 1, padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto',
  },
  navItem: {
    display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px',
    border: 'none', cursor: 'pointer', color: '#e4f0fa', fontSize: '0.85rem',
    fontFamily: 'system-ui, sans-serif', transition: 'all 0.15s',
    textAlign: 'left', width: '100%',
  },
  navIcon: { fontSize: '1.1rem', flexShrink: 0, width: 20, textAlign: 'center' },
  navLabel: { whiteSpace: 'nowrap', overflow: 'hidden' },
  sidebarBottom: {
    padding: 16, borderTop: '1px solid #37698f',
    display: 'flex', flexDirection: 'column', gap: 12,
  },
  userCard: {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '10px 12px', borderRadius: 8, background: '#194b74',
  },
  avatar: {
    width: 32, height: 32, borderRadius: 8,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, fontSize: '0.9rem', flexShrink: 0,
  },
  userName: { fontSize: '0.8rem', color: '#fff', fontWeight: 500, whiteSpace: 'nowrap' },
  userEmail: { fontSize: '0.65rem', color: '#cde2f5', whiteSpace: 'nowrap', overflow: 'hidden' },
  logoutBtn: {
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '9px 12px', background: 'transparent',
    border: '1px solid #8eb8d8', borderRadius: 8,
    color: '#fff', cursor: 'pointer', fontSize: '0.8rem',
    fontFamily: 'system-ui, sans-serif', transition: 'all 0.15s',
  },
  main: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  topBar: {
    padding: '20px 32px', borderBottom: '1px solid #37698f',
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    background: '#124b7e',
  },
  pageTitle: {
    margin: '0 0 4px', fontFamily: 'system-ui, sans-serif', fontSize: '1.3rem',
    fontWeight: 700, color: '#fff',
  },
  pageSubtitle: { margin: 0, fontSize: '0.78rem', color: '#cde2f5' },
  topBarRight: { display: 'flex', alignItems: 'center', gap: 12 },
  liveIndicator: {
    display: 'flex', alignItems: 'center', gap: 6,
    fontSize: '0.65rem', color: '#bff9e7', letterSpacing: '0.15em', fontWeight: 600,
  },
  liveDot: {
    width: 6, height: 6, borderRadius: '50%',
    background: '#00d4aa', animation: 'pulse 2s infinite',
  },
  timeBadge: {
    padding: '5px 12px', border: '1px solid #8eb8d8', color: '#fff',
    borderRadius: 6, fontSize: '0.72rem', letterSpacing: '0.05em',
  },
  content: { flex: 1, overflowY: 'auto', padding: '28px 32px', background: '#0b1c31', color: '#e2e8f0' },
  lightContent: { background: '#194e7d', color: '#fff' },
};