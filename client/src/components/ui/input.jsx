import { cn } from '@/lib/utils';

// Text input from the designs (.in): 52 px storefront, 44 px admin (size="sm").
export function Input({ className, invalid, size = 'default', ...props }) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={cn(
        'box-border w-full rounded-input border border-solid border-input-border bg-surface px-3.5 font-sans text-propolis placeholder:text-muted',
        size === 'sm' ? 'h-11 text-sm' : 'h-[52px] text-[15px]',
        invalid && 'border-error shadow-[inset_0_0_0_1px_var(--color-error)]',
        className,
      )}
      {...props}
    />
  );
}
