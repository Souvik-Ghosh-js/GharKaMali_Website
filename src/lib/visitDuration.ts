// Visit duration by plant count (Tech Team Change Request §2.2) and the visit
// start times the booking pages offer. The table mirrors the backend's
// config/visitDuration.js; GET /visit-durations can refresh it, but this static
// copy is what the pages fall back to, so nothing waits on the network.
//
//   ≤10 → 20–40 min · ≤15 → 30–50 · ≤20 → 40–50 · ≤30 → 50–60 · ≤50 → 60–90
//   ≤100 → 90–120 · ≤200 → 180 · ≤300 → 240 (4 h, the maximum)
// Counts in between take the next size up; above 300 a visit is still 4 h max.

export type VisitDurationRow = { up_to_plants: number; min_minutes: number; max_minutes: number };
export type VisitRange = { min: number; max: number; over_max: boolean };

export const MAX_VISIT_MINUTES = 240;
export const OVER_MAX_PLANTS = 300;

export const VISIT_DURATION_TABLE: VisitDurationRow[] = [
  { up_to_plants: 10, min_minutes: 20, max_minutes: 40 },
  { up_to_plants: 15, min_minutes: 30, max_minutes: 50 },
  { up_to_plants: 20, min_minutes: 40, max_minutes: 50 },
  { up_to_plants: 30, min_minutes: 50, max_minutes: 60 },
  { up_to_plants: 50, min_minutes: 60, max_minutes: 90 },
  { up_to_plants: 100, min_minutes: 90, max_minutes: 120 },
  { up_to_plants: 200, min_minutes: 180, max_minutes: 180 },
  { up_to_plants: 300, min_minutes: 240, max_minutes: 240 },
];

// A usable table from the API, or null (then the static table is used).
export function normalizeTable(raw: unknown): VisitDurationRow[] | null {
  const rows = Array.isArray((raw as any)?.table) ? (raw as any).table : null;
  if (!rows?.length) return null;
  const clean = rows
    .map((r: any) => ({ up_to_plants: Number(r?.up_to_plants), min_minutes: Number(r?.min_minutes), max_minutes: Number(r?.max_minutes) }))
    .filter((r: VisitDurationRow) => r.up_to_plants > 0 && r.min_minutes > 0 && r.max_minutes >= r.min_minutes)
    .sort((a: VisitDurationRow, b: VisitDurationRow) => a.up_to_plants - b.up_to_plants);
  return clean.length ? clean : null;
}

export function visitRange(plants: number, table: VisitDurationRow[] = VISIT_DURATION_TABLE, maxMinutes = MAX_VISIT_MINUTES): VisitRange {
  const n = Math.max(1, Math.floor(Number(plants) || 1));
  const row = table.find(r => n <= r.up_to_plants);
  const last = table[table.length - 1];
  return row
    ? { min: row.min_minutes, max: row.max_minutes, over_max: false }
    : { min: maxMinutes, max: maxMinutes, over_max: n > (last?.up_to_plants ?? OVER_MAX_PLANTS) };
}

// 50 → "50 min", 90 → "1 h 30 min", 180 → "3 h".
export function fmtMinutes(m: number): string {
  const n = Math.round(m);
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const r = n % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

// { 50, 60 } → "50–60 min", { 60, 90 } → "1 h – 1 h 30 min", { 180, 180 } → "3 h".
export function fmtRange(r: { min: number; max: number }): string {
  if (r.min === r.max) return fmtMinutes(r.max);
  if (r.max <= 60) return `${r.min}–${r.max} min`;
  return `${fmtMinutes(r.min)} – ${fmtMinutes(r.max)}`;
}

export const OVER_MAX_TEXT = 'A visit can last at most 4 hours — larger gardens may need more than one visit.';

// ─── Visit start times ──────────────────────────────────────────────────────
export const STANDARD_VISIT_TIMES = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];
export const DAY_END = '18:00';

const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };

// Start times where the visit (upper end of the range, 4 h max) ends by 6 PM.
export function timeOptionsFor(plants: number, table?: VisitDurationRow[]): string[] {
  const dur = Math.min(MAX_VISIT_MINUTES, visitRange(plants, table).max);
  return STANDARD_VISIT_TIMES.filter(t => toMin(t) + dur <= toMin(DAY_END));
}

// "09:00" → "9:00 AM", "14:00" → "2:00 PM".
export function fmtTime12(t: string): string {
  const [hRaw, mRaw] = String(t).split(':');
  const h = Number(hRaw);
  if (!Number.isFinite(h)) return t;
  const m = (mRaw ?? '00').slice(0, 2).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${h < 12 ? 'AM' : 'PM'}`;
}
