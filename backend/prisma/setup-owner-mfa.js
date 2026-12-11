require('dotenv').config();
const { generateSecret, generateSync, generateURI } = require('otplib');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const prisma = require('../src/config/db');
const { encryptSecret } = require('../src/services/encryption');

async function main() {
  const owner = await prisma.admin.findFirst({ where: { role: 'owner' } });
  if (!owner) throw new Error('Create the owner first with `npm run owner:create`');
  if (owner.totpEnabled) throw new Error('Owner MFA is already enabled; use `npm run owner:recover` for account recovery');
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const secret = generateSecret();
    console.log(`Authenticator details for manual entry (keep private): IronLog / ${owner.email}\nSecret: ${secret}\nURI: ${generateURI({ issuer: 'IronLog', label: owner.email, secret })}`);
    const code = (await rl.question('Authenticator 6-digit code: ')).trim();
    const currentStep = Math.floor(Date.now() / 30000);
    const step = [currentStep + 1, currentStep, currentStep - 1].find((candidate) => generateSync({ secret, epoch: candidate * 30, period: 30 }) === code);
    if (step === undefined) throw new Error('Code did not verify; no change was saved');
    await prisma.$transaction([
      prisma.admin.update({ where: { id: owner.id }, data: { totpSecretEncrypted: encryptSecret(secret), totpEnabled: true, lastTotpStep: step } }),
      prisma.loginAudit.create({ data: {
        emailAttempted: owner.email, adminId: owner.id, event: 'activated', ip: null, userAgent: 'owner:setup-mfa local command',
      } }),
    ]);
    console.log('Owner authenticator enabled. The secret is stored encrypted.');
  } finally { rl.close(); }
}
main().catch((error) => { console.error(`Owner MFA setup failed: ${error.message}`); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
