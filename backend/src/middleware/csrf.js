const crypto = require('node:crypto');
const { cookieValue } = require('../services/adminAuth');

function csrfProtection(req, res, next) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) || !cookieValue(req, 'ironlog_session')) return next();
  const configuredOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
  let expectedOrigin;
  try { expectedOrigin = new URL(configuredOrigin).origin; } catch { return res.status(403).json({ error: 'Request rejected' }); }
  const origin = req.get('origin');
  const csrfCookie = cookieValue(req, 'ironlog_csrf');
  const csrfHeader = req.get('x-ironlog-csrf');
  const originOkay = origin && origin === expectedOrigin;
  const tokenOkay = csrfCookie && csrfHeader && csrfCookie.length === csrfHeader.length &&
    crypto.timingSafeEqual(Buffer.from(csrfCookie), Buffer.from(csrfHeader));
  if (!originOkay || !tokenOkay) return res.status(403).json({ error: 'Request rejected' });
  return next();
}

module.exports = csrfProtection;
