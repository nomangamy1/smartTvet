import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { NearbyEventsProvider } from './context/NearbyEventsContext';

// ── Auth pages ────────────────────────────────────────────────
import AddHODPage from "./pages/AddHODPage";
import AddDepartmentPage from "./pages/AddDepartmentPage";
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import Unauthorized from './pages/Unauthorized';       // fixed casing
import RegisterPage from './pages/RegisterPage';       // fixed comma → slash

// ── Role dashboards ───────────────────────────────────────────
import PrincipalDashboard from './pages/PrincipalDashboard';
import TrainerDashboard from './pages/TrainerDashboard';
import HodDashboard from './pages/HodDashboard';
import StudentDashboard from './pages/StudentDashboard';
import RegistrarDashboard from './pages/RegistrarDashboard';

// ── Feature pages ─────────────────────────────────────────────
import CompetencyTracker from './pages/competencyTracker';  // Module 2
import AttendancePage from './pages/AttendancePage';      // Module 3
import WorkshopManagementPage from './pages/WorkshopManagementPage';
import FinancePage from './pages/FinancePage';         // Module 5
import FeeSnapshotPage from './pages/FeeSnapshotPage';
import AssessmentPage from './pages/AssessmentPage';      // Module 6
import AnalyticsDashboard from './pages/AnalyticsDashboard';  // Module 7
import JobsPage from './pages/JobsPage';            // Module 8
import ChangePasswordPage from './pages/ChangePasswordPage';
import KnowledgeHubPage from './pages/KnowledgeHubPage';
import ResourcesPage from './pages/ResourcesPage';
import AttachmentPage from './pages/AttachmentPage';
import HODAcademicPage from './pages/HODAcademicPage';
import HODStudentResults from './pages/HODStudentResults';
import StaffManagementPage from './pages/StaffManagementPage';
import DepartmentsPage from './pages/DepartmentsPage';
import AlumniPage from './pages/AlumniPage';
import PrincipalAlumniPage from './pages/PrincipalAlumniPage';
import ApplicationReviewPage from './pages/ApplicationReviewPage';          // Module 9 — fixed casing
import RegistrarIntakeSchedule from './pages/RegistrarIntakeSchedule';
import ApplicationStatusPage from './pages/ApplicationStatusPage';
import SetPasswordPage from './pages/SetPasswordPage';
import PrincipalStudentsPage from './pages/PrincipalStudentsPage';          // Principal detail pages
import PrincipalTrainersPage from './pages/PrincipalTrainersPage';
import PrincipalAuditLogPage from './pages/PrincipalAuditLogPage';
import CampusEventsPage from './pages/CampusEventsPage';
import TimetablePage from './pages/TimetablePage';
import LearningPage from './pages/LearningPage';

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
        <NearbyEventsProvider>
        <ErrorBoundary>
          <Routes>

            {/* ── Public routes ──────────────────────────────── */}
            <Route path="/change-password" element={<ChangePasswordPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/unauthorized" element={<Unauthorized />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/set-password" element={<SetPasswordPage />} />
            <Route path="/application-status"
              element={<ProtectedRoute allowedRoles={['STUDENT']} allowPending><ApplicationStatusPage /></ProtectedRoute>}
            />

            {/* ── Role landing dashboards ────────────────────── */}
            <Route path="/dashboard/principal"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><PrincipalDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer"
              element={<ProtectedRoute allowedRoles={['TRAINER', 'HOD']}><TrainerDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod"
              element={<ProtectedRoute allowedRoles={['HOD']}><HodDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/student"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI', 'PRINCIPAL', 'REGISTRAR', 'HOD']}><StudentDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/finance"
              element={<ProtectedRoute allowedRoles={['FINANCE_OFFICER']}><FinancePage /></ProtectedRoute>}
            />
            <Route path="/dashboard/registrar"
              element={<ProtectedRoute allowedRoles={['REGISTRAR']}><RegistrarDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/events"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'HOD', ...MANAGEMENT_ROLES]}><CampusEventsPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/timetable"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'TRAINER', 'HOD']}><TimetablePage /></ProtectedRoute>}
            />
            <Route path="/dashboard/learning"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'TRAINER', 'HOD']}><LearningPage /></ProtectedRoute>}
            />

            {/* ── Module 2 — Competency Tracker ──────────────── */}
            <Route path="/dashboard/trainer/competencies"
              element={<ProtectedRoute allowedRoles={STAFF_ROLES}><CompetencyTracker /></ProtectedRoute>}
            />
            <Route path="/dashboard/student/competencies"
              element={<ProtectedRoute allowedRoles={['STUDENT']}><CompetencyTracker /></ProtectedRoute>}
            />

            {/* ── Module 3 — Attendance ──────────────────────── */}
            <Route path="/dashboard/trainer/attendance"
              element={<ProtectedRoute allowedRoles={STAFF_ROLES}><AttendancePage /></ProtectedRoute>}
            />
            <Route path="/dashboard/student/attendance"
              element={<ProtectedRoute allowedRoles={['STUDENT']}><AttendancePage /></ProtectedRoute>}
            />

            {/* ── Module 4 — Workshop / Timetable ───────────── */}
            <Route path="/dashboard/student/workshop"
              element={<ProtectedRoute allowedRoles={['STUDENT']}><Navigate to="/dashboard/timetable" replace /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer/workshop"
              element={<ProtectedRoute allowedRoles={['TRAINER']}><WorkshopManagementPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod/workshop"
              element={<ProtectedRoute allowedRoles={['HOD']}><WorkshopManagementPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/workshop"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><WorkshopManagementPage /></ProtectedRoute>}
            />

            {/* ── Module 5 — Finance ─────────────────────────── */}
            <Route path="/dashboard/student/finance"
              element={<ProtectedRoute allowedRoles={['STUDENT']}><FeeSnapshotPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/finance/finance"
              element={<ProtectedRoute allowedRoles={['FINANCE_OFFICER']}><FinancePage /></ProtectedRoute>}
            />
            <Route path="/dashboard/registrar/finance"
              element={<ProtectedRoute allowedRoles={['REGISTRAR']}><FeeSnapshotPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/finance"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><FinancePage /></ProtectedRoute>}
            />

            {/* ── Module 6 — CDACC Assessment & Certificates ── */}
            <Route path="/dashboard/student/assessment"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI', 'PRINCIPAL', 'REGISTRAR', 'HOD']}><AssessmentPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/registrar/assessment"
              element={<ProtectedRoute allowedRoles={MANAGEMENT_ROLES}><AssessmentPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/assessment"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><AssessmentPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer/assessment"
              element={<ProtectedRoute allowedRoles={['HOD', 'TRAINER']}><AssessmentPage /></ProtectedRoute>}
            />

            {/* ── Module 7 — AI Analytics Dashboard ─────────── */}
            <Route path="/dashboard/principal/analytics"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><AnalyticsDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer/analytics"
              element={<ProtectedRoute allowedRoles={['TRAINER']}><AnalyticsDashboard /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer/knowledge"
              element={<ProtectedRoute allowedRoles={['HOD', 'TRAINER', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']}><KnowledgeHubPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer/resources"
              element={<ProtectedRoute allowedRoles={['HOD', 'TRAINER', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']}><ResourcesPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod/attachment"
              element={<ProtectedRoute allowedRoles={['HOD', 'TRAINER', 'REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']}><AttachmentPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod/academic"
              element={<ProtectedRoute allowedRoles={['HOD']}><HODAcademicPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod/attendance"
              element={<ProtectedRoute allowedRoles={['HOD']}><AttendancePage departmentView /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod/results"
              element={<ProtectedRoute allowedRoles={['HOD']}><HODStudentResults /></ProtectedRoute>}
            />
            <Route path="/dashboard/hod/analytics"
              element={<ProtectedRoute allowedRoles={['HOD']}><AnalyticsDashboard /></ProtectedRoute>}
            />

            {/* ── Module 8 — Job Matching ────────────────────── */}
            <Route path="/dashboard/student/jobs"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI', 'PRINCIPAL', 'REGISTRAR', 'HOD']}><JobsPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/jobs"
              element={<ProtectedRoute allowedRoles={ALL_STAFF}><JobsPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/trainer/jobs"
              element={<ProtectedRoute allowedRoles={['HOD', 'TRAINER']}><JobsPage /></ProtectedRoute>}
            />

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
            <Route path="/dashboard/student/alumni"
              element={<ProtectedRoute allowedRoles={['STUDENT', 'ALUMNI', 'PRINCIPAL', 'REGISTRAR', 'HOD']}><AlumniPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/staff"
              element={<ProtectedRoute allowedRoles={['PRINCIPAL', 'DEPUTY_PRINCIPAL']}><StaffManagementPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/departments"
              element={<ProtectedRoute allowedRoles={['PRINCIPAL', 'DEPUTY_PRINCIPAL']}><DepartmentsPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/students"
              element={<ProtectedRoute allowedRoles={[...PRINCIPAL_ROLES, 'DEAN_OF_STUDENTS']}><PrincipalStudentsPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/trainers"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><PrincipalTrainersPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/audit"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><PrincipalAuditLogPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/principal/alumni"
              element={<ProtectedRoute allowedRoles={PRINCIPAL_ROLES}><PrincipalAlumniPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/registrar/applications"
              element={<ProtectedRoute allowedRoles={['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']}><ApplicationReviewPage /></ProtectedRoute>}
            />
            <Route path="/dashboard/registrar/schedule"
              element={<ProtectedRoute allowedRoles={['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL']}><RegistrarIntakeSchedule /></ProtectedRoute>}
            />
            <Route path="/dashboard/registrar/alumni"
              element={<ProtectedRoute allowedRoles={['REGISTRAR']}><AlumniPage /></ProtectedRoute>}
            />
			{/* ── Landing / Fallbacks ───────────────────────────── */}
            <Route path="/" element={<LandingPage />} />
            
            {/* Principal Management Routes */}
            <Route path="/dashboard/principal/staff" 
              element={<ProtectedRoute allowedRoles={['PRINCIPAL', 'DEPUTY_PRINCIPAL']}><StaffManagementPage /></ProtectedRoute>} 
            />
            <Route path="/dashboard/principal/hods/add" 
              element={<ProtectedRoute allowedRoles={['PRINCIPAL']}><AddHODPage /></ProtectedRoute>} 
            />
            <Route path="/dashboard/principal/departments/add" 
              element={<ProtectedRoute allowedRoles={['PRINCIPAL']}><AddDepartmentPage /></ProtectedRoute>} 
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
        </NearbyEventsProvider>
      </BrowserRouter>
    </AuthProvider>
  );
}
