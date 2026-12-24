import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { APP_NAME } from '../../config/app';

const details = {
  membership: {
    eyebrow: 'MEMBER ACCOUNT',
    title: 'Membership details',
    description: 'A clear view of the member’s current plan, dates, and renewal terms.',
  },
  attendance: {
    eyebrow: 'TRAINING HISTORY',
    title: 'Attendance details',
    description: 'Recent visits and consistency at a glance.',
  },
  scanner: {
    eyebrow: 'QUICK CHECK-IN',
    title: 'Entrance QR scanner',
    description: 'Members can scan the gym’s rotating entrance QR code to check in or out.',
  },
};

const visitDays = [12, 10, 9, 6, 5, 3, 2];

export default function MemberPreviewSection() {
  const { section } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const scanAction = location.state?.action === 'check-out' ? 'check-out' : 'check-in';
  const page = details[section];
  const pageContent = section === 'scanner' ? {
    ...page,
    eyebrow: scanAction === 'check-out' ? 'VISIT CHECK-OUT' : 'VISIT CHECK-IN',
    title: scanAction === 'check-out' ? 'Scan to check out' : 'Scan to check in',
    description: scanAction === 'check-out' ? 'Scan the gym’s entrance QR to end your active visit.' : 'Scan the gym’s entrance QR to start your visit.',
  } : page;
  if (!pageContent) return <main className="member-preview-detail"><Link to="/owner/member-preview">Return to member preview</Link></main>;

  return <div className="member-preview-shell">
    <div className="preview-ribbon"><span>INTERACTIVE PREVIEW</span><p>Sample data only. Changes here are temporary and won’t affect member records.</p><Link to="/admin/dashboard">Back to admin dashboard</Link></div>
    <nav className="member-preview-nav">
      <Link to="/owner/member-preview" className="preview-brand"><span className="admin-brand-mark">I</span>{APP_NAME}<small> MEMBER</small></Link>
      <div className="preview-section-nav" aria-label="Member preview sections">
        <Link to="/owner/member-preview">Dashboard</Link>
        <Link to="/owner/member-preview/membership" aria-current={section === 'membership' ? 'page' : undefined}>Membership</Link>
        <Link to="/owner/member-preview/attendance" aria-current={section === 'attendance' ? 'page' : undefined}>Attendance</Link>
        <Link to="/owner/member-preview/scanner" aria-current={section === 'scanner' ? 'page' : undefined}>Scan entrance QR</Link>
      </div>
    </nav>
    <main className="member-preview-detail">
      <Link className="preview-back-link" to="/owner/member-preview"><span aria-hidden="true">←</span> Member dashboard</Link>
      <header className="preview-detail-heading"><p className="panel-eyebrow">{pageContent.eyebrow}</p><h1>{pageContent.title}</h1><p>{pageContent.description}</p></header>

      {section === 'membership' && <>
        <section className="member-preview-card detail-membership-card">
          <div className="member-preview-card-heading"><div><p className="panel-eyebrow">CURRENT PLAN</p><h2>Monthly strength</h2></div><span className="member-status-pill"><i /> ACTIVE</span></div>
          <div className="membership-days"><strong>18</strong><span>days<br />remaining</span></div>
          <div className="membership-progress"><span style={{ width: '60%' }} /></div>
          <div className="membership-dates"><span>Started <b>1 Dec 2026</b></span><span>Renews <b>31 Dec 2026</b></span></div>
        </section>
        <section className="member-preview-card detail-facts-card"><p className="panel-eyebrow">PLAN INFORMATION</p><dl className="preview-detail-facts"><div><dt>Plan length</dt><dd>30 days</dd></div><div><dt>Visits</dt><dd>Unlimited</dd></div><div><dt>Renewal</dt><dd>Visit the front desk</dd></div><div><dt>Member ID</dt><dd>IL-0428</dd></div></dl></section>
      </>}

      {section === 'attendance' && <>
        <section className="preview-detail-stats"><article className="member-preview-card"><p className="panel-eyebrow">THIS MONTH</p><strong>16</strong><span>visits</span></article><article className="member-preview-card"><p className="panel-eyebrow">CURRENT STREAK</p><strong>7</strong><span>days</span></article><article className="member-preview-card"><p className="panel-eyebrow">THIS WEEK</p><strong>5</strong><span>training days</span></article></section>
        <section className="member-preview-card detail-facts-card"><div className="member-preview-card-heading"><div><p className="panel-eyebrow">RECENT ACTIVITY</p><h2>December 2026</h2></div></div><ul className="preview-visit-list">{visitDays.map((day, index) => <li key={day}><span className="preview-visit-dot" /><b>{day} December</b><span>{index === 0 ? 'Today · 08:42 AM' : `${index % 2 ? '06:35' : '07:10'} AM`}</span></li>)}</ul><p className="preview-sample-note">These visits are sample data shown for demonstration.</p></section>
      </>}

      {section === 'scanner' && <section className="member-preview-card scanner-detail-card">
        <div className="scanner-detail-icon" aria-hidden="true">▦</div>
        <div><p className="panel-eyebrow">{scanAction === 'check-out' ? 'CHECK-OUT' : 'CHECK-IN'}</p><h2>Scan the QR code to {scanAction === 'check-out' ? 'check out' : 'check in'}</h2><p>{scanAction === 'check-out' ? 'Point the member scanner at the rotating entrance QR to end the active visit.' : 'Point the member scanner at the rotating entrance QR to start the visit.'}</p><div className="scanner-detail-actions"><button className="preview-detail-primary" type="button" onClick={() => navigate('/owner/member-preview', { state: { checkedIn: scanAction === 'check-in' } })}>Simulate QR scan to {scanAction === 'check-out' ? 'check out' : 'check in'}</button><Link className="preview-detail-secondary" to="/owner/member-preview">Cancel and return</Link></div><p className="preview-sample-note">This owner preview uses sample data; the button simulates a successful scan and does not record attendance.</p></div>
      </section>}
    </main>
  </div>;
}
