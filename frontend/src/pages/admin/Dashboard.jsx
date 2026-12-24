import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { alertsApi, adminMembersApi, formatIstDate } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { APP_NAME } from '../../config/app';

const links = [
  ['Dashboard', '/admin/dashboard', '⌂'],
  ['Members', '/admin/members', '◉'],
  ['Live floor', '/admin/attendance/live', '●'],
  ['Entrance QR', '/admin/entrance-qr', '⌗'],
];

export function AdminNav() {
  const { logout, user } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const displayName = user?.fullName || user?.name || 'Staff';
  return (
    <nav className="admin-nav" aria-label="Admin navigation">
      <Link to="/admin/dashboard" className="admin-brand"><span className="admin-brand-mark">I</span><span>{APP_NAME}<small>TRAINING CLUB</small></span></Link>
      <div className="admin-nav-links">
        {links.map(([label, to, icon]) => <NavLink key={to} to={to} end={to === '/admin/dashboard'} className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}><span aria-hidden="true">{icon}</span>{label}</NavLink>)}
        <Link to="/admin/members/new" className="admin-nav-add"><span aria-hidden="true">＋</span> Add member</Link>
        {user?.role === 'owner' && <NavLink to="/owner" className={({ isActive }) => `admin-nav-link owner-nav-link${isActive ? ' is-active' : ''}`}><span aria-hidden="true">◇</span> Owner console</NavLink>}
      </div>
      <div className="admin-nav-profile">
        <button className="admin-profile-trigger" type="button" aria-expanded={accountOpen} aria-controls="admin-account-menu" onClick={() => setAccountOpen((open) => !open)}>
          <span className="admin-avatar">{displayName.slice(0, 1).toUpperCase()}</span>
          <span className="admin-profile-copy"><b>{displayName}</b><small>{user?.role || 'admin'}</small></span>
          <span className="admin-profile-chevron" aria-hidden="true">⌄</span>
        </button>
        {accountOpen && <div className="admin-profile-menu" id="admin-account-menu">
          <div className="account-menu-identity"><b>{displayName}</b><span>{user?.email || 'Signed-in staff account'}</span><small>{user?.role || 'admin'}</small></div>
          {user?.role === 'owner' && <Link to="/owner" onClick={() => setAccountOpen(false)}>Owner console <span aria-hidden="true">→</span></Link>}
          <Link to="/owner/member-preview" onClick={() => setAccountOpen(false)}>Member dashboard preview <span aria-hidden="true">→</span></Link>
          <button type="button" onClick={logout}>Log out</button>
        </div>}
      </div>
    </nav>
  );
}

const cards = [
  { key: 'total', label: 'All members', hint: 'Across all plans', icon: '◉', tone: 'lime', status: '' },
  { key: 'active', label: 'Active plans', hint: 'Membership in good standing', icon: '✓', tone: 'cyan', status: 'active' },
  { key: 'expiring', label: 'Expiring soon', hint: 'Next 7 days', icon: '◷', tone: 'amber', status: 'expiring' },
  { key: 'expired', label: 'Expired plans', hint: 'Needs renewal', icon: '↗', tone: 'rose', status: 'expired' },
  { key: 'pendingPayment', label: 'Payment pending', hint: 'Awaiting confirmation', icon: '₹', tone: 'violet', status: 'pending-payment' },
];

