const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const { cookieValue, hashSessionToken } = require('../services/adminAuth');

function clearSessionCookies(res) {
  const opts = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/' };
  res.clearCookie('ironlog_session', opts);
  res.clearCookie('ironlog_csrf', { ...opts, httpOnly: false });
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
      if (payload.role === 'member') {
        req.user = payload;
        return next();
      }
    } catch { /* A valid admin session cookie can still authenticate this request. */ }
  }

  const cookieToken = cookieValue(req, 'ironlog_session');
  if (!cookieToken) return res.status(401).json({ error: 'Authentication required' });
  try {
    const session = await prisma.adminSession.findUnique({
      where: { tokenHash: hashSessionToken(cookieToken) }, include: { admin: true },
    });
    const now = new Date();
    const idleExpired = session && now.getTime() - session.lastActiveAt.getTime() >= 30 * 60 * 1000;
    if (!session || session.revokedAt || session.expiresAt <= now || idleExpired || !session.admin.isActive) {
      if (session && !session.revokedAt) await prisma.adminSession.update({ where: { id: session.id }, data: { revokedAt: now } });
      clearSessionCookies(res);
      return res.status(401).json({ error: 'Admin session expired; sign in again' });
    }
    await prisma.adminSession.updateMany({ where: { id: session.id, revokedAt: null }, data: { lastActiveAt: now } });
    const remaining = Math.max(0, Math.min(30 * 60 * 1000, session.expiresAt.getTime() - now.getTime()));
    res.cookie('ironlog_session', cookieToken, {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: remaining,
    });
    req.user = {
      id: session.adminId,
      email: session.admin.email,
      name: session.admin.fullName,
      role: session.admin.role === 'owner' ? 'owner' : 'admin',
      mustChangePassword: session.admin.mustChangePassword,
      adminSessionId: session.id,
      authType: 'admin-session',
    };
    return next();
  } catch (error) { return next(error); }
}

module.exports = authenticate;
