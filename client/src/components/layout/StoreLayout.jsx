import { MiniCart } from '@/pages/Cart';
import { Outlet, ScrollRestoration } from 'react-router';
import { Header } from './Header';
import { Footer } from './Footer';
import { WhatsAppButton } from './WhatsAppButton';

export function StoreLayout({ children }) {
  return (
    <>
      <Header />
      <main id="main" className="flex w-full flex-1 flex-col" tabIndex={-1}>
        {children ?? <Outlet />}
      </main>
      <MiniCart />
      <Footer />
      <WhatsAppButton />
      <ScrollRestoration />
    </>
  );
}
