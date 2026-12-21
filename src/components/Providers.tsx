'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuth } from '@/store/auth';
import { useCart } from '@/store/cart';
import { useHandoffs } from '@/store/handoffs';
import CartDrawer from './CartDrawer';
import PageTransition from './PageTransition';
import MotionFX from './MotionFX';

import { useLocation } from '@/store/location';

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } } });

function AuthHydrator({ children }: { children: React.ReactNode }) {
  const hydrate = useAuth(s => s.hydrate);
  const detectLoc = useLocation(s => s.detectLocation);
  
  useEffect(() => {
    hydrate();
    useCart.persist.rehydrate();
    useLocation.persist.rehydrate();
    detectLoc();
  }, [hydrate, detectLoc]);
  return <>{children}</>;
}

// Pulls WhatsApp cart handoffs for a signed-in customer: on sign-in / page
// load, and again when the cart drawer opens.
function HandoffSync() {
  const isAuthenticated = useAuth(s => s.isAuthenticated);
  const userId = useAuth(s => s.user?.id);
  const isOpen = useCart(s => s.isOpen);
  useEffect(() => { useHandoffs.getState().sync(); }, [isAuthenticated, userId]);
  useEffect(() => {
    // Skip when a sync just ran (e.g. it is what opened the drawer).
    if (isOpen && Date.now() - useHandoffs.getState().lastSync > 5000) useHandoffs.getState().sync();
  }, [isOpen]);
  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => qc);
  return (
    <QueryClientProvider client={client}>
      <AuthHydrator>
        <PageTransition />
        <MotionFX />
        {children}
        <CartDrawer />
        <HandoffSync />
      </AuthHydrator>
    </QueryClientProvider>
  );
}
