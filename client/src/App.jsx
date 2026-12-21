import { createBrowserRouter } from 'react-router';
import { StoreLayout } from '@/components/layout/StoreLayout';
import { RouteError } from '@/components/common/RouteError';

import Cart from '@/pages/Cart';
import NotFound from '@/pages/NotFound';
import { RequireAuth } from '@/components/common/RequireAuth';

// Route-level code splitting: each page is its own chunk.
const page = (load) => async () => ({ Component: (await load()).default });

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
      { path: 'about', lazy: page(() => import('@/pages/Content')) },
      { path: 'candle-care', lazy: page(() => import('@/pages/Content')) },
      { path: 'faq', lazy: page(() => import('@/pages/Content')) },
      { path: 'contact', lazy: page(() => import('@/pages/Content')) },
      { path: 'shipping-policy', lazy: page(() => import('@/pages/Content')) },
      { path: 'refund-policy', lazy: page(() => import('@/pages/Content')) },
      { path: 'privacy-policy', lazy: page(() => import('@/pages/Content')) },
      { path: 'terms', lazy: page(() => import('@/pages/Content')) },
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
