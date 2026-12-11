require('dotenv').config();
const bcrypt = require('bcryptjs');
const { generateSecret, generateSync, generateURI } = require('otplib');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const prisma = require('../src/config/db');
const { encryptSecret } = require('../src/services/encryption');
const COMMON_PASSWORDS = new Set(['password123', 'password1234', 'password123!', 'qwerty123456', 'qwertyuiop123', 'letmein12345', 'admin123456', 'welcome123456', 'iloveyou1234', '123456789012', 'abc123456789', 'changeme12345', 'monkey123456', 'dragon123456', 'football1234', 'baseball1234']);

async function main() {
  const owner = await prisma.admin.findFirst({ where: { role: 'owner' } });
  if (!owner) throw new Error('No owner account exists');
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    if ((await rl.question('This bypasses owner login, resets MFA, and revokes every session. Type RECOVER OWNER to continue: ')).trim() !== 'RECOVER OWNER') {
      throw new Error('Recovery cancelled');
    }
    const password = await rl.question('New owner password (12+ characters): ');
    const confirmation = await rl.question('Repeat new owner password: ');
    if (password !== confirmation || password.length < 12 || password.length > 200 || password.toLowerCase().includes(owner.email.toLowerCase()) || COMMON_PASSWORDS.has(password.toLowerCase())) {
      throw new Error('Password confirmation failed or password does not meet the policy');
    }
    const secret = generateSecret();
    console.log(`Authenticator details for manual entry (keep private): IronLog / ${owner.email}\nSecret: ${secret}\nURI: ${generateURI({ issuer: 'IronLog', label: owner.email, secret })}`);
    const code = (await rl.question('Authenticator 6-digit code: ')).trim();
    const currentStep = Math.floor(Date.now() / 30000);
    const step = [currentStep + 1, currentStep, currentStep - 1].find((candidate) => generateSync({ secret, epoch: candidate * 30, period: 30 }) === code);
    if (step === undefined) throw new Error('Code did not verify; no changes were made');
    const now = new Date();
    await prisma.$transaction([
      prisma.admin.update({ where: { id: owner.id }, data: {
        passwordHash: await bcrypt.hash(password, 12), mustChangePassword: false, totpSecretEncrypted: encryptSecret(secret),
        totpEnabled: true, lastTotpStep: step, failedAttempts: 0, lockedUntil: null, isActive: true,
      } }),
      prisma.adminSession.updateMany({ where: { adminId: owner.id, revokedAt: null }, data: { revokedAt: now } }),
      prisma.loginAudit.create({ data: {
        emailAttempted: owner.email, adminId: owner.id, event: 'recovery', ip: null, userAgent: 'owner:recover local command',
      } }),
    ]);
    console.log('Owner credentials and authenticator were reset. All sessions were revoked and the recovery was logged.');
  } finally { rl.close(); }
}
main().catch((error) => { console.error(`Owner recovery failed: ${error.message}`); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
