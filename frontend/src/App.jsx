import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import AdminLogin from './pages/admin/Login';
import AdminDashboard from './pages/admin/Dashboard';
import Members from './pages/admin/Members';
import AddMember from './pages/admin/AddMember';
import MemberDetail from './pages/admin/MemberDetail';
import LiveAttendance from './pages/admin/LiveAttendance';
import MemberLogin from './pages/member/Login';
import FirstSetup from './pages/member/FirstSetup';
import MemberHome from './pages/member/Home';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute role="admin">
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/members"
            element={
              <ProtectedRoute role="admin">
                <Members />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/members/new"
            element={
              <ProtectedRoute role="admin">
                <AddMember />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/members/:id"
            element={
              <ProtectedRoute role="admin">
                <MemberDetail />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/attendance/live"
            element={
              <ProtectedRoute role="admin">
                <LiveAttendance />
              </ProtectedRoute>
            }
          />
          <Route path="/member/login" element={<MemberLogin />} />
          <Route path="/member/setup" element={<FirstSetup />} />
          <Route
            path="/member/home"
            element={
              <ProtectedRoute role="member">
                <MemberHome />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
