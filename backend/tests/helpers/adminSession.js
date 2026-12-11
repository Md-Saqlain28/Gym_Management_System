const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { generateSecret, generateSync } = require('otplib');
const { encryptSecret } = require('../../src/services/encryption');

async function createAdminSession({ prisma, request, app, email, role = 'trainer' }) {
  await prisma.admin.deleteMany({ where: { email } });
  const secret = generateSecret();
  const password = 'integration-test-password-91';
  const admin = await prisma.admin.create({ data: {
    fullName: 'Integration Test Admin', email, username: email, mobile: '9999900009', role,
    passwordHash: await bcrypt.hash(password, 12), totpSecretEncrypted: encryptSecret(secret), totpEnabled: true, isActive: true,
  } });
  const first = await request(app).post('/api/auth/admin/login').send({ username: email, password });
  if (first.status !== 200 || !first.body.challengeToken) throw new Error(`Could not start test admin login for ${email}: ${first.status}`);
  const second = await request(app).post('/api/auth/admin/login/verify').send({
    challengeToken: first.body.challengeToken, code: generateSync({ secret }),
  });
  if (second.status !== 200) throw new Error(`Could not finish test admin login for ${email}: ${second.status}`);
  const cookies = (second.headers['set-cookie'] || []).map((value) => value.split(';')[0]);
  const csrf = cookies.find((value) => value.startsWith('ironlog_csrf='))?.slice('ironlog_csrf='.length);
  return {
    admin,
    secret,
    password,
    cookie: cookies.join('; '),
    setCookie: second.headers['set-cookie'] || [],
    csrf: decodeURIComponent(csrf || ''),
    origin: new URL(process.env.CORS_ORIGIN || 'http://localhost:5173').origin,
    bearerMemberToken: jwt.sign({ id: admin.id, role: 'member', memberCode: 'TEST' }, process.env.JWT_SECRET),
  };
}

function adminRequestHeaders(session) {
  return { Cookie: session.cookie, Origin: session.origin, 'X-Ironlog-CSRF': session.csrf };
}

module.exports = { createAdminSession, adminRequestHeaders };
