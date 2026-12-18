import { cva } from 'class-variance-authority';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';

// Pill buttons from the designs (.btn / .btn2 / .btnh / .gbtn in base-styles.css).
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2.5 rounded-full border-0 font-medium no-underline box-border whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-55',
  {
    variants: {
      variant: {
        primary: 'bg-propolis text-ivory hover:bg-propolis-hover hover:text-ivory',
        outline:
          'bg-transparent text-propolis shadow-ring-outline hover:bg-wax hover:text-propolis',
        honey: 'bg-honey text-propolis hover:bg-honey-deep hover:text-propolis',
        google:
          'w-full gap-3 border border-solid border-input-border bg-white text-propolis hover:bg-wax hover:text-propolis',
        danger: 'bg-error text-white hover:bg-[#8a2c18] hover:text-white',
        ghost: 'bg-transparent text-propolis hover:bg-wax hover:text-propolis',
      },
      size: {
        default: 'h-[52px] px-[26px] text-[15px]',
        sm: 'h-10 px-4 text-sm',
        icon: 'size-11 p-0',
      },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);

export function Button({ className, variant, size, block, type = 'button', ...props }) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size, block }), className)}
      {...props}
    />
  );
}

export function ButtonLink({ className, variant, size, block, to, ...props }) {
  return (
    <Link to={to} className={cn(buttonVariants({ variant, size, block }), className)} {...props} />
  );
}
