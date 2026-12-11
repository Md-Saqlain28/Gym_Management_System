import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import dotenv from 'dotenv';

dotenv.config();

const app = require('../../src/app');
const prisma = require('../../src/config/db');
const { createAdminSession, adminRequestHeaders } = require('../helpers/adminSession');

const TEST_CODE = 'TEST_M_001';
const TEST_RECEIPT_1 = 'REC_TEST_001';
const TEST_RECEIPT_2 = 'REC_TEST_002';

describe('Phase 3: Admin Members & Memberships', () => {
  let adminSession;
  let createdMemberId;

  beforeAll(async () => {
    const existing = await prisma.member.findUnique({ where: { memberCode: TEST_CODE } });
    if (existing) {
      await prisma.membership.deleteMany({ where: { memberId: existing.id } });
      await prisma.member.delete({ where: { id: existing.id } });
    }
    await prisma.membership.deleteMany({
      where: { receiptNo: { in: [TEST_RECEIPT_1, TEST_RECEIPT_2] } },
    });

    adminSession = await createAdminSession({ prisma, request, app, email: 'phase3-admin-test@ironlog.invalid' });
  });

  afterAll(async () => {
    if (createdMemberId) {
      await prisma.membership.deleteMany({ where: { memberId: createdMemberId } });
      await prisma.member.deleteMany({ where: { id: createdMemberId } });
    }
    if (adminSession) await prisma.admin.deleteMany({ where: { id: adminSession.admin.id } });
    await prisma.$disconnect();
  });

  it('creates a member and first membership in one transaction', async () => {
    const res = await request(app)
      .post('/api/admin/members')
      .set(adminRequestHeaders(adminSession))
      .send({
        member_code: TEST_CODE,
        name: 'Rahul Sharma',
        mobile: '9876543210',
        age: 26,
        sex: 'M',
        receipt_no: TEST_RECEIPT_1,
        plan_name: 'monthly',
        start_date: '2026-12-11',
        amount: 1500,
        payment_mode: 'cash',
      });

    expect(res.status).toBe(201);
    expect(res.body.member.memberCode).toBe(TEST_CODE);
    expect(res.body.membership.receiptNo).toBe(TEST_RECEIPT_1);
    expect(res.body.membership.endDate.slice(0, 10)).toBe('2027-01-11');
    createdMemberId = res.body.member.id;
  });

  it('rejects duplicate member_code or receipt_no with 409', async () => {
    const res = await request(app)
      .post('/api/admin/members')
      .set(adminRequestHeaders(adminSession))
      .send({
        member_code: TEST_CODE,
        name: 'Duplicate',
        mobile: '9876543211',
        receipt_no: 'REC_DUP_999',
        plan_name: 'monthly',
        amount: 1500,
        payment_mode: 'upi',
      });

    expect(res.status).toBe(409);
  });

  it('lists and searches members with counts', async () => {
    const res = await request(app)
      .get(`/api/admin/members?search=${TEST_CODE}`)
      .set(adminRequestHeaders(adminSession));

    expect(res.status).toBe(200);
    expect(res.body.members.length).toBe(1);
    expect(res.body.members[0].memberCode).toBe(TEST_CODE);
    expect(res.body.counts.total).toBeGreaterThanOrEqual(1);
  });

  it('gets member detail with memberships and attendance', async () => {
    const res = await request(app)
      .get(`/api/admin/members/${createdMemberId}`)
      .set(adminRequestHeaders(adminSession));

    expect(res.status).toBe(200);
    expect(res.body.memberCode).toBe(TEST_CODE);
    expect(res.body.memberships.length).toBe(1);
    expect(Array.isArray(res.body.attendance)).toBe(true);
  });

  it('updates member profile fields', async () => {
    const res = await request(app)
      .put(`/api/admin/members/${createdMemberId}`)
      .set(adminRequestHeaders(adminSession))
      .send({ name: 'Rahul S.', age: 27 });

    expect(res.status).toBe(200);
    expect(res.body.member.name).toBe('Rahul S.');
    expect(res.body.member.age).toBe(27);
  });

  it('extends an active membership starting the day after current endDate', async () => {
    const res = await request(app)
      .post(`/api/admin/members/${createdMemberId}/memberships`)
      .set(adminRequestHeaders(adminSession))
      .send({
        receipt_no: TEST_RECEIPT_2,
        plan_name: 'monthly',
        amount: 1500,
        payment_mode: 'upi',
      });

    expect(res.status).toBe(201);
    // Previous endDate was 2027-01-11, so extension starts 2027-01-12 and ends 2027-02-12
    expect(res.body.membership.startDate.slice(0, 10)).toBe('2027-01-12');
    expect(res.body.membership.endDate.slice(0, 10)).toBe('2027-02-12');
  });
});
