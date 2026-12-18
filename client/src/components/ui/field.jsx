import { cloneElement, isValidElement, useId } from 'react';
import { cn } from '@/lib/utils';

// Label + control + hint/error, as the designs' .fd label (13 px, weight 500, 8 px gap).
// The control gets id, aria-invalid and aria-describedby wired up.
export function Field({
  label,
  required,
  optional,
  hint,
  error,
  children,
  className,
  labelExtra,
  optionalInline = false,
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        invalid: Boolean(error),
        'aria-describedby': describedBy,
        'aria-required': required || undefined,
      })
    : children;

  return (
    <div className={cn('flex flex-col gap-2 text-[13px] font-medium', className)}>
      <span className="flex items-baseline justify-between gap-3">
        <label htmlFor={id}>
          {label}
          {required && ' *'}
          {optional && (
            <span className={cn('font-normal text-muted', !optionalInline && 'md:hidden')}>
              {' '}
              (optional)
            </span>
          )}
        </label>
        {labelExtra}
      </span>
      {optional && !optionalInline && (
        <span className="-mt-1 hidden font-normal text-muted md:block">Optional</span>
      )}
      {control}
      {error && (
        <span id={errorId} className="font-medium text-error">
          {error}
        </span>
      )}
      {hint && !error && (
        <span id={hintId} className="font-normal text-muted">
          {hint}
        </span>
      )}
    </div>
  );
}
