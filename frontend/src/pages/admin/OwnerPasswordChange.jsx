import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';

export default function OwnerPasswordChange() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { updateSession } = useAuth();
  const navigate = useNavigate();
  const submit = async (event) => {
    event.preventDefault(); setError('');
    if (password !== confirm) { setError('The passwords do not match'); return; }
    setBusy(true);
    try {
      const { data } = await authApi.changeAdminPassword({ password });
      updateSession(data.token, { mustChangePassword: false });
      navigate('/admin/dashboard');
    } catch (err) { setError(err.response?.data?.error || 'Could not update password'); }
    finally { setBusy(false); }
  };
  return <main className="container" style={{ maxWidth: 460, margin: '3rem auto' }}><section className="ui-card">
    <h1 className="font-heading" style={{ fontSize: '2rem', marginBottom: 12 }}>Change temporary password</h1>
    <p style={{ marginBottom: 18 }}>Choose a private password before continuing to IronLog.</p>
    {error && <p role="alert" className="error-text">{error}</p>}
    <form onSubmit={submit}>
      <Input label="New password (12+ characters)" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={12} required />
      <Input label="Confirm new password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={12} required />
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</Button>
    </form>
  </section></main>;
}
