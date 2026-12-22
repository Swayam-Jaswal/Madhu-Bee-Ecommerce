import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { CloseIcon } from '@/components/brand/icons';

// Drawer built on the native <dialog>: showModal() traps focus, makes the page inert and closes
// on Escape. Clicking the dimmed backdrop also closes it.
const sides = {
  center:
    'm-auto w-[min(440px,calc(100vw-32px))] max-w-none max-h-[90dvh] rounded-card animate-in fade-in',
  left: 'mr-auto ml-0 h-dvh max-h-dvh w-[min(360px,88vw)] animate-in slide-in-from-left',
  right: 'ml-auto mr-0 h-dvh max-h-dvh w-[min(440px,100vw)] animate-in slide-in-from-right',
  bottom:
    'mt-auto mb-0 w-full max-w-full max-h-[88dvh] rounded-t-[20px] animate-in slide-in-from-bottom',
};

export function Sheet({
  open,
  onOpenChange,
  side = 'right',
  title,
  children,
  className,
  hideTitle = false,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = 'hidden';
    } else if (!open && dialog.open) {
      dialog.close();
    }
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={() => {
        document.documentElement.style.overflow = '';
        onOpenChange(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
      className={cn(
        'fixed inset-0 m-0 border-0 bg-ivory p-0 text-propolis shadow-float duration-200 backdrop:bg-propolis/45',
        sides[side],
        className,
      )}
    >
      {open && (
        <div className="flex h-full flex-col">
          <div
            className={cn(
              'flex items-center justify-between gap-4 px-5 pt-4 pb-2',
              hideTitle && 'justify-end',
              side === 'center' && 'px-7 pt-6 pb-1',
            )}
          >
            {!hideTitle && (
              <h2
                className={cn(
                  'font-display m-0 text-[22px] font-normal',
                  side === 'center' && 'text-[26px] leading-tight',
                )}
              >
                {title}
              </h2>
            )}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
              className="flex size-11 items-center justify-center rounded-full border-0 bg-transparent text-propolis hover:bg-wax"
            >
              <CloseIcon />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </div>
      )}
    </dialog>
  );
}
