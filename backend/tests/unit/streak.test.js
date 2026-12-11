import { describe, it, expect } from 'vitest';

const { toIstDateString, calculateStreaks } = require('../../src/services/streak');

describe('Streak Service (IST)', () => {
  it('places late-night UTC check-ins on the correct IST calendar day', () => {
    // 2026-12-11T19:00:00Z is 2026-12-12 00:30 IST
    expect(toIstDateString('2026-12-11T19:00:00Z')).toBe('2026-12-12');
  });

  it('calculates streaks across month boundaries', () => {
    const timestamps = [
      '2026-11-29T05:00:00Z',
      '2026-11-30T05:00:00Z',
      '2026-12-01T05:00:00Z',
      '2026-12-02T05:00:00Z',
    ];
    expect(calculateStreaks(timestamps, '2026-12-02')).toEqual({
      currentStreak: 4,
      longestStreak: 4,
    });
  });

  it('resets current streak on a 1-day gap while preserving longestStreak', () => {
    const timestamps = [
      '2026-12-01T05:00:00Z',
      '2026-12-02T05:00:00Z',
      '2026-12-03T05:00:00Z',
      // gap on Dec 4
      '2026-12-05T05:00:00Z',
    ];
    expect(calculateStreaks(timestamps, '2026-12-05')).toEqual({
      currentStreak: 1,
      longestStreak: 3,
    });
  });

  it('counts current streak if last check-in was yesterday', () => {
    const timestamps = ['2026-12-10T05:00:00Z', '2026-12-11T05:00:00Z'];
    expect(calculateStreaks(timestamps, '2026-12-12')).toEqual({
      currentStreak: 2,
      longestStreak: 2,
    });
  });
});
