import { createBrowserRouter } from 'react-router';
import { StoreLayout } from '@/components/layout/StoreLayout';
import { RouteError } from '@/components/common/RouteError';
import { Placeholder } from '@/pages/Placeholder';
import Cart from '@/pages/Cart';
import NotFound from '@/pages/NotFound';
import { RequireAuth } from '@/components/common/RequireAuth';

// Route-level code splitting: each page is its own chunk.
const page = (load) => async () => ({ Component: (await load()).default });

const p = (title, milestone, extra = {}) => ({
  element: <Placeholder title={title} milestone={milestone} {...extra} />,
});

// Every storefront route from spec §15. Placeholders are replaced milestone by milestone.
export const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, lazy: page(() => import('@/pages/Home')) },
      { path: 'shop', lazy: page(() => import('@/pages/Shop')) },
      { path: 'shop/:categorySlug', lazy: page(() => import('@/pages/Shop')) },
      { path: 'search', lazy: page(() => import('@/pages/Shop')) },
      { path: 'products/:slug', lazy: page(() => import('@/pages/Product')) },
      { path: 'cart', element: <Cart /> },
      {
        // Logged-in customers only; others go to Log in and come back (pages doc).
        element: <RequireAuth />,
        children: [
          { path: 'checkout', lazy: page(() => import('@/pages/Checkout')) },
          { path: 'order/:id/success', lazy: page(() => import('@/pages/Orders')) },
          { path: 'account', lazy: page(() => import('@/pages/account/Account')) },
          { path: 'account/orders', lazy: page(() => import('@/pages/Orders')) },
          { path: 'account/orders/:id', lazy: page(() => import('@/pages/Orders')) },
          { path: 'account/addresses', lazy: page(() => import('@/pages/account/Addresses')) },
        ],
      },
      { path: 'login', lazy: page(() => import('@/pages/auth/Login')) },
      { path: 'signup', lazy: page(() => import('@/pages/auth/Signup')) },
      { path: 'complete-signup', lazy: page(() => import('@/pages/auth/CompleteSignup')) },
      { path: 'forgot-password', lazy: page(() => import('@/pages/auth/ForgotPassword')) },
      { path: 'reset-password', lazy: page(() => import('@/pages/auth/ResetPassword')) },
      { path: 'about', ...p('Our story', 'M8') },
      { path: 'candle-care', ...p('Candle care guide', 'M8') },
      { path: 'faq', ...p('FAQ', 'M8') },
      { path: 'contact', ...p('Contact', 'M8') },
      { path: 'shipping-policy', ...p('Shipping policy', 'M8') },
      { path: 'refund-policy', ...p('Refund & cancellation policy', 'M8') },
      { path: 'privacy-policy', ...p('Privacy policy', 'M8') },
      { path: 'terms', ...p('Terms of service', 'M8') },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    // Admin is a separate lazy-loaded bundle (spec §13).
    path: 'admin/*',
    errorElement: <RouteError />,
    lazy: async () => ({ Component: (await import('@/admin/AdminApp')).default }),
  },
]);
