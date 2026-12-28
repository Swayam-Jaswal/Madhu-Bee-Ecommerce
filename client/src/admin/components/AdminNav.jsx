import { useState } from 'react';
import { NavLink, Link } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { Avatar } from '@/components/account/Avatar';
import { firstName, cn } from '@/lib/utils';

const ICONS = {
  support: 'M4 5h16v12H9l-5 4V5zM8 9h8M8 13h5',
  pages: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6M9 17h5',
  overview: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  products: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
  categories: 'M3 6h6l2 2h10v11H3z',
  coupons: 'M3 12V4h8l10 10-8 8zM7.5 7.5h.01',
  customers:
    'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2.4.5 4 2.3 4 5.5',
  admins: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  settings:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
};

export const ADMIN_NAV = [
  { key: 'overview', label: 'Overview', to: '/admin', end: true },
  { key: 'orders', label: 'Orders', to: '/admin/orders' },
  { key: 'support', label: 'Support', to: '/admin/support' },
  { key: 'products', label: 'Products', to: '/admin/products' },
  { key: 'categories', label: 'Categories', to: '/admin/categories' },
  { key: 'coupons', label: 'Coupons', to: '/admin/coupons' },
  { key: 'customers', label: 'Customers', to: '/admin/customers' },
  { key: 'pages', label: 'Website pages', to: '/admin/pages' },
  { key: 'admins', label: 'Admins', to: '/admin/admins' },
  { key: 'settings', label: 'Settings', to: '/admin/settings' },
];

const Icon = ({ d }) => (
  <svg
    viewBox="0 0 24 24"
    width="19"
    height="19"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

// The desktop sidebar becomes a disclosure on small screens.
export function AdminNav({ user, onLogout, toShip = 0, unread = 0 }) {
  const badges = { orders: toShip, support: unread };
  const [open, setOpen] = useState(false);
  return (
    <aside className="sticky top-0 z-20 box-border flex self-start md:h-dvh md:overflow-y-auto flex-col gap-7 border-r border-line bg-wax px-4 pt-7 pb-5 text-propolis">
      <div className="flex items-center justify-between md:flex-col md:items-start gap-2.5 px-2">
        <Link
          to="/admin"
          onClick={() => setOpen(false)}
          aria-label="Admin overview"
          className="flex w-fit no-underline"
        >
          <Logo size={22} tagline={false} />
        </Link>
        <span className="hidden md:block self-start rounded-full bg-ivory px-[9px] py-[5px] text-[11px] font-semibold tracking-[0.14em] text-amber uppercase">
          Admin
        </span>
        <button
          className="md:hidden flex min-h-11 items-center gap-2 rounded-full bg-ivory px-4 text-sm font-medium"
          type="button"
          aria-expanded={open}
          aria-controls="admin-nav"
          onClick={() => setOpen(!open)}
        >
          <Icon d={open ? 'M6 6l12 12M6 18L18 6' : 'M3 6h18M3 12h18M3 18h18'} />
          {open ? 'Close' : 'Admin menu'}
        </button>
      </div>
      <nav
        id="admin-nav"
        aria-label="Admin"
        className={cn(
          'max-md:max-h-[calc(100dvh-76px)] max-md:overflow-y-auto md:flex md:flex-col gap-0.5',
          open ? 'grid grid-cols-2' : 'hidden',
        )}
      >
        {ADMIN_NAV.filter(
          (it) => user.role !== 'catalog' || ['products', 'categories'].includes(it.key),
        ).map((it) => (
          <NavLink
            key={it.key}
            to={it.to}
            onClick={() => setOpen(false)}
            end={it.end}
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center gap-3 rounded-input px-3 text-sm text-propolis no-underline',
                isActive ? 'bg-ivory font-semibold' : 'font-medium hover:bg-ivory/60',
              )
            }
          >
            <Icon d={ICONS[it.key]} />
            <span className="flex-1">{it.label}</span>
            {badges[it.key] > 0 && (
              <span className="box-border flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-honey px-[7px] text-xs font-semibold">
                {badges[it.key]}
              </span>
            )}
          </NavLink>
        ))}
        <Link to="/" className="md:hidden px-3 h-11 flex items-center whitespace-nowrap text-sm">
          View store
        </Link>
        <button onClick={onLogout} className="md:hidden px-3 whitespace-nowrap text-sm">
          Log out
        </button>
      </nav>
      <div className="mt-auto flex flex-col gap-3 border-t border-line pt-4">
        <Link
          to="/"
          className="flex h-11 items-center gap-3 rounded-input px-3 text-sm text-propolis no-underline hover:bg-ivory/60"
        >
          <Icon d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
          View store
        </Link>
        <div className="flex items-center gap-2.5 px-2">
          <Avatar user={user} size={34} tone="dark" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-semibold">{firstName(user.name)}</span>
            <span className="text-xs text-muted">
              {user.role === 'catalog' ? 'Catalog editor' : 'Admin'}
            </span>
          </div>
          <button
            type="button"
            aria-label="Log out"
            onClick={onLogout}
            className="flex size-11 items-center justify-center rounded-input border-0 bg-transparent text-propolis hover:bg-ivory/60"
          >
            <Icon d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9" />
          </button>
        </div>
      </div>
    </aside>
  );
}
