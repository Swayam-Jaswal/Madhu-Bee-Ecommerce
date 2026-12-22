import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDownIcon, UserIcon } from '@/components/brand/icons';
import { Avatar } from '@/components/account/Avatar';
import { useLogoutAndLeave } from '@/components/account/AccountLayout';
import { useAuth } from '@/hooks/useAuth';
import { firstName } from '@/lib/utils';

const menuItem =
  'flex h-11 w-full items-center rounded-input px-3.5 text-left text-sm font-medium text-propolis no-underline hover:bg-wax hover:text-propolis border-0 bg-transparent font-sans';

// Header account area: "Log in" when logged out; first name (and Google photo) with a menu when
// logged in — My orders · Addresses · Account · Admin (admins only) · Log out (pages doc).
export function AccountControl({ variant }) {
  const { user, isAdmin, isLoading } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const menuId = useId();
  const logout = useLogoutAndLeave();

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (variant === 'phone') {
    return (
      <Link
        to={user ? '/account' : '/login'}
        aria-label={user ? 'Your account' : 'Log in'}
        className="flex size-11 items-center justify-center text-propolis"
      >
        {user ? <Avatar user={user} size={28} /> : <UserIcon size={22} />}
      </Link>
    );
  }

  if (isLoading) return <span className="h-11 w-24" aria-hidden="true" />;

  if (!user) {
    return (
      <Link
        to="/login"
        className="flex h-11 items-center gap-2 px-3.5 text-sm font-medium text-propolis no-underline"
      >
        <UserIcon />
        Log in
      </Link>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 items-center gap-2.5 rounded-full border-0 bg-transparent py-0 pr-3 pl-1.5 font-sans text-sm font-medium text-propolis hover:bg-wax"
      >
        <Avatar user={user} size={32} />
        {firstName(user.name)}
        <ChevronDownIcon
          className={open ? 'rotate-180 transition-transform' : 'transition-transform'}
        />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          onClick={(e) => e.target.closest('a,button') && setOpen(false)}
          className="absolute top-[calc(100%+8px)] right-0 z-30 flex w-56 flex-col gap-0.5 rounded-card bg-surface p-2 shadow-[inset_0_0_0_1px_#E4D9C6,0_8px_24px_rgba(43,32,22,0.16)]"
        >
          <Link role="menuitem" to="/account/orders" className={menuItem}>
            My orders
          </Link>
          <Link role="menuitem" to="/account/addresses" className={menuItem}>
            Addresses
          </Link>
          <Link role="menuitem" to="/account" className={menuItem}>
            Account
          </Link>
          {(isAdmin || user.role === 'catalog') && (
            <Link role="menuitem" to="/admin" className={menuItem}>
              Admin
            </Link>
          )}
          <div className="my-1 h-px bg-line" />
          <button role="menuitem" type="button" className={menuItem} onClick={logout}>
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
