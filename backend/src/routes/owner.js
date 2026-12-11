const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { encryptSecret, decryptSecret } = require('../services/encryption');
const { generateSecret, generateURI, generateSync } = require('otplib');
const { authLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const OWNER_ROLE = 'owner';
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const INVALID_INVITE = 'This invitation is invalid or expired';
const COMMON_PASSWORDS = new Set(['password123', 'password1234', 'password123!', 'qwerty123456', 'qwertyuiop123', 'letmein12345', 'admin123456', 'welcome123456', 'iloveyou1234', '123456789012', 'abc123456789', 'changeme12345', 'monkey123456', 'dragon123456', 'football1234', 'baseball1234', 'trustno123456', 'passw0rd1234']);
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');
const currentRequestMeta = (req) => ({ ip: req.ip, userAgent: req.get('user-agent') || null });

async function findInvite(token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;
  const invite = await prisma.adminInvite.findUnique({ where: { tokenHash: hashToken(token) }, include: { admin: true } });
  if (!invite || invite.usedAt || invite.expiresAt <= new Date()) return null;
  return invite;
}

function validatePassword(password, email) {
  return typeof password === 'string' && password.length >= 12 && password.length <= 200 &&
    !password.toLowerCase().includes(email.toLowerCase()) && !COMMON_PASSWORDS.has(password.toLowerCase());
}

router.post('/trainers', authenticate, requireRole(OWNER_ROLE), async (req, res, next) => {
  try {
    const { name, email, mobile } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 ||
        typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
        typeof mobile !== 'string' || !/^\+?[0-9 ()-]{7,20}$/.test(mobile.trim())) {
      return res.status(400).json({ error: 'Enter a valid name, email, and mobile number' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (await prisma.admin.findUnique({ where: { email: normalizedEmail } })) {
      return res.status(409).json({ error: 'An account with that email already exists' });
    }
    const token = crypto.randomBytes(32).toString('base64url');
    const admin = await prisma.admin.create({
      data: { fullName: name.trim(), email: normalizedEmail, mobile: mobile.trim(), role: 'trainer', isActive: false, createdBy: req.user.id },
    });
    await prisma.adminInvite.create({
      data: { adminId: admin.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
    });
    const base = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const inviteUrl = `${base}/trainer/activate/${encodeURIComponent(token)}`;
    if (process.env.NODE_ENV === 'production') {
      if (!process.env.RESEND_API_KEY || !process.env.INVITE_FROM_EMAIL) {
        await prisma.adminInvite.deleteMany({ where: { adminId: admin.id } });
        await prisma.admin.delete({ where: { id: admin.id } });
        return res.status(503).json({ error: 'Invitation email is not configured' });
      }
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ from: process.env.INVITE_FROM_EMAIL, to: [normalizedEmail], subject: 'Your IronLog trainer invitation',
            html: `<p>Hello ${name.trim().replace(/[&<>"']/g, '')},</p><p><a href="${inviteUrl}">Activate your IronLog account</a>. This link expires in 24 hours and can only be used once.</p>` }),
        });
        if (!response.ok) throw new Error(`Invite email provider returned ${response.status}`);
      } catch (error) {
        await prisma.admin.delete({ where: { id: admin.id } });
        return res.status(502).json({ error: 'Could not send the trainer invitation' });
      }
    } else {
      console.info(`IronLog trainer invite for ${normalizedEmail}: ${inviteUrl}`);
    }
    return res.status(201).json({ id: admin.id, name: admin.fullName, email: admin.email, status: 'pending', expiresAt: new Date(Date.now() + INVITE_TTL_MS) });
  } catch (err) { return next(err); }
});

router.get('/trainer-invites/:token', authLimiter, async (req, res, next) => {
  try {
    const invite = await findInvite(req.params.token);
    if (!invite || invite.admin.totpEnabled) return res.status(400).json({ error: INVALID_INVITE });
    return res.json({ name: invite.admin.fullName, email: invite.admin.email, expiresAt: invite.expiresAt });
  } catch (err) { return next(err); }
});

router.post('/trainer-invites/:token/password', authLimiter, async (req, res, next) => {
  try {
    const invite = await findInvite(req.params.token);
    if (!invite || invite.admin.totpEnabled) return res.status(400).json({ error: INVALID_INVITE });
    const password = req.body?.password;
    if (!validatePassword(password, invite.admin.email)) {
      return res.status(400).json({ error: 'Use at least 12 characters, avoid common passwords, and do not include your email' });
    }
    const secret = generateSecret();
    await prisma.admin.update({ where: { id: invite.adminId }, data: { passwordHash: await bcrypt.hash(password, 12), totpSecretEncrypted: encryptSecret(secret) } });
    const otpauthUrl = generateURI({ issuer: 'IronLog', label: invite.admin.email, secret });
    return res.json({ otpauthUrl });
  } catch (err) { return next(err); }
});

router.post('/trainer-invites/:token/activate', authLimiter, async (req, res, next) => {
  try {
    const invite = await findInvite(req.params.token);
    if (!invite || invite.admin.totpEnabled || !invite.admin.passwordHash || !invite.admin.totpSecretEncrypted) {
      return res.status(400).json({ error: INVALID_INVITE });
    }
    const code = String(req.body?.code || '');
    if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'Enter the six digit authenticator code' });
    const secret = decryptSecret(invite.admin.totpSecretEncrypted);
    const nowStep = Math.floor(Date.now() / 30000);
    const validStep = [-1, 0, 1].find((step) => generateSync({ secret, epoch: (nowStep + step) * 30, period: 30 }) === code);
    if (validStep === undefined) return res.status(400).json({ error: 'Invalid authenticator code' });
    const backupCodes = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex').toUpperCase());
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.adminInvite.updateMany({
        where: { id: invite.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (claimed.count !== 1) throw Object.assign(new Error(INVALID_INVITE), { status: 400 });
      await tx.admin.update({ where: { id: invite.adminId }, data: { totpEnabled: true, isActive: true, lastTotpStep: nowStep + validStep } });
      await tx.adminBackupCode.createMany({ data: await Promise.all(backupCodes.map(async (value) => ({ adminId: invite.adminId, codeHash: await bcrypt.hash(value, 12) }))) });
      await tx.loginAudit.create({ data: { emailAttempted: invite.admin.email, adminId: invite.adminId, event: 'activated', ...currentRequestMeta(req) } });
    });
    return res.json({ message: 'Account activated', backupCodes });
  } catch (err) { return next(err); }
});

module.exports = router;
