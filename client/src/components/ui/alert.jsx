import { cn } from '@/lib/utils';

// Message box from the auth designs: error (#F7E1DA / #7A2716) or notice (#F6E6C2 / Propolis).
export function Alert({ tone = 'error', children, className }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex flex-col gap-1.5 rounded-input px-4 py-3.5 text-sm leading-normal font-medium',
        tone === 'error' ? 'bg-[#F7E1DA] text-[#7A2716]' : 'bg-status-confirmed-bg text-propolis',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function TextButton({ className, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'h-8 self-start border-0 bg-transparent p-0 font-sans text-sm font-semibold text-amber underline underline-offset-[3px] hover:text-propolis disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
}
