import { useEffect, useState } from 'react';
import { attendanceApi, memberApi, formatIstDate } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StreakCalendar from '../../components/StreakCalendar';
import { APP_NAME } from '../../config/app';

export default function MemberHome() {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadMe = () => {
    memberApi
      .me()
      .then((res) => setProfile(res.data))
      .catch(() => setError('Failed to load profile'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMe();
  }, []);

  const handleCheckIn = async () => {
    setError('');
    setMessage('');
    setActionLoading(true);
    try {
      await attendanceApi.checkIn();
      setMessage('Checked in successfully!');
      setRefreshKey((k) => k + 1);
      loadMe();
    } catch (err) {
      setError(err.response?.data?.error || 'Check-in failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setError('');
    setMessage('');
    setActionLoading(true);
    try {
      await attendanceApi.checkOut();
      setMessage('Checked out successfully!');
      setRefreshKey((k) => k + 1);
      loadMe();
    } catch (err) {
      setError(err.response?.data?.error || 'Check-out failed');
    } finally {
      setActionLoading(false);
    }
  };

  const membership = profile?.membership;
  const streaks = profile?.streaks;

  return (
    <div>
      <nav className="nav">
        <strong>{APP_NAME}</strong>
        <button className="btn btn-secondary" onClick={logout}>
          Logout
        </button>
      </nav>
      <div className="container" style={{ maxWidth: 540 }}>
        {loading ? (
          <p>Loading...</p>
        ) : (
          <>
            <div className="card">
              <h2>Welcome, {profile?.member?.name || user?.name}</h2>
              <p style={{ color: 'var(--muted)', marginBottom: '0.75rem' }}>
                ID: {profile?.member?.memberCode || user?.memberCode}
              </p>

              {membership ? (
                <div style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>
                  <div>
                    Status:{' '}
                    <span className={`badge ${membership.active ? 'badge-active' : 'badge-expired'}`}>
                      {membership.active ? 'Active' : 'Expired'}
                    </span>
                  </div>
                  <div style={{ marginTop: '0.35rem', color: 'var(--muted)' }}>
                    Valid till: <strong>{formatIstDate(membership.endDate)}</strong>
                    {membership.active && ` (${membership.daysRemaining} days left)`}
                  </div>
                </div>
              ) : (
                <p style={{ color: 'var(--muted)', marginBottom: '1rem' }}>No membership on record.</p>
              )}

              {message && <p style={{ color: 'var(--success)', marginBottom: '0.75rem', fontWeight: 600 }}>{message}</p>}
              {error && <p className="error-text">{error}</p>}

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                {profile?.openSession ? (
                  <button className="btn btn-secondary" onClick={handleCheckOut} disabled={actionLoading}>
                    {actionLoading ? 'Checking out...' : 'Check Out'}
                  </button>
                ) : (
                  <button className="btn btn-primary" onClick={handleCheckIn} disabled={actionLoading}>
                    {actionLoading ? 'Checking in...' : 'Check In'}
                  </button>
                )}
                <a href="/member/qr" className="btn btn-secondary">
                  My QR Code
                </a>
                <a href="/member/scanner" className="btn btn-secondary">
                  Scan Entrance QR
                </a>
              </div>
            </div>

            <div className="grid-stats">
              <div className="stat-card">
                <div className="stat-value">{streaks?.currentStreak ?? 0}</div>
                <div className="stat-label">Current Streak (days)</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{streaks?.longestStreak ?? 0}</div>
                <div className="stat-label">Longest Streak (days)</div>
              </div>
            </div>

            <StreakCalendar refreshKey={refreshKey} />
          </>
        )}
      </div>
    </div>
  );
}
