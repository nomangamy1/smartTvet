import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import LoginPage           from './pages/LoginPage';
import Unauthorized        from './pages/Unauthorized';
import RegisterPage        from './pages/RegisterPage';
import PrincipalDashboard  from './pages/PrincipalDashboard';
import RegistrarDashboard  from './pages/RegistrarDashboard';
import HODDashboard        from './pages/HODDashboard';
import TrainerDashboard    from './pages/TrainerDashboard';
import StudentDashboard    from './pages/StudentDashboard';
import CompetencyTracker   from './pages/competencyTracker';
import AttendancePage      from './pages/AttendancePage';
import WorkshopPage        from './pages/WorkshopPage';
import FinancePage         from './pages/FinancePage';
import AssessmentPage      from './pages/AssessmentPage';
import AnalyticsDashboard  from './pages/AnalyticsDashboard';
import JobsPage            from './pages/JobsPage';
import AlumniPage          from './pages/AlumniPage';

const PRINCIPAL_ROLES  = ['PRINCIPAL', 'DEPUTY_PRINCIPAL'];
const MANAGEMENT_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'];
const STAFF_ROLES      = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR'];
const ALL_STAFF        = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR', 'FINANCE_OFFICER'];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login"        element={<LoginPage />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/register"     element={<RegisterPage />} />
          <Route path="/dashboard/principal" element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><PrincipalDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/registrar" element={<ProtectedRoute allowedRoles={['REGISTRAR']}><RegistrarDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/hod"       element={<ProtectedRoute allowedRoles={['HOD']}><HODDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/trainer"   element={<ProtectedRoute allowedRoles={['TRAINER']}><TrainerDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/student"   element={<ProtectedRoute allowedRoles={['STUDENT','ALUMNI']}><StudentDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/finance"   element={<ProtectedRoute allowedRoles={['FINANCE_OFFICER']}><FinancePage /></ProtectedRoute>} />
          <Route path="/dashboard/trainer/competencies"  element={<ProtectedRoute allowedRoles={STAFF_ROLES}><CompetencyTracker /></ProtectedRoute>} />
          <Route path="/dashboard/student/competencies"  element={<ProtectedRoute allowedRoles={['STUDENT']}><CompetencyTracker /></ProtectedRoute>} />
          <Route path="/dashboard/trainer/attendance"    element={<ProtectedRoute allowedRoles={STAFF_ROLES}><AttendancePage /></ProtectedRoute>} />
          <Route path="/dashboard/student/attendance"    element={<ProtectedRoute allowedRoles={['STUDENT']}><AttendancePage /></ProtectedRoute>} />
          <Route path="/dashboard/student/workshop"      element={<ProtectedRoute allowedRoles={['STUDENT']}><WorkshopPage /></ProtectedRoute>} />
          <Route path="/dashboard/trainer/workshop"      element={<ProtectedRoute allowedRoles={['TRAINER']}><WorkshopPage /></ProtectedRoute>} />
          <Route path="/dashboard/hod/workshop"          element={<ProtectedRoute allowedRoles={['HOD']}><WorkshopPage /></ProtectedRoute>} />
          <Route path="/dashboard/principal/workshop"    element={<ProtectedRoute allowedRoles={[...PRINCIPAL_ROLES,'REGISTRAR']}><WorkshopPage /></ProtectedRoute>} />
          <Route path="/dashboard/student/finance"       element={<ProtectedRoute allowedRoles={['STUDENT']}><FinancePage /></ProtectedRoute>} />
          <Route path="/dashboard/finance/finance"       element={<ProtectedRoute allowedRoles={['FINANCE_OFFICER']}><FinancePage /></ProtectedRoute>} />
          <Route path="/dashboard/registrar/finance"     element={<ProtectedRoute allowedRoles={['REGISTRAR']}><FinancePage /></ProtectedRoute>} />
          <Route path="/dashboard/principal/finance"     element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><FinancePage /></ProtectedRoute>} />
          <Route path="/dashboard/student/assessment"    element={<ProtectedRoute allowedRoles={['STUDENT','ALUMNI']}><AssessmentPage /></ProtectedRoute>} />
          <Route path="/dashboard/registrar/assessment"  element={<ProtectedRoute allowedRoles={MANAGEMENT_ROLES}><AssessmentPage /></ProtectedRoute>} />
          <Route path="/dashboard/principal/assessment"  element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><AssessmentPage /></ProtectedRoute>} />
          <Route path="/dashboard/trainer/assessment"    element={<ProtectedRoute allowedRoles={['HOD','TRAINER']}><AssessmentPage /></ProtectedRoute>} />
          <Route path="/dashboard/principal/analytics"   element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><AnalyticsDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/hod/analytics"         element={<ProtectedRoute allowedRoles={['HOD']}><AnalyticsDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/student/jobs"          element={<ProtectedRoute allowedRoles={['STUDENT','ALUMNI']}><JobsPage /></ProtectedRoute>} />
          <Route path="/dashboard/principal/jobs"        element={<ProtectedRoute allowedRoles={ALL_STAFF}><JobsPage /></ProtectedRoute>} />
          <Route path="/dashboard/trainer/jobs"          element={<ProtectedRoute allowedRoles={['HOD','TRAINER']}><JobsPage /></ProtectedRoute>} />
          <Route path="/dashboard/student/alumni"        element={<ProtectedRoute allowedRoles={['STUDENT','ALUMNI']}><AlumniPage /></ProtectedRoute>} />
          <Route path="/dashboard/principal/alumni"      element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><AlumniPage /></ProtectedRoute>} />
          <Route path="/dashboard/registrar/alumni"      element={<ProtectedRoute allowedRoles={['REGISTRAR']}><AlumniPage /></ProtectedRoute>} />
          <Route path="/"  element={<Navigate to="/login" replace />} />
          <Route path="*"  element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
