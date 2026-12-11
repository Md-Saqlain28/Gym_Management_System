import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import QRCode from 'qrcode';
import client from '../../api/client';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function TrainerActivation() {
  const { token } = useParams();
  const [invite, setInvite] = useState(null);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [qr, setQr] = useState('');
  const [backupCodes, setBackupCodes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    client.get(`/owner/trainer-invites/${encodeURIComponent(token)}`)
      .then(({ data }) => setInvite(data))
      .catch((err) => setError(err.response?.data?.error || 'This invitation is invalid or expired'));
  }, [token]);

  const startSetup = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const { data } = await client.post(`/owner/trainer-invites/${encodeURIComponent(token)}/password`, { password });
      setQr(await QRCode.toDataURL(data.otpauthUrl, { width: 240, margin: 1, color: { dark: '#0A0A0A', light: '#FFFFFF' } }));
    } catch (err) { setError(err.response?.data?.error || 'Could not set up your account'); }
    finally { setBusy(false); }
  };

  const activate = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const { data } = await client.post(`/owner/trainer-invites/${encodeURIComponent(token)}/activate`, { code });
      setBackupCodes(data.backupCodes);
    } catch (err) { setError(err.response?.data?.error || 'Could not verify the authenticator code'); }
    finally { setBusy(false); }
  };

  return <main className="container" style={{ maxWidth: 520, margin: '3rem auto' }}>
    <section className="ui-card">
      <h1 className="font-heading" style={{ fontSize: '2rem', marginBottom: 12 }}>Trainer activation</h1>
      {invite && <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>Welcome, {invite.name}. Set up access for {invite.email}.</p>}
      {error && <p role="alert" className="error-text" style={{ marginBottom: 16 }}>{error}</p>}
      {!invite && !error && <p>Loading invitation…</p>}
      {invite && !qr && !backupCodes && <form onSubmit={startSetup}>
        <Input label="Password (12+ characters)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={12} required />
        <Button type="submit" disabled={busy}>{busy ? 'Setting up…' : 'Set password and continue'}</Button>
      </form>}
      {qr && !backupCodes && <form onSubmit={activate}>
        <p>Scan this QR code with an authenticator app, then enter its current six digit code.</p>
        <img src={qr} alt="Authenticator setup QR code" style={{ display: 'block', width: 240, maxWidth: '100%', margin: '20px auto', background: 'white', padding: 8 }} />
        <Input label="Authenticator code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} minLength={6} maxLength={6} required />
        <Button type="submit" disabled={busy || code.length !== 6}>{busy ? 'Verifying…' : 'Confirm and activate'}</Button>
      </form>}
      {backupCodes && <div>
        <h2 className="font-heading">Save your backup codes</h2>
        <p>Each code works once. Save these somewhere secure now; they will not be shown again.</p>
        <pre style={{ padding: 16, margin: '16px 0', background: 'var(--ink-800)', whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>{backupCodes.join('\n')}</pre>
        <Button onClick={() => navigator.clipboard?.writeText(backupCodes.join('\n'))}>Copy codes</Button>
        <Link to="/admin/login" style={{ display: 'block', marginTop: 20 }}>Activation complete — go to sign in</Link>
      </div>}
    </section>
  </main>;
}
