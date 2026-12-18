import { createBrowserRouter } from 'react-router';
import { StoreLayout } from '@/components/layout/StoreLayout';
import { RouteError } from '@/components/common/RouteError';
import { Placeholder } from '@/pages/Placeholder';
import NotFound from '@/pages/NotFound';

const p = (title, milestone, extra = {}) => ({
  element: <Placeholder title={title} milestone={milestone} {...extra} />,
});

// Every storefront route from spec §15. Placeholders are replaced milestone by milestone.
export const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, ...p('Home', 'M8') },
      { path: 'shop', ...p('All candles', 'M3') },
      { path: 'shop/:categorySlug', ...p('Category', 'M3') },
      { path: 'search', ...p('Search results', 'M3') },
      { path: 'products/:slug', ...p('Product', 'M3') },
      { path: 'cart', ...p('Your cart', 'M4', { noindex: true }) },
      { path: 'checkout', ...p('Checkout', 'M5', { noindex: true }) },
      { path: 'order/:id/success', ...p('Order success', 'M5', { noindex: true }) },
      { path: 'account', ...p('Account', 'M2', { noindex: true }) },
      { path: 'account/orders', ...p('My orders', 'M5', { noindex: true }) },
      { path: 'account/orders/:id', ...p('Order details', 'M5', { noindex: true }) },
      { path: 'account/addresses', ...p('Addresses', 'M2', { noindex: true }) },
      { path: 'login', ...p('Log in', 'M2') },
      { path: 'signup', ...p('Sign up', 'M2') },
      { path: 'complete-signup', ...p('Choose a password', 'M2', { noindex: true }) },
      { path: 'forgot-password', ...p('Forgot password', 'M2') },
      { path: 'reset-password', ...p('Reset password', 'M2', { noindex: true }) },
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
