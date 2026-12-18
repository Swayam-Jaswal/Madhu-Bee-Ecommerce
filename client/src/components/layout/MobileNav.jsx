import { NavLink } from 'react-router';
import { Sheet } from '@/components/ui/sheet';
import { Logo } from '@/components/brand/Logo';
import { cn } from '@/lib/utils';

const HELP = [
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact', to: '/contact' },
];

// Phone menu drawer (the designs show only the menu button; styled with the .nv nav items).
export function MobileNav({ open, onOpenChange, items }) {
  const close = () => onOpenChange(false);
  const itemClass = ({ isActive }) =>
    cn(
      'flex h-12 items-center gap-3 rounded-input px-4 text-[15px] text-propolis no-underline',
      isActive ? 'bg-wax font-medium' : 'hover:bg-wax',
    );

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="left" title="Menu" hideTitle>
      <div className="flex flex-col gap-6 px-3 pb-8">
        <div className="px-4">
          <Logo size={24} />
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {items.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={itemClass} onClick={close}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-1 border-t border-line pt-4">
          <span className="label-caps px-4 pb-2">Help</span>
          {HELP.map((n) => (
            <NavLink key={n.to} to={n.to} className={itemClass} onClick={close}>
              {n.label}
            </NavLink>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
