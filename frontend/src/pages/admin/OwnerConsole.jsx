import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatIstDate, ownerApi } from '../../api/client';
import { AdminNav } from './Dashboard';

const emptyInvite = { name: '', email: '', mobile: '' };

export default function OwnerConsole() {
  const [trainers, setTrainers] = useState([]);
  const [events, setEvents] = useState([]);
  const [invite, setInvite] = useState(emptyInvite);
  const [filters, setFilters] = useState({ email: '', event: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [inviteLink, setInviteLink] = useState('');

  const load = async () => {
    setError('');
    try {
      const [trainerResult, auditResult] = await Promise.all([ownerApi.trainers(), ownerApi.audit(filters)]);
      setTrainers(trainerResult.data.trainers);
      setEvents(auditResult.data.events);
    } catch (err) { setError(err.response?.data?.error || 'Could not load owner console'); }
  };

  useEffect(() => { load(); }, [filters.email, filters.event]);

  const runAction = async (id, action) => {
    setBusy(true); setError(''); setMessage('');
    try {
      await ownerApi.trainerAction(id, action);
      setMessage(action === 'reset-authenticator' ? 'A new activation invitation was sent.' : 'Trainer access updated.');
      await load();
    } catch (err) { setError(err.response?.data?.error || 'Could not update trainer'); }
    finally { setBusy(false); }
  };

  const createInvite = async (delivery) => {
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await ownerApi.inviteTrainer({ ...invite, delivery });
      setInvite(emptyInvite);
      if (delivery === 'manual') {
        setInviteLink(response.data.inviteUrl);
        setMessage('One-time invitation link created. It expires in 24 hours; share it privately.');
      } else { setInviteLink(''); setMessage('Invitation created and sent.'); }
      await load();
    } catch (err) { setError(err.response?.data?.error || 'Could not invite trainer'); }
    finally { setBusy(false); }
  };

  const submitInvite = (event) => { event.preventDefault(); createInvite('email'); };
  const copyInviteLink = async () => {
    try { await navigator.clipboard.writeText(inviteLink); setMessage('Invite link copied. Share it privately before it expires.'); }
    catch { setError('Could not copy the link. Select and copy it from the field below.'); }
  };

  return <div><AdminNav /><main className="container owner-console">
    <p className="owner-back-row"><Link className="owner-back-link" to="/admin/dashboard"><span className="owner-back-arrow" aria-hidden="true" />Dashboard</Link></p>
    <h1>Owner Console</h1>
    {message && <p className="success-text" role="status">{message}</p>}
    {error && <p className="error-text" role="alert">{error}</p>}
    <section className="card"><h2>Invite trainer</h2>
      <form className="owner-invite-form" onSubmit={submitInvite}>
        <label>Name<input className="input" required maxLength="100" value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></label>
        <label>Email<input className="input" type="email" required value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></label>
        <label>Mobile<input className="input" required value={invite.mobile} onChange={(e) => setInvite({ ...invite, mobile: e.target.value })} /></label>
        <button className="btn btn-primary" disabled={busy}>Send invite by email</button>
        <button className="btn btn-secondary" type="button" disabled={busy} onClick={() => createInvite('manual')}>Create one-time invite link</button>
      </form>
      {inviteLink && <div className="manual-invite-link" role="status"><label htmlFor="manual-invite-url">Share this link privately. It expires in 24 hours and can be used once.</label><div><input id="manual-invite-url" className="input" value={inviteLink} readOnly onFocus={(event) => event.currentTarget.select()} /><button className="btn btn-secondary" type="button" onClick={copyInviteLink}>Copy link</button></div></div>}
    </section>
    <section className="card"><h2>Trainers</h2>
      {trainers.length === 0 ? <p>No trainers yet.</p> : <div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Last login</th><th>Sessions</th><th>Actions</th></tr></thead>
        <tbody>{trainers.map((trainer) => <tr key={trainer.id}>
          <td>{trainer.name}</td><td>{trainer.email}</td><td>{trainer.status}</td><td>{formatIstDate(trainer.lastLoginAt)}</td><td>{trainer.activeSessions}</td>
          <td className="owner-actions">{trainer.status === 'disabled' || trainer.status === 'locked' ? <button className="btn btn-secondary" disabled={busy} onClick={() => runAction(trainer.id, 'enable')}>Enable</button> : <button className="btn btn-secondary" disabled={busy} onClick={() => runAction(trainer.id, 'disable')}>Disable</button>}
            <button className="btn btn-secondary" disabled={busy} onClick={() => runAction(trainer.id, 'sign-out-sessions')}>Sign out sessions</button>
            <button className="btn btn-secondary" disabled={busy || trainer.status === 'pending'} onClick={() => runAction(trainer.id, 'reset-authenticator')}>Reset authenticator</button></td>
        </tr>)}</tbody></table></div>}
    </section>
    <section className="card"><h2>Login audit</h2>
      <div className="owner-filters"><label>Filter email<input className="input" value={filters.email} onChange={(e) => setFilters({ ...filters, email: e.target.value })} /></label>
        <label>Event<select className="select" value={filters.event} onChange={(e) => setFilters({ ...filters, event: e.target.value })}><option value="">All events</option>{['password_ok','password_fail','code_ok','code_fail','locked','activated','disabled','enabled','auth_reset','recovery'].map((event) => <option key={event}>{event}</option>)}</select></label></div>
      {events.length === 0 ? <p>No audit events match.</p> : <div className="table-scroll"><table><thead><tr><th>When</th><th>Email</th><th>Event</th><th>IP</th><th>Account</th></tr></thead><tbody>{events.map((event) => <tr key={event.id}><td>{formatIstDate(event.createdAt)} {new Date(event.createdAt).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata' })}</td><td>{event.email}</td><td>{event.event}</td><td>{event.ip || '—'}</td><td>{event.adminName || 'Unknown'}</td></tr>)}</tbody></table></div>}
    </section>
  </main></div>;
}
