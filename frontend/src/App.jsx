import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ThemeControl from './components/ThemeControl';
const Landing = lazy(() => import('./pages/Landing'));
const AdminLogin = lazy(() => import('./pages/admin/Login'));
const AdminDashboard = lazy(() => import('./pages/admin/Dashboard'));
const Members = lazy(() => import('./pages/admin/Members'));
const AddMember = lazy(() => import('./pages/admin/AddMember'));
const MemberDetail = lazy(() => import('./pages/admin/MemberDetail'));
const LiveAttendance = lazy(() => import('./pages/admin/LiveAttendance'));
const Scanner = lazy(() => import('./pages/admin/Scanner'));
const EntranceQR = lazy(() => import('./pages/admin/EntranceQR'));
const MemberLogin = lazy(() => import('./pages/member/Login'));
const FirstSetup = lazy(() => import('./pages/member/FirstSetup'));
const MemberHome = lazy(() => import('./pages/member/Home'));
const MemberQRCode = lazy(() => import('./pages/member/QRCode'));
const DesignPreview = lazy(() => import('./pages/DesignPreview'));
const TrainerActivation = lazy(() => import('./pages/admin/TrainerActivation'));
const OwnerPasswordChange = lazy(() => import('./pages/admin/OwnerPasswordChange'));
const OwnerConsole = lazy(() => import('./pages/admin/OwnerConsole'));
const MemberDashboardPreview = lazy(() => import('./pages/admin/MemberDashboardPreview'));
const MemberPreviewSection = lazy(() => import('./pages/admin/MemberPreviewSection'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ThemeControl />
        <Suspense fallback={<div className="page-loading" role="status">Loading IronLog...</div>}>
          <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/trainer/activate/:token" element={<TrainerActivation />} />
          <Route path="/owner/change-password" element={<ProtectedRoute role="owner"><OwnerPasswordChange /></ProtectedRoute>} />
          <Route path="/owner" element={<ProtectedRoute role="owner"><OwnerConsole /></ProtectedRoute>} />
          <Route path="/owner/member-preview" element={<ProtectedRoute role="admin"><MemberDashboardPreview /></ProtectedRoute>} />
          <Route path="/owner/member-preview/:section" element={<ProtectedRoute role="admin"><MemberPreviewSection /></ProtectedRoute>} />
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
          <Route
            path="/admin/scanner"
            element={
              <ProtectedRoute role="admin">
                <Scanner />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/entrance-qr"
            element={
              <ProtectedRoute role="admin">
                <EntranceQR />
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
          <Route
            path="/member/qr"
            element={
              <ProtectedRoute role="member">
                <MemberQRCode />
              </ProtectedRoute>
            }
          />
          <Route
            path="/member/scanner"
            element={
              <ProtectedRoute role="member">
                <Scanner />
              </ProtectedRoute>
            }
          />
          {import.meta.env.DEV && <Route path="/design-preview" element={<DesignPreview />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
