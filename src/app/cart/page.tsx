'use client';
// /cart — the link in the WhatsApp message. Signed-out visitors log in first
// and come back here; signed-in customers get the cart drawer opened for them
// (with anything added on WhatsApp at the top).
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { SHOP_ENABLED } from '@/lib/features';

export default function CartPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const openCart = useCart(s => s.openCart);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) router.replace('/login?redirect=/cart');
    else openCart();
  }, [isAuthenticated, isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading || !isAuthenticated) return null;
  return (
    <>
      <Navbar />
      <main style={{ minHeight: '100svh', padding: 'calc(var(--nav-h) + 64px) 16px 80px', background: 'linear-gradient(165deg, #eef6ee 0%, #f5f9f4 55%, #ecf2e9 100%)' }}>
        <div className="container" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
          <h1 style={{ fontSize: 'clamp(1.8rem, 5vw, 2.4rem)', fontWeight: 700, color: 'var(--forest)', marginBottom: 10, letterSpacing: '-0.02em' }}>Your Cart</h1>
          <p style={{ color: 'var(--sage)', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: 28 }}>
            Your cart opens on the side. Anything added for you on WhatsApp is at the top.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" onClick={openCart} className="btn btn-primary">Open cart</button>
            <Link href={SHOP_ENABLED ? '/shop' : '/book'} className="btn btn-outline">{SHOP_ENABLED ? 'Browse the store' : 'Book a visit'}</Link>
          </div>
        </div>
      </main>
    </>
  );
}
