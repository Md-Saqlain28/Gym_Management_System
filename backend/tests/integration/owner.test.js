import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { generateSync } from 'otplib';
import dotenv from 'dotenv';

dotenv.config();
const app = require('../../src/app');
const prisma = require('../../src/config/db');
const { createAdminSession, adminRequestHeaders } = require('../helpers/adminSession');
const OWNER_EMAIL = 'r5-owner-test@ironlog.invalid';
const TRAINER_EMAIL = 'r5-trainer-test@ironlog.invalid';
let ownerSession;
let trainerSession;

async function inviteTrainer(email = TRAINER_EMAIL) {
  const log = vi.spyOn(console, 'info').mockImplementation(() => {});
  const response = await request(app).post('/api/owner/trainers').set(adminRequestHeaders(ownerSession))
    .send({ name: 'R5 Test Trainer', email, mobile: '9999900000' });
  const output = log.mock.calls.flat().join(' ');
  log.mockRestore();
  const token = output.match(/\/trainer\/activate\/([^\s]+)/)?.[1];
  return { response, token };
}

describe('CR1 R5 owner bootstrap and trainer invitations', () => {
  beforeAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: [OWNER_EMAIL, TRAINER_EMAIL, 'r5-expired@ironlog.invalid', 'r5-existing-trainer@ironlog.invalid'] } } });
    ownerSession = await createAdminSession({ prisma, request, app, email: OWNER_EMAIL, role: 'owner' });
    trainerSession = await createAdminSession({ prisma, request, app, email: 'r5-existing-trainer@ironlog.invalid', role: 'trainer' });
  });

  afterAll(async () => {
    await prisma.admin.deleteMany({ where: { email: { in: [OWNER_EMAIL, TRAINER_EMAIL, 'r5-expired@ironlog.invalid', 'r5-existing-trainer@ironlog.invalid'] } } });
    await prisma.$disconnect();
  });

  it('requires an owner to invite a trainer and does not expose public account creation', async () => {
    const publicResponse = await request(app).post('/api/owner/trainers').send({ name: 'Nope', email: 'nobody@ironlog.invalid', mobile: '9999900002' });
    expect(publicResponse.status).toBe(401);
    const trainerResponse = await request(app).post('/api/owner/trainers').set(adminRequestHeaders(trainerSession))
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
  }, 30_000);

  it('rejects expired invitations', async () => {
    const { response, token } = await inviteTrainer('r5-expired@ironlog.invalid');
    expect(response.status).toBe(201);
    const invite = await prisma.adminInvite.findUnique({ where: { tokenHash: require('node:crypto').createHash('sha256').update(token).digest('hex') } });
    await prisma.adminInvite.update({ where: { id: invite.id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await request(app).get(`/api/owner/trainer-invites/${token}`)).status).toBe(400);
  });

  it('keeps the owner console owner-only and revokes trainer access on disable/reset', async () => {
    expect((await request(app).get('/api/owner/trainers').set('Cookie', trainerSession.cookie)).status).toBe(403);
    expect((await request(app).get('/api/owner/audit').set('Cookie', trainerSession.cookie)).status).toBe(403);
    expect((await request(app).get('/api/owner/trainers').set('Cookie', ownerSession.cookie)).status).toBe(200);

    const disabled = await request(app).post(`/api/owner/trainers/${trainerSession.admin.id}/disable`).set(adminRequestHeaders(ownerSession));
    expect(disabled.status).toBe(204);
    expect((await request(app).get('/api/admin/members').set('Cookie', trainerSession.cookie)).status).toBe(401);

    expect((await request(app).post(`/api/owner/trainers/${trainerSession.admin.id}/enable`).set(adminRequestHeaders(ownerSession))).status).toBe(204);
    const log = vi.spyOn(console, 'info').mockImplementation(() => {});
    const reset = await request(app).post(`/api/owner/trainers/${trainerSession.admin.id}/reset-authenticator`).set(adminRequestHeaders(ownerSession));
    log.mockRestore();
    expect(reset.status).toBe(200);
    const trainer = await prisma.admin.findUnique({ where: { id: trainerSession.admin.id } });
    expect(trainer.isActive).toBe(false);
    expect(trainer.totpEnabled).toBe(false);
    expect(await prisma.adminInvite.count({ where: { adminId: trainer.id, usedAt: null } })).toBe(1);
    expect((await request(app).get('/api/admin/members').set('Cookie', trainerSession.cookie)).status).toBe(401);
  }, 30_000);
});
