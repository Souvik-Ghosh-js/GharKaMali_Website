import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Your Cart — GharKaMali',
  description: 'Your GharKaMali cart.',
  robots: { index: false, follow: false },
  alternates: { canonical: 'https://gharkamali.com/cart' },
};

export default function CartLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
