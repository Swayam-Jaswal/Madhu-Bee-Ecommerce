import './admin.css';
import { Products, Coupons, Categories, CouponEditor } from './Catalog';
import ProductEditor from './ProductEditor';
import { Navigate, Route, Routes, useMatch } from 'react-router';
import { ButtonLink } from '@/components/ui/button';
import { PageMeta } from '@/components/common/PageMeta';
import { RequireAuth } from '@/components/common/RequireAuth';
import { useLogoutAndLeave } from '@/components/account/AccountLayout';
import { useAuth } from '@/hooks/useAuth';
import { ErrorScreen } from '@/pages/NotFound';
import { AdminNav } from './components/AdminNav';
import { Orders, Order, Customers, Customer, Admins, Settings } from './Operations';
import Overview from './Overview';
import Pages from './Pages';
import { SupportInbox, SupportTicket } from './Support';
import { useGet } from '@/components/Store';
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
  const packing = useMatch('/admin/orders/:id/packing-slip');
  const queue = useGet('/admin/orders?', {
    enabled: isAdmin,
    refetchInterval: 60000,
    staleTime: 15000,
  });
  const inbox = useGet('/admin/support/counts', {
    enabled: isAdmin && !packing,
    refetchInterval: 60000,
    staleTime: 15000,
  });
  const catalog = user?.role === 'catalog';
  const catalogPage = useMatch('/admin/products/*');
  const categories = useMatch('/admin/categories');
  const root = useMatch('/admin');
  if (catalog && root) return <Navigate to="/admin/products" replace />;
  if (!isAdmin && !(catalog && (catalogPage || categories))) return <AccessDenied />;
  if (packing)
    return (
      <main className="admin" id="main">
        <Routes>
          <Route path="orders/:id/packing-slip" element={<Order print />} />
        </Routes>
      </main>
    );
  return (
    <div className="admin md:grid min-h-dvh grid-cols-[248px_minmax(0,1fr)] bg-ivory">
      <AdminNav
        unread={inbox.data?.unread}
        toShip={queue.data?.counts.paid}
        user={user}
        onLogout={logout}
      />
      <main id="main" className="box-border min-w-0 px-10 pt-8 pb-16">
        <Routes>
          <Route path="products" element={<Products />} />
          <Route path="products/:id" element={<ProductEditor />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="coupons/:id" element={<CouponEditor />} />
          <Route path="categories" element={<Categories />} />
          <Route index element={<Overview unread={inbox.data?.unread} />} />
          <Route path="support" element={<SupportInbox counts={inbox} />} />
          <Route path="support/:id" element={<SupportTicket />} />
          <Route path="orders" element={<Orders />} />
          <Route path="orders/:id" element={<Order />} />

          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id" element={<Customer />} />
          <Route path="admins" element={<Admins />} />
          <Route path="settings" element={<Settings />} />
          <Route path="pages" element={<Pages />} />
          <Route path="*" element={<ErrorScreen kind="not-found" />} />
        </Routes>
      </main>
    </div>
  );
}

// /admin/* — lazy-loaded bundle (spec §13). Catalog staff can only open product and category pages.
export default function AdminApp() {
  return (
    <RequireAuth>
      <AdminShell />
    </RequireAuth>
  );
}
