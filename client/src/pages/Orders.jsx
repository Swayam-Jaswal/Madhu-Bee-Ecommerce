import { Check, Truck, Flame } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router';
import { AccountLayout } from '@/components/account/AccountLayout';
import { PageMeta } from '@/components/common/PageMeta';
import { Address, Load, Totals, Picture, useGet } from '@/components/Store';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
import { useCart } from '@/lib/cart';
import { formatMoney as money } from '@/lib/money';
import { formatDate, formatDateTime } from '@/lib/dates';
const names = {
  pending_payment: 'Payment started',
  paid: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};
export function Badge({ status, admin = false }) {
  const color =
    {
      paid: '#f6e6c2',
      shipped: '#dce6f0',
      delivered: '#e1e9d5',
      cancelled: '#f3ddd6',
      refunded: '#e9e2ee',
      Active: '#e1e9d5',
      Published: '#e1e9d5',
      Blocked: '#f3ddd6',
      Expired: '#f3ddd6',
    }[status] || '#ede7dc';
  const ink = {
    paid: '#6B4510',
    shipped: '#35587A',
    delivered: '#4E6B2E',
    cancelled: '#A3361F',
    refunded: '#5E4A72',
    Active: '#4E6B2E',
    Published: '#4E6B2E',
    Blocked: '#A3361F',
    Expired: '#A3361F',
  };
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap"
      style={{ background: color, color: ink[status] || '#5A4D40' }}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {admin && status === 'paid'
        ? 'To ship'
        : admin && status === 'pending_payment'
          ? 'Unpaid'
          : names[status] || status}
    </span>
  );
}
export function Documents({ o }) {
  return (
    <div className="stack gap-3">
      {o.invoice || o.hasInvoice ? (
        <a className="pill outline-btn px-3 text-sm" href={'/api/orders/' + o.id + '/invoice.pdf'}>
          Download invoice
        </a>
      ) : (
        <button className="pill outline-btn px-3 text-sm" onClick={() => window.print()}>
          Print order summary
        </button>
      )}
      {(o.creditNote || o.hasCreditNote) && (
        <a
          className="pill outline-btn px-3 text-sm"
          href={'/api/orders/' + o.id + '/credit-note.pdf'}
        >
          Download credit note
        </a>
      )}
    </div>
  );
}
export function OrderItems({ o, admin = false }) {
  return (
    <div>
      {o.items.map((l) => (
        <div className="flex items-center gap-3 border-b border-line py-4" key={l.variantId}>
          <div className="w-14 md:w-20 shrink-0">
            <Picture image={{ url: l.image, alt: l.name }} />
          </div>
          <div className="flex-1 min-w-0 break-words text-[13px] md:text-sm text-muted">
            <h3 className="mb-1 font-display text-[17px] md:text-xl leading-tight text-propolis">
              {l.name}
            </h3>
            {l.variantLabel} · Qty {l.qty}
            {admin && (
              <p>
                {l.sku} · {money(l.unitPrice)} each · MRP {money(l.unitMrp)}
              </p>
            )}
            {l.lineDiscount > 0 && (
              <p>
                {money(l.lineSubtotal)} − {money(l.lineDiscount)}
              </p>
            )}
          </div>
          <b className="text-sm">{money(l.lineTotal)}</b>
        </div>
      ))}
    </div>
  );
}
export function Tracking({ o }) {
  return (
    o.shipment?.courier && (
      <section className="panel stack">
        <h2 className="small-title">Tracking</h2>
        <p>
          {o.shipment.courier} · {o.shipment.trackingNumber}
        </p>
        {o.shipment.trackingUrl && (
          <a className="link" href={o.shipment.trackingUrl}>
            Track your order
          </a>
        )}
      </section>
    )
  );
}
export function History({ o, admin = false }) {
  return (
    <ol className="stack">
      {(admin ? o.statusHistory : o.timeline).map((h, i) => (
        <li key={i} className="between border-l-2 border-honey pl-4">
          <span>
            {names[h.status]} {admin && '· ' + (h.by?.name || 'System')}
          </span>
          <span className="text-sm text-muted">{formatDateTime(h.at)}</span>
          {admin && h.note && <p className="w-full text-sm">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}
function Confirmation({ q }) {
  const o = q.data,
    { user } = useAuth(),
    { data: s } = useSettings(),
    { state } = useLocation();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 60000);
    return () => clearTimeout(timer);
  }, []);
  const confirmed = ['paid', 'shipped', 'delivered'].includes(o.status);
  useEffect(() => {
    const cart = useCart.getState();
    if (confirmed && state?.cart === JSON.stringify(cart.items)) cart.clear();
  }, [confirmed, state]);
  return <ConfirmationBody {...{ o, confirmed, user, s, slow }} />;
}
function DeliverySteps({ o }) {
  const steps = ['paid', 'shipped', 'delivered'];
  const current = steps.indexOf(o.status);
  if (current < 0)
    return (
      <div className="panel between">
        <Badge status={o.status} />
        <span>{formatDateTime(o.timeline.at(-1)?.at)}</span>
      </div>
    );
  return (
    <ol aria-label="Delivery progress" className="panel grid gap-y-5 md:grid-cols-3 md:p-9">
      {steps.map((k, i) => {
        const date = o.timeline.find((h) => h.status === k)?.at;
        return (
          <li
            key={k}
            aria-current={current === i ? 'step' : undefined}
            className="relative flex gap-3 md:gap-4 md:flex-col"
          >
            {i < 2 && (
              <div
                className={
                  'absolute top-10 left-[17px] bottom-[-16px] w-0.5 md:top-[17px] md:left-12 md:h-0.5 md:w-auto md:right-3 ' +
                  (i < current ? 'bg-honey' : 'bg-line')
                }
              />
            )}
            <span
              className={
                'grid place-items-center size-9 rounded-full border-2 ' +
                (current >= i ? 'bg-honey border-honey' : 'bg-ivory border-input-border')
              }
            >
              {current >= i && <Check size={18} />}
            </span>
            <div>
              <strong className="text-sm">{names[k]}</strong>
              <p className="text-[13px] text-muted mt-1">{date ? formatDate(date) : 'Pending'}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
function Details({ o, title }) {
  return (
    <section className="wrap stack pt-7 pb-14 md:pt-12 md:pb-[104px] md:gap-7">
      <PageMeta title={title} noindex />
      <Link className="text-sm font-medium self-start" to="/account/orders">
        ← My orders
      </Link>
      <div>
        <h1 className="title break-words">{title}</h1>
        <div className="between mt-2">
          <span className="text-sm text-muted">Placed {formatDateTime(o.createdAt)}</span>
          <Badge status={o.status} />
        </div>
      </div>
      <DeliverySteps o={o} />
      <div className="grid gap-5 items-start md:grid-cols-[minmax(0,1fr)_31%] md:gap-6">
        <div className="stack">
          {['shipped', 'delivered'].includes(o.status) && o.shipment?.courier && (
            <section className="rounded-panel bg-wax p-5 md:p-7 flex flex-wrap gap-4 items-center">
              <Truck className="text-amber max-md:hidden" />
              <div className="text-sm mr-auto">
                <b>Shipped with {o.shipment.courier}</b>
                <p>Tracking number {o.shipment.trackingNumber}</p>
              </div>
              {o.shipment.trackingUrl && (
                <a className="pill max-md:w-full" href={o.shipment.trackingUrl}>
                  Track package ↗
                </a>
              )}
            </section>
          )}
          <section className="panel">
            <h2 className="eyebrow text-muted hidden md:block mb-2">Items</h2>
            <OrderItems o={o} />
          </section>
          {o.giftNote && (
            <section className="panel">
              <h2 className="eyebrow text-muted mb-3">Gift note</h2>
              <p className="font-display italic text-xl break-words">“{o.giftNote}”</p>
            </section>
          )}
        </div>
        <div className="stack">
          <section className="panel stack">
            <h2 className="eyebrow text-muted">Summary</h2>
            <Totals pricing={o.pricing} code={o.coupon?.code} />
            {o.refund && (
              <div className="rounded-input bg-[#E9E2EE] p-4 text-sm">
                <b>Refund {money(o.refund.amount)}</b>
                <p>Status · {o.refund.status}</p>
              </div>
            )}
          </section>
          <section className="panel stack">
            <h2 className="eyebrow text-muted">Delivery address</h2>
            <Address a={o.shippingAddress} />
          </section>
          <section className="md:panel stack">
            <h2 className="eyebrow hidden md:block text-muted">Documents</h2>
            <Documents o={o} />
            <Link
              className="text-[13px] underline underline-offset-4 max-md:text-center"
              to={'/contact?order=' + o.orderNumber}
            >
              Need help with this order? Contact us
            </Link>
          </section>
        </div>
      </div>
    </section>
  );
}
function ConfirmationBody({ o, confirmed, user, s, slow }) {
  const pending = o.status === 'pending_payment';
  return (
    <section className="wrap stack max-w-[880px] items-center text-center py-12 md:pt-16 md:pb-[104px] md:gap-8">
      <PageMeta title="Order status" noindex />
      <div className={'stack items-center gap-4 ' + (!confirmed ? 'py-16' : '')}>
        <div
          className={'order-seal ' + (confirmed ? 'bg-honey' : 'bg-wax text-amber')}
          aria-hidden="true"
        >
          {confirmed ? <Check size={54} strokeWidth={2.4} /> : <Flame size={40} />}
        </div>
        {confirmed ? (
          <>
            <h1 className="title max-md:text-[34px]">Thank you! Your order is confirmed.</h1>
            <p className="text-[15px] text-muted break-words">
              Order <b className="text-propolis">{o.orderNumber}</b> · We’ve sent a confirmation to{' '}
              {user.email}
            </p>
          </>
        ) : (
          <>
            <h1 role="status" className="heading font-light">
              {pending
                ? slow
                  ? 'We’re confirming your payment.'
                  : 'Confirming your payment…'
                : names[o.status]}
            </h1>
            {pending && (
              <p>
                {slow
                  ? 'This is taking longer than usual. Check My orders for updates.'
                  : 'This can take up to a minute. Please keep this page open.'}
              </p>
            )}
            {(!pending || slow) && (
              <Link className="pill" to="/account/orders">
                My orders
              </Link>
            )}
          </>
        )}
      </div>
      {confirmed && (
        <>
          <div className="grid gap-5 md:grid-cols-2 text-left w-full">
            <div className="panel">
              <h2 className="eyebrow text-muted">Items</h2>
              <OrderItems o={o} />
              <strong className="between pt-5">
                Total paid <span>{money(o.pricing.total)}</span>
              </strong>
            </div>
            <div className="stack rounded-card bg-wax p-5 md:p-7">
              <h2 className="eyebrow text-muted">Delivering to</h2>
              <Address a={o.shippingAddress} />
              <p className="border-t border-line pt-5 text-sm flex gap-3">
                <Truck size={20} className="text-amber shrink-0" />
                {s?.shipping.dispatchText} · {s?.shipping.deliveryText}
              </p>
            </div>
          </div>
          <div className="flex gap-3 max-md:flex-col max-md:w-full">
            <Link className="pill" to={'/account/orders/' + o.id}>
              View order
            </Link>
            <Link className="pill outline-btn" to="/shop">
              Continue shopping
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
export default function Orders() {
  const { id } = useParams(),
    location = useLocation(),
    [params, set] = useSearchParams();
  const success = location.pathname.endsWith('/success');
  const page = Number(params.get('page') || 1);
  const q = useGet(id ? '/orders/' + id : '/orders?page=' + page, {
    staleTime: 0,
    refetchInterval: (q) =>
      success && q.state.data?.status === 'pending_payment' && q.state.dataUpdateCount <= 20
        ? 3000
        : false,
  });
  const o = q.data;
  if (!o) return <Load query={q} />;
  if (success) return <Confirmation q={q} />;
  const title = id ? 'Order ' + o.orderNumber : 'My orders';
  if (id) return <Details o={o} title={title} />;
  return (
    <AccountLayout title={title}>
      <PageMeta title={title} noindex />
      <div className="stack">
        {!o.total && (
          <div className="panel stack">
            No orders yet.
            <Link to="/shop" className="pill self-start">
              Shop candles
            </Link>
          </div>
        )}
        {o.items.map((x) => (
          <Link
            className="panel grid grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[1fr_auto_1.5fr_auto_auto] md:gap-5 md:p-5"
            to={'/account/orders/' + x.id}
            key={x.id}
          >
            <div>
              <h2 className="text-sm font-semibold">{x.orderNumber}</h2>
              <p className="text-xs text-muted mt-1">Placed {formatDate(x.createdAt)}</p>
            </div>
            <div className="text-right">
              <Badge status={x.status} />
            </div>
            <div className="flex items-center gap-2">
              {x.items.slice(0, 2).map((l) => (
                <div key={l.variantId} className="w-11">
                  <Picture image={{ url: l.image, alt: l.name }} />
                </div>
              ))}
              <span className="text-xs text-muted">
                {x.items.reduce((n, l) => n + l.qty, 0)}{' '}
                {x.items.length === 1 && x.items[0].qty === 1 ? 'item' : 'items'}
              </span>
            </div>
            <strong className="text-right">{money(x.pricing.total)}</strong>
            <span className="pill outline-btn hidden md:inline-flex min-h-10 px-4 text-sm">
              View
            </span>
          </Link>
        ))}
        <div className="between">
          {page > 1 && <button onClick={() => set({ page: page - 1 })}>Previous</button>}
          {page < o.totalPages && <button onClick={() => set({ page: page + 1 })}>Next</button>}
        </div>
      </div>
    </AccountLayout>
  );
}
