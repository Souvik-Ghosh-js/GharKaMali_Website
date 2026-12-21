'use client';
// Cart handoffs: services, shop products and plans a partner (the WhatsApp bot)
// put into the customer's cart by phone number. Products are merged into the
// device cart once; services and plans need the booking flow, so the cart
// drawer shows them in their own section.
import { create } from 'zustand';
import toast from 'react-hot-toast';
import {
  getCartHandoffs, claimCartHandoff, dismissCartHandoff, markCartHandoffBooked, type CartHandoff,
} from '@/lib/api';
import { isCustomerUser, handoffProductAvailable } from '@/lib/handoffs';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';

// Per-device record, per customer: product handoffs already merged into this
// cart (so a product the customer removed is not added again) and every
// handoff already announced (so the drawer opens only once for new ones).
type DeviceRecord = { merged: number[]; seen: number[] };
const MAX_IDS = 200;
const recordKey = (u: { id?: number; phone?: string }) => `gkm-handoffs:${u.id ?? u.phone ?? 'me'}`;
const readRecord = (key: string): DeviceRecord => {
  try {
    const r = JSON.parse(localStorage.getItem(key) || '{}');
    const ids = (x: any) => (Array.isArray(x) ? x.filter((n: any) => Number.isInteger(n)) : []);
    return { merged: ids(r.merged), seen: ids(r.seen) };
  } catch { return { merged: [], seen: [] }; }
};
const writeRecord = (key: string, r: DeviceRecord) => {
  try {
    localStorage.setItem(key, JSON.stringify({ merged: r.merged.slice(-MAX_IDS), seen: r.seen.slice(-MAX_IDS) }));
  } catch { /* storage unavailable */ }
};

// Same fields ProductCard fills when a product is added from the shop.
function addProductToCart(h: CartHandoff) {
  const p = h.product!;
  const cart = useCart.getState();
  const existing = cart.items.find(i => i.id === p.id && (!i.type || i.type === 'product'));
  const qty = Math.max(1, Math.min(99, Math.floor(Number(h.quantity) || 1)));
  const price = Number(p.price) || 0;
  cart.addItem({
    id: p.id,
    name: p.name,
    price,
    mrp: Number(p.mrp) || price,
    gst_rate: Number(p.gst_rate) || 0,
    category: 'General',
    icon: 'default',
  });
  useCart.getState().updateQty(p.id, (existing?.qty ?? 0) + qty);
}

interface HandoffState {
  items: CartHandoff[];   // what the server returned on the last sync
  merged: number[];       // product handoffs already in this device's cart
  lastSync: number;
  sync: () => Promise<void>;
  claim: (id: number) => void;
  dismiss: (id: number) => Promise<void>;
  markBooked: (ids: number[]) => void;
}

let inflight: Promise<void> | null = null;

export const useHandoffs = create<HandoffState>((set, get) => ({
  items: [],
  merged: [],
  lastSync: 0,

  sync: () => {
    if (inflight) return inflight;
    inflight = (async () => {
      const { user, isAuthenticated } = useAuth.getState();
      if (!isAuthenticated || !user || !isCustomerUser(user)) {
        if (get().items.length || get().merged.length) set({ items: [], merged: [] });
        return;
      }
      let list: CartHandoff[];
      try {
        const res = await getCartHandoffs();
        list = Array.isArray(res) ? res.filter(h => h && Number.isInteger(h.id)) : [];
      } catch { return; } // not fatal: the cart works without them
      if (useAuth.getState().user?.id !== user.id) return; // signed out / switched meanwhile
      if (!useCart.persist.hasHydrated()) await useCart.persist.rehydrate();

      const key = recordKey(user);
      const rec = readRecord(key);
      for (const h of list) {
        if (h.kind !== 'product' || rec.merged.includes(h.id) || !handoffProductAvailable(h)) continue;
        addProductToCart(h);
        rec.merged.push(h.id);
        claimCartHandoff(h.id).catch(() => {});
      }
      const fresh = list.filter(h => !rec.seen.includes(h.id));
      rec.seen.push(...fresh.map(h => h.id));
      writeRecord(key, rec);
      set({ items: list, merged: rec.merged, lastSync: Date.now() });

      if (fresh.length) {
        toast.success('Items from WhatsApp are in your cart');
        useCart.getState().openCart();
      }
    })().finally(() => { inflight = null; });
    return inflight;
  },

  claim: (id) => { claimCartHandoff(id).catch(() => {}); },

  dismiss: async (id) => {
    try {
      await dismissCartHandoff(id);
    } catch (e: any) {
      // Already gone on the server: just drop it here too.
      if (e?.status !== 404 && e?.status !== 409) { toast.error(e?.message || 'Could not remove it. Please try again.'); return; }
    }
    set(s => ({ items: s.items.filter(h => h.id !== id) }));
    toast.success('Removed from cart');
  },

  markBooked: (ids) => {
    const uniq = Array.from(new Set(ids.filter(n => Number.isInteger(n) && n > 0)));
    if (!uniq.length) return;
    uniq.forEach(id => { markCartHandoffBooked(id).catch(() => {}); });
    set(s => ({ items: s.items.filter(h => !uniq.includes(h.id)) }));
  },
}));

// Handoffs the drawer shows in its WhatsApp section: services and plans not
// yet turned into a cart line, and products that could not be added
// (inactive / out of stock).
export function useVisibleHandoffs(): CartHandoff[] {
  const items = useHandoffs(s => s.items);
  const merged = useHandoffs(s => s.merged);
  const cartItems = useCart(s => s.items);
  const inCart = new Set(cartItems.map(i => i.bookingDetails?.handoff_id).filter(Boolean));
  return items.filter(h => {
    if (inCart.has(h.id)) return false;
    if (h.kind === 'product') return !merged.includes(h.id) && !handoffProductAvailable(h);
    return h.kind === 'service' || h.kind === 'plan';
  });
}

// Handoff ids behind what is in the cart, for POST /booked after checkout.
export function handoffIdsForCart(cartItems: ReturnType<typeof useCart.getState>['items']): number[] {
  const { items, merged } = useHandoffs.getState();
  const productIds = new Set(cartItems.filter(i => !i.type || i.type === 'product').map(i => i.id));
  const ids: number[] = [];
  cartItems.forEach(i => { if (i.bookingDetails?.handoff_id) ids.push(i.bookingDetails.handoff_id); });
  items.forEach(h => { if (h.kind === 'product' && merged.includes(h.id) && h.product && productIds.has(h.product.id)) ids.push(h.id); });
  return ids;
}
