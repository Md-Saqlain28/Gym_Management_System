import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { APP_NAME } from '../../config/app';

export default function MemberLogin() {
  const [memberCode, setMemberCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.memberLogin({ member_code: memberCode, password });
      login(res.data.token, { ...res.data.member, role: 'member' });
      navigate('/member/home');
    } catch (err) {
      setError(err.response?.data?.error || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 420, marginTop: '3rem' }}>
      <div className="card">
        <h2 style={{ marginBottom: '1rem' }}>{APP_NAME} — Member Sign In</h2>
        {error && <p className="error-text">{error}</p>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Member ID</label>
            <input className="input" value={memberCode} onChange={(e) => setMemberCode(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
        <p style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.9rem' }}>
          First time? <Link to="/member/setup">Set up your password</Link>
        </p>
        <p style={{ marginTop: '0.5rem', textAlign: 'center' }}>
          <Link to="/" style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>
            Back to portal selection
          </Link>
        </p>
      </div>
    </div>
  );
}
