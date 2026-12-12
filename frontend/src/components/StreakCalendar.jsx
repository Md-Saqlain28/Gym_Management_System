import { useEffect, useState } from 'react';
import { memberApi } from '../api/client';

function getCurrentIstMonth() {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 7);
}

function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

export default function StreakCalendar({ refreshKey }) {
  const [month, setMonth] = useState(getCurrentIstMonth);
  const [attendedDates, setAttendedDates] = useState(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    memberApi
      .attendance(month)
      .then((res) => setAttendedDates(new Set(res.data.dates)))
      .catch(() => setAttendedDates(new Set()))
      .finally(() => setLoading(false));
  }, [month, refreshKey]);

  const [year, mon] = month.split('-').map(Number);
  const firstDayOfWeek = new Date(Date.UTC(year, mon - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const monthLabel = new Date(Date.UTC(year, mon - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="card member-calendar">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
        <button className="btn btn-secondary" onClick={() => setMonth((m) => shiftMonth(m, -1))}>
          ←
        </button>
        <strong>{monthLabel}</strong>
        <button className="btn btn-secondary" onClick={() => setMonth((m) => shiftMonth(m, 1))}>
          →
        </button>
      </div>

      {loading ? (
        <p style={{ textAlign: 'center', color: 'var(--muted)' }}>Loading calendar...</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.35rem', textAlign: 'center' }}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((lbl, idx) => (
            <div key={idx} style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted)' }}>
              {lbl}
            </div>
          ))}
          {cells.map((day, idx) => {
            if (!day) return <div key={`e-${idx}`} />;
            const dateStr = `${month}-${String(day).padStart(2, '0')}`;
            const attended = attendedDates.has(dateStr);
            return (
              <div
                key={dateStr}
                className={`member-calendar-day${attended ? ' is-visited' : ''}`}
                style={{
                  padding: '0.45rem 0',
                  borderRadius: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: attended ? 700 : 400,
                  background: attended ? 'var(--success)' : '#f1f5f9',
                  color: attended ? '#fff' : 'var(--text)',
                }}
              >
                {day}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
