import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <div className="container" style={{ maxWidth: 460, marginTop: '4rem' }}>
      <div className="card" style={{ textAlign: 'center' }}>
        <h1 style={{ marginBottom: '0.5rem' }}>Gym Management System</h1>
        <p style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>
          Choose your portal to sign in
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
