import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import PrincipalDashboard from './pages/PrincipalDashboard';
import TrainerDashboard from './pages/TrainerDashboard';
import StudentDashboard from './pages/StudentDashboard';
import Unauthorized from './pages/Unauthorized';
import CompetencyTracker from './pages/competencyTracker';
import AttendancePage from './pages/AttendancePage';
import WorkshopPage from './pages/WorkshopPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/dashboard/trainer/competencies"
            element={<ProtectedRoute allowedRoles={['TRAINER','HOD','PRINCIPAL']}>
  <CompetencyTracker />
  </ProtectedRoute>}
/>
<Route path="/dashboard/trainer/attendance" 
element={
     <ProtectedRoute allowedRoles={['TRAINER','HOD','PRINCIPAL']}>
     <AttendancePage />
   </ProtectedRoute>
   }
   />
    <Route path="/dashboard/trainer/workshop"
 element={<ProtectedRoute allowedRoles={['TRAINER','HOD','PRINCIPAL']}>
 <WorkshopPage />
 </ProtectedRoute>}
 />
   <Route
            path="/dashboard/principal"
            element={
              <ProtectedRoute allowedRoles={['PRINCIPAL']}>
                <PrincipalDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/trainer"
            element={
              <ProtectedRoute allowedRoles={['TRAINER', 'HOD']}>
                <TrainerDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/student"
            element={
              <ProtectedRoute allowedRoles={['STUDENT']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}