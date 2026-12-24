import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { adminMembersApi, formatIstDate } from '../../api/client';
import { AdminNav } from './Dashboard';

export default function Members() {
  const [searchParams] = useSearchParams();
  const [members, setMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(searchParams.get('status') || '');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchMembers = async (q = search, s = status) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (q.trim()) params.search = q.trim();
      if (s) params.status = s;
      const res = await adminMembersApi.list(params);
      setMembers(res.data.members);
    } catch {
      setError('Failed to load members');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMembers('', searchParams.get('status') || '');
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchMembers(search, status);
  };

  return (
    <div>
      <AdminNav />
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2>Members</h2>
          <Link to="/admin/members/new" className="btn btn-primary">
            + Add Member
          </Link>
        </div>

        <form onSubmit={handleSearchSubmit} className="card" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            className="input"
            style={{ flex: '1 1 200px' }}
            placeholder="Search name, ID, or mobile..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="select"
            style={{ width: 'auto', minWidth: 140 }}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              fetchMembers(search, e.target.value);
            }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="expiring">Expiring (30d)</option>
            <option value="expired">Expired</option>
            <option value="pending-payment">Pending payment</option>
          </select>
          <button className="btn btn-primary" type="submit">
            Search
          </button>
        </form>

        {error && <p className="error-text">{error}</p>}

        {loading ? (
          <p>Loading members...</p>
        ) : members.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
            No members found.
          </div>
        ) : (
          members.map((m) => (
            <Link
              key={m.id}
              to={`/admin/members/${m.id}`}
              className="card"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', textDecoration: 'none', color: 'inherit' }}
            >
              <div>
                <strong>{m.name}</strong>{' '}
                <span style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>({m.memberCode})</span>
                <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                  {m.mobile} · Valid till: {formatIstDate(m.latestMembership?.endDate)}
                </div>
              </div>
              <span className={`badge badge-${m.status}`}>{m.status}</span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
