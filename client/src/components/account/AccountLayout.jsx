import { NavLink, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { LogoutIcon, OrdersIcon, PinIcon, ProfileIcon } from './icons';

const ITEMS = [
  { to: '/account', label: 'Profile', Icon: ProfileIcon, end: true },
  { to: '/account/orders', label: 'My orders', Icon: OrdersIcon },
  { to: '/account/addresses', label: 'Addresses', Icon: PinIcon },
];

export function useLogoutAndLeave() {
  const logout = useLogout();
  const navigate = useNavigate();
  return () =>
    logout.mutate(undefined, {
      onSettled: () => {
        toast('Logged out');
        navigate('/', { replace: true });
      },
    });
}

// Frame shared by the account pages (design: Account, Addresses, Orders). Phone: pill tabs;
// desktop: side nav. Children render once.
export function AccountLayout({ title, greeting, contentClassName = '', children }) {
  const onLogout = useLogoutAndLeave();
  const { user } = useAuth();

  return (
    <div className="mx-auto box-border flex w-full max-w-[1280px] flex-col gap-5 px-5 pt-6 pb-12 md:gap-9 md:px-10 md:pt-12 md:pb-[104px]">
      <div className="flex flex-col gap-1.5 md:gap-2.5">
        {greeting && <span className="text-sm text-muted md:text-[15px]">{greeting}</span>}
        <h1 className="font-display m-0 text-[38px] font-light md:text-[52px] md:leading-[1.05]">
          {title}
        </h1>
        {['catalog', 'admin'].includes(user?.role) && (
          <NavLink
            to="/admin"
            className="link self-start inline-flex min-h-11 items-center md:hidden"
          >
            {user.role === 'catalog' ? 'Manage products' : 'Open admin'}
          </NavLink>
        )}
      </div>
      <div className="flex flex-col gap-5 md:flex-row md:flex-wrap md:items-start md:gap-x-14 md:gap-y-8">
        <nav
          aria-label="Account"
          className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:hidden"
        >
          {ITEMS.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'inline-flex h-10 flex-none items-center rounded-full px-4 text-sm font-medium no-underline',
                  isActive
                    ? 'bg-propolis text-ivory hover:text-ivory'
                    : 'text-propolis shadow-[inset_0_0_0_1px_#9C8B70]',
                )
              }
            >
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={onLogout}
            className="h-10 flex-none border-0 bg-transparent px-3 font-sans text-sm font-medium text-muted"
          >
            Log out
          </button>
        </nav>
        <nav
          aria-label="Account"
          className="hidden max-w-[260px] flex-[1_1_220px] flex-col gap-1 md:flex"
        >
          {ITEMS.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex h-12 items-center gap-3 rounded-input px-4 text-[15px] text-propolis no-underline',
                  isActive ? 'bg-wax font-semibold' : 'hover:bg-wax',
                )
              }
            >
              <Icon />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={onLogout}
            className="flex h-12 items-center gap-3 rounded-input border-0 bg-transparent px-4 text-left font-sans text-[15px] text-propolis hover:bg-wax"
          >
            <LogoutIcon />
            Log out
          </button>
        </nav>
        <div
          className={cn(
            'flex min-w-0 flex-col gap-5 md:flex-[999_1_560px] md:gap-6',
            contentClassName,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
