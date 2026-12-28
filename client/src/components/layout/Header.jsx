import { useCart } from '@/lib/cart';
import { useState } from 'react';
import { Link, NavLink } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { BagIcon, MenuIcon, SearchIcon } from '@/components/brand/icons';
import { useNavItems } from '@/hooks/useNavItems';
import { cn } from '@/lib/utils';
import { AnnouncementBar } from './AnnouncementBar';
import { SearchBox } from './SearchBox';
import { MobileNav } from './MobileNav';
import { AccountControl } from './AccountControl';

function CartLink({ count, phone = false }) {
  return (
    <Link
      to="/cart"
      onClick={(e) => {
        e.preventDefault();
        useCart.getState().show(true);
      }}
      aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}
      className="relative flex size-11 items-center justify-center text-propolis"
    >
      <BagIcon />
      {count > 0 && (
        <span
          className={cn(
            'absolute box-border flex items-center justify-center rounded-full bg-honey text-[11px] font-semibold text-propolis',
            phone
              ? 'top-[3px] right-px h-[18px] min-w-[18px] px-1'
              : 'top-0.5 right-0 h-5 min-w-5 px-[5px]',
          )}
        >
          {count}
        </span>
      )}
    </Link>
  );
}

// Storefront header (design/source-dc/Header.dc.html and HeaderM.dc.html).
export function Header() {
  const nav = useNavItems();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const cartCount = useCart((s) => s.items.reduce((sum, i) => sum + i.qty, 0));

  return (
    <header className="w-full bg-ivory text-propolis">
      <a
        href="#main"
        className="sr-only-focusable absolute top-2 left-2 z-50 rounded-full bg-propolis px-4 py-2 text-sm text-ivory"
      >
        Skip to content
      </a>
      <AnnouncementBar />

      {/* Phone header */}
      <div className="border-b border-line md:hidden">
        <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center px-2">
          <div className="flex items-center">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
              className="flex size-11 items-center justify-center border-0 bg-transparent text-propolis"
            >
              <MenuIcon />
            </button>
            <button
              type="button"
              aria-label="Search"
              aria-expanded={searchOpen}
              aria-controls="phone-search"
              onClick={() => setSearchOpen((v) => !v)}
              className="flex size-11 items-center justify-center border-0 bg-transparent text-propolis"
            >
              <SearchIcon size={22} strokeWidth="1.6" />
            </button>
          </div>
          <Link to="/" aria-label="MadhuBee home" className="flex no-underline">
            <Logo size={22} tagline={false} className="max-[352px]:[&>svg]:hidden!" />
          </Link>
          <div className="flex items-center justify-end">
            <AccountControl variant="phone" />
            <CartLink count={cartCount} phone />
          </div>
        </div>
        {searchOpen && (
          <div id="phone-search" className="px-5 pb-4">
            <SearchBox id="phone-search-input" autoFocus onSearched={() => setSearchOpen(false)} />
          </div>
        )}
      </div>

      {/* Desktop header */}
      <div className="hidden md:block">
        <div className="mx-auto box-border grid h-[100px] max-w-[1280px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 px-10">
          <SearchBox className="max-w-[300px]" />
          <Link to="/" aria-label="MadhuBee home" className="flex no-underline">
            <Logo size={30} />
          </Link>
          <div className="flex items-center justify-end gap-1.5">
            <AccountControl variant="desktop" />
            <CartLink count={cartCount} />
          </div>
        </div>
        <nav aria-label="Main" className="border-y border-line">
          <div className="mx-auto box-border flex max-w-[1280px] flex-wrap justify-center gap-x-9 gap-y-1 px-10">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cn(
                    'flex h-[52px] items-center text-sm font-medium text-propolis no-underline',
                    isActive && 'shadow-[inset_0_-2px_0_var(--color-honey)]',
                  )
                }
              >
                {n.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>

      <MobileNav open={menuOpen} onOpenChange={setMenuOpen} items={nav} />
    </header>
  );
}
