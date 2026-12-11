const jwt = require('jsonwebtoken');

function getQrSecret() {
  return process.env.QR_SECRET || process.env.JWT_SECRET;
}

/**
 * Signs a static member QR token (6a) valid for 1 year by default.
 */
function signStaticMemberQr(memberCode, expiresIn = '365d') {
  return jwt.sign({ type: 'static_member', member_code: memberCode }, getQrSecret(), {
    expiresIn,
  });
}

/**
 * Signs a rotating entrance QR token (6b) valid for 60 seconds.
 */
function signEntranceQr(expiresIn = '60s') {
  return jwt.sign({ type: 'entrance_rotating', ts: Date.now() }, getQrSecret(), {
    expiresIn,
  });
}

/**
 * Verifies any QR token and returns its decoded payload.
 * Throws 401 on invalid, forged, or expired tokens.
 */
function verifyQrToken(token) {
  try {
    return jwt.verify(token, getQrSecret());
  } catch {
    const err = new Error('Invalid or expired QR token');
    err.status = 401;
    throw err;
  }
}

module.exports = {
  signStaticMemberQr,
  signEntranceQr,
  verifyQrToken,
};
