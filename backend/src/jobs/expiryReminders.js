const cron = require('node-cron');
const nodemailer = require('nodemailer');
const prisma = require('../config/db');
const { getTodayIstDate, addDays, isMembershipActive } = require('../services/membership');

async function sendEmail({ to, subject, text }) {
  if (process.env.RESEND_API_KEY && (process.env.RESEND_FROM_EMAIL || process.env.INVITE_FROM_EMAIL)) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.RESEND_FROM_EMAIL || process.env.INVITE_FROM_EMAIL, to: [to], subject, text }),
    });
    if (!response.ok) throw new Error(`Resend email failed (${response.status})`);
    return true;
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    const transport = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to, subject, text });
    return true;
  }
  return false;
}

async function runExpiryReminderJob(now = new Date()) {
  const expiredLinks = await prisma.payment.updateMany({ where: { status: 'pending', expiresAt: { lte: now } }, data: { status: 'expired' } });
  const today = getTodayIstDate(now);
  const yesterday = addDays(today, -1);
  const members = await prisma.member.findMany({ include: { memberships: { orderBy: { endDate: 'desc' }, take: 1 } } });
  const reminders = [];
  for (const member of members) {
    const membership = member.memberships[0];
    if (!membership) continue;
    const end = new Date(Date.UTC(membership.endDate.getUTCFullYear(), membership.endDate.getUTCMonth(), membership.endDate.getUTCDate()));
    if (isMembershipActive(end, today)) {
      const daysRemaining = Math.floor((end.getTime() - today.getTime()) / 86400000) + 1;
      const thresholds = [30, 15, 7, 1];
      const threshold = thresholds.find((days, index) => daysRemaining <= days && daysRemaining > (thresholds[index + 1] || 0));
      if (threshold) reminders.push({ memberId: member.id, type: `expiring_${threshold}d`, targetDate: end, name: member.name, memberCode: member.memberCode });
    } else if (end.getTime() === yesterday.getTime()) reminders.push({ memberId: member.id, type: 'expired', targetDate: end, name: member.name, memberCode: member.memberCode });
  }
  const created = reminders.length ? await prisma.notification.createMany({
    data: reminders.map(({ memberId, type, targetDate }) => ({ memberId, type, targetDate, channel: 'dashboard', status: 'pending', createdAt: now })),
    skipDuplicates: true,
  }) : { count: 0 };

  const rows = reminders.length ? await prisma.notification.findMany({ where: {
    status: 'pending', createdAt: now, OR: reminders.map(({ memberId, type, targetDate }) => ({ memberId, type, targetDate })),
  }, include: { member: { select: { name: true, memberCode: true, email: true } } } }) : [];
  let emailed = false;
  const mailSentIds = [];
  for (const row of rows.filter((item) => item.member.email)) {
    try {
      const threshold = row.type.match(/^expiring_(\d+)d$/)?.[1];
      const statusText = threshold ? `expires in ${threshold} day${threshold === '1' ? '' : 's'}` : 'expired';
      const sent = await sendEmail({ to: row.member.email, subject: threshold ? `IronLog membership expires in ${threshold} day${threshold === '1' ? '' : 's'}` : 'IronLog membership expired',
        text: `Hi ${row.member.name}, your membership ${statusText} (on ${row.targetDate.toISOString().slice(0, 10)}). Please contact the trainer to renew.` });
      if (sent) mailSentIds.push(row.id);
    } catch (error) { console.error('Member reminder email failed:', error.message); }
  }
  if (mailSentIds.length) await prisma.notification.updateMany({ where: { id: { in: mailSentIds } }, data: { channel: 'dashboard,email', status: 'sent' } });
  const ownerRows = rows.filter((row) => !mailSentIds.includes(row.id));
  if (process.env.OWNER_ALERT_EMAIL && ownerRows.length) {
    const list = ownerRows.map((row) => `${row.member.name} (${row.member.memberCode}): ${row.type} on ${row.targetDate.toISOString().slice(0, 10)}`).join('\n');
    try {
      const sent = await sendEmail({ to: process.env.OWNER_ALERT_EMAIL, subject: `IronLog membership alerts (${ownerRows.length})`, text: list });
      if (sent) {
        await prisma.notification.updateMany({ where: { id: { in: ownerRows.map((row) => row.id) } }, data: { channel: 'dashboard,email', status: 'sent' } });
        emailed = true;
      }
    } catch (error) { console.error('Owner alert email failed:', error.message); }
  }
  return { created: created.count, expiredLinks: expiredLinks.count, emailed };
}

function scheduleExpiryReminders() {
  return cron.schedule('0 9 * * *', () => runExpiryReminderJob().catch((error) => console.error('Expiry reminder job failed:', error.message)), { timezone: 'Asia/Kolkata' });
}

module.exports = { runExpiryReminderJob, scheduleExpiryReminders };
