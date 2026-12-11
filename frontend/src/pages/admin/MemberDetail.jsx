import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { adminMembersApi, formatIstDate } from '../../api/client';
import { AdminNav } from './Dashboard';

export default function MemberDetail() {
  const { id } = useParams();
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showExtend, setShowExtend] = useState(false);
  const [extForm, setExtForm] = useState({
    receipt_no: '',
    plan_name: 'monthly',
    custom_days: '',
    amount: '',
    payment_mode: 'cash',
  });
  const [extError, setExtError] = useState('');
  const [extLoading, setExtLoading] = useState(false);

  const loadMember = () => {
    setLoading(true);
    adminMembersApi
      .get(id)
      .then((res) => setMember(res.data))
      .catch(() => setError('Failed to load member'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadMember();
  }, [id]);

  const handleExtend = async (e) => {
    e.preventDefault();
    setExtError('');
    setExtLoading(true);
    try {
      await adminMembersApi.extend(id, {
        ...extForm,
        custom_days: extForm.plan_name === 'custom' ? Number(extForm.custom_days) : undefined,
        amount: Number(extForm.amount),
      });
      setShowExtend(false);
      setExtForm({ receipt_no: '', plan_name: 'monthly', custom_days: '', amount: '', payment_mode: 'cash' });
      loadMember();
    } catch (err) {
      setExtError(err.response?.data?.error || 'Failed to extend membership');
    } finally {
      setExtLoading(false);
    }
  };

  return (
    <div>
      <AdminNav />
      <div className="container">
        <p style={{ marginBottom: '0.75rem' }}>
          <Link to="/admin/members" style={{ color: 'var(--muted)' }}>
            ← Back to Members
          </Link>
        </p>

        {loading ? (
          <p>Loading...</p>
        ) : error ? (
          <p className="error-text">{error}</p>
        ) : (
          <>
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2>
                  {member.name}{' '}
                  <span style={{ color: 'var(--muted)', fontSize: '1rem' }}>({member.memberCode})</span>
                </h2>
                <p style={{ color: 'var(--muted)' }}>
                  Mobile: {member.mobile} · Age: {member.age ?? '-'} · Sex: {member.sex ?? '-'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <span className={`badge badge-${member.status}`}>{member.status}</span>
                <button className="btn btn-primary" onClick={() => setShowExtend((v) => !v)}>
                  {showExtend ? 'Cancel' : 'Extend Membership'}
                </button>
              </div>
            </div>

            {showExtend && (
              <div className="card">
                <h3 style={{ marginBottom: '0.75rem' }}>Extend Membership</h3>
                {extError && <p className="error-text">{extError}</p>}
                <form onSubmit={handleExtend}>
                  <div className="form-group">
                    <label>Receipt Number</label>
                    <input
                      className="input"
                      value={extForm.receipt_no}
                      onChange={(e) => setExtForm((p) => ({ ...p, receipt_no: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Plan</label>
                    <select
                      className="select"
                      value={extForm.plan_name}
                      onChange={(e) => setExtForm((p) => ({ ...p, plan_name: e.target.value }))}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="6 months">6 Months</option>
                      <option value="yearly">Yearly</option>
                      <option value="custom">Custom (days)</option>
                    </select>
                  </div>
                  {extForm.plan_name === 'custom' && (
                    <div className="form-group">
                      <label>Custom Days</label>
                      <input
                        className="input"
                        type="number"
                        value={extForm.custom_days}
                        onChange={(e) => setExtForm((p) => ({ ...p, custom_days: e.target.value }))}
                        required
                      />
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <div className="form-group">
                      <label>Amount (INR)</label>
                      <input
                        className="input"
                        type="number"
                        step="0.01"
                        value={extForm.amount}
                        onChange={(e) => setExtForm((p) => ({ ...p, amount: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label>Payment Mode</label>
                      <select
                        className="select"
                        value={extForm.payment_mode}
                        onChange={(e) => setExtForm((p) => ({ ...p, payment_mode: e.target.value }))}
                      >
                        <option value="cash">Cash</option>
                        <option value="upi">UPI</option>
                        <option value="card">Card</option>
                        <option value="online">Online</option>
                      </select>
                    </div>
                  </div>
                  <button className="btn btn-primary" disabled={extLoading}>
                    {extLoading ? 'Saving...' : 'Confirm Extension'}
                  </button>
                </form>
              </div>
            )}

            <div className="card">
              <h3 style={{ marginBottom: '0.75rem' }}>Memberships</h3>
              {member.memberships.length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No memberships recorded.</p>
              ) : (
                member.memberships.map((ms) => (
                  <div
                    key={ms.id}
                    style={{ padding: '0.6rem 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}
                  >
                    <div>
                      <strong>{ms.planName}</strong> · Receipt #{ms.receiptNo}
                      <div style={{ fontSize: '0.85rem', color: 'var(--muted)' }}>
                        {formatIstDate(ms.startDate)} → {formatIstDate(ms.endDate)}
                      </div>
                    </div>
                    <div>
                      ₹{ms.amount} ({ms.paymentMode})
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
