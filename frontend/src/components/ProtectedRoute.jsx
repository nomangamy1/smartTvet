import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" />;
  }

  return children;
};

export const getRoleDashboardPath = (role) => {
  const routes = {
    'STUDENT': '/student-dashboard',
    'PRINCIPAL': '/principal-dashboard',
    'TEACHER': '/trainer-dashboard',
    'HOD': '/hod-dashboard',
    'REGISTRAR': '/registrar-dashboard'
  };
  return routes[role] || '/unauthorized';
};
