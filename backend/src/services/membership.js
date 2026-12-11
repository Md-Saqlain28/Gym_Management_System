const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns a Date representing 00:00:00 UTC for the current calendar day in Asia/Kolkata (IST).
 */
function getTodayIstDate(now = new Date()) {
  const istTime = new Date(now.getTime() + IST_OFFSET_MS);
  return new Date(Date.UTC(istTime.getUTCFullYear(), istTime.getUTCMonth(), istTime.getUTCDate()));
}

/**
 * Normalizes a Date or YYYY-MM-DD string to 00:00:00 UTC.
 */
function toUtcDateOnly(input) {
  if (typeof input === 'string') {
    const [y, m, d] = input.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  }
  return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
}

/**
 * Adds N calendar months to a UTC-midnight Date, clamping to the last day of the target month
 * (handles month-end and leap-year cases, e.g. Jan 31 + 1 month -> Feb 28/29).
 */
function addMonths(date, months) {
  const d = toUtcDateOnly(date);
  const targetYear = d.getUTCFullYear();
  const targetMonth = d.getUTCMonth() + months;
  const day = d.getUTCDate();

  const firstOfTarget = new Date(Date.UTC(targetYear, targetMonth, 1));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(
      firstOfTarget.getUTCFullYear(),
      firstOfTarget.getUTCMonth(),
      Math.min(day, lastDayOfTargetMonth)
    )
  );
}

/**
 * Adds N days to a UTC-midnight Date.
 */
function addDays(date, days) {
  const d = toUtcDateOnly(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Calculates end_date from start_date and plan_name ('monthly', '6 months', 'yearly', 'custom').
 */
function calculateEndDate(startDate, planName, customDays) {
  const start = toUtcDateOnly(startDate);
  const plan = (planName || '').trim().toLowerCase();

  if (plan === 'monthly') return addMonths(start, 1);
  if (plan === '6 months' || plan === '6_months' || plan === '6months') return addMonths(start, 6);
  if (plan === 'yearly') return addMonths(start, 12);
  if (plan === 'custom') {
    const days = Number(customDays);
    if (!Number.isInteger(days) || days < 1) {
      throw new Error('customDays must be a positive integer for custom plan');
    }
    return addDays(start, days);
  }
  throw new Error(`Unknown plan_name: ${planName}`);
}

/**
 * Returns true if todayIst is on or before endDate (inclusive).
 */
function isMembershipActive(endDate, todayIst = getTodayIstDate()) {
  if (!endDate) return false;
  return toUtcDateOnly(todayIst).getTime() <= toUtcDateOnly(endDate).getTime();
}

/**
 * Returns true if membership is active and ends within `withinDays` (default 7) from todayIst.
 */
function isExpiringSoon(endDate, todayIst = getTodayIstDate(), withinDays = 7) {
  if (!isMembershipActive(endDate, todayIst)) return false;
  const limit = addDays(todayIst, withinDays);
  return toUtcDateOnly(endDate).getTime() <= limit.getTime();
}

/**
 * If active, new membership starts the day after currentEndDate.
 * If expired (or no currentEndDate), starts todayIst.
 */
function calculateExtensionStartDate(currentEndDate, todayIst = getTodayIstDate()) {
  const today = toUtcDateOnly(todayIst);
  if (currentEndDate && isMembershipActive(currentEndDate, today)) {
    return addDays(currentEndDate, 1);
  }
  return today;
}

module.exports = {
  getTodayIstDate,
  toUtcDateOnly,
  addDays,
  addMonths,
  calculateEndDate,
  isMembershipActive,
  isExpiringSoon,
  calculateExtensionStartDate,
};
