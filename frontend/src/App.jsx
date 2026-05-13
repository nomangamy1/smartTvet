import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';

// ── Auth pages ────────────────────────────────────────────────
import AddHODPage from "./pages/AddHODPage";
import AddDepartmentPage from "./pages/AddDepartmentPage";
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';

import RegisterPage from './pages/RegisterPage';       // fixed comma → slash

// ── Role dashboards ───────────────────────────────────────────
import PrincipalDashboard from './pages/PrincipalDashboard';
import TrainerDashboard from './pages/TrainerDashboard';
import StudentDashboard from './pages/StudentDashboard';
import RegistrarDashboard from './pages/RegistrarDashboard';

// ── Feature pages ─────────────────────────────────────────────
import CompetencyTracker from './pages/competencyTracker';  // Module 2
import AttendancePage from './pages/AttendancePage';      // Module 3
import WorkshopPage from './pages/WorkshopPage';        // Module 4
import FinancePage from './pages/FinancePage';         // Module 5
import AssessmentPage from './pages/AssessmentPage';      // Module 6
import AnalyticsDashboard from './pages/AnalyticsDashboard';  // Module 7
import JobsPage from './pages/JobsPage';            // Module 8
import ChangePasswordPage from './pages/ChangePasswordPage';
import KnowledgeHubPage from './pages/KnowledgeHubPage';
import ResourcesPage from './pages/ResourcesPage';
import AttachmentPage from './pages/AttachmentPage';
import HODAcademicPage from './pages/HODAcademicPage';
import StaffManagementPage from './pages/StaffManagementPage';
import DepartmentsPage from './pages/DepartmentsPage';
import AlumniPage from './pages/AlumniPage';
import ApplicationReviewPage from './pages/ApplicationReviewPage';          // Module 9 — fixed casing
import PrincipalStudentsPage from './pages/PrincipalStudentsPage';          // Principal detail pages
import PrincipalTrainersPage from './pages/PrincipalTrainersPage';
import PrincipalAuditLogPage from './pages/PrincipalAuditLogPage';

// ── Role shorthands ───────────────────────────────────────────
const PRINCIPAL_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL'];
const MANAGEMENT_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'];
const STAFF_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR'];
const FINANCE_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'FINANCE_OFFICER', 'REGISTRAR'];
const ALL_STAFF = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR', 'FINANCE_OFFICER'];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>

            {/* ── Public routes ──────────────────────────────── */}
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route path="/login" element={<LoginPage />} />

            <Route path="/register" element={<RegisterPage />} />

            {/* ── Role landing dashboards ────────────────────── */}
            <Route path="/dashboard/principal" element={<PrincipalDashboard />} />
            <Route path="/dashboard/trainer" element={<TrainerDashboard />} />
            <Route path="/dashboard/hod" element={<TrainerDashboard />} />
            <Route path="/dashboard/student" element={<StudentDashboard />} />
            <Route path="/dashboard/finance" element={<FinancePage />} />
            <Route path="/dashboard/registrar" element={<RegistrarDashboard />} />

            {/* ── Module 2 — Competency Tracker ──────────────── */}
            <Route path="/dashboard/trainer/competencies" element={<CompetencyTracker />} />
            <Route path="/dashboard/student/competencies" element={<CompetencyTracker />} />

            {/* ── Module 3 — Attendance ──────────────────────── */}
            <Route path="/dashboard/trainer/attendance" element={<AttendancePage />} />
            <Route path="/dashboard/student/attendance" element={<AttendancePage />} />

            {/* ── Module 4 — Workshop / Timetable ───────────── */}
            <Route path="/dashboard/student/workshop" element={<WorkshopPage />} />
            <Route path="/dashboard/trainer/workshop" element={<WorkshopPage />} />
            <Route path="/dashboard/hod/workshop" element={<WorkshopPage />} />
            <Route path="/dashboard/principal/workshop" element={<WorkshopPage />} />

            {/* ── Module 5 — Finance ─────────────────────────── */}
            <Route path="/dashboard/student/finance" element={<FinancePage />} />
            <Route path="/dashboard/finance/finance" element={<FinancePage />} />
            <Route path="/dashboard/registrar/finance" element={<RegistrarDashboard />} />
            <Route path="/dashboard/principal/finance" element={<FinancePage />} />

            {/* ── Module 6 — CDACC Assessment & Certificates ── */}
            <Route path="/dashboard/student/assessment" element={<AssessmentPage />} />
            <Route path="/dashboard/registrar/assessment" element={<AssessmentPage />} />
            <Route path="/dashboard/principal/assessment" element={<AssessmentPage />} />
            <Route path="/dashboard/trainer/assessment" element={<AssessmentPage />} />

            {/* ── Module 7 — AI Analytics Dashboard ─────────── */}
            <Route path="/dashboard/principal/analytics" element={<AnalyticsDashboard />} />
            <Route path="/dashboard/trainer/knowledge" element={<KnowledgeHubPage />} />
            <Route path="/dashboard/trainer/resources" element={<ResourcesPage />} />
            <Route path="/dashboard/hod/attachment" element={<AttachmentPage />} />
            <Route path="/dashboard/hod/academic" element={<HODAcademicPage />} />
            <Route path="/dashboard/hod/analytics" element={<AnalyticsDashboard />} />

            {/* ── Module 8 — Job Matching ────────────────────── */}
            <Route path="/dashboard/student/jobs" element={<JobsPage />} />
            <Route path="/dashboard/principal/jobs" element={<JobsPage />} />
            <Route path="/dashboard/trainer/jobs" element={<JobsPage />} />

            {/* ── Module 9 — Alumni ──────────────────────────── */}
            <Route path="/dashboard/student/knowledge"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI']}><KnowledgeHubPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/student/resources"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI']}><ResourcesPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/student/attachment"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI']}><AttachmentPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/student/alumni" element={<AlumniPage />} />
            <Route path="/dashboard/principal/staff" element={<StaffManagementPage />} />
            <Route path="/dashboard/principal/departments" element={<DepartmentsPage />} />
            <Route path="/dashboard/principal/students" element={<PrincipalStudentsPage />} />
            <Route path="/dashboard/principal/trainers" element={<PrincipalTrainersPage />} />
            <Route path="/dashboard/principal/audit" element={<PrincipalAuditLogPage />} />
            <Route path="/dashboard/principal/alumni" element={<AlumniPage />} />
            <Route path="/dashboard/registrar/applications" element={<ApplicationReviewPage />} />
            <Route path="/dashboard/registrar/alumni" element={<AlumniPage />} />

            {/* ── Landing / Fallbacks ───────────────────────────── */}
            <Route path="/" element={<LandingPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />


            <Route path="/dashboard/principal/staff" element={<ProtectedRoute allowedRoles={["PRINCIPAL"]}> <PrincipalTrainersPage /> </ProtectedRoute>} />
            <Route path="/dashboard/principal/hods/add" element={<ProtectedRoute allowedRoles={["PRINCIPAL"]}> <AddHODPage /> </ProtectedRoute>} />
            <Route path="/dashboard/principal/departments/add" element={<ProtectedRoute allowedRoles={["PRINCIPAL"]}> <AddDepartmentPage /> </ProtectedRoute>} />

            <Route path="/dashboard/principal/staff" element={<PrincipalTrainersPage />} />
            <Route path="/dashboard/principal/hods/add" element={<AddHODPage />} />
            <Route path="/dashboard/principal/departments/add" element={<AddDepartmentPage />} />
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
  );
}