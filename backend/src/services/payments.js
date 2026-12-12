const crypto = require('node:crypto');
const prisma = require('../config/db');
const { getTodayIstDate, calculateEndDate, calculateExtensionStartDate } = require('./membership');

function verifyRazorpaySignature(rawBody, signature, secret = process.env.RAZORPAY_WEBHOOK_SECRET) {
  if (!Buffer.isBuffer(rawBody) || typeof signature !== 'string' || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest();
  let received;
  try { received = Buffer.from(signature, 'hex'); } catch { return false; }
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

async function createPaymentLink({ memberId, receiptNo, planName, customDays, amount }) {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) throw Object.assign(new Error('Razorpay test keys are not configured'), { status: 503 });
  const member = await prisma.member.findUnique({ where: { id: memberId }, include: { memberships: { orderBy: { endDate: 'desc' }, take: 1 } } });
  if (!member) throw Object.assign(new Error('Member not found'), { status: 404 });
  const receiptTaken = await prisma.membership.findUnique({ where: { receiptNo } }) || await prisma.payment.findUnique({ where: { receiptNo } });
  if (receiptTaken) throw Object.assign(new Error('Receipt number is already in use'), { status: 409 });
  const startDate = calculateExtensionStartDate(member.memberships[0]?.endDate, getTodayIstDate());
  const pending = await prisma.payment.create({ data: { memberId, receiptNo, planName, customDays, amount, startDate } });
  try {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: Math.round(Number(amount) * 100), currency: 'INR', accept_partial: false,
        description: `IronLog ${planName} membership for ${member.name} (${member.memberCode})`, reference_id: `ironlog-${pending.id}`,
        customer: { name: member.name, contact: member.mobile }, notify: { sms: false, email: false }, reminder_enable: false,
        notes: { ironlog_payment_id: String(pending.id), member_code: member.memberCode } }),
    });
    const data = await response.json();
    if (!response.ok || !data.id || !data.short_url) throw new Error('Razorpay could not create the payment link');
    const saved = await prisma.payment.update({ where: { id: pending.id }, data: { providerOrderId: data.id, paymentUrl: data.short_url } });
    return { id: saved.id, url: saved.paymentUrl, expiresAt: data.expire_by ? new Date(data.expire_by * 1000) : null };
  } catch (error) {
    await prisma.payment.update({ where: { id: pending.id }, data: { status: 'failed' } });
    if (error.status) throw error;
    throw Object.assign(new Error('Could not create Razorpay payment link'), { status: 502 });
  }
}

async function fulfillCapturedPayment({ linkId, paymentId, amount }) {
  if (!linkId || !paymentId) return { status: 'ignored' };
  const payment = await prisma.payment.findUnique({ where: { providerOrderId: linkId } });
  if (!payment) return { status: 'unknown' };
  if (payment.status === 'paid') return { status: 'duplicate', membershipId: payment.membershipId };
  if (amount != null && Math.round(Number(payment.amount) * 100) !== Number(amount)) return { status: 'amount_mismatch' };
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: 'pending' }, data: { status: 'processing', providerPaymentId: paymentId } });
    if (claimed.count !== 1) {
      const latest = await tx.payment.findUnique({ where: { id: payment.id } });
      return { status: latest.status === 'paid' ? 'duplicate' : 'processing' };
    }
    const endDate = calculateEndDate(payment.startDate, payment.planName, payment.customDays);
    const membership = await tx.membership.create({ data: {
      memberId: payment.memberId, receiptNo: payment.receiptNo, planName: payment.planName,
      startDate: payment.startDate, endDate, amount: payment.amount, paymentMode: 'online',
    } });
    await tx.payment.update({ where: { id: payment.id }, data: { status: 'paid', membershipId: membership.id } });
    return { status: 'paid', membershipId: membership.id };
  });
}

module.exports = { createPaymentLink, fulfillCapturedPayment, verifyRazorpaySignature };
