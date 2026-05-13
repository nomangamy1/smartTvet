import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
// import { ProtectedRoute } from './components/ProtectedRoute';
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
          <Route path="/dashboard/principal" element={<PrincipalDashboard />} />
          <Route path="/dashboard/registrar" element={<RegistrarDashboard />} />
          <Route path="/dashboard/hod" element={<HODDashboard />} />
          <Route path="/dashboard/trainer" element={<TrainerDashboard />} />
          <Route path="/dashboard/student" element={<StudentDashboard />} />
          <Route path="/dashboard/finance" element={<FinancePage />} />
          <Route path="/dashboard/trainer/competencies" element={<CompetencyTracker />} />
          <Route path="/dashboard/student/competencies" element={<CompetencyTracker />} />
          <Route path="/dashboard/trainer/attendance" element={<AttendancePage />} />
          <Route path="/dashboard/student/attendance" element={<AttendancePage />} />
          <Route path="/dashboard/student/workshop" element={<WorkshopPage />} />
          <Route path="/dashboard/trainer/workshop" element={<WorkshopPage />} />
          <Route path="/dashboard/hod/workshop" element={<WorkshopPage />} />
          <Route path="/dashboard/principal/workshop" element={<WorkshopPage />} />
          <Route path="/dashboard/student/finance" element={<FinancePage />} />
          <Route path="/dashboard/finance/finance" element={<FinancePage />} />
          <Route path="/dashboard/registrar/finance" element={<FinancePage />} />
          <Route path="/dashboard/principal/finance" element={<FinancePage />} />
          <Route path="/dashboard/student/assessment" element={<AssessmentPage />} />
          <Route path="/dashboard/registrar/assessment" element={<AssessmentPage />} />
          <Route path="/dashboard/principal/assessment" element={<AssessmentPage />} />
          <Route path="/dashboard/trainer/assessment" element={<AssessmentPage />} />
          <Route path="/dashboard/principal/analytics" element={<AnalyticsDashboard />} />
          <Route path="/dashboard/hod/analytics" element={<AnalyticsDashboard />} />
          <Route path="/dashboard/student/jobs" element={<JobsPage />} />
          <Route path="/dashboard/principal/jobs" element={<JobsPage />} />
          <Route path="/dashboard/trainer/jobs" element={<JobsPage />} />
          <Route path="/dashboard/student/alumni" element={<AlumniPage />} />
          <Route path="/dashboard/principal/alumni" element={<AlumniPage />} />
          <Route path="/dashboard/registrar/alumni" element={<AlumniPage />} />
          <Route path="/"  element={<Navigate to="/login" replace />} />
          <Route path="*"  element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
