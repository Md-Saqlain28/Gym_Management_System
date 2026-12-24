const express = require('express');
const { z } = require('zod');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const { getTodayIstDate, toUtcDateOnly, isExpiringSoon, isMembershipActive } = require('../services/membership');

const router = express.Router();
router.use(authenticate);

router.get('/memberships', requireRole('admin'), async (req, res, next) => {
  try {
    const today = getTodayIstDate();
    const members = await prisma.member.findMany({ include: { memberships: { orderBy: { endDate: 'desc' }, take: 1 } }, orderBy: { name: 'asc' } });
    const expiring = [];
    const expired = [];
    for (const member of members) {
      const membership = member.memberships[0];
      if (!membership) continue;
      const remainingMs = toUtcDateOnly(membership.endDate).getTime() - today.getTime();
      const daysRemaining = Math.max(0, Math.floor(remainingMs / 86400000) + 1);
      const item = { id: member.id, memberCode: member.memberCode, name: member.name, mobile: member.mobile, endDate: membership.endDate, daysRemaining, receiptNo: membership.receiptNo };
      if (isExpiringSoon(membership.endDate, today, 30)) expiring.push(item);
      else if (!isMembershipActive(membership.endDate, today)) expired.push(item);
    }
    return res.json({ expiring, expired, counts: { expiring: expiring.length, expired: expired.length } });
  } catch (error) { return next(error); }
});

router.get('/announcements', async (req, res, next) => {
  try {
    const now = new Date();
    const announcement = await prisma.announcement.findFirst({ where: { startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, orderBy: { createdAt: 'desc' }, select: { id: true, message: true, startsAt: true, endsAt: true } });
    return res.json({ announcement });
  } catch (error) { return next(error); }
});

router.get('/members/:id/reminders', requireRole('admin'), async (req, res, next) => {
  try {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId < 1) return res.status(400).json({ error: 'Invalid member ID' });
    const reminders = await prisma.notification.findMany({ where: { memberId, type: 'manual_reminder' }, orderBy: { createdAt: 'desc' }, take: 50,
      include: { createdByAdmin: { select: { fullName: true } } } });
    return res.json({ reminders: reminders.map(({ id, channel, createdAt, createdByAdmin }) => ({ id, channel, createdAt, adminName: createdByAdmin?.fullName || null })) });
  } catch (error) { return next(error); }
});

router.post('/members/:id/reminders', requireRole('admin'), async (req, res, next) => {
  try {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId < 1) return res.status(400).json({ error: 'Invalid member ID' });
    const existing = await prisma.notification.findFirst({ where: { memberId, type: 'manual_reminder', targetDate: getTodayIstDate() } });
    if (existing) return res.status(409).json({ error: 'A WhatsApp reminder was already logged for this member today' });
    if (!await prisma.member.findUnique({ where: { id: memberId }, select: { id: true } })) return res.status(404).json({ error: 'Member not found' });
    const notification = await prisma.notification.create({ data: {
      memberId, type: 'manual_reminder', targetDate: getTodayIstDate(), channel: 'whatsapp', status: 'sent', createdByAdminId: req.user.id,
    } });
    return res.status(201).json({ reminder: { id: notification.id, channel: notification.channel, createdAt: notification.createdAt } });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'A WhatsApp reminder was already logged for this member today' });
    return next(error);
  }
});

router.post('/announcements', requireRole('admin'), async (req, res, next) => {
  const schema = z.object({ message: z.string().trim().min(1).max(500), ends_at: z.string().datetime().optional().nullable() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter an announcement of up to 500 characters' });
  try {
    const startsAt = new Date();
    const endsAt = parsed.data.ends_at ? new Date(parsed.data.ends_at) : null;
    if (endsAt && endsAt <= startsAt) return res.status(400).json({ error: 'The end time must be in the future' });
    const announcement = await prisma.$transaction(async (tx) => {
      await tx.announcement.updateMany({ where: { startsAt: { lte: startsAt }, OR: [{ endsAt: null }, { endsAt: { gt: startsAt } }] }, data: { endsAt: startsAt } });
      return tx.announcement.create({ data: { message: parsed.data.message, startsAt, endsAt, createdBy: req.user.id } });
    });
    return res.status(201).json({ announcement });
  } catch (error) { return next(error); }
});

router.delete('/announcements/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid announcement ID' });
    const result = await prisma.announcement.deleteMany({ where: { id } });
    if (!result.count) return res.status(404).json({ error: 'Announcement not found' });
    return res.status(204).end();
  } catch (error) { return next(error); }
});

module.exports = router;
