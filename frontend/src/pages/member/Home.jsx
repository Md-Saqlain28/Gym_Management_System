import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { alertsApi, attendanceApi, memberApi, formatIstDate } from '../../api/client';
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
  const [announcement, setAnnouncement] = useState(null);
  const [accountOpen, setAccountOpen] = useState(false);

  const loadMe = () => {
    memberApi
      .me()
      .then((res) => setProfile(res.data))
      .catch(() => setError('Failed to load profile'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMe();
    alertsApi.announcement().then((res) => setAnnouncement(res.data.announcement)).catch(() => {});
  }, []);

  const handleCheckIn = async () => {
    setError('');
    setMessage('');
    setActionLoading(true);
    try {
      await attendanceApi.checkIn();
      if (window.matchMedia?.('(pointer: coarse)').matches) window.navigator.vibrate?.(35);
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
      if (window.matchMedia?.('(pointer: coarse)').matches) window.navigator.vibrate?.(35);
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
  const streakMilestones = [100, 30, 7].filter((days) => (streaks?.currentStreak || 0) >= days);
  const memberName = profile?.member?.name || user?.name || 'Member';
  const memberCode = profile?.member?.memberCode || user?.memberCode || '';

  return (
    <div className="member-app-shell">
      <nav className="nav">
        <strong>{APP_NAME}</strong>
        <div className="member-account-area">
          <button className="member-account-trigger" type="button" aria-expanded={accountOpen} aria-controls="member-account-menu" onClick={() => setAccountOpen((open) => !open)}>
            <span className="member-account-avatar">{memberName.slice(0, 1).toUpperCase()}</span>
            <span className="member-account-copy"><b>{memberName}</b><small>Member account</small></span>
            <span className="member-account-chevron" aria-hidden="true">⌄</span>
          </button>
          {accountOpen && <div className="member-account-menu" id="member-account-menu">
            <div className="account-menu-identity"><b>{memberName}</b><span>Member ID · {memberCode || 'Loading'}</span></div>
            <Link to="/member/home" onClick={() => setAccountOpen(false)}>Dashboard</Link>
            <Link to="/member/qr" onClick={() => setAccountOpen(false)}>My check-in QR</Link>
            <Link to="/member/scanner" onClick={() => setAccountOpen(false)}>Scan entrance QR</Link>
            <button type="button" onClick={logout}>Log out</button>
          </div>}
        </div>
      </nav>
      <div className="container" style={{ maxWidth: 540 }}>
        {announcement && <div className="announcement-banner" role="status">{announcement.message}</div>}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <>
            {membership && !membership.active && <div className="membership-notice is-expired" role="alert">Your membership expired on {formatIstDate(membership.endDate)}. Contact your trainer to renew.</div>}
            {membership?.active && membership.daysRemaining <= 30 && <div className="membership-notice" role="status">Your membership expires in {membership.daysRemaining} day{membership.daysRemaining === 1 ? '' : 's'} on {formatIstDate(membership.endDate)}. Please contact your trainer to renew.</div>}
            <div className="card member-overview">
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

              {message && <p className="checkin-success" style={{ color: 'var(--success)', marginBottom: '0.75rem', fontWeight: 600 }} role="status">✓ {message}</p>}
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
            {streakMilestones.length > 0 && <div className="card" role="status"><strong>Streak milestone{streakMilestones.length > 1 ? 's' : ''} reached:</strong> {streakMilestones.map((days) => `${days} days`).join(' · ')}</div>}

            <StreakCalendar refreshKey={refreshKey} />
          </>
        )}
      </div>
    </div>
  );
}
