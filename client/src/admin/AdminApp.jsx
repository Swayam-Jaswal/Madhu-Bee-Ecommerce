import './admin.css';
import { Products, Coupons, Categories, CouponEditor } from './Catalog';
import ProductEditor from './ProductEditor';
import { Route, Routes } from 'react-router';
import { ButtonLink } from '@/components/ui/button';
import { PageMeta } from '@/components/common/PageMeta';
import { RequireAuth } from '@/components/common/RequireAuth';
import { useLogoutAndLeave } from '@/components/account/AccountLayout';
import { useAuth } from '@/hooks/useAuth';
import { ErrorScreen } from '@/pages/NotFound';
import { AdminNav } from './components/AdminNav';
import { AdminPage, ComingSoon } from './components/AdminPage';

const SCREENS = [
  { path: '', title: 'Overview', subtitle: 'How the store is doing', milestone: 'M7' },
  { path: 'orders/*', title: 'Orders', subtitle: 'Pack, ship and refund orders', milestone: 'M6' },

  {
    path: 'customers/*',
    title: 'Customers',
    subtitle: 'People who have signed up',
    milestone: 'M6',
  },
  {
    path: 'admins',
    title: 'Admins',
    subtitle: 'People who can open this admin area',
    milestone: 'M6',
  },
  {
    path: 'settings',
    title: 'Settings',
    subtitle: 'Store details, shipping, GST and more',
    milestone: 'M6',
  },
];

function AccessDenied() {
  return (
    <main className="flex min-h-dvh flex-col items-start justify-center gap-6 px-6 py-16 md:px-16">
      <PageMeta title="No access" noindex />
      <span className="font-display text-[72px] leading-none font-light text-amber-mid">403</span>
      <h1 className="font-display m-0 text-[34px] leading-[1.08] font-light md:text-[44px]">
        You don’t have access to this page.
      </h1>
      <ButtonLink to="/">Go to store</ButtonLink>
    </main>
  );
}

function AdminShell() {
  const { user, isAdmin } = useAuth();
  const logout = useLogoutAndLeave();
  if (!isAdmin) return <AccessDenied />;
  return (
    <div className="admin md:grid min-h-dvh grid-cols-[248px_minmax(0,1fr)] bg-ivory">
      <AdminNav user={user} onLogout={logout} />
      <main id="main" className="box-border min-w-0 px-10 pt-8 pb-16">
        <Routes>
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductEditor />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="coupons/:id" element={<CouponEditor />} />
          <Route path="categories" element={<Categories />} />
          {SCREENS.map((s) => (
            <Route
              key={s.path}
              path={s.path}
              element={
                <AdminPage title={s.title} subtitle={s.subtitle}>
                  <ComingSoon milestone={s.milestone} />
                </AdminPage>
              }
            />
          ))}
          <Route path="*" element={<ErrorScreen kind="not-found" />} />
        </Routes>
      </main>
    </div>
  );
}

// /admin/* — lazy-loaded bundle (spec §13). Admin only; others see "You don't have access".
export default function AdminApp() {
  return (
    <RequireAuth>
      <AdminShell />
    </RequireAuth>
  );
}
