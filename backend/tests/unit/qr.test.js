import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

const {
  signStaticMemberQr,
  signEntranceQr,
  verifyQrToken,
} = require('../../src/services/qr');

describe('QR Service (Sign & Verify)', () => {
  it('signs and verifies a static member QR token', () => {
    const token = signStaticMemberQr('E058');
    const decoded = verifyQrToken(token);
    expect(decoded.type).toBe('static_member');
    expect(decoded.member_code).toBe('E058');
  });

  it('signs and verifies a rotating entrance QR token', () => {
    const token = signEntranceQr();
    const decoded = verifyQrToken(token);
    expect(decoded.type).toBe('entrance_rotating');
    expect(typeof decoded.ts).toBe('number');
  });

  it('rejects a forged token', () => {
    const forged = jwt.sign({ type: 'static_member', member_code: 'E058' }, 'wrong_secret');
    expect(() => verifyQrToken(forged)).toThrow('Invalid or expired QR token');
  });

  it('rejects an expired token', () => {
    const expired = jwt.sign(
      { type: 'entrance_rotating', ts: Date.now() - 120000 },
      process.env.QR_SECRET || process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    expect(() => verifyQrToken(expired)).toThrow('Invalid or expired QR token');
  });
});
