import { useEffect, useState } from 'react';
import { adminAttendanceApi, formatIstDate } from '../../api/client';
import { AdminNav } from './Dashboard';

export default function LiveAttendance() {
  const [live, setLive] = useState([]);
  const [memberCode, setMemberCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLive = () => {
    setLoading(true);
    adminAttendanceApi
      .live()
      .then((res) => setLive(res.data.live))
      .catch(() => setError('Failed to load live attendance'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLive();
  }, []);

  const handleManualCheckIn = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminAttendanceApi.checkIn({ member_code: memberCode.trim() });
      setMemberCode('');
      loadLive();
    } catch (err) {
      setError(err.response?.data?.error || 'Check-in failed');
    }
  };

  const handleCheckOut = async (code) => {
    setError('');
    try {
      await adminAttendanceApi.checkOut({ member_code: code });
      loadLive();
    } catch (err) {
      setError(err.response?.data?.error || 'Check-out failed');
    }
  };

  return (
    <div>
      <AdminNav />
      <div className="container">
        <h2 style={{ marginBottom: '1rem' }}>Live Attendance ({live.length} inside)</h2>

        <form onSubmit={handleManualCheckIn} className="card" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 200px' }}
            placeholder="Member ID (e.g. E058) to check in..."
            value={memberCode}
            onChange={(e) => setMemberCode(e.target.value)}
            required
          />
          <button className="btn btn-primary" type="submit">
            Manual Check-In
          </button>
        </form>

        {error && <p className="error-text">{error}</p>}

        {loading ? (
          <p>Loading...</p>
        ) : live.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            No members currently inside.
          </div>
        ) : (
          live.map((item) => (
            <div
              key={item.id}
              className="card"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}
            >
              <div>
                <strong>{item.name}</strong>{' '}
                <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>({item.memberCode})</span>
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  Checked in: {new Date(item.checkInAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} · Valid till: {formatIstDate(item.expiryDate)}
                </div>
              </div>
              <button className="btn btn-secondary" onClick={() => handleCheckOut(item.memberCode)}>
                Check Out
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
