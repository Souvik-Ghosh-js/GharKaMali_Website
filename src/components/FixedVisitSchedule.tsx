'use client';
// "Your fixed visit schedule" — the dates and start time of a monthly plan's
// visits (22 Dec change list §6). Built only from what GET /subscriptions/my
// already returns: the subscription's visit bookings (scheduled_date) for the
// current period, else its planned_dates, plus preferred_time.
import type { CSSProperties } from 'react';
import { fmtTime12 } from '@/lib/visitDuration';
import { FIXED_SCHEDULE_TEXT } from '@/components/BookingNotes';

const ymd = (v: unknown) => String(v ?? '').slice(0, 10);
const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

// Matrix (planner-built) monthly plans have fixed dates; older plans don't.
export function isFixedSchedulePlan(sub: any): boolean {
  return !!sub && (!!sub.plan_snapshot || Array.isArray(sub.preferred_weekdays) || Array.isArray(sub.planned_dates));
}

export function fixedVisitDates(sub: any): string[] {
  if (!sub) return [];
  const start = ymd(sub.start_date);
  const end = ymd(sub.end_date);
  const inPeriod = (d: string) => (!isYmd(start) || d >= start) && (!isYmd(end) || d <= end);
  const fromBookings = (Array.isArray(sub.bookings) ? sub.bookings : [])
    .filter((b: any) => b && b.status !== 'cancelled')
    .map((b: any) => ymd(b.scheduled_date))
    .filter((d: string) => isYmd(d) && inPeriod(d));
  const dates = fromBookings.length
    ? fromBookings
    : (Array.isArray(sub.planned_dates) ? sub.planned_dates : []).map(ymd).filter(isYmd);
  return Array.from(new Set<string>(dates)).sort();
}

const fmtDay = (d: string) => {
  const dt = new Date(`${d}T00:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function FixedVisitSchedule({ sub, style }: { sub: any; style?: CSSProperties }) {
  if (!isFixedSchedulePlan(sub)) return null;
  const dates = fixedVisitDates(sub);
  if (!dates.length) return null;
  // Plans saved before the time picker existed start at 09:00.
  const time = /^\d{2}:\d{2}/.test(String(sub.preferred_time || '')) ? String(sub.preferred_time).slice(0, 5) : '09:00';

  return (
    <div style={{ padding: 20, borderRadius: 20, background: 'rgba(3,65,26,0.04)', border: '1.5px solid var(--forest-mid)', ...style }}>
      <h4 style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--forest)', margin: '0 0 4px' }}>Your fixed visit schedule</h4>
      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--sage)', marginBottom: 14 }}>
        {dates.length} visit{dates.length === 1 ? '' : 's'} · each at {fmtTime12(time)}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
        {dates.map(d => (
          <span key={d} style={{ padding: '7px 12px', borderRadius: 99, background: '#fff', border: '1px solid var(--border)', fontSize: '0.8rem', fontWeight: 800, color: 'var(--forest)' }}>
            {fmtDay(d)} · {fmtTime12(time)}
          </span>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: 600, color: 'var(--forest)', lineHeight: 1.55 }}>{FIXED_SCHEDULE_TEXT}</p>
    </div>
  );
}
