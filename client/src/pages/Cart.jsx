import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Truck } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { formatMoney as money } from '@/lib/money';
import { useSettings } from '@/hooks/useSettings';
import { Stepper, Totals, Load, Picture } from '@/components/Store';
import { Sheet } from '@/components/ui/sheet';
import { PageMeta } from '@/components/common/PageMeta';
export function useQuote() {
  const { items, couponCode, replace } = useCart();
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ['quote', items, couponCode, user?.id],
    queryFn: () => api.post('/cart/quote', { items, couponCode }),
    staleTime: 0,
    refetchOnMount: 'always',
  });
  useEffect(() => {
    if (!q.data || q.isFetching || items !== useCart.getState().items) return;
    const lines = q.data.lines;
    if (!lines.some((l) => l.issue)) return;
    for (const l of lines)
      if (l.issue)
        toast(
          l.issue === 'QTY_REDUCED'
            ? 'Only ' + l.qty + ' left — quantity updated'
            : l.issue === 'OUT_OF_STOCK'
              ? 'Sold out — removed'
              : 'No longer available — removed',
        );
    replace(
      lines
        .filter((l) => l.qty)
        .map(({ productId, variantId, qty }) => ({ productId, variantId, qty })),
    );
  }, [q.data, q.isFetching, items, replace]);
  return q;
}
export function Coupon({ q }) {
  const coupon = useCart((s) => s.coupon);
  const [value, set] = useState(q.coupon?.code ?? '');
  return q.coupon?.applied ? (
    <div className="between rounded-input bg-surface p-4 text-sm ring-1 ring-honey-deep">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <b>{q.coupon.code}</b>
        <p>{q.coupon.description}</p>
      </div>
      <button
        className="link"
        onClick={() => {
          coupon(null);
          set('');
          toast('Coupon removed');
        }}
      >
        Remove
      </button>
    </div>
  ) : (
    <div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          coupon(value.trim().toUpperCase() || null);
        }}
      >
        <input
          aria-label="Coupon code"
          className={
            'box flex-1 uppercase placeholder:normal-case ' +
            (q.coupon?.error ? 'border-error' : '')
          }
          aria-invalid={!!q.coupon?.error}
          placeholder="Coupon code"
          maxLength={20}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <button className="pill outline-btn px-5">Apply</button>
      </form>
      {q.coupon?.error && (
        <div role="alert" className="mt-2 text-sm text-error">
          {q.coupon.error.message}{' '}
          <button
            className="underline"
            onClick={() => {
              coupon(null);
              set('');
            }}
          >
            Remove
          </button>
        </div>
      )}
    </div>
  );
}
export function CartLine({ line: l, mini, review }) {
  const { change, show } = useCart();
  const to = '/products/' + l.slug + '?variant=' + l.variantId;
  if (!l.qty) return null;
  return (
    <article className="flex gap-3 md:gap-4 border-b border-line py-4 md:py-5">
      <Link
        className={'shrink-0 ' + (mini || review ? 'w-[72px]' : 'w-24 md:w-36')}
        onClick={() => show(false)}
        to={to}
      >
        <Picture image={{ url: l.image, alt: l.name }} />
      </Link>
      <div className="stack flex-1 gap-1.5 text-[13px] md:text-sm">
        <div className="flex items-start justify-between gap-2">
          <Link
            className={
              'font-display leading-tight ' +
              (mini || review ? 'text-base md:text-lg' : 'text-[17px] md:text-[22px]')
            }
            onClick={() => show(false)}
            to={to}
          >
            {l.name}
          </Link>
          <strong>{money(l.lineTotal)}</strong>
        </div>
        <span className="text-muted">
          {l.isSample && 'Preview only '}
          {l.variantLabel}
          {review && ' × ' + l.qty}
        </span>
        {!review && (
          <div>
            {money(l.unitPrice)}{' '}
            {l.unitPrice < l.unitMrp && <s className="text-muted">{money(l.unitMrp)}</s>}
          </div>
        )}
        {l.lineDiscount > 0 && (
          <span className="text-amber max-md:text-xs">
            {money(l.lineSubtotal)} − {money(l.lineDiscount)} coupon
          </span>
        )}
        {!review && (
          <div className="between mt-auto [&_div]:h-11">
            <Stepper value={l.qty} max={l.maxQty} onChange={(n) => change(l.variantId, n)} />
            <button
              className="underline underline-offset-4"
              onClick={() => {
                change(l.variantId, 0);
                toast('Removed from cart');
              }}
            >
              Remove
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
export function Empty() {
  return (
    <div className="stack items-center rounded-card bg-wax py-14 px-5 md:py-20 text-center">
      <h2 className="small-title">Your cart is empty</h2>
      <Link
        className="pill max-md:w-full"
        to="/shop"
        onClick={() => useCart.getState().show(false)}
      >
        Shop candles
      </Link>
    </div>
  );
}
function Basket({ mini = false }) {
  const query = useQuote(),
    q = query.data;
  const { data: s } = useSettings();
  const close = () => useCart.getState().show(false);
  if (!q) return <Load query={query} />;
  if (!q.lines.length) return <Empty />;
  const bar = (
    <div className="stack gap-3 text-sm">
      <span className="flex gap-2">
        <Truck size={20} />
        {q.freeShippingRemaining
          ? 'Add ' + money(q.freeShippingRemaining) + ' more for free shipping'
          : 'You’ve unlocked free shipping'}
      </span>
      <progress
        className="h-2 w-full overflow-hidden rounded-full accent-honey [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-honey"
        aria-label="Free shipping"
        value={
          q.freeShippingRemaining
            ? Math.max(0, 1 - q.freeShippingRemaining / (s?.shipping.freeAbove || 99900))
            : 1
        }
      />
    </div>
  );
  return (
    <div className={mini ? 'stack min-h-full p-5 md:p-6' : 'split'}>
      <div>
        {mini && bar}
        {q.lines.map((l) => (
          <CartLine key={l.variantId} line={l} mini={mini} />
        ))}
      </div>
      <div
        className={
          'stack ' +
          (mini
            ? 'mt-auto grid grid-cols-2 gap-3 [&>div]:col-span-full [&>p]:col-span-full [&>.pill]:px-2'
            : 'rounded-card bg-wax p-5 md:p-8')
        }
      >
        {!mini && (
          <>
            <h2 className="small-title hidden md:block">Order summary</h2>
            <h3 className="text-sm font-medium">Coupon code</h3>
            <Coupon q={q} />
          </>
        )}
        {mini ? (
          <div>
            <div className="between border-t border-line py-3 text-lg font-semibold">
              Subtotal<span>{money(q.subtotal)}</span>
            </div>
            <p className="text-sm text-muted">
              Prices include all taxes. Shipping and coupons at checkout.
            </p>
          </div>
        ) : (
          <>
            <Totals pricing={q} code={q.coupon?.code} />
            {bar}
          </>
        )}
        {q.lines.some((line) => line.isSample) ? (
          <p role="status" className="bg-surface p-4 rounded-input">
            Preview candles can’t be purchased yet. Remove them to check out other items.
          </p>
        ) : !q.storeOpen ? (
          <p role="alert" className="bg-surface p-4 rounded-input">
            {s?.closedMessage || 'Orders are paused right now.'}
          </p>
        ) : q.canCheckout ? (
          <Link className="pill" to="/checkout" onClick={close}>
            Checkout <span aria-hidden="true">→</span>
          </Link>
        ) : (
          <button disabled className="pill">
            Checkout
          </button>
        )}
        {mini ? (
          <Link className="pill outline-btn col-start-1 row-start-2" to="/cart" onClick={close}>
            View cart
          </Link>
        ) : (
          <Link className="self-center text-sm font-medium" to="/shop">
            ← Continue shopping
          </Link>
        )}
      </div>
    </div>
  );
}
export function MiniCart() {
  const { open, show, coupon, items } = useCart();
  const [params] = useSearchParams();
  const code = params.get('coupon');
  useEffect(() => {
    if (code && /^[a-z0-9]{4,20}$/i.test(code)) coupon(code.toUpperCase());
  }, [code, coupon]);
  return (
    <Sheet
      open={open}
      onOpenChange={show}
      className="max-md:h-[88dvh]"
      side={window.matchMedia('(max-width:767px)').matches ? 'bottom' : 'right'}
      title={'Your cart (' + items.reduce((n, l) => n + l.qty, 0) + ')'}
    >
      <Basket mini />
    </Sheet>
  );
}
export default function Cart() {
  const n = useCart((s) => s.items.reduce((sum, i) => sum + i.qty, 0));
  return (
    <section className="wrap stack gap-5 pt-6 pb-12 md:gap-8 md:pb-24 md:pt-12">
      <PageMeta title="Your cart" noindex />
      <div className="flex items-baseline gap-4">
        <h1 className="title">Your cart</h1>
        {n > 0 && (
          <span className="text-muted">
            {n} {n === 1 ? 'item' : 'items'}
          </span>
        )}
      </div>
      <Basket />
    </section>
  );
}
