import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '../../api/client';

export default function FirstSetup() {
  const [step, setStep] = useState(1);
  const [memberCode, setMemberCode] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.memberVerify({ member_code: memberCode, name });
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.memberSetupPassword({ member_code: memberCode, otp, password });
      navigate('/member/login');
    } catch (err) {
      setError(err.response?.data?.error || 'Password setup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 420, marginTop: '3rem' }}>
      <div className="card">
        <h2 style={{ marginBottom: '1rem' }}>First-Time Setup</h2>
        {error && <p className="error-text">{error}</p>}
        {step === 1 ? (
          <form onSubmit={handleVerify}>
            <div className="form-group">
              <label>Member ID</label>
              <input className="input" value={memberCode} onChange={(e) => setMemberCode(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>Full Name (as registered)</label>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Sending OTP...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSetup}>
            <div className="form-group">
              <label>6-Digit OTP</label>
              <input className="input" value={otp} onChange={(e) => setOtp(e.target.value)} required />
            </div>
            <div className="form-group">
              <label>New Password (min 6 chars)</label>
              <input
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Saving...' : 'Set Password'}
            </button>
          </form>
        )}
        <p style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.9rem' }}>
          <Link to="/member/login">Back to Member Sign In</Link>
        </p>
      </div>
    </div>
  );
}
