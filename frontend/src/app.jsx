import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
// Auth
import LoginPage          from './pages/LoginPage';
import Unauthorized       from './pages/Unauthorized';

// Role dashboards
import PrincipalDashboard from './pages/PrincipalDashboard';
import TrainerDashboard   from './pages/TrainerDashboard';
import StudentDashboard   from './pages/StudentDashboard';

// Feature pages (role-aware — one component handles all roles internally)
import CompetencyTracker  from './pages/competencyTracker';
import AttendancePage     from './pages/AttendancePage';
import WorkshopPage       from './pages/WorkshopPage';
import FinancePage        from './pages/FinancePage';
import AnalyticsDashboard from './pages/AnalyticsDashboard';
import JobsPage from './pages/JobsPage';
import AlumniPage from './pages/AlumniPage';

// ── Role shorthands ───────────────────────────────────────────
const PRINCIPAL_ROLES  = ['PRINCIPAL', 'DEPUTY_PRINCIPAL'];
const MANAGEMENT_ROLES = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR'];
const STAFF_ROLES      = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD', 'TRAINER', 'REGISTRAR'];
const FINANCE_ROLES    = ['PRINCIPAL', 'DEPUTY_PRINCIPAL', 'FINANCE_OFFICER', 'REGISTRAR'];

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>

          {/* ── Public routes ──────────────────────────────── */}
          <Route path="/login"        element={<LoginPage />} />
          <Route path="/unauthorized" element={<Unauthorized />} />

          {/* ── Role landing dashboards ────────────────────── */}
          <Route path="/dashboard/principal"
            element={
              <ProtectedRoute allowedRoles={PRINCIPAL_ROLES}>
                <PrincipalDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/principal/analytics"
element={<ProtectedRoute allowedRoles={['PRINCIPAL','DEPUTY_PRINCIPAL']}>
<AnalyticsDashboard />
</ProtectedRoute>} />

<Route path="/dashboard/hod/analytics"
element={<ProtectedRoute allowedRoles={['HOD']}>
<AnalyticsDashboard />
</ProtectedRoute>} />



          <Route path="/dashboard/trainer"
            element={
              <ProtectedRoute allowedRoles={['TRAINER', 'HOD']}>
                <TrainerDashboard />
              </ProtectedRoute>
            }
          />
       <Route path="/dashboard/student"
element={<ProtectedRoute allowedRoles={['STUDENT']}>
<StudentDashboard />
</ProtectedRoute>} />
<Route path="/dashboard/principal/analytics"
element={<ProtectedRoute allowedRoles={['PRINCIPAL','DEPUTY_PRINCIPAL']}>
<AnalyticsDashboard />
</ProtectedRoute>} />
<Route path="/dashboard/hod/analytics"
element={<ProtectedRoute allowedRoles={['HOD']}>
<AnalyticsDashboard />
</ProtectedRoute>} />


          {/* HOD uses trainer dashboard for now — will get own in a later module */}
          <Route path="/dashboard/hod"
            element={
              <ProtectedRoute allowedRoles={['HOD']}>
                <TrainerDashboard />
              </ProtectedRoute>
            }
          />
          {/* Finance Officer landing */}
          <Route path="/dashboard/finance"
            element={
              <ProtectedRoute allowedRoles={['FINANCE_OFFICER']}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          {/* Registrar landing */}
          <Route path="/dashboard/registrar"
            element={
              <ProtectedRoute allowedRoles={['REGISTRAR']}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/principal/jobs"
element={<ProtectedRoute allowedRoles={['PRINCIPAL','DEPUTY_PRINCIPAL','HOD','TRAINER']}><JobsPage /></ProtectedRoute>} />
<Route path="/dashboard/student/jobs"
element={<ProtectedRoute allowedRoles={['STUDENT']}><JobsPage /></ProtectedRoute>} />


          {/* ── Competency Tracker ─────────────────────────── */}
          {/* Trainer/HOD/Principal manage assessments */}
          <Route path="/dashboard/trainer/competencies"
            element={
              <ProtectedRoute allowedRoles={STAFF_ROLES}>
                <CompetencyTracker />
              </ProtectedRoute>
            }
          />
          {/* Student views own competencies */}
          <Route path="/dashboard/student/competencies"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <CompetencyTracker />
              </ProtectedRoute>
            }
          />

          {/* ── Attendance ─────────────────────────────────── */}
          <Route path="/dashboard/trainer/attendance"
            element={
              <ProtectedRoute allowedRoles={STAFF_ROLES}>
                <AttendancePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/student/attendance"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <AttendancePage />
              </ProtectedRoute>
            }
          />

          {/* ── Workshop / Timetable ───────────────────────── */}
          {/* Student — sees own cohort timetable only */}
          <Route path="/dashboard/student/workshop"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <WorkshopPage />
              </ProtectedRoute>
            }
          />
          {/* Trainer — sees own teaching schedule + their lab */}
          <Route path="/dashboard/trainer/workshop"
            element={
              <ProtectedRoute allowedRoles={['TRAINER']}>
                <WorkshopPage />
              </ProtectedRoute>
            }
          />
          {/* HOD — sees full department timetable + equipment */}
          <Route path="/dashboard/hod/workshop"
            element={
              <ProtectedRoute allowedRoles={['HOD']}>
                <WorkshopPage />
              </ProtectedRoute>
            }
          />
          {/* Principal/Deputy/Registrar — institution-wide */}
          <Route path="/dashboard/principal/workshop"
            element={
              <ProtectedRoute allowedRoles={[...PRINCIPAL_ROLES, 'REGISTRAR']}>
                <WorkshopPage />
              </ProtectedRoute>
            }
          />

          <Route path="/dashboard/student/finance"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/finance/finance"
            element={
              <ProtectedRoute allowedRoles={['FINANCE_OFFICER']}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/registrar/finance"
            element={
              <ProtectedRoute allowedRoles={['REGISTRAR']}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/principal/finance"
            element={
              <ProtectedRoute allowedRoles={PRINCIPAL_ROLES}>
                <FinancePage />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/student/alumni"
element={<ProtectedRoute allowedRoles={['STUDENT','ALUMNI']}><AlumniPage /></ProtectedRoute>} />

<Route path="/dashboard/principal/alumni"
element={<ProtectedRoute allowedRoles={['PRINCIPAL','DEPUTY_PRINCIPAL']}><AlumniPage /></ProtectedRoute>} />
<Route path="/dashboard/registrar/alumni"
element={<ProtectedRoute allowedRoles={['REGISTRAR']}><AlumniPage /></ProtectedRoute>} />

          <Route path="/"  element={<Navigate to="/login" replace />} />
          <Route path="*"  element={<Navigate to="/login" replace />} />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}