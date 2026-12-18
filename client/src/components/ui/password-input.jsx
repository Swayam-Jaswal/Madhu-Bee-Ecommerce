import { useState } from 'react';
import { Input } from './input';

// Password field with a Show/Hide toggle (design: Login).
export function PasswordInput({ className, ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <Input type={shown ? 'text' : 'password'} className={`pr-16 ${className ?? ''}`} {...props} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        className="absolute top-1 right-1 h-11 rounded-input border-0 bg-transparent px-3 font-sans text-[13px] font-medium text-propolis hover:text-amber"
      >
        {shown ? 'Hide' : 'Show'}
      </button>
    </span>
  );
}
