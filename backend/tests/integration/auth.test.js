import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const app = require('../../src/app');
const prisma = require('../../src/config/db');
const authenticate = require('../../src/middleware/auth');
const requireRole = require('../../src/middleware/requireRole');

const TEST_MEMBER_CODE = 'TEST_AUTH_001';
const TEST_MEMBER_NAME = 'Auth Test Member';
const TEST_MEMBER_MOBILE = '9999900001';
const TEST_OWNER_EMAIL = 'phase2-auth-owner@ironlog.invalid';

describe('Phase 2: Authentication & Role Separation', () => {
  let adminToken;
  let memberToken;

  beforeAll(async () => {
    await prisma.member.deleteMany({ where: { memberCode: TEST_MEMBER_CODE } });
    await prisma.admin.deleteMany({ where: { email: TEST_OWNER_EMAIL } });
    await prisma.admin.create({ data: {
      fullName: 'Auth Test Owner', email: TEST_OWNER_EMAIL, username: TEST_OWNER_EMAIL, mobile: '9999900002',
      role: 'owner', passwordHash: await bcrypt.hash('auth-test-password', 12), isActive: true,
    } });
    await prisma.member.create({
      data: {
        memberCode: TEST_MEMBER_CODE,
        name: TEST_MEMBER_NAME,
        mobile: TEST_MEMBER_MOBILE,
      },
    });
  });

  afterAll(async () => {
    await prisma.member.deleteMany({ where: { memberCode: TEST_MEMBER_CODE } });
    await prisma.admin.deleteMany({ where: { email: TEST_OWNER_EMAIL } });
    await prisma.$disconnect();
  });

  describe('Admin Login', () => {
    it('rejects unknown admin username with generic error', async () => {
      const res = await request(app)
        .post('/api/auth/admin/login')
        .send({ username: 'nonexistent_admin', password: 'wrong' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('rejects the legacy seeded admin account with a generic error', async () => {
      const res = await request(app)
        .post('/api/auth/admin/login')
        .send({ username: process.env.ADMIN_USERNAME || 'admin', password: process.env.ADMIN_PASSWORD || 'admin1234' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('logs in owner account and returns JWT with role=owner', async () => {
      const res = await request(app)
        .post('/api/auth/admin/login')
        .send({
          username: TEST_OWNER_EMAIL,
          password: 'auth-test-password',
        });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.role).toBe('owner');
      adminToken = res.body.token;
    });
  });

  describe('Member First-Time Setup & Login', () => {
    it('refuses unknown member_code with generic error', async () => {
      const res = await request(app)
        .post('/api/auth/member/verify')
        .send({ member_code: 'UNKNOWN_999', name: 'Someone' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('refuses mismatched name with same generic error', async () => {
      const res = await request(app)
        .post('/api/auth/member/verify')
        .send({ member_code: TEST_MEMBER_CODE, name: 'Wrong Name' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('verifies valid member and stores OTP hash + expiry', async () => {
      const res = await request(app)
        .post('/api/auth/member/verify')
        .send({ member_code: TEST_MEMBER_CODE, name: TEST_MEMBER_NAME });

      expect(res.status).toBe(200);
      const member = await prisma.member.findUnique({ where: { memberCode: TEST_MEMBER_CODE } });
      expect(member.otpHash).toBeTruthy();
      expect(member.otpExpiresAt).toBeInstanceOf(Date);
    });

    it('rejects wrong OTP on setup-password', async () => {
      const res = await request(app)
        .post('/api/auth/member/setup-password')
        .send({ member_code: TEST_MEMBER_CODE, otp: '000000', password: 'newpassword123' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid or expired OTP');
    });

    it('sets password with valid OTP and clears OTP fields', async () => {
      const knownOtp = '123456';
      const otpHash = await bcrypt.hash(knownOtp, 10);
      await prisma.member.update({
        where: { memberCode: TEST_MEMBER_CODE },
        data: { otpHash, otpExpiresAt: new Date(Date.now() + 5 * 60 * 1000) },
      });

      const res = await request(app)
        .post('/api/auth/member/setup-password')
        .send({ member_code: TEST_MEMBER_CODE, otp: knownOtp, password: 'newpassword123' });

      expect(res.status).toBe(200);
      const member = await prisma.member.findUnique({ where: { memberCode: TEST_MEMBER_CODE } });
      expect(member.passwordHash).toBeTruthy();
      expect(member.otpHash).toBeNull();
      expect(member.otpExpiresAt).toBeNull();
    });

    it('rejects wrong member password with generic error', async () => {
      const res = await request(app)
        .post('/api/auth/member/login')
        .send({ member_code: TEST_MEMBER_CODE, password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('Invalid credentials');
    });

    it('logs in member with new password and returns JWT with role=member', async () => {
      const res = await request(app)
        .post('/api/auth/member/login')
        .send({ member_code: TEST_MEMBER_CODE, password: 'newpassword123' });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeTruthy();
      const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
      expect(decoded.role).toBe('member');
      expect(decoded.memberCode).toBe(TEST_MEMBER_CODE);
      memberToken = res.body.token;
    });
  });

  describe('Role Separation Middleware', () => {
    const testApp = express();
    testApp.get('/admin-only', authenticate, requireRole('admin'), (req, res) => {
      res.status(200).json({ ok: true });
    });
    testApp.get('/member-only', authenticate, requireRole('member'), (req, res) => {
      res.status(200).json({ ok: true });
    });

    it('blocks unauthenticated requests with 401', async () => {
      const res = await request(testApp).get('/admin-only');
      expect(res.status).toBe(401);
    });

    it('blocks member token from admin route with 403', async () => {
      const res = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${memberToken}`);
      expect(res.status).toBe(403);
    });

    it('blocks admin token from member route with 403', async () => {
      const res = await request(testApp)
        .get('/member-only')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(403);
    });

    it('allows admin token on admin route and member token on member route', async () => {
      const adminRes = await request(testApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(200);

      const memberRes = await request(testApp)
        .get('/member-only')
        .set('Authorization', `Bearer ${memberToken}`);
      expect(memberRes.status).toBe(200);
    });
  });
});
