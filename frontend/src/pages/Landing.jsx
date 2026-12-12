import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { APP_NAME, APP_TAGLINE } from '../config/app';
import { authApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import GymBackground from '../components/GymBackground';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

export default function Landing() {
  const [typedName, setTypedName] = useState('');
  const [portal, setPortal] = useState(null); // null | 'trainer' | 'member'
  const [username, setUsername] = useState('');
  const [memberCode, setMemberCode] = useState('');
  const [password, setPassword] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setTypedName(APP_NAME);
      return;
    }
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setTypedName(APP_NAME.slice(0, i));
      if (i >= APP_NAME.length) clearInterval(id);
    }, 80);
    return () => clearInterval(id);
  }, []);

  const triggerError = (msg) => {
    setError(msg);
    setShake(true);
    setTimeout(() => setShake(false), 400);
  };

  const handleTrainerSubmit = async (e) => {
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
      const factor = /^\d{6}$/.test(authCode) ? { code: authCode } : { backupCode: authCode };
      const res = await authApi.adminLoginVerify({ challengeToken, ...factor });
      login(null, res.data.admin, res.data.csrfToken);
      setSuccess(true);
      setTimeout(() => navigate(res.data.admin.mustChangePassword ? '/owner/change-password' : '/admin/dashboard'), 450);
    } catch (err) {
      triggerError(err.response?.data?.error || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  const handleMemberSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await authApi.memberLogin({ member_code: memberCode, password });
      login(res.data.token, { ...res.data.member, role: 'member' });
      setSuccess(true);
      setTimeout(() => navigate('/member/home'), 450);
    } catch (err) {
      triggerError(err.response?.data?.error || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="landing-shell"
      style={{
        minHeight: '100vh',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
    >
      <GymBackground />

      <main className="landing-main" style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 680 }}>
        <header className="landing-header" style={{ textAlign: 'center', marginBottom: 32 }}>
          <h1 className="landing-wordmark" style={{ fontSize: 'clamp(3rem, 8vw, 4.5rem)', letterSpacing: '0.08em' }}>
            {typedName || '\u00A0'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', letterSpacing: '0.18em', fontSize: '0.85rem', marginTop: 4 }}>
            {APP_TAGLINE}
          </p>
        </header>

        {!portal ? (
          <div
            className="portal-grid ui-rise"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16,
            }}
          >
            <button
              type="button"
              className="portal-card portal-card-staff"
              onClick={() => {
                setError('');
                setPassword('');
                setChallengeToken('');
                setAuthCode('');
                setPortal('trainer');
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="font-heading" style={{ fontSize: '1.6rem' }}>
                  TRAINER
                </span>
                <svg className="portal-card-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none">
                  <rect x="4.5" y="10" width="15" height="11" rx="2" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M8 10V7a4 4 0 1 1 8 0v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <circle cx="12" cy="15.5" r="1" fill="currentColor" />
                </svg>
              </div>
              <p style={{ fontSize: '0.85rem', opacity: 0.75 }}>Authorised staff only</p>
            </button>

            <button
              type="button"
              className="portal-card portal-card-member"
              onClick={() => {
                setError('');
                setPassword('');
                setPortal('member');
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="font-heading" style={{ fontSize: '1.6rem' }}>
                  MEMBER
                </span>
                <svg className="portal-card-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none">
                  <path d="M4 12h15m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <p style={{ fontSize: '0.85rem', opacity: 0.75 }}>Sign in with your member ID</p>
            </button>
          </div>
        ) : (
          <div
            className={`ui-card landing-auth-card ui-rise ${shake ? 'ui-shake' : ''}`}
            style={{ maxWidth: 420, margin: '0 auto' }}
          >
            <div className="landing-auth-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h2 className="portal-heading" style={{ fontSize: '1.6rem' }}>
                {portal === 'trainer' ? 'Trainer Sign In' : 'Member Sign In'}
              </h2>
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setPortal(null);
                  setError('');
                  setChallengeToken('');
                  setAuthCode('');
                }}
              >
                ← Back
              </Button>
            </div>

            {success ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <div style={{ fontSize: '2rem', marginBottom: 8 }}>✓</div>
                <p style={{ fontWeight: 600 }}>Signed in</p>
              </div>
            ) : (
              <form onSubmit={portal === 'trainer' ? handleTrainerSubmit : handleMemberSubmit}>
                {portal === 'trainer' && challengeToken ? (
                  <Input
                    label="Authenticator or backup code"
                    error={error}
                    inputMode="text"
                    autoComplete="one-time-code"
                    value={authCode}
                    onChange={(e) => setAuthCode(e.target.value.trim().slice(0, 32))}
                    minLength={6}
                    maxLength={32}
                    required
                  />
                ) : portal === 'trainer' ? (
                  <Input
                    label="Email"
                    type="email"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                ) : (
                  <Input
                    label="Member ID"
                    value={memberCode}
                    onChange={(e) => setMemberCode(e.target.value)}
                    required
                  />
                )}
                {!(portal === 'trainer' && challengeToken) && <Input
                  label="Password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  error={challengeToken ? '' : error}
                  required
                />}
                <Button variant="primary" type="submit" style={{ width: '100%' }} disabled={loading || (portal === 'trainer' && challengeToken && authCode.length < 6)}>
                  {loading ? 'Signing in...' : portal === 'trainer' && challengeToken ? 'Verify code' : 'Sign In'}
                </Button>
              </form>
            )}

            {portal === 'member' && !success && (
              <p style={{ marginTop: 16, textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                First time?{' '}
                <Link to="/member/setup" style={{ color: 'var(--text-primary)' }}>
                  Set up your password
                </Link>
              </p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
