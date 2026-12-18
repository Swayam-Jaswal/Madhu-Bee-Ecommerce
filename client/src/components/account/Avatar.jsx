import { useState } from 'react';
import { cn } from '@/lib/utils';

// Google photo when there is one, otherwise the first initial on Honey (design: Header, Account).
export function Avatar({ user, size = 32, className, tone = 'honey' }) {
  const [broken, setBroken] = useState(false);
  const initial = (user?.name ?? '?').trim().charAt(0).toUpperCase();
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (user?.avatarUrl && !broken) {
    return (
      <img
        src={user.avatarUrl}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={cn('flex-none rounded-full object-cover', className)}
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex flex-none items-center justify-center rounded-full font-semibold',
        tone === 'dark' ? 'bg-propolis text-on-dark' : 'bg-honey text-propolis',
        className,
      )}
      style={style}
    >
      {initial}
    </span>
  );
}
