import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { alertsApi, adminMembersApi, formatIstDate } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { APP_NAME } from '../../config/app';

export function AdminNav() {
  const { logout, user } = useAuth();
  return (
    <nav className="nav">
      <strong>{APP_NAME} Admin</strong>
      <div className="nav-links">
        <Link to="/admin/dashboard">Dashboard</Link>
        <Link to="/admin/members">Members</Link>
        <Link to="/admin/attendance/live">Live</Link>
        <Link to="/admin/scanner">Scanner</Link>
        <Link to="/admin/entrance-qr">Entrance QR</Link>
        <Link to="/admin/members/new">Add Member</Link>
        {user?.role === 'owner' && <Link to="/owner">Owner Console</Link>}
        <button className="btn btn-secondary" onClick={logout}>
          Logout
        </button>
      </div>
    </nav>
  );
}

export default function AdminDashboard() {
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [alerts, setAlerts] = useState({ expiring: [], expired: [], counts: {} });
  const [announcement, setAnnouncement] = useState(null);
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementError, setAnnouncementError] = useState('');

  useEffect(() => {
    Promise.allSettled([adminMembersApi.list(), alertsApi.memberships(), alertsApi.announcement()])
      .then(([members, reminders, announcementResult]) => {
        if (members.status === 'fulfilled') setCounts(members.value.data.counts);
        else setError('Failed to load dashboard counts');
        if (reminders.status === 'fulfilled') setAlerts(reminders.value.data);
        if (announcementResult.status === 'fulfilled') setAnnouncement(announcementResult.value.data.announcement);
      })
      .finally(() => setLoading(false));
  }, []);

  const publishAnnouncement = async (event) => {
    event.preventDefault(); setAnnouncementError('');
    try {
      const response = await alertsApi.publishAnnouncement({ message: announcementText });
      setAnnouncement(response.data.announcement); setAnnouncementText('');
    } catch (err) { setAnnouncementError(err.response?.data?.error || 'Could not publish announcement'); }
  };

  const removeAnnouncement = async () => {
    if (!announcement) return;
    try { await alertsApi.removeAnnouncement(announcement.id); setAnnouncement(null); }
    catch (err) { setAnnouncementError(err.response?.data?.error || 'Could not remove announcement'); }
  };

  return (
    <div>
      <AdminNav />
      <div className="container">
        <h2 style={{ marginBottom: '1rem' }}>Dashboard</h2>
        {error && <p className="error-text">{error}</p>}
        {loading ? (
          <p>Loading...</p>
        ) : (
          <div className="grid-stats">
            <div className="stat-card">
              <div className="stat-value">{counts?.total ?? 0}</div>
              <div className="stat-label">Total Members</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{counts?.active ?? 0}</div>
              <div className="stat-label">Active</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{counts?.expiring ?? 0}</div>
              <div className="stat-label">Expiring (7d)</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{counts?.expired ?? 0}</div>
              <div className="stat-label">Expired</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{counts?.pendingPayment ?? 0}</div>
              <div className="stat-label">Pending payment</div>
            </div>
          </div>
        )}
        {announcement && <section className="announcement-banner"><strong>Member announcement:</strong> {announcement.message}<button className="btn btn-secondary" onClick={removeAnnouncement} style={{ marginLeft: '0.75rem' }}>Remove</button></section>}
        {announcementError && <p className="error-text">{announcementError}</p>}
        <form className="card" onSubmit={publishAnnouncement}>
          <label htmlFor="announcement-message">Gym announcement for member home</label>
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <input id="announcement-message" className="input" maxLength="500" value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} placeholder="Opening hours, closures, or gym news" required />
            <button className="btn btn-primary">Publish</button>
          </div>
        </form>
        <section className="card dashboard-alerts">
          <h3>Membership alerts</h3>
          <p>{alerts.counts?.expiring || 0} expiring within 7 days · {alerts.counts?.expired || 0} expired</p>
          {alerts.expiring?.length > 0 && <><h4>Expiring soon</h4><ul className="alert-list">{alerts.expiring.slice(0, 5).map((member) => <li key={member.id}><Link to={`/admin/members/${member.id}`}>{member.name} ({member.memberCode})</Link><span>{formatIstDate(member.endDate)}</span></li>)}</ul></>}
          {alerts.expired?.length > 0 && <><h4>Recently expired</h4><ul className="alert-list">{alerts.expired.slice(0, 5).map((member) => <li key={member.id}><Link to={`/admin/members/${member.id}`}>{member.name} ({member.memberCode})</Link><span>{formatIstDate(member.endDate)}</span></li>)}</ul></>}
        </section>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/admin/members/new" className="btn btn-primary">
            + Add Member
          </Link>
          <Link to="/admin/members" className="btn btn-secondary">
            View All Members
          </Link>
        </div>
      </div>
    </div>
  );
}
