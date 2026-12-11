import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { memberApi } from '../../api/client';
import QRDisplay from '../../components/QRDisplay';

export default function MemberQRCode() {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    memberApi
      .qr()
      .then((res) => setToken(res.data.token))
      .catch(() => setError('Failed to load QR code'));
  }, []);

  return (
    <div className="container" style={{ maxWidth: 420, marginTop: '2rem', textAlign: 'center' }}>
      <div className="card">
        <h2 style={{ marginBottom: '0.5rem' }}>My Check-In QR</h2>
        <p style={{ color: 'var(--muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>
          Show this QR code at the gym entrance
        </p>
        {error && <p className="error-text">{error}</p>}
        <QRDisplay value={token} />
        <p style={{ marginTop: '1rem' }}>
          <Link to="/member/home" className="btn btn-secondary">
            Back to Home
          </Link>
        </p>
      </div>
    </div>
  );
}
