const express = require('express');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { getTodayIstDate, toUtcDateOnly, isMembershipActive } = require('../services/membership');
const { toIstDateString, calculateStreaks } = require('../services/streak');
const { signStaticMemberQr } = require('../services/qr');

const router = express.Router();
router.use(authenticate, requireRole('member'));

router.get('/me', async (req, res, next) => {
  try {
    const member = await prisma.member.findUnique({
      where: { id: req.user.id },
      include: {
        memberships: { orderBy: { endDate: 'desc' }, take: 1 },
        attendance: { orderBy: { checkInAt: 'desc' } },
      },
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const latestMembership = member.memberships[0] || null;
    const todayIst = getTodayIstDate();
    const active = latestMembership ? isMembershipActive(latestMembership.endDate, todayIst) : false;

    let daysRemaining = 0;
    if (latestMembership && active) {
      const diffMs = toUtcDateOnly(latestMembership.endDate).getTime() - todayIst.getTime();
      daysRemaining = Math.floor(diffMs / (24 * 60 * 60 * 1000)) + 1;
    }

    const openSession = member.attendance.find((a) => a.checkOutAt === null) || null;
    const streaks = calculateStreaks(member.attendance.map((a) => a.checkInAt));

    return res.status(200).json({
      member: {
        id: member.id,
        memberCode: member.memberCode,
        name: member.name,
      },
      membership: latestMembership
        ? {
            planName: latestMembership.planName,
            startDate: latestMembership.startDate,
            endDate: latestMembership.endDate,
            active,
            daysRemaining,
          }
        : null,
      openSession,
      streaks,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/attendance', async (req, res, next) => {
  try {
    const { month } = req.query;
    if (!month || !/^\d{4}-\d{2}$/.test(String(month))) {
      return res.status(400).json({ error: 'month query param (YYYY-MM) is required' });
    }

    const [y, m] = String(month).split('-').map(Number);
    const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
    const startUtc = new Date(Date.UTC(y, m - 1, 1) - IST_OFFSET_MS);
    const endUtc = new Date(Date.UTC(y, m, 1) - IST_OFFSET_MS);

    const records = await prisma.attendance.findMany({
      where: {
        memberId: req.user.id,
        checkInAt: { gte: startUtc, lt: endUtc },
      },
      select: { checkInAt: true },
    });

    const dates = Array.from(new Set(records.map((r) => toIstDateString(r.checkInAt)))).sort();
    return res.status(200).json({ month: String(month), dates });
  } catch (err) {
    return next(err);
  }
});

router.get('/qr', (req, res) => {
  const token = signStaticMemberQr(req.user.memberCode);
  return res.status(200).json({ token });
});

module.exports = router;
