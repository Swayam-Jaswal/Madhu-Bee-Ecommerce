import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Minus, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { formatMoney as money } from '@/lib/money';
import { useCart } from '@/lib/cart';
import NotFound, { ErrorScreen } from '@/pages/NotFound';
export function useGet(path, options = {}) {
  return useQuery({
    queryKey: ['store', path],
    queryFn: ({ signal }) => api.get(path, { signal }),
    staleTime: 60000,
    ...options,
  });
}
export function Load({ query: q }) {
  if (q.error?.status === 404) return <NotFound />;
  if (q.error && q.error.status >= 500)
    return <ErrorScreen kind="error" onRetry={() => q.refetch()} />;
  return q.error ? (
    <div role="alert" className="wrap py-14">
      {q.error.message}{' '}
      <button className="link" onClick={() => q.refetch()}>
        Try again
      </button>
    </div>
  ) : (
    <div role="status" className="wrap my-10 h-96 animate-pulse rounded-card bg-wax">
      <span className="sr-only">Loading…</span>
    </div>
  );
}
export function Stepper({ value, max, onChange }) {
  return (
    <div className="inline-flex h-[52px] items-center gap-1 rounded-full border border-input-border bg-surface text-sm font-medium">
      <button
        aria-label="Decrease quantity"
        className="grid size-11 place-items-center"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus size={16} />
      </button>
      {value}
      <button
        aria-label="Increase quantity"
        className="grid size-11 place-items-center"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus size={16} />
      </button>
    </div>
  );
}
export function Picture({ image, className = '', eager = false }) {
  return (
    <img
      className={'aspect-[4/5] w-full rounded-image bg-sand object-cover ' + className}
      src={image?.url || '/images/candles/candle-pillar-natural-lit.svg'}
      srcSet={
        image?.url?.startsWith('/api/media/')
          ? image.url.replace('.webp', '-480.webp') + ' 480w, ' + image.url + ' 1600w'
          : image?.url?.startsWith('/images/studio/')
            ? image.url.replace('.webp', '-480.webp') + ' 480w, ' + image.url + ' 1200w'
            : undefined
      }
      sizes={eager ? '(max-width: 767px) 100vw, 640px' : '(max-width: 767px) 48vw, 320px'}
      alt={image?.alt || ''}
      loading={eager ? 'eager' : 'lazy'}
    />
  );
}
export function Cards({ items, listing = false }) {
  return (
    <div className={listing ? 'products listing' : 'products'}>
      {items.map((p) => (
        <article key={p.id} className="group min-w-0">
          <Link className="block" to={'/products/' + p.slug}>
            <div className="relative mb-4">
              <Picture image={p.image} />
              {p.hoverImage && (
                <Picture
                  image={p.hoverImage}
                  className="absolute inset-0 opacity-0 transition-opacity duration-300 md:group-hover:opacity-100"
                />
              )}
              {(!p.inStock || p.isSample) && (
                <span className="absolute top-3 left-3 rounded-full px-3 py-1 text-[10px] md:text-xs font-semibold uppercase tracking-wider bg-propolis text-ivory">
                  {p.comingSoon ? 'Coming soon' : p.isSample ? 'Preview' : 'Sold out'}
                </span>
              )}
            </div>
            <div className="eyebrow text-[11px] tracking-[.12em] text-muted">{p.category.name}</div>
            <h3 className="my-1.5 font-display text-base leading-[1.2] md:text-xl">
              {p.name}
              {p.packSize > 1 && ' · Pack of ' + p.packSize}
            </h3>
            <div className="flex flex-wrap items-baseline gap-x-1.5 text-sm font-semibold md:text-[15px]">
              {!p.comingSoon && p.priceMin < p.priceMax ? 'From ' : ''}
              {!p.comingSoon && money(p.priceMin)}
              {!p.comingSoon && p.discountPercent > 0 && (
                <>
                  <s className="text-xs md:text-sm font-normal text-muted">{money(p.mrpAtMin)}</s>
                  <span className="text-xs md:text-sm text-amber">−{p.discountPercent}%</span>
                </>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {p.swatches.map((x) => (
                <span
                  className="size-4 rounded-full border border-propolis/25"
                  key={x.value}
                  title={x.value}
                  style={{ background: x.swatch }}
                />
              ))}
              <span className="text-xs text-muted">
                {p.swatches.map((x) => x.value).join(', ')}
              </span>
              {p.swatchCount > 6 && '+' + (p.swatchCount - 6)}
            </div>
          </Link>
          {p.quickAddVariantId && p.inStock && (
            <button
              className="pill outline-btn mt-1 min-h-11 w-full text-sm"
              onClick={() => useCart.getState().add(p.id, p.quickAddVariantId)}
            >
              Add to cart
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
export function Address({ a }) {
  return (
    <div className="text-[15px] leading-relaxed">
      <strong>{a.fullName}</strong>
      <br />
      {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
      <br />
      {a.city}, {a.state} {a.pincode}
      <br />
      {a.phone}
    </div>
  );
}
export function Totals({ pricing: p, code, compact = false }) {
  return (
    <div className={compact ? 'stack gap-1 text-sm' : 'stack gap-3 text-[15px]'}>
      <div className="between">
        Subtotal <span>{money(p.subtotal)}</span>
      </div>
      {!!p.discount && (
        <div className="between text-amber">
          <span className="wrap-anywhere">Discount · {code}</span>
          <span>−{money(p.discount)}</span>
        </div>
      )}
      <div className="between">
        Shipping <span>{p.shippingFee ? money(p.shippingFee) : 'Free'}</span>
      </div>
      <div className="between border-t border-line pt-4 text-xl font-semibold">
        Total <span>{money(p.total)}</span>
      </div>
      {!compact && <span className="text-sm text-muted">Prices include all taxes</span>}
    </div>
  );
}
