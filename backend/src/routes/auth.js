const express = require('express');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { authLimiter, adminLoginIpLimiter } = require('../middleware/rateLimit');
const authenticate = require('../middleware/auth');
const {
  DUMMY_PASSWORD_HASH, audit, cookieValue, issueAdminSession, matchingTotpStep, recordFailure, verifyBackupCode,
  hashSessionToken,
} = require('../services/adminAuth');
const { decryptSecret } = require('../services/encryption');
const { generateOtp, sendOtp } = require('../services/otp');
const {
  adminLoginSchema,
  memberVerifySchema,
  memberSetupPasswordSchema,
  memberLoginSchema,
} = require('../validators/auth');

const router = express.Router();

const GENERIC_AUTH_ERROR = 'Invalid credentials or code';
const GENERIC_OTP_ERROR = 'Invalid or expired OTP';
const codeChallenge = (adminId, jti) => jwt.sign({ purpose: 'admin-2fa', adminId, jti }, process.env.JWT_SECRET, { expiresIn: '5m' });
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' };

async function revokeAdminCookieSession(req, res) {
  const rawToken = cookieValue(req, 'ironlog_session');
  if (rawToken) {
    await prisma.adminSession.updateMany({
      where: { tokenHash: hashSessionToken(rawToken), revokedAt: null }, data: { revokedAt: new Date() },
    });
  }
  res.clearCookie('ironlog_session', cookieOptions);
  res.clearCookie('ironlog_csrf', { ...cookieOptions, httpOnly: false });
}

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

