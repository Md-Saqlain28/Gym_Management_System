import { useEffect, useState } from 'react';
import { adminAttendanceApi } from '../../api/client';
import { AdminNav } from './Dashboard';
import QRDisplay from '../../components/QRDisplay';

export default function EntranceQR() {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');

  const fetchToken = () => {
    adminAttendanceApi
      .entranceQr()
      .then((res) => {
        setToken(res.data.token);
        setError('');
      })
      .catch(() => setError('Failed to refresh entrance QR'));
  };

  useEffect(() => {
    fetchToken();
    const id = setInterval(fetchToken, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <AdminNav />
      <div className="container" style={{ maxWidth: 460, textAlign: 'center' }}>
        <div className="card">
          <h2 style={{ marginBottom: '0.5rem' }}>Entrance Check-In QR</h2>
          <p style={{ color: 'var(--muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>
            Refreshes every 30 seconds. Members scan this to check in or out.
          </p>
          {error && <p className="error-text">{error}</p>}
          <QRDisplay value={token} size={280} />
        </div>
      </div>
    </div>
  );
}
