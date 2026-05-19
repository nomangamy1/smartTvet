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
