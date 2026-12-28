import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Truck, Check, ZoomIn, X } from 'lucide-react';
import { Cards, Load, useGet, Picture, Stepper } from '@/components/Store';
import { useSettings } from '@/hooks/useSettings';
import { useCart } from '@/lib/cart';
import { formatMoney as money } from '@/lib/money';
import { PageMeta } from '@/components/common/PageMeta';
function Options({ p, v, choose }) {
  return p.options.map((o, i) => {
    const color = /^colou?r$/i.test(o.name);
    return (
      <fieldset key={o.name}>
        <legend className="mb-3 text-[15px] font-semibold">
          {color ? 'Colour' : o.name}
          {': '}
          <span className="ml-2 font-normal text-muted">{v.optionValues[i]}</span>
        </legend>
        <div className="flex flex-wrap gap-3">
          {o.values.map(({ value, swatch }) => {
            const selected = v.optionValues[i] === value;
            const next = p.variants.find(
              (x) =>
                x.inStock &&
                x.optionValues.every((s, j) => s === (j === i ? value : v.optionValues[j])),
            );
            return (
              <button
                key={value}
                aria-label={value}
                title={value}
                aria-pressed={selected}
                disabled={!next}
                onClick={() => choose(next.id)}
                className={
                  'min-h-12 rounded-full text-sm font-medium disabled:line-through ' +
                  (color
                    ? 'size-12 border border-propolis/25 ' +
                      (selected ? 'ring-2 ring-propolis ring-offset-4 ring-offset-ivory' : '')
                    : selected
                      ? 'bg-propolis px-6 text-ivory'
                      : 'border border-input-border px-6 hover:bg-wax')
                }
                style={{ backgroundColor: swatch || undefined }}
              >
                {color ? (!next ? '╱' : '') : value}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  });
}
function Crumbs({ p, className }) {
  return (
    <div className={'text-xs text-muted ' + className}>
      <Link className="underline md:no-underline" to="/">
        Home
      </Link>{' '}
      /{' '}
      <Link className="underline md:no-underline" to={'/shop/' + p.category.slug}>
        {p.category.name}
      </Link>{' '}
      / {p.name}
    </div>
  );
}
function Buy({ p, v, choose, s }) {
  const [qty, set] = useState(1),
    [index, select] = useState(0);
  const swipe = useRef(null);
  const modal = useRef(null),
    navigate = useNavigate();
  const match = (i) => Number(v.optionValues.includes(i.optionValue));
  const images = [...p.images].sort((a, b) => match(b) - match(a));
  const img = images[index];
  const add = (buy) => {
    if (useCart.getState().add(p.id, v.id, qty, !buy) && buy) navigate('/checkout');
  };
  const details = [
    ['Wax', p.specs.waxType],
    ['Wick', p.specs.wick],
    ['Scent', p.specs.scent],
    [
      'Burn time',
      v.burnTimeHours || p.specs.burnTimeHours
        ? (v.burnTimeHours || p.specs.burnTimeHours) + ' hours'
        : null,
    ],
    ['Dimensions', v.dimensions || p.specs.dimensions],
    ['Net weight', !p.comingSoon && v.weightGrams ? v.weightGrams + ' g' : null],
    ['Country of origin', p.countryOfOrigin],
  ];
  return (
    <div className="grid items-start gap-5 md:grid-cols-[1.32fr_1fr] md:gap-10 lg:gap-[72px]">
      <div className="relative -mx-5 flex min-w-0 flex-col-reverse gap-4 md:mx-0 lg:flex-row">
        <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center overflow-auto md:static md:justify-start md:gap-3 lg:w-[88px] lg:flex-col">
          {images.map((x, i) => (
            <button
              aria-label={x.alt}
              aria-pressed={i === index}
              className={
                'grid h-11 w-8 shrink-0 place-items-center rounded-image md:h-auto md:w-16 lg:w-full ' +
                (i === index ? 'md:border-2 md:border-propolis' : '')
              }
              key={x.url}
              onClick={() => select(i)}
            >
              <Picture image={x} className="hidden md:block" />
              <span
                className={
                  'h-1.5 rounded-full md:hidden ' +
                  (index === i ? 'w-5 bg-propolis' : 'w-1.5 bg-propolis/30')
                }
              />
            </button>
          ))}
        </div>
        <button
          className="relative flex-1 touch-pan-y"
          aria-label="Open photo full size"
          onTouchStart={(e) => {
            const t = e.touches[0];
            swipe.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchEnd={(e) => {
            if (!swipe.current || images.length < 2) return;
            const t = e.changedTouches[0],
              dx = t.clientX - swipe.current.x,
              dy = t.clientY - swipe.current.y;
            swipe.current = null;
            if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
              select((i) => (i + (dx > 0 ? -1 : 1) + images.length) % images.length);
            }
          }}
          onClick={() => modal.current.showModal()}
        >
          <Picture image={img} eager className="max-md:rounded-none md:rounded-panel" />
          <span className="absolute bottom-4 left-4 hidden md:block rounded-full bg-ivory px-3 py-1 text-xs">
            {index + 1} / {images.length}
          </span>
          <span className="absolute right-4 top-4 md:top-auto md:bottom-4 rounded-full bg-ivory p-3">
            <ZoomIn size={20} />
          </span>
        </button>
        <dialog className="m-auto bg-ivory backdrop:bg-black/60" ref={modal}>
          <button
            className="absolute top-4 right-4 rounded-full bg-ivory p-3"
            aria-label="Close"
            onClick={() => modal.current.close()}
          >
            <X />
          </button>
          <img
            className="max-h-[90dvh] w-[min(90vw,800px)] bg-sand object-contain"
            src={img?.url}
            alt={img?.alt}
          />
        </dialog>
      </div>
      <div className="stack gap-4 md:gap-7">
        <Crumbs p={p} className="md:hidden" />
        <div className="stack gap-3.5">
          <span className="eyebrow hidden md:block">{p.category.name}</span>
          <h1 className="font-display text-[34px] leading-[1.08] md:text-[46px]">{p.name}</h1>
          {p.packSize > 1 && <strong>Pack of {p.packSize} candles</strong>}
          <p className="text-[15px] md:text-base leading-relaxed text-muted">
            {p.shortDescription}
          </p>
        </div>
        {!p.comingSoon && (
          <div>
            <div className="flex items-center gap-3">
              <strong className="text-[30px] font-semibold">{money(v.price)}</strong>
              {v.price < v.mrp && (
                <>
                  <s className="text-muted">{money(v.mrp)}</s>
                  <span className="rounded-full bg-amber px-2.5 py-1 text-xs text-ivory">
                    −{v.discountPercent}%
                  </span>
                </>
              )}
            </div>
            <p className="text-sm text-muted">MRP {money(v.mrp)} (incl. of all taxes)</p>
          </div>
        )}
        <Options {...{ p, v, choose }} />
        {v.inStock ? (
          <>
            {v.stockLeft && <span className="text-amber">Only {v.stockLeft} left</span>}
            <div className="grid grid-cols-[auto_1fr] items-center gap-3">
              <Stepper value={qty} max={v.maxQty} onChange={set} />
              <button className="pill px-2" onClick={() => add(false)}>
                Add to cart
              </button>
              {p.isSample ? (
                <p className="col-span-2 text-sm text-muted" role="status">
                  Preview price. You can try the cart, but orders for this candle aren’t open yet.
                </p>
              ) : s.storeOpen ? (
                <button className="pill gold col-span-2 px-2" onClick={() => add(true)}>
                  Buy now
                </button>
              ) : (
                <p className="col-span-2 text-sm text-muted" role="status">
                  {s.closedMessage || 'Orders are paused right now.'}
                </p>
              )}
            </div>
          </>
        ) : (
          <button disabled className="pill">
            {p.comingSoon ? 'Coming soon' : 'Sold out'}
          </button>
        )}
        <p className="flex items-center gap-3 rounded-input bg-wax p-3.5 text-[13px] md:text-sm">
          <Truck className="shrink-0 text-amber" size={20} />
          Free shipping above {money(s.shipping.freeAbove)} · {s.shipping.dispatchText}
        </p>
        <ul className="grid md:grid-cols-2 gap-2 md:gap-3 text-sm">
          {p.highlights.map((t) => (
            <li className="flex gap-2" key={t}>
              <Check className="shrink-0 text-amber" size={18} />
              {t}
            </li>
          ))}
        </ul>
        <div className="border-t border-line">
          <details
            open
            className="fold max-md:py-3 max-md:text-[15px] max-md:[&_summary]:text-[16px]"
          >
            <summary>Description</summary>
            <p className="whitespace-pre-line">{p.description}</p>
          </details>
          <details
            open={window.matchMedia('(min-width:768px)').matches}
            className="fold max-md:py-3 max-md:text-[15px] max-md:[&_summary]:text-[16px]"
          >
            <summary>Details</summary>
            {details
              .filter((x) => x[1])
              .map(([name, t]) => (
                <p className="grid grid-cols-[36%_1fr] gap-3 py-1" key={name}>
                  {name}
                  <span>{t}</span>
                </p>
              ))}
          </details>
          <details className="fold max-md:py-3 max-md:text-[15px] max-md:[&_summary]:text-[16px]">
            <summary>Candle care</summary>
            {p.specs.care}{' '}
            <Link className="link" to="/candle-care">
              Candle care guide
            </Link>
          </details>
          <details className="fold max-md:py-3 max-md:text-[15px] max-md:[&_summary]:text-[16px]">
            <summary>Shipping &amp; returns</summary>
            {s.shipping.deliveryText}.{' '}
            <Link className="link" to="/shipping-policy">
              Shipping policy
            </Link>{' '}
            ·{' '}
            <Link className="link" to="/refund-policy">
              Refunds and cancellations
            </Link>
          </details>
        </div>
      </div>
    </div>
  );
}
export default function Product() {
  const { slug } = useParams(),
    [params, set] = useSearchParams();
  const q = useGet('/products/' + slug + (params.has('preview') ? '?preview=1' : '')),
    settings = useSettings();
  if (!q.data || !settings.data) return <Load query={q.data ? settings : q} />;
  const p = q.data,
    s = settings.data;
  const v =
    p.variants.find((x) => x.id === params.get('variant')) ??
    p.variants.find((x) => x.inStock) ??
    p.variants[0];
  if (!v) return <p className="wrap py-12">This draft has no active variants.</p>;
  const a = s.store.address;
  return (
    <section className="wrap stack gap-5 md:gap-7 md:pt-7 pb-14 md:pb-24">
      <PageMeta product={p} />
      <Crumbs p={p} className="hidden md:block" />
      <Buy
        key={v.id}
        {...{ p, v, s }}
        choose={(variant) =>
          set(
            { ...Object.fromEntries(params), variant },
            { replace: true, preventScrollReset: true },
          )
        }
      />
      <div className="md:mt-8 rounded-card border border-line p-5 md:p-9 max-md:[&_h2]:mb-3">
        <h2 className="eyebrow mb-6 text-muted">Product information</h2>
        <dl className="grid gap-x-10 text-sm md:grid-cols-3 md:gap-y-[18px]">
          {[
            ['Generic name', p.genericName],
            ...(p.comingSoon || p.isSample
              ? []
              : [
                  ['Net quantity', v.weightGrams + ' g'],
                  ['MRP (incl. of all taxes)', money(v.mrp)],
                ]),
            ['Country of origin', p.countryOfOrigin],
            [
              'Manufactured & packed by',
              [s.store.legalName || s.store.name, a.line1, a.line2, a.city, a.state, a.pincode]
                .filter(Boolean)
                .join(', '),
            ],
            ['Consumer care', [s.store.email, s.store.phone].filter(Boolean).join(' · ')],
          ]
            .filter(([, value]) => value)
            .map(([k, t]) => (
              <div
                className="max-md:flex max-md:justify-between max-md:gap-3 max-md:py-2.5 max-md:border-b max-md:border-line max-md:last:border-0 max-md:text-[12px]"
                key={k}
              >
                <dt className="mb-1 text-muted max-md:w-[43%] max-md:shrink-0">{k}</dt>
                <dd className="max-md:text-right break-words">{t}</dd>
              </div>
            ))}
        </dl>
      </div>
      {!!p.related.length && (
        <>
          <h2 className="heading max-md:text-[28px] md:mt-12">You may also like</h2>
          <div className="max-md:[&_.products]:flex max-md:[&_.products]:overflow-x-auto max-md:[&_article]:w-[46%] max-md:[&_article]:shrink-0">
            <Cards items={p.related} />
          </div>
        </>
      )}
    </section>
  );
}
