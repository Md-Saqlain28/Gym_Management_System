import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { generateSync } from 'otplib';
import dotenv from 'dotenv';

dotenv.config();
const app = require('../../src/app');
const prisma = require('../../src/config/db');
const { encryptSecret } = require('../../src/services/encryption');
const { hashBackupCode, hashSessionToken } = require('../../src/services/adminAuth');
const { adminLoginIpLimiter } = require('../../src/middleware/rateLimit');
const { createAdminSession, adminRequestHeaders } = require('../helpers/adminSession');
const EMAIL = 'r6-security-test@ironlog.invalid';
const LOCK_EMAIL = 'r6-lock-test@ironlog.invalid';
const ABSOLUTE_EMAIL = 'r6-absolute-test@ironlog.invalid';
const LOGOUT_EMAIL = 'r6-logout-test@ironlog.invalid';
const CODE_LOCK_EMAIL = 'r6-code-lock-test@ironlog.invalid';
const LIST_EMAIL = 'r6-list-test@ironlog.invalid';
let session;
let absoluteSession;
let logoutSession;
let codeLockSession;
let listSession;
let lockAdmin;

async function startChallenge(email, password) {
  return request(app).post('/api/auth/admin/login').send({ username: email, password });
}

describe('CR1 R6 two-step admin authentication and sessions', () => {
  beforeAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: [EMAIL, LOCK_EMAIL, ABSOLUTE_EMAIL, LOGOUT_EMAIL, CODE_LOCK_EMAIL, LIST_EMAIL] } } });
    session = await createAdminSession({ prisma, request, app, email: EMAIL, role: 'trainer' });
    absoluteSession = await createAdminSession({ prisma, request, app, email: ABSOLUTE_EMAIL, role: 'trainer' });
    logoutSession = await createAdminSession({ prisma, request, app, email: LOGOUT_EMAIL, role: 'trainer' });
    codeLockSession = await createAdminSession({ prisma, request, app, email: CODE_LOCK_EMAIL, role: 'trainer' });
    listSession = await createAdminSession({ prisma, request, app, email: LIST_EMAIL, role: 'trainer' });
    await prisma.adminBackupCode.create({ data: {
      adminId: session.admin.id, codeHash: hashBackupCode('ABCDEF1234'),
    } });
    const secret = 'JBSWY3DPEHPK3PXP';
    lockAdmin = await prisma.admin.create({ data: {
      fullName: 'Lockout Test', email: LOCK_EMAIL, username: LOCK_EMAIL, mobile: '9999900010', role: 'trainer',
      passwordHash: await bcrypt.hash('lock-test-correct-password', 12), totpSecretEncrypted: encryptSecret(secret),
      totpEnabled: true, isActive: true,
    } });
  }, 30_000);

  afterAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: [EMAIL, LOCK_EMAIL, ABSOLUTE_EMAIL, LOGOUT_EMAIL, CODE_LOCK_EMAIL, LIST_EMAIL] } } });
    await prisma.$disconnect();
  }, 30_000);

  it('requires a second step, rejects a replayed TOTP step, and returns no token in the response', async () => {
    const first = await startChallenge(EMAIL, session.password);
    expect(first.status).toBe(200);
    expect(first.body.requiresCode).toBe(true);
    expect(first.body.token).toBeUndefined();
    const nextTotpStep = Math.floor(Date.now() / 30000) + 1;
    const sameCode = generateSync({ secret: session.secret, epoch: nextTotpStep * 30, period: 30 });
    const second = await request(app).post('/api/auth/admin/login/verify').send({ challengeToken: first.body.challengeToken, code: sameCode });
    expect(second.status).toBe(200);
    const replayChallenge = await startChallenge(EMAIL, session.password);
    const replay = await request(app).post('/api/auth/admin/login/verify').send({ challengeToken: replayChallenge.body.challengeToken, code: sameCode });
    expect(replay.status).toBe(401);
    expect(replay.body.error).toBe('Invalid credentials or code');
    const failed = await prisma.loginAudit.findFirst({ where: { adminId: session.admin.id, event: 'code_fail' } });
    expect(failed).toBeTruthy();
  }, 30_000);

  it('stores session credentials in an HttpOnly, SameSite=Strict cookie', async () => {
    const sessionCookie = logoutSession.setCookie.find((value) => value.startsWith('ironlog_session='));
    expect(sessionCookie).toMatch(/HttpOnly/i);
    expect(sessionCookie).toMatch(/SameSite=Strict/i);
    expect(logoutSession.csrf).toHaveLength(43);
  }, 30_000);

  it('locks an account after five failed password attempts in the window', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await startChallenge(LOCK_EMAIL, `wrong-password-${attempt}`);
      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Invalid credentials or code');
    }
    const locked = await prisma.admin.findUnique({ where: { id: lockAdmin.id } });
    expect(locked.failedAttempts).toBe(5);
    expect(locked.lockedUntil.getTime()).toBeGreaterThan(Date.now());
    expect(await prisma.loginAudit.count({ where: { adminId: lockAdmin.id, event: 'locked' } })).toBeGreaterThan(0);
  }, 30_000);

  it('locks an account after five failed code attempts in the window', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const first = await startChallenge(CODE_LOCK_EMAIL, codeLockSession.password);
      expect(first.status).toBe(200);
      const response = await request(app).post('/api/auth/admin/login/verify')
        .send({ challengeToken: first.body.challengeToken, code: 'bad' });
      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Invalid credentials or code');
    }
    const locked = await prisma.admin.findUnique({ where: { id: codeLockSession.admin.id } });
    expect(locked.failedAttempts).toBe(5);
    expect(locked.lockedUntil.getTime()).toBeGreaterThan(Date.now());
  }, 30_000);

  it('accepts each backup code once and consumes the password challenge once', async () => {
    const first = await startChallenge(EMAIL, session.password);
    expect(first.status).toBe(200);
    const activated = await request(app).post('/api/auth/admin/login/verify')
      .send({ challengeToken: first.body.challengeToken, backupCode: 'abcdef1234' });
    expect(activated.status).toBe(200);
    const backup = await prisma.adminBackupCode.findFirst({ where: { adminId: session.admin.id } });
    expect(backup.usedAt).toBeTruthy();
    const replay = await request(app).post('/api/auth/admin/login/verify')
      .send({ challengeToken: first.body.challengeToken, backupCode: 'ABCDEF1234' });
    expect(replay.status).toBe(401);
    const next = await startChallenge(EMAIL, session.password);
    expect((await request(app).post('/api/auth/admin/login/verify')
      .send({ challengeToken: next.body.challengeToken, backupCode: 'ABCDEF1234' })).status).toBe(401);
  });

  it('requires the CSRF cookie/header pair for authenticated admin writes', async () => {
    const response = await request(app).post('/api/admin/members')
      .set('Cookie', session.cookie)
      .set('Origin', session.origin)
      .send({});
    expect(response.status).toBe(403);
    const accepted = await request(app).post('/api/admin/members')
      .set(adminRequestHeaders(session))
      .send({});
    expect(accepted.status).toBe(400);
  });

  it('revokes an idle session after 30 minutes of inactivity', async () => {
    const raw = session.cookie.match(/ironlog_session=([^;]+)/)?.[1];
    const row = await prisma.adminSession.findUnique({ where: { tokenHash: hashSessionToken(raw) } });
    await prisma.adminSession.update({ where: { id: row.id }, data: { lastActiveAt: new Date(Date.now() - 31 * 60 * 1000) } });
    const response = await request(app).get('/api/admin/members').set('Cookie', session.cookie);
    expect(response.status).toBe(401);
    const revoked = await prisma.adminSession.findUnique({ where: { id: row.id } });
    expect(revoked.revokedAt).toBeTruthy();
  });

  it('rejects a session past its 12-hour absolute expiry', async () => {
    const raw = absoluteSession.cookie.match(/ironlog_session=([^;]+)/)?.[1];
    const row = await prisma.adminSession.findUnique({ where: { tokenHash: hashSessionToken(raw) } });
    await prisma.adminSession.update({ where: { id: row.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    const response = await request(app).get('/api/admin/members').set('Cookie', absoluteSession.cookie);
    expect(response.status).toBe(401);
    expect((await prisma.adminSession.findUnique({ where: { id: row.id } })).revokedAt).toBeTruthy();
  });

  it('revokes the current session on logout', async () => {
    const logout = await request(app).post('/api/auth/admin/logout').set(adminRequestHeaders(logoutSession));
    expect(logout.status).toBe(204);
    const raw = logoutSession.cookie.match(/ironlog_session=([^;]+)/)?.[1];
    const row = await prisma.adminSession.findUnique({ where: { tokenHash: hashSessionToken(raw) } });
    expect(row.revokedAt).toBeTruthy();
  });

  it('lists only session metadata and lets a trainer revoke another session', async () => {
    const token = crypto.randomBytes(32).toString('base64url');
    const other = await prisma.adminSession.create({ data: {
      adminId: listSession.admin.id, tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000), ip: '192.0.2.10', userAgent: 'R6 test device',
    } });
    const list = await request(app).get('/api/auth/admin/sessions').set('Cookie', listSession.cookie);
    expect(list.status).toBe(200);
    expect(list.body.sessions.some((item) => item.current)).toBe(true);
    expect(list.body.sessions.find((item) => item.id === other.id).userAgent).toBe('R6 test device');
    expect(JSON.stringify(list.body.sessions)).not.toContain(token);
    const revoked = await request(app).post(`/api/auth/admin/sessions/${other.id}/revoke`).set(adminRequestHeaders(listSession));
    expect(revoked.status).toBe(204);
    expect((await prisma.adminSession.findUnique({ where: { id: other.id } })).revokedAt).toBeTruthy();
  });

  it('limits password-stage attempts to ten per IP and audits the limit event', async () => {
    const originalMode = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        expect((await startChallenge('r6-ip-limit@ironlog.invalid', `wrong-${attempt}`)).status).toBe(401);
      }
      const limited = await startChallenge('r6-ip-limit@ironlog.invalid', 'wrong-11');
      expect(limited.status).toBe(429);
      expect(limited.body.error).toBe('Invalid credentials or code');
      expect(await prisma.loginAudit.findFirst({ where: { emailAttempted: 'r6-ip-limit@ironlog.invalid', event: 'locked' } })).toBeTruthy();
    } finally {
      process.env.NODE_ENV = originalMode;
      adminLoginIpLimiter.resetKey('::ffff:127.0.0.1');
    }
  }, 30_000);
});
