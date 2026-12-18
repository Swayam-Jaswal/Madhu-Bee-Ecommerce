import { cn } from '@/lib/utils';

export function Select({ className, invalid, size = 'default', children, ...props }) {
  return (
    <select
      aria-invalid={invalid || undefined}
      className={cn(
        'box-border w-full rounded-input border border-solid border-input-border bg-surface px-3.5 font-sans text-propolis',
        size === 'sm' ? 'h-11 text-sm' : 'h-[52px] text-[15px]',
        invalid && 'border-error shadow-[inset_0_0_0_1px_var(--color-error)]',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}
