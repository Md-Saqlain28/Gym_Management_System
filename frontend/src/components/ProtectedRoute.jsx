import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ role, children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/" replace />;
  }
  if (role && user.role !== role && !(role === 'admin' && user.role === 'owner')) {
    return <Navigate to="/" replace />;
  }
  return children;
}
