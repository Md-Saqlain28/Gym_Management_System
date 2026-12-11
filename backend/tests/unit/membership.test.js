import { describe, it, expect } from 'vitest';

const {
  toUtcDateOnly,
  calculateEndDate,
  isMembershipActive,
  isExpiringSoon,
  calculateExtensionStartDate,
} = require('../../src/services/membership');

const fmt = (d) => d.toISOString().slice(0, 10);

describe('Membership Service (Pure Functions)', () => {
  describe('calculateEndDate', () => {
    it('calculates yearly plan (21/8/25 -> 21/8/26)', () => {
      expect(fmt(calculateEndDate('2025-08-21', 'yearly'))).toBe('2026-08-21');
    });

    it('calculates monthly and 6 months plans', () => {
      expect(fmt(calculateEndDate('2025-03-15', 'monthly'))).toBe('2025-04-15');
      expect(fmt(calculateEndDate('2025-03-15', '6 months'))).toBe('2025-09-15');
    });

    it('handles month-end clamping (Jan 31 + 1 month)', () => {
      expect(fmt(calculateEndDate('2025-01-31', 'monthly'))).toBe('2025-02-28');
      expect(fmt(calculateEndDate('2024-01-31', 'monthly'))).toBe('2024-02-29'); // leap year
    });

    it('handles leap-year Feb 29 + yearly', () => {
      expect(fmt(calculateEndDate('2024-02-29', 'yearly'))).toBe('2025-02-28');
    });

    it('calculates custom days plan', () => {
      expect(fmt(calculateEndDate('2025-01-01', 'custom', 45))).toBe('2025-02-15');
    });
  });

  describe('isMembershipActive', () => {
    it('is inclusive on end_date', () => {
      const today = toUtcDateOnly('2025-08-21');
      expect(isMembershipActive('2025-08-21', today)).toBe(true);
      expect(isMembershipActive('2025-08-22', today)).toBe(true);
      expect(isMembershipActive('2025-08-20', today)).toBe(false);
    });
  });

  describe('isExpiringSoon', () => {
    it('detects memberships expiring within 7 days', () => {
      const today = toUtcDateOnly('2025-08-10');
      expect(isExpiringSoon('2025-08-10', today, 7)).toBe(true);
      expect(isExpiringSoon('2025-08-17', today, 7)).toBe(true);
      expect(isExpiringSoon('2025-08-18', today, 7)).toBe(false);
      expect(isExpiringSoon('2025-08-09', today, 7)).toBe(false);
    });
  });

  describe('calculateExtensionStartDate', () => {
    it('starts the day after current end_date when active', () => {
      const today = toUtcDateOnly('2025-08-10');
      expect(fmt(calculateExtensionStartDate('2025-08-15', today))).toBe('2025-08-16');
      expect(fmt(calculateExtensionStartDate('2025-08-10', today))).toBe('2025-08-11');
    });

    it('starts today when expired', () => {
      const today = toUtcDateOnly('2025-08-10');
      expect(fmt(calculateExtensionStartDate('2025-08-09', today))).toBe('2025-08-10');
      expect(fmt(calculateExtensionStartDate(null, today))).toBe('2025-08-10');
    });
  });
});
