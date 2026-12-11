const readline = require('node:readline/promises');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

async function main() {
  if (await prisma.admin.findFirst({ where: { role: 'owner' } })) throw new Error('An owner already exists; refusing to create another');
  const fullName = (await rl.question('Owner full name: ')).trim();
  const email = (await rl.question('Owner email: ')).trim().toLowerCase();
  const mobile = (await rl.question('Owner mobile: ')).trim();
  if (!fullName || fullName.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\+?[0-9 ()-]{7,20}$/.test(mobile)) {
    throw new Error('Enter a valid name, email, and mobile number');
  }
  if (await prisma.admin.findUnique({ where: { email } })) throw new Error('That email is already assigned to an account');
  const temporaryPassword = `IL-${crypto.randomBytes(18).toString('base64url')}!`;
  const admin = await prisma.admin.create({ data: {
    fullName, email, mobile, username: email, role: 'owner', passwordHash: await bcrypt.hash(temporaryPassword, 12),
    mustChangePassword: true, isActive: true,
  } });
  console.log(`Owner created (id=${admin.id}). Temporary password (shown once; change immediately): ${temporaryPassword}`);
}
main().catch((err) => { console.error(`Owner creation failed: ${err.message}`); process.exitCode = 1; })
  .finally(async () => { rl.close(); await prisma.$disconnect(); });
