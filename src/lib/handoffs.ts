// WhatsApp cart handoffs: where "Continue booking" goes, and the safe reading
// of the prefill query params on the booking pages.
import type { CartHandoff } from '@/lib/api';
import { sanitize } from '@/lib/validators';
import { INDIAN_STATES } from '@/lib/indianStates';

const ADDRESS_KEYS = ['flat_no', 'building', 'area', 'landmark', 'city', 'state', 'pincode'] as const;

export const isCustomerUser = (u: { role?: string } | null | undefined): boolean =>
  !!u && (!u.role || u.role === 'customer');

export const handoffProductAvailable = (h: CartHandoff): boolean =>
  h.kind === 'product' && !!h.product && !!h.product.is_active && !!h.product.in_stock;

// True when a service handoff must be booked as a ₹399 supervisor site visit:
// either the handoff says so, or GET /service-details marks its slug that way.
export function handoffIsSiteVisit(h: CartHandoff, siteVisitSlugs?: ReadonlySet<string>): boolean {
  if (h.kind !== 'service') return false;
  if (h.booking) return h.booking === 'site_visit';
  return !!h.service_type && (h.service_type === 'site-visit' || !!siteVisitSlugs?.has(h.service_type));
}

// Booking page link for a service or plan handoff, carrying what it can prefill.
export function handoffBookingHref(h: CartHandoff, siteVisitSlugs?: ReadonlySet<string>): string {
  const q = new URLSearchParams();
  q.set('handoff', String(h.id));
  const siteVisit = handoffIsSiteVisit(h, siteVisitSlugs);
  const plants = Number(h.plant_count);
  if (!siteVisit && Number.isFinite(plants) && plants > 0) q.set('plants', String(Math.floor(plants)));
  const a = h.address || {};
  for (const k of ADDRESS_KEYS) if (a[k]) q.set(k, String(a[k]));
  if (h.notes) q.set('notes', String(h.notes).slice(0, 500));

  if (h.kind === 'service') {
    if (siteVisit) {
      q.set('service', 'site-visit');
      if (h.service_type && h.service_type !== 'site-visit') q.set('for', h.service_type);
    } else if (h.service_type) q.set('service', h.service_type);
    if (h.preferred_date) q.set('date', h.preferred_date);
    if (h.preferred_time) q.set('time', h.preferred_time);
    return `/book?${q.toString()}`;
  }
  // Plans: monthly (subscription) plans are built in the monthly planner; any
  // other plan goes through the one-time flow, which reads ?plan=<id>.
  const planId = h.plan_id ?? h.plan?.id;
  if (!h.plan || h.plan.plan_type === 'subscription' || !planId) return `/book/monthly?${q.toString()}`;
  q.set('plan', String(planId));
  return `/book?${q.toString()}`;
}

export type HandoffPrefill = {
  handoffId: number;
  plants: number;   // 0 = not given
  date: string;     // 'YYYY-MM-DD' within the next 30 days, or ''
  time: string;     // 'HH:MM', or ''
  notes: string;
  addr: { roomNo: string; building: string; area: string; city: string; state: string; pincode: string };
};

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// "10:00", "9:30", "10:00:00", "10 am", "2:30 PM" → "HH:MM"; anything else → ''.
function normTime(raw: string): string {
  const m = raw.trim().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm)?$/i);
  if (!m) return '';
  let h = Number(m[1]);
  const min = Number(m[2] ?? '0');
  const ap = m[3]?.toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) return '';
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

// Reads and validates the prefill params; null when there is no handoff id.
// Every value is checked or sanitised the same way the form fields are.
export function readHandoffPrefill(params: URLSearchParams | null | undefined): HandoffPrefill | null {
  const raw = params?.get('handoff') || '';
  if (!/^\d{1,10}$/.test(raw) || Number(raw) <= 0) return null;
  const get = (k: string) => (params!.get(k) || '').trim();

  const n = parseInt(get('plants'), 10);
  const plants = Number.isFinite(n) && n >= 1 && n <= 1000 ? n : 0;

  // The booking page offers tomorrow … 30 days ahead.
  let date = get('date');
  const today = new Date();
  const first = new Date(today); first.setDate(today.getDate() + 1);
  const last = new Date(today); last.setDate(today.getDate() + 30);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(new Date(`${date}T00:00:00`).getTime())
    || date < ymd(first) || date > ymd(last)) date = '';

  const stateRaw = get('state').toLowerCase();
  const pin = sanitize.pincode(get('pincode'));

  return {
    handoffId: Number(raw),
    plants,
    date,
    time: normTime(get('time')),
    // eslint-disable-next-line no-control-regex
    notes: get('notes').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, 500),
    addr: {
      roomNo: sanitize.addressLine(get('flat_no'), 10).trim(),
      building: sanitize.addressLine(get('building'), 60).trim(),
      area: sanitize.addressLine(get('area') || get('landmark'), 80).trim(),
      city: sanitize.city(get('city')).trim(),
      state: (stateRaw && INDIAN_STATES.find(s => s.toLowerCase() === stateRaw)) || '',
      pincode: /^[1-9][0-9]{5}$/.test(pin) ? pin : '',
    },
  };
}

// Only the non-empty prefill address parts, for merging over form defaults.
export function prefillAddrPatch(p: HandoffPrefill | null) {
  if (!p) return {};
  return Object.fromEntries(Object.entries(p.addr).filter(([, v]) => !!v)) as Partial<HandoffPrefill['addr']>;
}