router.post('/admin/login', adminLoginIpLimiter, async (req, res, next) => {
  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const { username, password } = parsed.data;
    const attemptedEmail = username.trim().toLowerCase();
    const admin = await prisma.admin.findFirst({ where: { OR: [{ username }, { email: attemptedEmail }] } });
    const validPassword = await bcrypt.compare(password, admin?.passwordHash || DUMMY_PASSWORD_HASH);
    if (admin?.lockedUntil && admin.lockedUntil > new Date()) {
      await audit(attemptedEmail, admin.id, 'locked', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    if (!admin || !validPassword || !admin.isActive || !['owner', 'trainer'].includes(admin.role) || !admin.totpEnabled || !admin.totpSecretEncrypted) {
      await recordFailure(admin, attemptedEmail, 'password_fail', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    const jti = crypto.randomUUID();
    const challengeToken = codeChallenge(admin.id, jti);
    await prisma.$transaction(async (tx) => {
      await audit(attemptedEmail, admin.id, 'password_ok', req, tx);
      await tx.adminLoginChallenge.deleteMany({ where: { adminId: admin.id, expiresAt: { lt: new Date() } } });
      await tx.adminLoginChallenge.create({ data: {
        adminId: admin.id, tokenHash: hashSessionToken(challengeToken), expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      } });
    });
    return res.status(200).json({ requiresCode: true, challengeToken });
  } catch (err) {
    return next(err);
  }
});

router.post('/admin/login/verify', async (req, res, next) => {
  try {
    const challengeToken = req.body?.challengeToken;
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const backupCode = typeof req.body?.backupCode === 'string' ? req.body.backupCode.trim() : '';
    let challenge;
    try { challenge = jwt.verify(challengeToken, process.env.JWT_SECRET); } catch { challenge = null; }
    if (!challenge || challenge.purpose !== 'admin-2fa' || !Number.isInteger(challenge.adminId) || typeof challenge.jti !== 'string') {
      await audit('unknown', null, 'code_fail', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    const admin = await prisma.admin.findUnique({ where: { id: challenge.adminId } });
    const email = admin?.email || 'unknown';
    const savedChallenge = await prisma.adminLoginChallenge.findUnique({ where: { tokenHash: hashSessionToken(challengeToken) } });
    if (!savedChallenge || savedChallenge.adminId !== challenge.adminId || savedChallenge.usedAt || savedChallenge.expiresAt <= new Date()) {
      await recordFailure(admin, email, 'code_fail', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    if (!admin || !admin.isActive || !admin.totpEnabled || !admin.totpSecretEncrypted || !['owner', 'trainer'].includes(admin.role)) {
      await recordFailure(admin, email, 'code_fail', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    if (admin.lockedUntil && admin.lockedUntil > new Date()) {
      await audit(email, admin.id, 'locked', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    if (!/^\d{6}$/.test(code) && !backupCode) {
      await recordFailure(admin, email, 'code_fail', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    const step = code ? matchingTotpStep(decryptSecret(admin.totpSecretEncrypted), code, admin.lastTotpStep) : null;
    const backupCodeId = step === null ? await verifyBackupCode(admin.id, backupCode) : null;
    if (step === null && !backupCodeId) {
      await recordFailure(admin, email, 'code_fail', req);
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }
    let session;
    try { session = await issueAdminSession({ admin, req, res, totpStep: step, backupCodeId, challengeId: savedChallenge.id }); }
    catch (error) {
      if (error.status === 401) await recordFailure(admin, email, 'code_fail', req);
      throw error;
    }
    return res.json(session);
  } catch (err) { return next(err); }
});

router.post('/admin/change-password', authenticate, async (req, res, next) => {
  try {
    const password = req.body?.password;
    if (req.user.role !== 'owner' || typeof password !== 'string' || password.length < 12 || password.length > 200 || password.toLowerCase().includes((req.user.email || '').toLowerCase())) {
      return res.status(400).json({ error: 'Use a new password with at least 12 characters that does not include your email' });
    }
    const now = new Date();
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction([
      prisma.admin.update({ where: { id: req.user.id }, data: { passwordHash, mustChangePassword: false } }),
      prisma.adminSession.updateMany({ where: { adminId: req.user.id, revokedAt: null }, data: { revokedAt: now } }),
    ]);
    res.clearCookie('ironlog_session', cookieOptions);
    res.clearCookie('ironlog_csrf', { ...cookieOptions, httpOnly: false });
    return res.json({ message: 'Password changed. Sign in again.' });
  } catch (err) { return next(err); }
});

router.post('/admin/logout', authenticate, async (req, res, next) => {
  try {
    if (req.user.authType !== 'admin-session') return res.status(401).json({ error: 'Authentication required' });
    await prisma.adminSession.updateMany({ where: { id: req.user.adminSessionId, revokedAt: null }, data: { revokedAt: new Date() } });
    res.clearCookie('ironlog_session', cookieOptions);
    res.clearCookie('ironlog_csrf', { ...cookieOptions, httpOnly: false });
    return res.status(204).end();
  } catch (err) { return next(err); }
});

router.get('/admin/sessions', authenticate, async (req, res, next) => {
  try {
    if (req.user.authType !== 'admin-session') return res.status(401).json({ error: 'Authentication required' });
    const now = new Date();
    const sessions = await prisma.adminSession.findMany({
      where: { adminId: req.user.id, revokedAt: null, expiresAt: { gt: now }, lastActiveAt: { gt: new Date(now.getTime() - 30 * 60 * 1000) } },
      orderBy: { lastActiveAt: 'desc' },
      select: { id: true, createdAt: true, lastActiveAt: true, expiresAt: true, ip: true, userAgent: true },
    });
    return res.json({ sessions: sessions.map((session) => ({ ...session, current: session.id === req.user.adminSessionId })) });
  } catch (err) { return next(err); }
});

router.post('/admin/sessions/:id/revoke', authenticate, async (req, res, next) => {
  try {
    if (req.user.authType !== 'admin-session') return res.status(401).json({ error: 'Authentication required' });
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id === req.user.adminSessionId) return res.status(400).json({ error: 'Select another active session' });
    const result = await prisma.adminSession.updateMany({
      where: { id, adminId: req.user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (!result.count) return res.status(404).json({ error: 'Session not found' });
    return res.status(204).end();
  } catch (err) { return next(err); }
});

router.post('/member/verify', authLimiter, async (req, res, next) => {
  try {
    const parsed = memberVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const { member_code, name } = parsed.data;
    const member = await prisma.member.findUnique({ where: { memberCode: member_code } });

    if (
      !member ||
      member.name.trim().toLowerCase() !== name.trim().toLowerCase() ||
      member.passwordHash !== null
    ) {
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }

    const otp = generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.member.update({
      where: { id: member.id },
      data: { otpHash, otpExpiresAt },
    });

    await sendOtp(member.mobile, otp);
    return res.status(200).json({ message: 'OTP sent to registered mobile number' });
  } catch (err) {
    return next(err);
  }
});

router.post('/member/setup-password', authLimiter, async (req, res, next) => {
  try {
    const parsed = memberSetupPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const { member_code, otp, password } = parsed.data;
    const member = await prisma.member.findUnique({ where: { memberCode: member_code } });

    if (!member || !member.otpHash || !member.otpExpiresAt || member.otpExpiresAt < new Date()) {
      return res.status(400).json({ error: GENERIC_OTP_ERROR });
    }

    const validOtp = await bcrypt.compare(otp, member.otpHash);
    if (!validOtp) {
      return res.status(400).json({ error: GENERIC_OTP_ERROR });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.member.update({
      where: { id: member.id },
      data: {
        passwordHash,
        otpHash: null,
        otpExpiresAt: null,
      },
    });

    return res.status(200).json({ message: 'Password set successfully' });
  } catch (err) {
    return next(err);
  }
});

router.post('/member/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = memberLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const { member_code, password } = parsed.data;
    const member = await prisma.member.findUnique({ where: { memberCode: member_code } });

    if (!member || !member.passwordHash) {
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }

    const valid = await bcrypt.compare(password, member.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }

    const token = signToken({
      id: member.id,
      memberCode: member.memberCode,
      role: 'member',
    });

    await revokeAdminCookieSession(req, res);

    return res.status(200).json({
      token,
      member: {
        id: member.id,
        memberCode: member.memberCode,
        name: member.name,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
