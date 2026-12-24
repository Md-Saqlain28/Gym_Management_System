const express = require('express');
const prisma = require('../config/db');
const authenticate = require('../middleware/auth');
const requireRole = require('../middleware/requireRole');
const {
  getTodayIstDate,
  toUtcDateOnly,
  calculateEndDate,
  isMembershipActive,
  isExpiringSoon,
  calculateExtensionStartDate,
} = require('../services/membership');
const {
  createMemberSchema,
  updateMemberSchema,
  extendMembershipSchema,
} = require('../validators/members');
const { signStaticMemberQr } = require('../services/qr');

const router = express.Router();
router.use(authenticate, requireRole('admin'));

const pendingMemberSchema = createMemberSchema.pick({ member_code: true, name: true, mobile: true, email: true, age: true, sex: true });

router.post('/pending-payment', async (req, res, next) => {
  const parsed = pendingMemberSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid request body', details: parsed.error.flatten() });
  try {
    const data = parsed.data;
    const member = await prisma.member.create({ data: { memberCode: data.member_code, name: data.name, mobile: data.mobile, email: data.email ?? null, age: data.age ?? null, sex: data.sex ?? null } });
    return res.status(201).json({ member });
  } catch (error) {
    if (error.code === 'P2002') return res.status(409).json({ error: 'Duplicate member_code' });
    return next(error);
  }
});

function getMemberStatus(latestMembership, todayIst, hasPendingPayment = false) {
  if (!latestMembership) return hasPendingPayment ? 'pending-payment' : 'expired';
  if (isExpiringSoon(latestMembership.endDate, todayIst, 30)) return 'expiring';
  if (isMembershipActive(latestMembership.endDate, todayIst)) return 'active';
  if (hasPendingPayment) return 'pending-payment';
  return 'expired';
}

router.post('/', async (req, res, next) => {
  try {
    const parsed = createMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', details: parsed.error.flatten() });
    }

    const d = parsed.data;
    if (await prisma.payment.findUnique({ where: { receiptNo: d.receipt_no } })) return res.status(409).json({ error: 'Duplicate receipt_no' });
    const todayIst = getTodayIstDate();
    const startDate = d.start_date ? toUtcDateOnly(d.start_date) : todayIst;
    const endDate = d.end_date
      ? toUtcDateOnly(d.end_date)
      : calculateEndDate(startDate, d.plan_name, d.custom_days);

    const result = await prisma.$transaction(async (tx) => {
      const member = await tx.member.create({
        data: {
          memberCode: d.member_code,
          name: d.name,
          mobile: d.mobile,
          email: d.email ?? null,
          age: d.age ?? null,
          sex: d.sex ?? null,
        },
      });

      const membership = await tx.membership.create({
        data: {
          memberId: member.id,
          receiptNo: d.receipt_no,
          planName: d.plan_name,
          startDate,
          endDate,
          amount: d.amount,
          paymentMode: d.payment_mode,
        },
      });

      return { member, membership };
    });

    return res.status(201).json(result);
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Duplicate member_code or receipt_no' });
    }
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const { search, status } = req.query;
    if (status && !['active', 'expiring', 'expired', 'pending-payment'].includes(String(status))) return res.status(400).json({ error: 'Invalid status filter' });
    if (search && String(search).length > 100) return res.status(400).json({ error: 'Search must be 100 characters or fewer' });
    const where = search
      ? {
          OR: [
            { name: { contains: String(search), mode: 'insensitive' } },
            { memberCode: { contains: String(search), mode: 'insensitive' } },
            { mobile: { contains: String(search), mode: 'insensitive' } },
          ],
        }
      : {};

    const members = await prisma.member.findMany({
      where,
      include: {
        memberships: {
          orderBy: { endDate: 'desc' },
          take: 1,
        },
        payments: { where: { status: 'pending' }, orderBy: { createdAt: 'desc' }, take: 1, select: { id: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const todayIst = getTodayIstDate();
    const enriched = members.map((m) => {
      const latestMembership = m.memberships[0] || null;
      const memberStatus = getMemberStatus(latestMembership, todayIst, m.payments.length > 0);
      return {
        id: m.id,
        memberCode: m.memberCode,
        name: m.name,
        mobile: m.mobile,
        email: m.email,
        age: m.age,
        sex: m.sex,
        createdAt: m.createdAt,
        latestMembership,
        status: memberStatus,
      };
    });

    const counts = {
      total: enriched.length,
      active: enriched.filter((m) => m.status === 'active' || m.status === 'expiring').length,
      expiring: enriched.filter((m) => m.status === 'expiring').length,
      expired: enriched.filter((m) => m.status === 'expired').length,
      pendingPayment: enriched.filter((m) => m.status === 'pending-payment').length,
    };

    const filtered = status
      ? enriched.filter((m) => {
          if (status === 'active') return m.status === 'active' || m.status === 'expiring';
          return m.status === status;
        })
      : enriched;

    return res.status(200).json({ members: filtered, counts });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid member ID' });
    }

    const member = await prisma.member.findUnique({
      where: { id },
      include: {
        memberships: { orderBy: { endDate: 'desc' } },
        attendance: { orderBy: { checkInAt: 'desc' }, take: 20 },
      },
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const todayIst = getTodayIstDate();
    const latestMembership = member.memberships[0] || null;

    return res.status(200).json({
      id: member.id,
      memberCode: member.memberCode,
      name: member.name,
      mobile: member.mobile,
      email: member.email,
      age: member.age,
      sex: member.sex,
      createdAt: member.createdAt,
      status: getMemberStatus(latestMembership, todayIst),
      memberships: member.memberships,
      attendance: member.attendance,
    });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid member ID' });
    }

    const parsed = updateMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const updated = await prisma.member.update({
      where: { id },
      data: parsed.data,
      select: { id: true, memberCode: true, name: true, mobile: true, age: true, sex: true },
    });

    return res.status(200).json({ member: updated });
  } catch (err) {
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Member not found' });
    }
    return next(err);
  }
});

router.post('/:id/memberships', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid member ID' });
    }

    const parsed = extendMembershipSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid request body', details: parsed.error.flatten() });
    }

    const member = await prisma.member.findUnique({
      where: { id },
      include: { memberships: { orderBy: { endDate: 'desc' }, take: 1 } },
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const d = parsed.data;
    if (await prisma.payment.findUnique({ where: { receiptNo: d.receipt_no } })) return res.status(409).json({ error: 'Duplicate receipt_no' });
    const todayIst = getTodayIstDate();
    const currentEndDate = member.memberships[0]?.endDate || null;
    const startDate = calculateExtensionStartDate(currentEndDate, todayIst);
    const endDate = calculateEndDate(startDate, d.plan_name, d.custom_days);

    const membership = await prisma.membership.create({
      data: {
        memberId: member.id,
        receiptNo: d.receipt_no,
        planName: d.plan_name,
        startDate,
        endDate,
        amount: d.amount,
        paymentMode: d.payment_mode,
      },
    });

    return res.status(201).json({ membership });
  } catch (err) {
    if (err.code === 'P2002') {
      return res.status(409).json({ error: 'Duplicate receipt_no' });
    }
    return next(err);
  }
});

router.get('/:id/qr', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid member ID' });
    }
    const member = await prisma.member.findUnique({
      where: { id },
      select: { memberCode: true },
    });
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }
    return res.status(200).json({ token: signStaticMemberQr(member.memberCode) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
