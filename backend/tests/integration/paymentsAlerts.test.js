import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();
const app = require('../../src/app');
const prisma = require('../../src/config/db');
const { createAdminSession, adminRequestHeaders } = require('../helpers/adminSession');
const { getTodayIstDate, addDays } = require('../../src/services/membership');
const EMAIL = 'r7-r8-test@ironlog.invalid';
const MEMBER_CODE = 'R7R8TEST';
const ALERT_MEMBER_CODE = 'R7ALERTS';
let trainer;
let member;
let alertMember;
let memberToken;

function signedWebhook(payload, secret) {
  const body = JSON.stringify(payload);
  const signature = crypto.createHmac('sha256', secret).update(body).digest('hex');
  return request(app).post('/api/payments/webhook').set('X-Razorpay-Signature', signature).set('Content-Type', 'application/json').send(body);
}

describe('CR1 phases 7-8 payment and expiry alert flows', () => {
  beforeAll(async () => {
    await prisma.admin.deleteMany({ where: { email: EMAIL } });
    for (const code of [MEMBER_CODE, ALERT_MEMBER_CODE]) {
      const staleMember = await prisma.member.findUnique({ where: { memberCode: code } });
      if (staleMember) {
        await prisma.payment.deleteMany({ where: { memberId: staleMember.id } });
        await prisma.notification.deleteMany({ where: { memberId: staleMember.id } });
        await prisma.attendance.deleteMany({ where: { memberId: staleMember.id } });
        await prisma.membership.deleteMany({ where: { memberId: staleMember.id } });
        await prisma.member.delete({ where: { id: staleMember.id } });
      }
    }
    trainer = await createAdminSession({ prisma, request, app, email: EMAIL, role: 'trainer' });
    member = await prisma.member.create({ data: { memberCode: MEMBER_CODE, name: 'Phase Test Member', mobile: '9999900088' } });
    alertMember = await prisma.member.create({ data: { memberCode: ALERT_MEMBER_CODE, name: 'Alert Test Member', mobile: '9999900089' } });
    memberToken = jwt.sign({ id: member.id, memberCode: MEMBER_CODE, role: 'member' }, process.env.JWT_SECRET, { expiresIn: '5m' });
  }, 30_000);

  afterAll(async () => {
    await prisma.payment.deleteMany({ where: { memberId: member?.id } });
    await prisma.notification.deleteMany({ where: { memberId: member?.id } });
    await prisma.attendance.deleteMany({ where: { memberId: member?.id } });
    await prisma.announcement.deleteMany({ where: { createdBy: trainer?.admin.id } });
    await prisma.membership.deleteMany({ where: { memberId: member?.id } });
    if (member) await prisma.member.delete({ where: { id: member.id } });
    await prisma.admin.deleteMany({ where: { email: EMAIL } });
    await prisma.payment.deleteMany({ where: { memberId: alertMember?.id } });
    await prisma.notification.deleteMany({ where: { memberId: alertMember?.id } });
    await prisma.attendance.deleteMany({ where: { memberId: alertMember?.id } });
    await prisma.membership.deleteMany({ where: { memberId: alertMember?.id } });
    if (alertMember) await prisma.member.delete({ where: { id: alertMember.id } });
    await prisma.$disconnect();
  }, 30_000);

  it('rejects an invalid Razorpay webhook signature without changing payment state', async () => {
    const payment = await prisma.payment.create({ data: { memberId: member.id, planName: 'monthly', startDate: getTodayIstDate(), amount: 1200, expiresAt: new Date(Date.now() + 86_400_000), providerOrderId: 'plink_invalid_sig' } });
    const payload = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_invalid_sig', payment_link_id: payment.providerOrderId, amount: 120000 } } } };
    const response = await request(app).post('/api/payments/webhook').set('X-Razorpay-Signature', 'bad').send(payload);
    expect(response.status).toBe(401);
    expect((await prisma.payment.findUnique({ where: { id: payment.id } })).status).toBe('pending');
  });

  it('fulfills a captured payment once and ignores duplicate webhook delivery', async () => {
    const payment = await prisma.payment.create({ data: { memberId: member.id, planName: 'monthly', startDate: getTodayIstDate(), amount: 1500, expiresAt: new Date(Date.now() + 86_400_000), providerOrderId: 'plink_duplicate' } });
    const secret = 'local_webhook_secret';
    const oldSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = secret;
    const payload = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_duplicate', payment_link_id: payment.providerOrderId, amount: 150000 } } } };
    try {
      expect((await signedWebhook(payload, secret)).status).toBe(200);
      expect((await signedWebhook(payload, secret)).status).toBe(200);
    } finally {
      if (oldSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
      else process.env.RAZORPAY_WEBHOOK_SECRET = oldSecret;
    }
    const updated = await prisma.payment.findUnique({ where: { id: payment.id } });
    expect(updated.status).toBe('paid');
    expect(updated.receiptNo).toBe(`ONL-${payment.id}`);
    expect(await prisma.membership.count({ where: { receiptNo: `ONL-${payment.id}` } })).toBe(1);
  });

  it('creates Razorpay links with test credentials without recording an unpaid membership', async () => {
    const before = await prisma.membership.count({ where: { memberId: member.id } });
    const original = { id: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET, fetch: global.fetch };
    process.env.RAZORPAY_KEY_ID = 'rzp_test_local';
    process.env.RAZORPAY_KEY_SECRET = 'local_secret';
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 'plink_test_api', short_url: 'https://rzp.io/i/local-test' }) });
    try {
      const response = await request(app).post('/api/payments/links').set(adminRequestHeaders(trainer)).send({ member_id: member.id, plan_name: '6 months', amount: 2300 });
      expect(response.status).toBe(201);
      expect(response.body.url).toBe('https://rzp.io/i/local-test');
      expect(response.body.expiresAt).toBeTruthy();
      const pending = await prisma.payment.findFirst({ where: { memberId: member.id, providerOrderId: 'plink_test_api' } });
      expect(pending.receiptNo).toBeNull();
      expect(await prisma.membership.count({ where: { memberId: member.id } })).toBe(before);
    } finally {
      process.env.RAZORPAY_KEY_ID = original.id;
      process.env.RAZORPAY_KEY_SECRET = original.secret;
      global.fetch = original.fetch;
    }
  });

  it('does not fulfill a payment after its link expiry', async () => {
    const payment = await prisma.payment.create({ data: { memberId: member.id, planName: 'monthly', startDate: getTodayIstDate(), amount: 1000,
      expiresAt: new Date(Date.now() - 1000), providerOrderId: 'plink_expired' } });
    const secret = 'local_webhook_secret';
    const oldSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = secret;
    const payload = { event: 'payment.captured', payload: { payment: { entity: { id: 'pay_expired', payment_link_id: payment.providerOrderId, amount: 100000 } } } };
    try { expect((await signedWebhook(payload, secret)).body.result).toBe('expired'); }
    finally { if (oldSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET; else process.env.RAZORPAY_WEBHOOK_SECRET = oldSecret; }
    expect((await prisma.payment.findUnique({ where: { id: payment.id } })).status).toBe('expired');
    expect(await prisma.membership.count({ where: { memberId: member.id } })).toBe(1);
  });

  it('logs WhatsApp reminders once per day with the sending trainer', async () => {
    const first = await request(app).post(`/api/alerts/members/${member.id}/reminders`).set(adminRequestHeaders(trainer)).send({});
    expect(first.status).toBe(201);
    const duplicate = await request(app).post(`/api/alerts/members/${member.id}/reminders`).set(adminRequestHeaders(trainer)).send({});
    expect(duplicate.status).toBe(409);
    const history = await request(app).get(`/api/alerts/members/${member.id}/reminders`).set(adminRequestHeaders(trainer));
    expect(history.body.reminders[0].adminName).toBe(trainer.admin.fullName);
    const expired = await prisma.payment.create({ data: { memberId: member.id, planName: 'monthly', startDate: getTodayIstDate(), amount: 1000, expiresAt: new Date(Date.now() - 1000) } });
    const { runExpiryReminderJob } = require('../../src/jobs/expiryReminders');
    expect((await runExpiryReminderJob()).expiredLinks).toBe(1);
    expect((await prisma.payment.findUnique({ where: { id: expired.id } })).status).toBe('expired');
  });

  it('creates expiry notifications once and exposes alerts plus member announcements', async () => {
    const endDate = addDays(getTodayIstDate(), 3);
    await prisma.membership.create({ data: { memberId: alertMember.id, receiptNo: 'R7ALERT01', planName: 'custom', startDate: getTodayIstDate(), endDate, amount: 1000, paymentMode: 'cash' } });
    const { runExpiryReminderJob } = require('../../src/jobs/expiryReminders');
    expect((await runExpiryReminderJob()).created).toBe(1);
    expect((await runExpiryReminderJob()).created).toBe(0);
    expect(await prisma.notification.count({ where: { memberId: alertMember.id, type: 'expiring', targetDate: endDate } })).toBe(1);

    const announcement = await request(app).post('/api/alerts/announcements').set(adminRequestHeaders(trainer)).send({ message: 'Closing early today' });
    expect(announcement.status).toBe(201);
    const memberAnnouncement = await request(app).get('/api/alerts/announcements').set('Authorization', `Bearer ${memberToken}`);
    expect(memberAnnouncement.body.announcement.message).toBe('Closing early today');
    const dashboardAlerts = await request(app).get('/api/alerts/memberships').set('Cookie', trainer.cookie);
    expect(dashboardAlerts.body.counts.expiring).toBeGreaterThanOrEqual(1);
  }, 30_000);
});