export default function AdminDashboard() {
  const { user } = useAuth();
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [alerts, setAlerts] = useState({ expiring: [], expired: [], counts: {} });
  const [announcement, setAnnouncement] = useState(null);
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [announcementBusy, setAnnouncementBusy] = useState(false);
  const [showComposer, setShowComposer] = useState(false);

  const loadDashboard = async (manual = false) => {
    if (manual) setRefreshing(true);
    setError('');
    const [members, reminders, announcementResult] = await Promise.allSettled([
      adminMembersApi.list(), alertsApi.memberships(), alertsApi.announcement(),
    ]);
    if (members.status === 'fulfilled') setCounts(members.value.data.counts);
    else setError('Dashboard data could not be loaded. Check your connection and try again.');
    if (reminders.status === 'fulfilled') setAlerts(reminders.value.data);
    if (announcementResult.status === 'fulfilled') setAnnouncement(announcementResult.value.data.announcement);
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { loadDashboard(); }, []);

  const publishAnnouncement = async (event) => {
    event.preventDefault(); setAnnouncementError(''); setAnnouncementBusy(true);
    try {
      const response = await alertsApi.publishAnnouncement({ message: announcementText.trim() });
      setAnnouncement(response.data.announcement); setAnnouncementText(''); setShowComposer(false);
    } catch (err) { setAnnouncementError(err.response?.data?.error || 'Could not publish announcement'); }
    finally { setAnnouncementBusy(false); }
  };

  const removeAnnouncement = async () => {
    if (!announcement) return;
    setAnnouncementError(''); setAnnouncementBusy(true);
    try { await alertsApi.removeAnnouncement(announcement.id); setAnnouncement(null); }
    catch (err) { setAnnouncementError(err.response?.data?.error || 'Could not remove announcement'); }
    finally { setAnnouncementBusy(false); }
  };

  const greeting = useMemo(() => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  }, []);
  const today = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const attentionCount = (alerts.counts?.expiring || 0) + (alerts.counts?.expired || 0);

  return (
    <div className="admin-shell">
      <AdminNav />
      <main className="admin-main">
        <header className="dashboard-heading">
          <div><p className="dashboard-eyebrow">GYM OPERATIONS <span> / </span> OVERVIEW</p><h1>{greeting}{user?.fullName ? <>, <span>{user.fullName.split(' ')[0]}</span></> : ''}</h1><p className="dashboard-date">Your club at a glance <span>·</span> {today}</p></div>
          <button className="dashboard-refresh" type="button" onClick={() => loadDashboard(true)} disabled={refreshing}><span className={refreshing ? 'refresh-spin' : ''}>↻</span>{refreshing ? 'Refreshing' : 'Refresh data'}</button>
        </header>

        {error && <div className="dashboard-error" role="alert"><span>{error}</span><button type="button" onClick={() => loadDashboard(true)}>Try again</button></div>}

        <section className="dashboard-stats" aria-label="Membership overview">
          {cards.map((card) => <Link key={card.key} to={card.status ? `/admin/members?status=${card.status}` : '/admin/members'} className={`dashboard-stat stat-${card.tone}`}>
            <div className="stat-topline"><span className="stat-icon" aria-hidden="true">{card.icon}</span><span className="stat-open" aria-hidden="true">↗</span></div>
            <div className="stat-number">{loading ? <span className="stat-skeleton" /> : counts?.[card.key] ?? 0}</div>
            <div className="stat-title">{card.label}</div><div className="stat-hint">{card.hint}</div>
          </Link>)}
        </section>

        <section className="dashboard-quick-actions" aria-label="Quick actions">
          <div><span className="quick-kicker">QUICK ACTIONS</span><strong>Keep your gym moving</strong></div>
          <div className="quick-action-list">
            <Link to="/admin/members/new" className="quick-action quick-primary"><span>＋</span>Add a member</Link>
            <Link to="/admin/attendance/live" className="quick-action"><span>●</span>Live attendance</Link>
            <Link to="/admin/members" className="quick-action"><span>⌕</span>Find a member</Link>
          </div>
        </section>

        <div className="dashboard-columns">
          <section className="dashboard-panel alert-panel">
            <div className="panel-heading"><div><p className="panel-eyebrow">NEEDS ATTENTION</p><h2>Membership alerts</h2></div><span className={`alert-count${attentionCount ? ' has-alerts' : ''}`}>{attentionCount} <small>to review</small></span></div>
            {loading ? <div className="panel-empty">Loading membership alerts…</div> : attentionCount === 0 ? <div className="panel-empty"><span className="empty-check">✓</span><div><strong>All clear</strong><p>No memberships need attention right now.</p></div></div> : <div className="alert-groups">
              {[['expiring', 'Expiring in 30 days', 'amber'], ['expired', 'Recently expired', 'rose']].map(([key, title, tone]) => alerts[key]?.length > 0 && <div className={`alert-group alert-${tone}`} key={key}><div className="alert-group-title"><span>{title}</span><b>{alerts.counts?.[key] || alerts[key].length}</b></div>{alerts[key].slice(0, 4).map((member) => <Link key={member.id} to={`/admin/members/${member.id}`} className="alert-member"><span className="member-avatar">{member.name?.slice(0, 1).toUpperCase()}</span><span className="alert-member-name"><b>{member.name}</b><small>{member.memberCode}</small></span><span className="alert-member-date">{key === 'expiring' ? `${member.daysRemaining} day${member.daysRemaining === 1 ? '' : 's'} left` : formatIstDate(member.endDate)}<small>{key === 'expiring' ? `Expires ${formatIstDate(member.endDate)}` : 'view profile →'}</small></span></Link>)}</div>)}
              {attentionCount > 8 && <Link className="panel-more" to="/admin/members?status=expiring">Review all alerts →</Link>}
            </div>}
          </section>

          <section className="dashboard-panel announcement-panel">
            <div className="panel-heading"><div><p className="panel-eyebrow">MEMBER COMMUNICATION</p><h2>Gym announcement</h2></div><span className="announcement-live"><i /> MEMBER HOME</span></div>
            {announcement ? <div className="live-announcement"><div className="live-announcement-label"><span>LIVE NOW</span><span>Visible to members</span></div><p>{announcement.message}</p><button type="button" className="announcement-remove" onClick={removeAnnouncement} disabled={announcementBusy}>Remove announcement</button></div> : <div className="announcement-empty"><span className="announcement-icon">↗</span><strong>Keep members in the loop</strong><p>Share schedule changes, holiday hours, or gym updates.</p>{!showComposer && <button type="button" className="quick-action quick-primary" onClick={() => setShowComposer(true)}>＋ Write announcement</button>}</div>}
            {showComposer && <form className="announcement-composer" onSubmit={publishAnnouncement}><label htmlFor="announcement-message">Your message</label><textarea id="announcement-message" maxLength={500} value={announcementText} onChange={(e) => setAnnouncementText(e.target.value)} placeholder="e.g. The gym will open at 8 AM this Sunday…" required rows={3} /><div className="composer-footer"><span>{announcementText.length}/500</span><div><button type="button" className="composer-cancel" onClick={() => { setShowComposer(false); setAnnouncementText(''); }}>Cancel</button><button className="quick-action quick-primary" disabled={announcementBusy || !announcementText.trim()}>{announcementBusy ? 'Publishing…' : 'Publish update ↗'}</button></div></div></form>}
            {announcementError && <p className="dashboard-inline-error" role="alert">{announcementError}</p>}
            {announcement && !showComposer && <button type="button" className="announcement-edit" onClick={() => setShowComposer(true)}>＋ Post another update</button>}
          </section>
        </div>

        <footer className="dashboard-footer"><span><i /> SYSTEM OPERATIONAL</span><span>Member data and visits update when you refresh.</span><Link to="/admin/members">Open member directory →</Link></footer>
      </main>
    </div>
  );
}
