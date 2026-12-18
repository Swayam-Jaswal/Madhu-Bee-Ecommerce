import { Link } from 'react-router';
import { UserIcon } from '@/components/brand/icons';

// Logged-out state; M2 adds the signed-in menu.
export function AccountControl({ variant }) {
  if (variant === 'phone') {
    return (
      <Link
        to="/login"
        aria-label="Log in"
        className="flex size-11 items-center justify-center text-propolis"
      >
        <UserIcon size={22} />
      </Link>
    );
  }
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
