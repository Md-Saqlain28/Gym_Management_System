import { useEffect, useState } from 'react';
import { useParams, Link, useLocation } from 'react-router-dom';
import { alertsApi, adminMembersApi, formatIstDate, paymentApi } from '../../api/client';
import { AdminNav } from './Dashboard';

export default function MemberDetail() {
  const { id } = useParams();
  const location = useLocation();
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
  const [payments, setPayments] = useState([]);
  const [payForm, setPayForm] = useState({ plan_name: 'monthly', custom_days: '', amount: '' });
  const [payError, setPayError] = useState('');
  const [paymentUrl, setPaymentUrl] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [payLoading, setPayLoading] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [reminderError, setReminderError] = useState('');
  const [whatsAppOpened, setWhatsAppOpened] = useState(false);

  const loadMember = () => {
    setLoading(true);
    Promise.allSettled([adminMembersApi.get(id), paymentApi.forMember(id), alertsApi.reminderHistory(id)])
      .then(([memberResult, paymentResult, reminderResult]) => {
        if (memberResult.status === 'fulfilled') setMember(memberResult.value.data);
        else setError('Failed to load member');
        if (paymentResult.status === 'fulfilled') setPayments(paymentResult.value.data.payments);
        if (reminderResult.status === 'fulfilled') setReminders(reminderResult.value.data.reminders);
      })
      .finally(() => setLoading(false));
  };

  const createLink = async (event) => {
    event.preventDefault(); setPayError(''); setPaymentUrl(''); setPayLoading(true);
    try {
      const result = await paymentApi.createLink({ member_id: Number(id), ...payForm, custom_days: payForm.plan_name === 'custom' ? Number(payForm.custom_days) : undefined, amount: Number(payForm.amount) });
      setPaymentUrl(result.data.url);
      setNotice('Payment link created. Membership activates after Razorpay confirms payment.');
      setPayments((current) => [{ ...result.data, receiptNo: null, planName: payForm.plan_name, amount: Number(payForm.amount), status: 'pending', createdAt: new Date().toISOString() }, ...current]);
      setPayForm({ plan_name: 'monthly', custom_days: '', amount: '' });
    } catch (err) { setPayError(err.response?.data?.error || 'Could not create payment link'); }
    finally { setPayLoading(false); }
  };

  const openWhatsAppReminder = () => {
    if (!member?.mobile) return;
    const digits = member.mobile.replace(/\D/g, '');
    const phone = digits.length === 10 ? `91${digits}` : digits;
    const expiry = member.memberships?.[0]?.endDate ? formatIstDate(member.memberships[0].endDate) : 'not currently recorded';
    const message = `Hi ${member.name}, your IronLog membership expires on ${expiry}. Please contact the trainer to renew.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    setWhatsAppOpened(true);
  };

  const markReminderSent = async () => {
    setReminderError('');
    try {
      await alertsApi.recordReminder(id);
      setWhatsAppOpened(false);
      const result = await alertsApi.reminderHistory(id);
      setReminders(result.data.reminders);
    } catch (err) { setReminderError(err.response?.data?.error || 'Could not record reminder'); }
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
        {notice && <p className="success-text" role="status">{notice}{location.state?.paymentUrl && <> <a href={location.state.paymentUrl} target="_blank" rel="noreferrer">Open payment link</a></>}</p>}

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
                Mobile: {member.mobile} · Email: {member.email || '—'} · Age: {member.age ?? '-'} · Sex: {member.sex ?? '-'}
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
            <section className="card">
              <h3>Member reminder</h3>
              <p style={{ color: 'var(--muted)', margin: '0.4rem 0 0.8rem' }}>Open a pre-filled WhatsApp message, send it, then record it here.</p>
              {reminderError && <p className="error-text">{reminderError}</p>}
              <button className="btn btn-secondary" type="button" onClick={openWhatsAppReminder}>Open WhatsApp reminder</button>
              {whatsAppOpened && <button className="btn btn-primary" type="button" onClick={markReminderSent} style={{ marginLeft: '0.5rem' }}>Mark as sent</button>}
              {reminders.length > 0 && <ul className="alert-list" style={{ marginTop: '0.75rem' }}>{reminders.map((reminder) => <li key={reminder.id}><span>{reminder.channel} · {reminder.adminName || 'Trainer'}</span><span>{formatIstDate(reminder.createdAt)}</span></li>)}</ul>}
            </section>
            <section className="card">
              <h3>Create Razorpay payment link</h3>
              <p style={{ color: 'var(--muted)', margin: '0.4rem 0 0.8rem' }}>The membership and its receipt number are recorded after Razorpay confirms payment. Unpaid links expire after seven days.</p>
              {payError && <p className="error-text">{payError}</p>}
              {(paymentUrl || location.state?.paymentUrl) && <p role="status">Payment link: <a href={paymentUrl || location.state.paymentUrl} target="_blank" rel="noreferrer">Open link</a> <button className="btn btn-secondary" type="button" onClick={() => navigator.clipboard?.writeText(paymentUrl || location.state.paymentUrl)}>Copy</button></p>}
              <form onSubmit={createLink} className="payment-link-form">
                <label>Plan<select className="select" value={payForm.plan_name} onChange={(e) => setPayForm({ ...payForm, plan_name: e.target.value })}><option value="monthly">Monthly</option><option value="6 months">6 months</option><option value="yearly">Yearly</option><option value="custom">Custom</option></select></label>
                {payForm.plan_name === 'custom' && <label>Days<input className="input" type="number" min="1" value={payForm.custom_days} onChange={(e) => setPayForm({ ...payForm, custom_days: e.target.value })} required /></label>}
                <label>Amount (INR)<input className="input" type="number" min="1" step="0.01" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required /></label>
                <button className="btn btn-primary" disabled={payLoading}>{payLoading ? 'Creating...' : 'Create payment link'}</button>
              </form>
              <h4 style={{ marginTop: '1rem' }}>Online payments</h4>
              {payments.length === 0 ? <p>No payment links yet.</p> : <ul className="alert-list">{payments.map((payment) => <li key={payment.id}><span>{payment.receiptNo ? `#${payment.receiptNo}` : 'Receipt after payment'} · {payment.planName} · ₹{payment.amount}</span><span>{payment.status}{payment.paymentUrl && payment.status === 'pending' && <> · <a href={payment.paymentUrl} target="_blank" rel="noreferrer">Open</a></>}</span></li>)}</ul>}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
