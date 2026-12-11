const prisma = require('../config/db');
const { getTodayIstDate, isMembershipActive } = require('./membership');

async function checkInMember(memberId) {
  const member = await prisma.member.findUnique({
    where: { id: memberId },
    include: {
      memberships: { orderBy: { endDate: 'desc' }, take: 1 },
      attendance: { where: { checkOutAt: null }, take: 1 },
    },
  });

  if (!member) {
    const err = new Error('Member not found');
    err.status = 404;
    throw err;
  }

  const latestMembership = member.memberships[0];
  if (!latestMembership || !isMembershipActive(latestMembership.endDate, getTodayIstDate())) {
    const err = new Error('Membership is expired or inactive');
    err.status = 403;
    throw err;
  }

  if (member.attendance.length > 0) {
    const err = new Error('Member is already checked in');
    err.status = 409;
    throw err;
  }

  return prisma.attendance.create({
    data: {
      memberId: member.id,
      checkInAt: new Date(),
    },
  });
}

async function checkOutMember(memberId) {
  const openSession = await prisma.attendance.findFirst({
    where: { memberId, checkOutAt: null },
    orderBy: { checkInAt: 'desc' },
  });

  if (!openSession) {
    const err = new Error('No open check-in session found');
    err.status = 400;
    throw err;
  }

  return prisma.attendance.update({
    where: { id: openSession.id },
    data: { checkOutAt: new Date() },
  });
}

async function getLiveAttendance() {
  const openSessions = await prisma.attendance.findMany({
    where: { checkOutAt: null },
    include: {
      member: {
        include: {
          memberships: { orderBy: { endDate: 'desc' }, take: 1 },
        },
      },
    },
    orderBy: { checkInAt: 'desc' },
  });

  return openSessions.map((s) => ({
    id: s.id,
    memberId: s.memberId,
    memberCode: s.member.memberCode,
    name: s.member.name,
    checkInAt: s.checkInAt,
    expiryDate: s.member.memberships[0]?.endDate || null,
  }));
}

async function getAttendanceByDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  // IST is UTC+5:30, so IST midnight = UTC 00:00 - 5h30m
  const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
  const startUtc = new Date(Date.UTC(y, m - 1, d) - IST_OFFSET_MS);
  const endUtc = new Date(startUtc.getTime() + 24 * 60 * 60 * 1000);

  return prisma.attendance.findMany({
    where: {
      checkInAt: { gte: startUtc, lt: endUtc },
    },
    include: {
      member: { select: { id: true, memberCode: true, name: true } },
    },
    orderBy: { checkInAt: 'desc' },
  });
}

async function toggleAttendance(memberId) {
  const openSession = await prisma.attendance.findFirst({
    where: { memberId, checkOutAt: null },
    orderBy: { checkInAt: 'desc' },
  });

  if (openSession) {
    const attendance = await checkOutMember(memberId);
    return { action: 'check-out', attendance };
  }

  const attendance = await checkInMember(memberId);
  return { action: 'check-in', attendance };
}

module.exports = {
  checkInMember,
  checkOutMember,
  toggleAttendance,
  getLiveAttendance,
  getAttendanceByDate,
};
