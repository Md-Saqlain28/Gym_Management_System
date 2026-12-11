const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateString(dateInput) {
  const d = new Date(dateInput);
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

function prevDayStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

function calculateStreaks(checkInTimestamps, todayIstStr = toIstDateString(new Date())) {
  const uniqueDays = Array.from(new Set(checkInTimestamps.map(toIstDateString))).sort();
  if (uniqueDays.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < uniqueDays.length; i++) {
    if (prevDayStr(uniqueDays[i]) === uniqueDays[i - 1]) {
      run += 1;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }

  const daySet = new Set(uniqueDays);
  const yesterdayStr = prevDayStr(todayIstStr);
  let anchor = null;
  if (daySet.has(todayIstStr)) {
    anchor = todayIstStr;
  } else if (daySet.has(yesterdayStr)) {
    anchor = yesterdayStr;
  }

  let currentStreak = 0;
  while (anchor && daySet.has(anchor)) {
    currentStreak += 1;
    anchor = prevDayStr(anchor);
  }

  return { currentStreak, longestStreak };
}

module.exports = {
  toIstDateString,
  calculateStreaks,
};
