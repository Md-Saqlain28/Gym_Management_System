import { describe, expect, it } from 'vitest';
import { generateSecret, generateSync } from 'otplib';

const { matchingTotpStep, hashSessionToken, cookieValue } = require('../../src/services/adminAuth');

describe('R6 admin authentication primitives', () => {
  it('accepts the current TOTP step and one-step clock drift', () => {
    const secret = generateSecret();
    const currentStep = Math.floor(Date.now() / 30000);
    const current = generateSync({ secret, epoch: currentStep * 30, period: 30 });
    const previous = generateSync({ secret, epoch: (currentStep - 1) * 30, period: 30 });
    expect(matchingTotpStep(secret, current, null)).toBe(currentStep);
    expect(matchingTotpStep(secret, previous, null)).toBe(currentStep - 1);
  });

  it('refuses malformed, stale, and already consumed authenticator steps', () => {
    const secret = generateSecret();
    const currentStep = Math.floor(Date.now() / 30000);
    const code = generateSync({ secret, epoch: currentStep * 30, period: 30 });
    expect(matchingTotpStep(secret, '123', null)).toBeNull();
    expect(matchingTotpStep(secret, code, currentStep)).toBeNull();
    expect(matchingTotpStep(secret, code, currentStep + 1)).toBeNull();
  });

  it('hashes session tokens and reads cookies without decoding arbitrary bytes', () => {
    expect(hashSessionToken('abc')).not.toBe('abc');
    expect(cookieValue({ headers: { cookie: 'ironlog_session=abc%2Fdef; other=x' } }, 'ironlog_session')).toBe('abc%2Fdef');
  });
});
