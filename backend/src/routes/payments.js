const express = require('express');
const { z } = require('zod');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { extendMembershipSchema } = require('../validators/members');
const { createPaymentLink, fulfillCapturedPayment, verifyRazorpaySignature } = require('../services/payments');

const router = express.Router();
const paymentLinkSchema = extendMembershipSchema.omit({ payment_mode: true }).extend({ member_id: z.coerce.number().int().positive() })
  .superRefine((value, ctx) => { if (value.plan_name === 'custom' && !value.custom_days) ctx.addIssue({ code: 'custom', message: 'Custom plan needs custom_days', path: ['custom_days'] }); });

router.post('/webhook', async (req, res) => {
  const signature = req.get('X-Razorpay-Signature');
  if (!verifyRazorpaySignature(req.rawBody, signature)) return res.status(401).json({ error: 'Invalid webhook signature' });
  try {
    const event = req.body?.event;
    if (!['payment.captured', 'payment_link.paid'].includes(event)) return res.status(200).json({ received: true, ignored: true });
    const paymentEntity = req.body?.payload?.payment?.entity || req.body?.payload?.payments?.entity?.[0] || null;
    const linkEntity = req.body?.payload?.payment_link?.entity || null;
    const result = await fulfillCapturedPayment({
      linkId: paymentEntity?.payment_link_id || linkEntity?.id,
      paymentId: paymentEntity?.id || linkEntity?.payment_id,
      amount: paymentEntity?.amount ?? linkEntity?.amount_paid,
    });
    if (result.status === 'unknown' || result.status === 'amount_mismatch') return res.status(400).json({ error: 'Payment does not match a pending membership' });
    return res.status(200).json({ received: true, result: result.status });
  } catch (error) { console.error('Razorpay webhook processing failed:', error.message); return res.status(500).json({ error: 'Webhook processing failed' }); }
});

router.use(authenticate, requireRole('admin'));
router.post('/links', async (req, res, next) => {
  const parsed = paymentLinkSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request body', details: parsed.error.flatten() });
  try {
    const data = parsed.data;
    const link = await createPaymentLink({ memberId: data.member_id, receiptNo: data.receipt_no, planName: data.plan_name,
      customDays: data.custom_days, amount: data.amount });
    return res.status(201).json(link);
  } catch (error) { return next(error); }
});

router.get('/members/:id', async (req, res, next) => {
  try {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId < 1) return res.status(400).json({ error: 'Invalid member ID' });
    const payments = await prisma.payment.findMany({ where: { memberId }, orderBy: { createdAt: 'desc' }, take: 20,
      select: { id: true, receiptNo: true, planName: true, amount: true, status: true, paymentUrl: true, createdAt: true, membershipId: true } });
    return res.json({ payments });
  } catch (error) { return next(error); }
});

module.exports = router;
