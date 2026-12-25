'use client';
// Small notices shared by the one-time (/book) and monthly (/book/monthly)
// booking pages (Tech Team Change Request §2): how to count plants, how long a
// visit takes, and the "be at home" availability policy.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getVisitDurations } from '@/lib/api';
import {
  normalizeTable, visitRange, fmtRange, OVER_MAX_TEXT, VISIT_DURATION_TABLE, type VisitDurationRow, type VisitRange,
} from '@/lib/visitDuration';

// The duration table: the static copy right away, refreshed from the API when
// it answers. Never blocks rendering.
export function useVisitDurationTable(): VisitDurationRow[] {
  const { data } = useQuery({
    queryKey: ['visit-durations'],
    queryFn: () => getVisitDurations(),
    staleTime: 60 * 60_000,
    retry: false,
  });
  return normalizeTable(data) ?? VISIT_DURATION_TABLE;
}

const PLANT_COUNT_RULES = [
  'Pots smaller than 8 inches: 2 plants count as 1',
  'An 18-inch pot counts as 1',
  'Small plants in a lawn: 4 count as 1',
  'A big roto / fibre pot with 2–3 plants counts as 1',
];

// Collapsible "How to count your plants?" helper, placed under the plant selector.
export function PlantCountHelp({ style }: { style?: CSSProperties }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ fontSize: '0.78rem', color: 'var(--sage)', fontWeight: 600, lineHeight: 1.5, ...style }}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
        style={{ background: 'none', border: 'none', padding: 0, color: 'var(--forest-mid)', fontWeight: 700, fontSize: '0.78rem', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3, fontFamily: 'inherit' }}>
        {open ? 'Hide' : 'How to count your plants?'}
      </button>
      {open && (
        <div style={{ marginTop: 8, padding: '10px 14px', borderRadius: 12, background: 'var(--bg-elevated)', border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 800, color: 'var(--forest)', marginBottom: 4 }}>How to count your plants</div>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {PLANT_COUNT_RULES.map(r => <li key={r}>{r}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

// "Each visit takes about 50–60 min" (+ the 4-hour cap note above 300 plants).
// `range` overrides the table (e.g. the monthly quote's visit_minutes).
export function VisitDurationNote({ plants, range, style }: { plants: number; range?: VisitRange | null; style?: CSSProperties }) {
  const table = useVisitDurationTable();
  if (!plants || plants < 1) return null;
  const r = range && range.max > 0 ? range : visitRange(plants, table);
  return (
    <div style={{ fontSize: '0.78rem', color: 'var(--forest-mid)', fontWeight: 700, lineHeight: 1.5, ...style }}>
      ⏱ Each visit takes about {fmtRange(r)}
      {r.over_max && <div style={{ color: '#7a5c00', fontWeight: 600, marginTop: 2 }}>{OVER_MAX_TEXT}</div>}
    </div>
  );
}

// Availability policy, shown right above the final Pay / Subscribe button.
export function AvailabilityNotice({ monthly = false, style }: { monthly?: boolean; style?: CSSProperties }) {
  return (
    <div role="note" style={{
      display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 12,
      background: '#fff8e1', border: '1.5px solid #f5c842', color: '#7a5c00',
      fontSize: '0.84rem', fontWeight: 600, lineHeight: 1.5, ...style,
    }}>
      <span aria-hidden style={{ fontSize: '1rem', lineHeight: 1.3 }}>🏠</span>
      <span>
        <strong style={{ display: 'block', color: '#5c4500', marginBottom: 2 }}>Your availability</strong>
        Please be at home on the {monthly ? 'dates and time' : 'date and time'} you choose. If you&apos;re not available when your gardener arrives, GharKaMali is not responsible for the missed visit.
      </span>
    </div>
  );
}

// Monthly plans: visit dates and time are fixed once paid (22 Dec change list §6).
// Exact customer wording — keep it identical everywhere it is shown.
export const FIXED_SCHEDULE_TEXT =
  'Your visit dates and time are fixed for this plan. Once you pay, they can’t be changed or moved. Please choose days when someone will be home. If a visit is missed because no one is home, it isn’t carried over.';

export function FixedScheduleNotice({ style, children }: { style?: CSSProperties; children?: ReactNode }) {
  return (
    <div role="note" style={{
      display: 'flex', gap: 10, alignItems: 'flex-start', padding: '12px 14px', borderRadius: 12,
      background: 'rgba(3,65,26,0.06)', border: '1.5px solid var(--forest-mid)', color: 'var(--forest)',
      fontSize: '0.84rem', fontWeight: 600, lineHeight: 1.5, ...style,
    }}>
      <span aria-hidden style={{ fontSize: '1rem', lineHeight: 1.3 }}>📅</span>
      <span style={{ flex: 1 }}>
        <strong style={{ display: 'block', marginBottom: 2 }}>Fixed schedule</strong>
        {FIXED_SCHEDULE_TEXT}
        {children}
      </span>
    </div>
  );
}
