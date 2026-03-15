import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100vh', background: '#0a0f1e', color: '#00d4aa',
        fontFamily: 'Syne, sans-serif', fontSize: '1.2rem', letterSpacing: '0.1em'
      }}>
        <div className="loader">
          <span>SMARTTVET</span>
          <div style={{ marginTop: 12, fontSize: '0.75rem', color: '#4a5568', letterSpacing: '0.2em' }}>
            LOADING SYSTEM...
          </div>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
};

export const getRoleDashboardPath = (role) => {
  const paths = {
    PRINCIPAL: '/dashboard/principal',
    TRAINER: '/dashboard/trainer',
    STUDENT: '/dashboard/student',
    REGISTRAR: '/dashboard/registrar',
    FINANCE_OFFICER: '/dashboard/finance',
    HOD: '/dashboard/hod',
  };
  return paths[role] || '/dashboard/student';
};