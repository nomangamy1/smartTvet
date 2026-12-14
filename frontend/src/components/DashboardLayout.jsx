import { useState } from 'react';
import NotificationBell from './NotificationBell';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const accent = { primary: '#fff', bg: '#2c6795', border: '#8eb8d8' };

export default function DashboardLayout({ children, navItems, title, subtitle, lightContent = false }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="smarttvet-root" style={styles.root}>
      {mobileOpen && <button
        type="button"
        aria-label="Close navigation"
        className="smarttvet-mobile-backdrop"
        onClick={() => setMobileOpen(false)}
      />}
      {/* Sidebar */}
      <div className={mobileOpen ? 'smarttvet-sidebar mobile-open' : 'smarttvet-sidebar'} style={{ ...styles.sidebar, width: collapsed ? 72 : 240 }}>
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
          {(navItems || []).map((item) => {
            const prefix = item.activePrefix || item.path;
            const active = item.path === '/dashboard'
              ? location.pathname === item.path
              : location.pathname === item.path || location.pathname.startsWith(`${prefix}/`);
            return (
              <button
                key={item.path}
                style={{
                  ...styles.navItem,
                  ...(active ? styles.navItemActive : {}),
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  navigate(item.path);
                  setMobileOpen(false);
                }}
                title={collapsed ? item.label : ''}
                aria-current={active ? 'page' : undefined}
              >
                <span style={{ ...styles.navIcon, ...(active ? styles.navIconActive : {}) }}>{item.icon}</span>
                {!collapsed && <span style={styles.navLabel}>{item.label}</span>}
                {!collapsed && active && <span style={styles.activeMarker} />}
              </button>
            );
          })}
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
      <div className="smarttvet-main" style={styles.main}>
        {/* Top bar */}
        <div className="top-bar-mobile" style={styles.topBar}>
          <div className="smarttvet-mobile-title">
            <button
              type="button"
              className="smarttvet-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              ☰
            </button>
            <div>
              <h1 style={styles.pageTitle}>{title}</h1>
              <p style={styles.pageSubtitle}>{subtitle}</p>
            </div>
          </div>
          <div className="smarttvet-top-actions" style={styles.topBarRight}>
            <NotificationBell />
            <div className="smarttvet-live" style={styles.liveIndicator}>
              <span style={styles.liveDot} />
              LIVE
            </div>
            <div className="smarttvet-time" style={styles.timeBadge}>
              {new Date().toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
        </div>

        {/* Page content */}
        <div className="smarttvet-content" style={{ ...styles.content, ...(lightContent ? styles.lightContent : {}) }}>{children}</div>
      </div>

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
        [aria-current="page"] + * { }
        button { font-family: inherit; }
        .smarttvet-mobile-menu { display: none; width: 44px; height: 44px; flex: 0 0 44px; align-items: center; justify-content: center; border: 1px solid #8eb8d8; border-radius: 10px; background: rgba(255,255,255,0.08); color: #fff; font-size: 1.15rem; cursor: pointer; }
        .smarttvet-root nav button:hover {
          background: rgba(126, 178, 217, 0.16);
          border-color: rgba(158, 201, 235, 0.22);
          transform: translateX(2px);
        }
        @media (max-width: 820px) {
          .smarttvet-root { height: 100dvh; min-height: 100vh; overflow: hidden; }
          .smarttvet-sidebar {
            position: fixed !important;
            z-index: 1001;
            left: 0;
            top: 0;
            bottom: 0;
            width: 260px !important;
            transform: translateX(-102%);
            transition: transform 0.22s ease;
            box-shadow: 18px 0 44px rgba(2, 18, 34, 0.38);
          }
          .smarttvet-sidebar.mobile-open { transform: translateX(0); }
          .smarttvet-mobile-backdrop {
            position: fixed;
            z-index: 1000;
            inset: 0;
            border: 0;
            background: rgba(2, 18, 34, 0.58);
          }
          .smarttvet-mobile-menu {
            display: inline-flex !important;
          }
          .smarttvet-mobile-title { display: flex; align-items: center; gap: 10px; min-width: 0; }
          .smarttvet-root .smarttvet-main { width: 100%; }
        }
        @media (max-width: 640px) {
          .smarttvet-root .top-bar-mobile { padding: 10px 12px !important; flex-wrap: nowrap; gap: 8px; }
          .smarttvet-root .top-bar-mobile > div:last-child { flex: 0 0 auto; }
          .smarttvet-mobile-title { max-width: calc(100% - 52px); }
          .smarttvet-mobile-title > div { min-width: 0; }
          .smarttvet-mobile-title h1,
          .smarttvet-mobile-title p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .smarttvet-root .smarttvet-live,
          .smarttvet-root .smarttvet-time { display: none; }
          .smarttvet-root .smarttvet-content { padding: 16px 12px 24px !important; }
          .smarttvet-root h1 { font-size: 1.05rem !important; }
          .smarttvet-root [style*="grid-template-columns"] { gap: 10px; }
        }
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
    position: 'relative', display: 'flex', alignItems: 'center', gap: 12,
    margin: '2px 10px', padding: '11px 12px', border: '1px solid transparent',
    borderRadius: 9, cursor: 'pointer', color: '#cfe2f2', fontSize: '0.84rem',
    fontFamily: 'system-ui, sans-serif', transition: 'background 0.18s ease, color 0.18s ease, transform 0.18s ease',
    textAlign: 'left', width: 'calc(100% - 20px)', background: 'transparent',
  },
  navItemActive: {
    background: 'linear-gradient(135deg, rgba(78, 150, 205, 0.38), rgba(38, 102, 158, 0.52))',
    border: '1px solid rgba(158, 201, 235, 0.36)',
    color: '#fff', boxShadow: '0 8px 20px rgba(4, 24, 42, 0.18)',
  },
  navIcon: {
    fontSize: '1rem', flexShrink: 0, width: 28, height: 28, lineHeight: '28px',
    textAlign: 'center', borderRadius: 7, background: 'rgba(255, 255, 255, 0.05)',
  },
  navIconActive: { background: 'rgba(255, 255, 255, 0.13)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12)' },
  navLabel: { whiteSpace: 'nowrap', overflow: 'hidden' },
  activeMarker: {
    marginLeft: 'auto', width: 6, height: 6, borderRadius: '50%',
    background: '#63d8b2', boxShadow: '0 0 10px rgba(99, 216, 178, 0.85)',
  },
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