import { useState } from 'react';
import { attendanceApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { AdminNav } from './Dashboard';
import QRScanner from '../../components/QRScanner';
import { Link } from 'react-router-dom';

export default function Scanner() {
  const { user } = useAuth();
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleScan = async (token) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setResult('');
    try {
      const res = await attendanceApi.scan(token);
      setResult(`Success: ${res.data.action}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Scan failed');
    } finally {
      setTimeout(() => setBusy(false), 1500);
    }
  };

  return (
    <div>
      {(user?.role === 'admin' || user?.role === 'owner') && <AdminNav />}
      <div className="container" style={{ maxWidth: 520, textAlign: 'center' }}>
        <h2 style={{ marginBottom: '1rem' }}>QR Scanner</h2>
        {result && <p style={{ color: 'var(--success)', fontWeight: 700, marginBottom: '0.75rem' }}>{result}</p>}
        {error && <p className="error-text">{error}</p>}
        <div className="card">
          <QRScanner onScan={handleScan} />
        </div>
        {user?.role === 'member' && (
          <Link to="/member/home" className="btn btn-secondary">
            Back to Home
          </Link>
        )}
      </div>
    </div>
  );
}
