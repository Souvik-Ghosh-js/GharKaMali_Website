'use client';
// "Added for you on WhatsApp" — the services, plans and unavailable products a
// partner put in the customer's cart. Shown at the top of the cart drawer.
import { useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getServiceDetails, type CartHandoff, type ServiceDetail } from '@/lib/api';
import { handoffBookingHref, handoffIsSiteVisit } from '@/lib/handoffs';
import { useHandoffs } from '@/store/handoffs';

const IcChat = () => <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>;
const IcArrow = () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>;

const fmtDate = (ymd: string) => {
  const d = new Date(`${ymd}T00:00:00`);
  return Number.isNaN(d.getTime()) ? ymd : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

function details(h: CartHandoff): string[] {
  const out: string[] = [];
  if (h.plant_count) out.push(`${h.plant_count} plant${h.plant_count === 1 ? '' : 's'}`);
  if (h.kind === 'service' && (h.preferred_date || h.preferred_time)) {
    out.push([h.preferred_date ? fmtDate(h.preferred_date) : '', h.preferred_time ? `at ${h.preferred_time}` : ''].filter(Boolean).join(' '));
  }
  if (h.kind === 'product' && h.quantity > 1) out.push(`Qty ${h.quantity}`);
  return out;
}

export default function HandoffSection({ items, onNavigate }: { items: CartHandoff[]; onNavigate: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { claim, dismiss } = useHandoffs();
  const [busy, setBusy] = useState<number | null>(null);

  // Which service slugs book a ₹399 site visit (GET /service-details `booking`).
  const needLookup = items.some(h => h.kind === 'service' && !h.booking);
  const { data: allServices } = useQuery<ServiceDetail[]>({
    queryKey: ['service-details-all'],
    queryFn: () => getServiceDetails(),
    enabled: needLookup,
    staleTime: 60 * 60 * 1000,
  });
  const siteVisitSlugs = useMemo(
    () => new Set((Array.isArray(allServices) ? allServices : []).filter(s => s.booking === 'site_visit').map(s => s.slug)),
    [allServices],
  );

  if (!items.length) return null;

  const continueBooking = (h: CartHandoff) => {
    claim(h.id);
    const href = handoffBookingHref(h, siteVisitSlugs);
    onNavigate();
    // The booking pages read their prefill when they mount, so a hop from one
    // booking page to another needs a full load.
    if (pathname?.startsWith('/book')) window.location.assign(href);
    else router.push(href);
  };

  const remove = async (h: CartHandoff) => {
    setBusy(h.id);
    try { await dismiss(h.id); } finally { setBusy(null); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', fontWeight: 800, color: 'var(--forest-mid)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        <IcChat /> Added for you on WhatsApp
      </div>
      {items.map(h => {
        const unavailable = h.kind === 'product';
        const title = h.kind === 'service' ? (h.service_label || h.name)
          : h.kind === 'plan' ? (h.plan?.name || h.name)
          : (h.product?.name || h.name);
        const lines = details(h);
        return (
          <div key={h.id} style={{ padding: 14, background: 'rgba(3,65,26,0.03)', borderRadius: 16, border: '1px dashed var(--forest-mid)', boxShadow: 'var(--sh-xs)' }}>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--earth)', textTransform: 'uppercase', marginBottom: 2 }}>
              {h.kind === 'service' ? (handoffIsSiteVisit(h, siteVisitSlugs) ? '₹399 site visit' : 'Gardener visit') : h.kind === 'plan' ? 'Monthly plan' : 'Shop item'}
            </div>
            <div style={{ fontWeight: 800, fontSize: '0.9rem', color: 'var(--forest)', lineHeight: 1.3 }}>{title}</div>
            {lines.length > 0 && (
              <div style={{ fontSize: '0.75rem', color: 'var(--sage)', fontWeight: 600, marginTop: 4 }}>{lines.join(' · ')}</div>
            )}
            {h.notes && !unavailable && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-2)', marginTop: 6, lineHeight: 1.5, background: '#fff', padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border-light)', whiteSpace: 'pre-line' }}>{h.notes}</div>
            )}
            {unavailable && (
              <div style={{ fontSize: '0.75rem', color: 'var(--err)', fontWeight: 700, marginTop: 6 }}>Not available right now</div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: unavailable ? 'flex-end' : 'space-between', gap: 10, marginTop: 10 }}>
              {!unavailable && (
                <button type="button" onClick={() => continueBooking(h)} className="btn btn-primary btn-sm" style={{ justifyContent: 'center' }}>
                  {h.kind === 'service' ? 'Continue booking' : 'Continue'} <IcArrow />
                </button>
              )}
              <button type="button" onClick={() => remove(h)} disabled={busy === h.id}
                style={{ background: 'none', border: 'none', padding: 0, color: 'var(--text-2)', fontSize: '0.75rem', fontWeight: 700, cursor: busy === h.id ? 'wait' : 'pointer', textDecoration: 'underline' }}>
                {busy === h.id ? 'Removing…' : 'Remove'}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
