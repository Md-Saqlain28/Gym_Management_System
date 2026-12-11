import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { APP_NAME } from '../../config/app';

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (!challengeToken) {
        const res = await authApi.adminLogin({ username, password });
        setChallengeToken(res.data.challengeToken);
        setPassword('');
        return;
      }
      const factor = /^\d{6}$/.test(code) ? { code } : { backupCode: code };
      const res = await authApi.adminLoginVerify({ challengeToken, ...factor });
      login(null, res.data.admin, res.data.csrfToken);
      navigate(res.data.admin.mustChangePassword ? '/owner/change-password' : '/admin/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 420, marginTop: '3rem' }}>
      <div className="card">
        <h2 style={{ marginBottom: '1rem' }}>{APP_NAME} — Trainer / Admin</h2>
        {error && <p className="error-text">{error}</p>}
        <form onSubmit={handleSubmit}>
          {!challengeToken ? <>
            <div className="form-group">
              <label>Email</label>
              <input className="input" type="email" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
          </> : <div className="form-group">
            <label>Authenticator or backup code</label>
            <input className="input" inputMode="text" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.trim().slice(0, 32))} minLength={6} maxLength={32} required />
          </div>}
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading || (challengeToken && code.length < 6)}>
            {loading ? 'Signing in...' : challengeToken ? 'Verify code' : 'Continue'}
          </button>
        </form>
        <p style={{ marginTop: '1rem', textAlign: 'center' }}>
          <Link to="/" style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
            Back to portal selection
          </Link>
        </p>
      </div>
    </div>
  );
}
