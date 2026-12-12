import { Link } from 'react-router-dom';
import { APP_NAME } from '../../config/app';

const sampleVisits = new Set([2, 3, 5, 6, 9, 10, 12, 14, 15, 18, 19, 22, 24, 26, 27, 29]);

export default function MemberDashboardPreview() {
  const today = new Date();
  const monthTitle = today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const days = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const offset = new Date(today.getFullYear(), today.getMonth(), 1).getDay();
  return <div className="member-preview-shell">
    <div className="preview-ribbon"><span>DESIGN PREVIEW</span><p>Sample member data only. Attendance and membership actions are disabled.</p><Link to="/admin/dashboard">← Back to admin dashboard</Link></div>
    <nav className="member-preview-nav"><Link to="/admin/dashboard" className="preview-brand"><span className="admin-brand-mark">I</span>{APP_NAME}<small> MEMBER</small></Link><div className="preview-account"><span className="admin-avatar">A</span><span>Sample member</span><span className="preview-menu">☰</span></div></nav>
    <main className="member-preview-main">
      <section className="member-welcome-card"><div className="welcome-orbit orbit-one"/><div className="welcome-orbit orbit-two"/><div className="member-welcome-copy"><p className="panel-eyebrow">YOUR TRAINING JOURNAL</p><h1>Good afternoon,<br /><span>Alex Morgan</span></h1><p>Showing a sample member home screen.</p><div className="member-id-pill">MEMBER ID <b>IL-0428</b></div></div><div className="member-welcome-mark">IL<span>IRONLOG</span></div></section>
      <section className="member-preview-summary">
        <article className="member-preview-card membership-card"><div className="member-preview-card-heading"><div><p className="panel-eyebrow">MEMBERSHIP</p><h2>Monthly strength</h2></div><span className="member-status-pill"><i /> ACTIVE</span></div><div className="membership-days"><strong>18</strong><span>days<br />remaining</span></div><div className="membership-progress"><span style={{ width: '60%' }} /></div><div className="membership-dates"><span>Started <b>1 Dec 2026</b></span><span>Renews <b>31 Dec 2026</b></span></div></article>
        <article className="member-preview-card streak-preview-card"><p className="panel-eyebrow">SHOWING UP PAYS OFF</p><div className="streak-preview-number">🔥 7 <span>day streak</span></div><p>You’re building a great habit. Keep the momentum going.</p><div className="streak-week">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <span className={index < 5 ? 'is-visited' : ''} key={`${day}-${index}`}><i>{index < 5 ? '✓' : '·'}</i>{day}</span>)}</div></article>
        <article className="member-preview-card member-visit-card"><p className="panel-eyebrow">TODAY’S VISIT</p><div className="visit-preview-clock">08:42 <span>AM</span></div><p>Last checked in today</p><button className="preview-disabled-action" type="button" disabled>✓ Checked in</button><small>Actions are disabled in preview</small></article>
      </section>
      <section className="member-preview-lower">
        <article className="member-preview-card attendance-preview"><div className="member-preview-card-heading"><div><p className="panel-eyebrow">CONSISTENCY</p><h2>Attendance calendar</h2></div><span className="calendar-month-pill">{monthTitle}</span></div><div className="preview-calendar"><div className="preview-calendar-grid preview-weekdays">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => <span key={`${day}-${i}`}>{day}</span>)}</div><div className="preview-calendar-grid">{Array.from({ length: offset }, (_, i) => <span key={`empty-${i}`} />)}{Array.from({ length: days }, (_, i) => { const day = i + 1; return <span className={sampleVisits.has(day) ? 'visited' : ''} key={day}>{day}</span>; })}</div></div><div className="calendar-legend"><span><i /> Training day</span><span><i className="legend-today" /> Today</span></div></article>
        <div className="member-preview-side"><article className="member-preview-card announcement-preview"><p className="panel-eyebrow">FROM YOUR GYM</p><h2>Holiday hours this week</h2><p>We’ll open at 8 AM this Sunday. See you on the floor.</p><span>Posted today · 9:00 AM</span></article><article className="member-preview-card training-preview"><p className="panel-eyebrow">A LITTLE MOTIVATION</p><p className="training-quote">“The only bad workout is the one that didn’t happen.”</p><span>Make today count.</span></article></div>
      </section>
      <p className="member-preview-footer">A sample of what members see after signing in. Real details come from their account.</p>
    </main>
  </div>;
}
