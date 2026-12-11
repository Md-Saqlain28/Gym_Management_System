import { Link } from 'react-router-dom';
import { APP_NAME, APP_TAGLINE } from '../config/app';

export default function Landing() {
  return (
    <div className="container" style={{ maxWidth: 460, marginTop: '4rem' }}>
      <div className="card" style={{ textAlign: 'center' }}>
        <h1 style={{ marginBottom: '0.25rem' }}>{APP_NAME}</h1>
        <p style={{ color: 'var(--muted)', marginBottom: '1.5rem', fontSize: '0.85rem', letterSpacing: '0.08em' }}>
          {APP_TAGLINE}
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <Link to="/admin/login" className="btn btn-primary">
            Trainer / Admin
          </Link>
          <Link to="/member/login" className="btn btn-secondary">
            Member
          </Link>
        </div>
      </div>
    </div>
  );
}
