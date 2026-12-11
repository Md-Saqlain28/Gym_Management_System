import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const app = require('../../src/app');
const prisma = require('../../src/config/db');

const TEST_CODE = 'TEST_MEM_DASH_01';

describe('Phase 5: Member Dashboard & Attendance Calendar', () => {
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
        name: 'Streak Member',
        mobile: '9800000099',
        passwordHash,
        memberships: {
          create: {
            receiptNo: 'REC_STREAK_1',
            planName: 'monthly',
            startDate: new Date('2026-12-01'),
            endDate: new Date('2027-01-01'),
            amount: 1500,
            paymentMode: 'upi',
          },
        },
        attendance: {
          create: [
            { checkInAt: new Date('2026-12-09T06:00:00Z'), checkOutAt: new Date('2026-12-09T07:00:00Z') },
            { checkInAt: new Date('2026-12-10T06:00:00Z'), checkOutAt: new Date('2026-12-10T07:00:00Z') },
          ],
        },
      },
    });
    memberId = member.id;

    const loginRes = await request(app)
      .post('/api/auth/member/login')
      .send({ member_code: TEST_CODE, password: 'pass1234' });
    memberToken = loginRes.body.token;
  });

  afterAll(async () => {
    if (memberId) {
      await prisma.attendance.deleteMany({ where: { memberId } });
      await prisma.membership.deleteMany({ where: { memberId } });
      await prisma.member.deleteMany({ where: { id: memberId } });
    }
    await prisma.$disconnect();
  });

  it('returns member profile, membership, and streaks from GET /api/member/me', async () => {
    const res = await request(app)
      .get('/api/member/me')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body.member.memberCode).toBe(TEST_CODE);
    expect(res.body.membership.active).toBe(true);
    expect(res.body.membership.daysRemaining).toBeGreaterThan(0);
    expect(res.body.streaks.longestStreak).toBe(2);
  });

  it('returns distinct IST dates for GET /api/member/attendance?month=2026-12', async () => {
    const res = await request(app)
      .get('/api/member/attendance?month=2026-12')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body.dates).toEqual(['2026-12-09', '2026-12-10']);
  });
});
