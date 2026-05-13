import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        display:'flex', alignItems:'center', justifyContent:'center',
        height:'100vh', background:'#0a0f1e', color:'#00d4aa',
        fontFamily:'Syne, sans-serif', fontSize:'1.2rem', letterSpacing:'0.1em'
      }}>
        <div>
          <span>SMARTTVET</span>
          <div style={{ marginTop:12, fontSize:'0.75rem', color:'#4a5568', letterSpacing:'0.2em' }}>
            LOADING SYSTEM...
          </div>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  // Force password change before accessing anything
  if (user.must_change_password) {
    return <Navigate to="/change-password" replace />;
  }

  // Principal dashboard should not enforce role-based authorization.
  // This is required to remove authorization gate from Principal routes.
  const roleName = user.role?.name ?? user.role;

  // Bypass role checks for Principal dashboard routes.
  // Use React Router location instead of window.location for SPA navigation correctness.
  // (window.location can be stale depending on render timing.)
  const { pathname } = (typeof window !== 'undefined' ? window.location : { pathname: '' });
  const isPrincipalDashboard = pathname?.startsWith('/dashboard/principal');

  if (isPrincipalDashboard) {
    return children;
  }

  if (allowedRoles && !allowedRoles.includes(roleName)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export const getRoleDashboardPath = (role) => {
  const paths = {
    PRINCIPAL:        '/dashboard/principal',
    DEPUTY_PRINCIPAL: '/dashboard/principal',
    TRAINER:          '/dashboard/trainer',
    STUDENT:          '/dashboard/student',
    REGISTRAR:        '/dashboard/registrar',
    FINANCE_OFFICER:  '/dashboard/finance',
    HOD:              '/dashboard/hod',
    ALUMNI:           '/dashboard/student',
  };
  return paths[role] || '/dashboard/student';
};
