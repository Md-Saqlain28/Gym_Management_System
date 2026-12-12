import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminMembersApi, paymentApi } from '../../api/client';
import { AdminNav } from './Dashboard';

export default function AddMember() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    member_code: '',
    name: '',
    mobile: '',
    email: '',
    age: '',
    sex: 'M',
    receipt_no: '',
    plan_name: 'monthly',
    custom_days: '',
    amount: '',
    payment_mode: 'cash',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        ...form,
        email: form.email || undefined,
        age: form.age ? Number(form.age) : undefined,
        custom_days: form.plan_name === 'custom' ? Number(form.custom_days) : undefined,
        amount: Number(form.amount),
      };
      if (form.payment_mode === 'online') {
        const created = await adminMembersApi.createPendingPayment({ member_code: form.member_code, name: form.name, mobile: form.mobile, email: form.email || undefined, age: payload.age, sex: form.sex });
        const memberId = created.data.member.id;
        let notice = 'Member profile created. Membership will activate when online payment is confirmed.';
        let paymentUrl;
        try {
          const link = await paymentApi.createLink({ member_id: memberId, plan_name: form.plan_name,
            custom_days: form.plan_name === 'custom' ? Number(form.custom_days) : undefined, amount: Number(form.amount) });
          paymentUrl = link.data.url;
        } catch (linkError) {
          notice = `Member profile created, but the payment link could not be created: ${linkError.response?.data?.error || 'check Razorpay configuration and retry from the member page'}`;
        }
        navigate(`/admin/members/${memberId}`, { state: { notice, paymentUrl } });
      } else {
        const res = await adminMembersApi.create(payload);
        navigate(`/admin/members/${res.data.member.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create member');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <AdminNav />
      <div className="container" style={{ maxWidth: 560 }}>
        <h2 style={{ marginBottom: '1rem' }}>Add Member</h2>
        <div className="card">
          {error && <p className="error-text">{error}</p>}
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Member ID (e.g. E058)</label>
              <input className="input" name="member_code" value={form.member_code} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Full Name</label>
              <input className="input" name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Mobile Number</label>
              <input className="input" name="mobile" value={form.mobile} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label>Email (optional, for expiry reminders)</label>
              <input className="input" type="email" name="email" value={form.email} onChange={handleChange} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label>Age</label>
                <input className="input" type="number" name="age" value={form.age} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Sex</label>
                <select className="select" name="sex" value={form.sex} onChange={handleChange}>
                  <option value="M">M</option>
                  <option value="F">F</option>
                  <option value="O">O</option>
                </select>
              </div>
            </div>
            <hr style={{ margin: '1rem 0', border: 'none', borderTop: '1px solid var(--border)' }} />
            {form.payment_mode !== 'online' ? <div className="form-group">
              <label>Receipt Number</label>
              <input className="input" name="receipt_no" value={form.receipt_no} onChange={handleChange} required />
            </div> : <p className="payment-receipt-note">A receipt number will be assigned after payment succeeds.</p>}
            <div className="form-group">
              <label>Plan</label>
              <select className="select" name="plan_name" value={form.plan_name} onChange={handleChange}>
                <option value="monthly">Monthly</option>
                <option value="6 months">6 Months</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom (days)</option>
              </select>
            </div>
            {form.plan_name === 'custom' && (
              <div className="form-group">
                <label>Custom Days</label>
                <input className="input" type="number" name="custom_days" value={form.custom_days} onChange={handleChange} required />
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <div className="form-group">
                <label>Amount Paid (INR)</label>
                <input className="input" type="number" step="0.01" name="amount" value={form.amount} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Payment Mode</label>
                <select className="select" name="payment_mode" value={form.payment_mode} onChange={handleChange}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                  <option value="online">Online</option>
                </select>
              </div>
            </div>
            <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              {loading ? 'Saving...' : 'Create Member'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
