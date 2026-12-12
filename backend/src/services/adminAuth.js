const crypto = require('node:crypto');
const prisma = require('../config/db');
const { decryptSecret } = require('./encryption');
const { generateSync } = require('otplib');

const FAILURE_EVENTS = ['password_fail', 'code_fail'];
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const DUMMY_PASSWORD_HASH = '$2b$12$RnXwzbZUKMFp7w0wgkGf7uA5CrMx5e65Y6cZPY5Ry8QojHDscHFWa';
const hashSessionToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const hashBackupCode = (code) => crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
const metadata = (req) => ({ ip: (req.ip || '').slice(0, 64) || null, userAgent: req.get('user-agent') || null });

async function audit(emailAttempted, adminId, event, req, tx = prisma) {
  return tx.loginAudit.create({ data: {
    emailAttempted: (emailAttempted || 'unknown').slice(0, 150), adminId: adminId || null, event, ...metadata(req),
  } });
}

async function recordFailure(admin, email, event, req) {
  const now = new Date();
  if (!admin) {
    await audit(email, null, event, req);
    return { locked: false };
  }
  if (admin.lockedUntil && admin.lockedUntil > now) {
    await audit(email, admin.id, 'locked', req);
    return { locked: true };
  }

  await audit(email, admin.id, event, req);
  const since = new Date(now.getTime() - FAILURE_WINDOW_MS);
  const attempts = await prisma.loginAudit.count({
    where: { adminId: admin.id, event: { in: FAILURE_EVENTS }, createdAt: { gte: since } },
  });
  if (attempts >= 5) {
    const lockedUntil = new Date(now.getTime() + FAILURE_WINDOW_MS);
    await prisma.admin.update({ where: { id: admin.id }, data: { failedAttempts: attempts, lockedUntil } });
    await audit(email, admin.id, 'locked', req);
    return { locked: true };
  }
  await prisma.admin.update({ where: { id: admin.id }, data: { failedAttempts: attempts, lockedUntil: null } });
  return { locked: false };
}

function matchingTotpStep(secret, code, lastTotpStep, now = Date.now()) {
  if (!/^\d{6}$/.test(String(code || ''))) return null;
  const currentStep = Math.floor(now / 30000);
  for (const step of [currentStep + 1, currentStep, currentStep - 1]) {
    if (step <= (lastTotpStep ?? -1)) continue;
    const candidate = generateSync({ secret, epoch: step * 30, period: 30 });
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(code))) return step;
  }
  return null;
}

async function verifyBackupCode(adminId, code) {
  if (typeof code !== 'string' || code.length > 32) return null;
  const candidate = Buffer.from(hashBackupCode(code), 'hex');
  const unused = await prisma.adminBackupCode.findMany({ where: { adminId, usedAt: null } });
  for (const entry of unused) {
    if (!/^[a-f0-9]{64}$/i.test(entry.codeHash)) continue;
    if (crypto.timingSafeEqual(candidate, Buffer.from(entry.codeHash, 'hex'))) return entry.id;
  }
  return null;
}

async function issueAdminSession({ admin, req, res, totpStep, backupCodeId, challengeId }) {
  const now = new Date();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const csrfToken = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + 12 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    const challengeClaim = await tx.adminLoginChallenge.updateMany({
      where: { id: challengeId, adminId: admin.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (challengeClaim.count !== 1) throw Object.assign(new Error('Invalid credentials or code'), { status: 401 });
    if (totpStep !== null) {
      const updated = await tx.admin.updateMany({
        where: { id: admin.id, isActive: true, totpEnabled: true, OR: [{ lastTotpStep: null }, { lastTotpStep: { lt: totpStep } }] },
        data: { lastTotpStep: totpStep, failedAttempts: 0, lockedUntil: null },
      });
      if (updated.count !== 1) throw Object.assign(new Error('Invalid credentials or code'), { status: 401 });
    } else {
      const consumed = await tx.adminBackupCode.updateMany({ where: { id: backupCodeId, adminId: admin.id, usedAt: null }, data: { usedAt: now } });
      if (consumed.count !== 1) throw Object.assign(new Error('Invalid credentials or code'), { status: 401 });
      await tx.admin.update({ where: { id: admin.id }, data: { failedAttempts: 0, lockedUntil: null } });
    }
    await tx.adminSession.create({ data: {
      adminId: admin.id, tokenHash: hashSessionToken(rawToken), createdAt: now, lastActiveAt: now, expiresAt,
      ip: (req.ip || '').slice(0, 64) || null, userAgent: req.get('user-agent') || null,
    } });
    await audit(admin.email, admin.id, 'code_ok', req, tx);
  });

  const secure = process.env.NODE_ENV === 'production';
  res.cookie('ironlog_session', rawToken, { httpOnly: true, secure, sameSite: 'strict', path: '/', maxAge: 30 * 60 * 1000 });
  res.cookie('ironlog_csrf', csrfToken, { httpOnly: false, secure, sameSite: 'strict', path: '/', maxAge: 12 * 60 * 60 * 1000 });
  return {
    admin: {
      id: admin.id, name: admin.fullName, email: admin.email,
      role: admin.role === 'owner' ? 'owner' : 'admin', mustChangePassword: admin.mustChangePassword,
    },
    csrfToken,
  };
}

function cookieValue(req, name) {
  const header = req.headers.cookie || '';
  for (const pair of header.split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 0) continue;
    if (pair.slice(0, separator).trim() === name) return pair.slice(separator + 1).trim();
  }
  return null;
}

module.exports = {
  DUMMY_PASSWORD_HASH, FAILURE_WINDOW_MS, audit, cookieValue, hashBackupCode, hashSessionToken,
  issueAdminSession, matchingTotpStep, recordFailure, verifyBackupCode,
};
