import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const app = require('../../src/app');
const prisma = require('../../src/config/db');
const { createAdminSession, adminRequestHeaders } = require('../helpers/adminSession');

const TEST_CODE = 'TEST_QR_001';

describe('Phase 6: QR Check-In & Scan', () => {
  let adminSession;
  let memberToken;
  let memberId;

  beforeAll(async () => {
    const existing = await prisma.member.findUnique({ where: { memberCode: TEST_CODE } });
    if (existing) {
      await prisma.attendance.deleteMany({ where: { memberId: existing.id } });
      await prisma.membership.deleteMany({ where: { memberId: existing.id } });
      await prisma.member.delete({ where: { id: existing.id } });
    }

    const passwordHash = await bcrypt.hash('pass1234', 10);
    const member = await prisma.member.create({
      data: {
        memberCode: TEST_CODE,
        name: 'QR Test Member',
        mobile: '9800000077',
        passwordHash,
        memberships: {
          create: {
            receiptNo: 'REC_QR_1',
            planName: 'monthly',
            startDate: new Date('2026-12-01'),
            endDate: new Date('2027-01-01'),
            amount: 1500,
            paymentMode: 'cash',
          },
        },
      },
    });
    memberId = member.id;

    adminSession = await createAdminSession({ prisma, request, app, email: 'phase6-admin-test@ironlog.invalid' });

    const memRes = await request(app)
      .post('/api/auth/member/login')
      .send({ member_code: TEST_CODE, password: 'pass1234' });
    memberToken = memRes.body.token;
  });

  afterAll(async () => {
    if (memberId) {
      await prisma.attendance.deleteMany({ where: { memberId } });
      await prisma.membership.deleteMany({ where: { memberId } });
      await prisma.member.deleteMany({ where: { id: memberId } });
    }
    if (adminSession) await prisma.admin.deleteMany({ where: { id: adminSession.admin.id } });
    await prisma.$disconnect();
  });

  it('toggles check-in and check-out when admin scans static member QR', async () => {
    const qrRes = await request(app)
      .get(`/api/admin/members/${memberId}/qr`)
      .set(adminRequestHeaders(adminSession));
    expect(qrRes.status).toBe(200);
    const staticToken = qrRes.body.token;

    const scanIn = await request(app)
      .post('/api/attendance/scan')
      .set(adminRequestHeaders(adminSession))
      .send({ token: staticToken });
    expect(scanIn.status).toBe(200);
    expect(scanIn.body.action).toBe('check-in');

    const scanOut = await request(app)
      .post('/api/attendance/scan')
      .set(adminRequestHeaders(adminSession))
      .send({ token: staticToken });
    expect(scanOut.status).toBe(200);
    expect(scanOut.body.action).toBe('check-out');
  });

  it('allows member to scan fresh entrance QR and rejects old entrance QR', async () => {
    const entRes = await request(app)
      .get('/api/admin/attendance/entrance-qr')
      .set(adminRequestHeaders(adminSession));
    expect(entRes.status).toBe(200);

    const scanIn = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ token: entRes.body.token });
    expect(scanIn.status).toBe(200);
    expect(scanIn.body.action).toBe('check-in');

    // Clean up open session
    await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${memberToken}`);

    // Old entrance token (>60s)
    const oldToken = jwt.sign(
      { type: 'entrance_rotating', ts: Date.now() - 120000 },
      process.env.QR_SECRET || process.env.JWT_SECRET,
      { expiresIn: '60s' }
    );
    const oldScan = await request(app)
      .post('/api/attendance/scan')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ token: oldToken });
    expect(oldScan.status).toBe(401);
  });

  it('rejects forged QR token', async () => {
    const forged = jwt.sign({ type: 'static_member', member_code: TEST_CODE }, 'bad_secret');
    const res = await request(app)
      .post('/api/attendance/scan')
      .set(adminRequestHeaders(adminSession))
      .send({ token: forged });
    expect(res.status).toBe(401);
  });
});
