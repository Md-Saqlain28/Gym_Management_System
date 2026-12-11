import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const app = require('../../src/app');
const prisma = require('../../src/config/db');
const { createAdminSession, adminRequestHeaders } = require('../helpers/adminSession');

const ACTIVE_CODE = 'TEST_ATT_ACTIVE';
const EXPIRED_CODE = 'TEST_ATT_EXPIRED';

describe('Phase 4: Manual Attendance', () => {
  let adminSession;
  let activeMemberToken;
  let expiredMemberToken;
  let activeMemberId;
  let expiredMemberId;

  beforeAll(async () => {
    for (const code of [ACTIVE_CODE, EXPIRED_CODE]) {
      const m = await prisma.member.findUnique({ where: { memberCode: code } });
      if (m) {
        await prisma.attendance.deleteMany({ where: { memberId: m.id } });
        await prisma.membership.deleteMany({ where: { memberId: m.id } });
        await prisma.member.delete({ where: { id: m.id } });
      }
    }

    const passwordHash = await bcrypt.hash('pass1234', 10);

    const activeMember = await prisma.member.create({
      data: {
        memberCode: ACTIVE_CODE,
        name: 'Active Att Member',
        mobile: '9800000001',
        passwordHash,
        memberships: {
          create: {
            receiptNo: 'REC_ATT_1',
            planName: 'monthly',
            startDate: new Date('2026-12-01'),
            endDate: new Date('2027-01-01'),
            amount: 1000,
            paymentMode: 'cash',
          },
        },
      },
    });
    activeMemberId = activeMember.id;

    const expiredMember = await prisma.member.create({
      data: {
        memberCode: EXPIRED_CODE,
        name: 'Expired Att Member',
        mobile: '9800000002',
        passwordHash,
        memberships: {
          create: {
            receiptNo: 'REC_ATT_2',
            planName: 'monthly',
            startDate: new Date('2025-01-01'),
            endDate: new Date('2025-02-01'),
            amount: 1000,
            paymentMode: 'cash',
          },
        },
      },
    });
    expiredMemberId = expiredMember.id;

    adminSession = await createAdminSession({ prisma, request, app, email: 'phase4-admin-test@ironlog.invalid' });

    const activeRes = await request(app)
      .post('/api/auth/member/login')
      .send({ member_code: ACTIVE_CODE, password: 'pass1234' });
    activeMemberToken = activeRes.body.token;

    const expRes = await request(app)
      .post('/api/auth/member/login')
      .send({ member_code: EXPIRED_CODE, password: 'pass1234' });
    expiredMemberToken = expRes.body.token;
  });

  afterAll(async () => {
    for (const id of [activeMemberId, expiredMemberId]) {
      if (id) {
        await prisma.attendance.deleteMany({ where: { memberId: id } });
        await prisma.membership.deleteMany({ where: { memberId: id } });
        await prisma.member.deleteMany({ where: { id } });
      }
    }
    if (adminSession) await prisma.admin.deleteMany({ where: { id: adminSession.admin.id } });
    await prisma.$disconnect();
  });

  it('blocks expired member from checking in', async () => {
    const res = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${expiredMemberToken}`);
    expect(res.status).toBe(403);
  });

  it('allows active member to check in and rejects double check-in', async () => {
    const res1 = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${activeMemberToken}`);
    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${activeMemberToken}`);
    expect(res2.status).toBe(409);
  });

  it('shows checked-in member in admin live attendance', async () => {
    const res = await request(app)
      .get('/api/admin/attendance/live')
      .set(adminRequestHeaders(adminSession));
    expect(res.status).toBe(200);
    expect(res.body.live.some((r) => r.memberCode === ACTIVE_CODE)).toBe(true);
  });

  it('allows member to check out and rejects second check-out', async () => {
    const res1 = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${activeMemberToken}`);
    expect(res1.status).toBe(200);
    expect(res1.body.attendance.checkOutAt).toBeTruthy();

    const res2 = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${activeMemberToken}`);
    expect(res2.status).toBe(400);
  });

  it('allows admin to manually check in and check out a member', async () => {
    const inRes = await request(app)
      .post('/api/admin/attendance/check-in')
      .set(adminRequestHeaders(adminSession))
      .send({ member_code: ACTIVE_CODE });
    expect(inRes.status).toBe(201);

    const outRes = await request(app)
      .post('/api/admin/attendance/check-out')
      .set(adminRequestHeaders(adminSession))
      .send({ member_code: ACTIVE_CODE });
    expect(outRes.status).toBe(200);
  });
});
