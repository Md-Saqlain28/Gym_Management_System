const cron = require('node-cron');
const nodemailer = require('nodemailer');
const prisma = require('../config/db');
const { getTodayIstDate, addDays, isExpiringSoon, isMembershipActive } = require('../services/membership');

async function runExpiryReminderJob(now = new Date()) {
  const today = getTodayIstDate(now);
  const yesterday = addDays(today, -1);
  const members = await prisma.member.findMany({ include: { memberships: { orderBy: { endDate: 'desc' }, take: 1 } } });
  const reminders = [];
  for (const member of members) {
    const membership = member.memberships[0];
    if (!membership) continue;
    const end = new Date(Date.UTC(membership.endDate.getUTCFullYear(), membership.endDate.getUTCMonth(), membership.endDate.getUTCDate()));
    if (isExpiringSoon(end, today, 7)) reminders.push({ memberId: member.id, type: 'expiring', targetDate: end, name: member.name, memberCode: member.memberCode });
    else if (!isMembershipActive(end, today) && end.getTime() === yesterday.getTime()) reminders.push({ memberId: member.id, type: 'expired', targetDate: end, name: member.name, memberCode: member.memberCode });
  }
  const created = reminders.length ? await prisma.notification.createMany({
    data: reminders.map(({ memberId, type, targetDate }) => ({ memberId, type, targetDate, channel: 'dashboard', status: 'pending' })),
    skipDuplicates: true,
  }) : { count: 0 };

  const rows = reminders.length ? await prisma.notification.findMany({ where: {
    status: 'pending', OR: reminders.map(({ memberId, type, targetDate }) => ({ memberId, type, targetDate })),
  }, include: { member: { select: { name: true, memberCode: true } } } }) : [];
  let emailed = false;
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.OWNER_ALERT_EMAIL && rows.length) {
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    const list = rows.map((row) => `${row.member.name} (${row.member.memberCode}): ${row.type} on ${row.targetDate.toISOString().slice(0, 10)}`).join('\n');
    await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: process.env.OWNER_ALERT_EMAIL,
      subject: `IronLog membership alerts (${rows.length})`, text: list });
    await prisma.notification.updateMany({ where: { id: { in: rows.map((row) => row.id) } }, data: { channel: 'dashboard,email', status: 'sent' } });
    emailed = true;
  }
  return { created: created.count, emailed };
}

function scheduleExpiryReminders() {
  return cron.schedule('0 9 * * *', () => runExpiryReminderJob().catch((error) => console.error('Expiry reminder job failed:', error.message)), { timezone: 'Asia/Kolkata' });
}

module.exports = { runExpiryReminderJob, scheduleExpiryReminders };
