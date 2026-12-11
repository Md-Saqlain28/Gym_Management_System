import { useState } from 'react';
import { attendanceApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export default function MemberHome() {
  const { user, logout } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCheckIn = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await attendanceApi.checkIn();
      setMessage('Checked in successfully!');
    } catch (err) {
      setError(err.response?.data?.error || 'Check-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setError('');
    setMessage('');
    setLoading(true);
    try {
      await attendanceApi.checkOut();
      setMessage('Checked out successfully!');
    } catch (err) {
      setError(err.response?.data?.error || 'Check-out failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <nav className="nav">
        <strong>Gym Member</strong>
        <button className="btn btn-secondary" onClick={logout}>
          Logout
        </button>
      </nav>
      <div className="container" style={{ maxWidth: 520 }}>
        <div className="card">
          <h2>Welcome, {user?.name}</h2>
          <p style={{ color: 'var(--muted)', marginBottom: '1rem' }}>ID: {user?.memberCode}</p>
          {message && <p style={{ color: 'var(--success)', marginBottom: '0.75rem', fontWeight: 600 }}>{message}</p>}
          {error && <p className="error-text">{error}</p>}
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={handleCheckIn} disabled={loading}>
              Check In
            </button>
            <button className="btn btn-secondary" onClick={handleCheckOut} disabled={loading}>
              Check Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
