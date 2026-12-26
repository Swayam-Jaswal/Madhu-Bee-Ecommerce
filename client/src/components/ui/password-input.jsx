import { useState } from 'react';
import { Input } from './input';

// Password field with a Show/Hide toggle (design: Login).
export function PasswordInput({ className, toggleLabel = 'password', ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <Input type={shown ? 'text' : 'password'} className={`pr-16 ${className ?? ''}`} {...props} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={(shown ? 'Hide ' : 'Show ') + toggleLabel}
        aria-controls={props.id}
        aria-pressed={shown}
        className="absolute top-1/2 right-1 h-11 -translate-y-1/2 rounded-input border-0 bg-transparent px-3 font-sans text-[13px] font-medium text-propolis hover:text-amber"
      >
        {shown ? 'Hide' : 'Show'}
      </button>
    </span>
  );
}
