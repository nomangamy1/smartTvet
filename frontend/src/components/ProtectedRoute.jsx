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

  if (!user) return <Navigate to="/login" replace/>;

  // Force password change before accessing anything
  if (user.must_change_password) {
    return <Navigate to="/change-password" replace/>;
  }

  // Normalize user role to uppercase string for strict safety checking
  const userRoleString = typeof user.role === 'object' && user.role !== null 
    ? (user.role.name || '').toUpperCase().trim()
    : String(user.role || '').toUpperCase().trim();

  // Normalize allowedRoles array values to uppercase
  const normalizedAllowedRoles = allowedRoles 
    ? allowedRoles.map(r => String(r).toUpperCase().trim())
    : null;

  if (normalizedAllowedRoles && !normalizedAllowedRoles.includes(userRoleString)) {
    return <Navigate to="/unauthorized" replace/>;
  }

  return children;
};

export const getRoleDashboardPath = (role) => {
  // Extract string value if nested object instance returned from serializer
  const parsedRole = typeof role === 'object' && role !== null 
    ? (role.name || '')
    : String(role || '');

  const normalizedKey = parsedRole.toUpperCase().trim();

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

  return paths[normalizedKey] || '/dashboard/student';
};
