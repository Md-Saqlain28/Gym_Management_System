import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminMembersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { APP_NAME } from '../../config/app';

export function AdminNav() {
  const { logout } = useAuth();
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

  useEffect(() => {
    adminMembersApi
      .list()
      .then((res) => setCounts(res.data.counts))
      .catch(() => setError('Failed to load dashboard counts'))
      .finally(() => setLoading(false));
  }, []);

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
          </div>
        )}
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
