const express = require('express');
const { z } = require('zod');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const {
  checkInMember,
  checkOutMember,
  getLiveAttendance,
  getAttendanceByDate,
} = require('../services/attendance');
const { signEntranceQr } = require('../services/qr');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

const memberRefSchema = z.object({
  member_id: z.coerce.number().int().optional(),
  member_code: z.string().trim().min(1).optional(),
}).refine((d) => d.member_id || d.member_code, {
  message: 'member_id or member_code is required',
});

async function resolveMemberId(body) {
  const parsed = memberRefSchema.safeParse(body);
  if (!parsed.success) {
    const err = new Error('member_id or member_code is required');
    err.status = 400;
    throw err;
  }
  if (parsed.data.member_id) return parsed.data.member_id;
  const member = await prisma.member.findUnique({
    where: { memberCode: parsed.data.member_code },
    select: { id: true },
  });
  if (!member) {
    const err = new Error('Member not found');
    err.status = 404;
    throw err;
  }
  return member.id;
}

router.post('/check-in', async (req, res, next) => {
  try {
    const memberId = await resolveMemberId(req.body);
    const record = await checkInMember(memberId);
    return res.status(201).json({ attendance: record });
  } catch (err) {
    return next(err);
  }
});

router.post('/check-out', async (req, res, next) => {
  try {
    const memberId = await resolveMemberId(req.body);
    const record = await checkOutMember(memberId);
    return res.status(200).json({ attendance: record });
  } catch (err) {
    return next(err);
  }
});

router.get('/live', async (req, res, next) => {
  try {
    const live = await getLiveAttendance();
    return res.status(200).json({ live });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({ error: 'date query param (YYYY-MM-DD) is required' });
    }
    const records = await getAttendanceByDate(String(date));
    return res.status(200).json({ attendance: records });
  } catch (err) {
    return next(err);
  }
});

router.get('/entrance-qr', (req, res) => {
  return res.status(200).json({ token: signEntranceQr() });
});

module.exports = router;
