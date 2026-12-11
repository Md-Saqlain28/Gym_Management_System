const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { authLimiter } = require('../middleware/rateLimit');
const { generateOtp, sendOtp } = require('../services/otp');
const {
  adminLoginSchema,
  memberVerifySchema,
  memberSetupPasswordSchema,
  memberLoginSchema,
} = require('../validators/auth');

const router = express.Router();
router.use(authLimiter);

const GENERIC_AUTH_ERROR = 'Invalid credentials';
const GENERIC_OTP_ERROR = 'Invalid or expired OTP';

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

router.post('/admin/login', async (req, res, next) => {
  try {
    const parsed = adminLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const { username, password } = parsed.data;
    const admin = await prisma.admin.findUnique({ where: { username } });
    if (!admin) {
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: GENERIC_AUTH_ERROR });
    }

    const token = signToken({ id: admin.id, username: admin.username, role: 'admin' });
    return res.status(200).json({ token, admin: { id: admin.id, username: admin.username } });
  } catch (err) {
    return next(err);
  }
});

router.post('/member/verify', async (req, res, next) => {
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

router.post('/member/setup-password', async (req, res, next) => {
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

router.post('/member/login', async (req, res, next) => {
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
