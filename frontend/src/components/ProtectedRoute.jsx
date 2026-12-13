import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const ProtectedRoute = ({ children, allowedRoles, allowPending = false }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <div>Loading…</div>;
  }

  if (!user) {
    const code = location.pathname === '/dashboard/student/attendance'
      ? new URLSearchParams(location.hash.slice(1)).get('checkin')
      : null;
    return <Navigate to="/login" state={code && /^[0-9A-F]{16}$/i.test(code) ? { attendanceCode: code } : undefined} />;
  }

  if (user.must_change_password) {
    return <Navigate to="/change-password" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" />;
  }

  if (user.role === 'STUDENT' && user.student_status !== 'ACTIVE' && !allowPending) {
    return <Navigate to="/application-status" replace />;
  }

  return children;
};

export const getRoleDashboardPath = (role) => {
  const routes = {
    STUDENT: '/dashboard/student',
    ALUMNI: '/dashboard/student',
    PRINCIPAL: '/dashboard/principal',
    DEPUTY_PRINCIPAL: '/dashboard/principal',
    TEACHER: '/dashboard/trainer',
    TRAINER: '/dashboard/trainer',
    HOD: '/dashboard/hod',
    REGISTRAR: '/dashboard/registrar',
    FINANCE_OFFICER: '/dashboard/finance',
    DEAN_OF_STUDENTS: '/dashboard/principal/students',
  };
  return routes[role] || '/unauthorized';
};
