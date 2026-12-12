const { rateLimit } = require('express-rate-limit');
const prisma = require('../config/db');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts, please try again later' },
});

const adminLoginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  handler: async (req, res) => {
    try {
      const email = String(req.body?.username || 'unknown').trim().toLowerCase().slice(0, 150);
      const admin = await prisma.admin.findFirst({ where: { OR: [{ email }, { username: email }] }, select: { id: true } });
      await prisma.loginAudit.create({ data: {
        emailAttempted: email || 'unknown', adminId: admin?.id || null, event: 'locked',
        ip: (req.ip || '').slice(0, 64) || null, userAgent: req.get('user-agent') || null,
      } });
    } catch (error) { console.error('Failed to record IP login limit event:', error.message); }
    return res.status(429).json({ error: 'Invalid credentials or code' });
  },
});

const scanLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many scan attempts, please try again later' },
});

module.exports = { authLimiter, adminLoginIpLimiter, scanLimiter };
