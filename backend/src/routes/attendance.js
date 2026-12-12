const express = require('express');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { z } = require('zod');
const { scanLimiter } = require('../middleware/rateLimit');
const { checkInMember, checkOutMember, toggleAttendance } = require('../services/attendance');
const { verifyQrToken } = require('../services/qr');

const router = express.Router();

router.post('/check-in', authenticate, requireRole('member'), async (req, res, next) => {
  try {
    const record = await checkInMember(req.user.id);
    return res.status(201).json({ attendance: record });
  } catch (err) {
    return next(err);
  }
});

router.post('/check-out', authenticate, requireRole('member'), async (req, res, next) => {
  try {
    const record = await checkOutMember(req.user.id);
    return res.status(200).json({ attendance: record });
  } catch (err) {
    return next(err);
  }
});

router.post('/scan', scanLimiter, authenticate, async (req, res, next) => {
  try {
    const parsed = z.object({ token: z.string().min(1).max(4096) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'QR token is required' });
    const { token } = parsed.data;

    const decoded = verifyQrToken(token);
    let targetMemberId;

    if (decoded.type === 'static_member') {
      if (req.user.role !== 'admin' && req.user.role !== 'owner' && req.user.memberCode !== decoded.member_code) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      const member = await prisma.member.findUnique({
        where: { memberCode: decoded.member_code },
        select: { id: true },
      });
      if (!member) {
        return res.status(404).json({ error: 'Member not found' });
      }
      targetMemberId = member.id;
    } else if (decoded.type === 'entrance_rotating') {
      if (req.user.role !== 'member') {
        return res.status(403).json({ error: 'Only members can scan entrance QR' });
      }
      if (typeof decoded.ts !== 'number' || Date.now() - decoded.ts > 60 * 1000) {
        return res.status(401).json({ error: 'Entrance QR code has expired' });
      }
      targetMemberId = req.user.id;
    } else {
      return res.status(400).json({ error: 'Unsupported QR token type' });
    }

    const result = await toggleAttendance(targetMemberId);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
