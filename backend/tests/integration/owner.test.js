import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { generateSync } from 'otplib';
import dotenv from 'dotenv';

dotenv.config();
const app = require('../../src/app');
const prisma = require('../../src/config/db');
const OWNER_EMAIL = 'r5-owner-test@ironlog.invalid';
const TRAINER_EMAIL = 'r5-trainer-test@ironlog.invalid';
let ownerToken;

async function inviteTrainer(email = TRAINER_EMAIL) {
  const log = vi.spyOn(console, 'info').mockImplementation(() => {});
  const response = await request(app).post('/api/owner/trainers').set('Authorization', `Bearer ${ownerToken}`)
    .send({ name: 'R5 Test Trainer', email, mobile: '9999900000' });
  const output = log.mock.calls.flat().join(' ');
  log.mockRestore();
  const token = output.match(/\/trainer\/activate\/([^\s]+)/)?.[1];
  return { response, token };
}

describe('CR1 R5 owner bootstrap and trainer invitations', () => {
  beforeAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: [OWNER_EMAIL, TRAINER_EMAIL, 'r5-expired@ironlog.invalid'] } } });
    const owner = await prisma.admin.create({ data: {
      fullName: 'R5 Test Owner', email: OWNER_EMAIL, username: OWNER_EMAIL, mobile: '9999900001', role: 'owner',
      passwordHash: await bcrypt.hash('owner-test-password', 12), isActive: true,
    } });
    ownerToken = jwt.sign({ id: owner.id, email: owner.email, role: 'owner' }, process.env.JWT_SECRET);
  });

  afterAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: [OWNER_EMAIL, TRAINER_EMAIL, 'r5-expired@ironlog.invalid'] } } });
    await prisma.$disconnect();
  });

  it('requires an owner to invite a trainer and does not expose public account creation', async () => {
    const publicResponse = await request(app).post('/api/owner/trainers').send({ name: 'Nope', email: 'nobody@ironlog.invalid', mobile: '9999900002' });
    expect(publicResponse.status).toBe(401);
    const trainerToken = jwt.sign({ id: 999, role: 'admin' }, process.env.JWT_SECRET);
    const trainerResponse = await request(app).post('/api/owner/trainers').set('Authorization', `Bearer ${trainerToken}`)
      .send({ name: 'Nope', email: 'nobody@ironlog.invalid', mobile: '9999900002' });
    expect(trainerResponse.status).toBe(403);
  });

  it('activates a trainer once with password, TOTP, and one-time backup codes', async () => {
    const { response, token } = await inviteTrainer();
    expect(response.status).toBe(201);
    expect(token).toBeTruthy();
    const inspection = await request(app).get(`/api/owner/trainer-invites/${token}`);
    expect(inspection.status).toBe(200);
    const setup = await request(app).post(`/api/owner/trainer-invites/${token}/password`).send({ password: 'a-unique-long-passphrase-93' });
    expect(setup.status).toBe(200);
    const secret = new URL(setup.body.otpauthUrl).searchParams.get('secret');
    const code = generateSync({ secret });
    const activated = await request(app).post(`/api/owner/trainer-invites/${token}/activate`).send({ code });
    expect(activated.status).toBe(200);
    expect(activated.body.backupCodes).toHaveLength(8);
    const trainer = await prisma.admin.findUnique({ where: { email: TRAINER_EMAIL } });
    expect(trainer.totpEnabled).toBe(true);
    expect(trainer.isActive).toBe(true);
    expect(trainer.totpSecretEncrypted).not.toContain(secret);
    expect((await request(app).post(`/api/owner/trainer-invites/${token}/activate`).send({ code })).status).toBe(400);
  });

  it('rejects expired invitations', async () => {
    const { response, token } = await inviteTrainer('r5-expired@ironlog.invalid');
    expect(response.status).toBe(201);
    const invite = await prisma.adminInvite.findUnique({ where: { tokenHash: require('node:crypto').createHash('sha256').update(token).digest('hex') } });
    await prisma.adminInvite.update({ where: { id: invite.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).get(`/api/owner/trainer-invites/${token}`)).status).toBe(400);
  });
});
