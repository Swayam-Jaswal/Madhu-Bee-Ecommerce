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
    }[status] || '#ede7dc';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap"
      style={{ background: color }}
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
    <div className="flex flex-wrap gap-4">
      {o.invoice || o.hasInvoice ? (
        <a className="link" href={'/api/orders/' + o.id + '/invoice.pdf'}>
          Download invoice
        </a>
      ) : (
        <button className="link" onClick={() => window.print()}>
          Print order summary
        </button>
      )}
      {(o.creditNote || o.hasCreditNote) && (
        <a className="link" href={'/api/orders/' + o.id + '/credit-note.pdf'}>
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
        <div className="flex gap-4 border-b border-line py-4" key={l.variantId}>
          <div className="w-[68px] shrink-0">
            <Picture image={{ url: l.image, alt: l.name }} />
          </div>
          <div className="flex-1 text-sm text-muted">
            <h3 className="mb-1 font-display text-xl text-propolis">{l.name}</h3>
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
  return (
    <section className="wrap stack max-w-[840px] py-14">
      <PageMeta title="Order status" noindex />
      {confirmed ? (
        <>
          <div className="stack items-center text-center">
            <span className="grid size-16 place-items-center rounded-full bg-honey text-3xl">
              ✓
            </span>
            <h1 className="title">Thank you! Your order is confirmed.</h1>
            <p>
              {o.orderNumber} · We’ve sent a confirmation to {user.email}
            </p>
          </div>
          <div className="panel stack">
            <OrderItems o={o} />
            <strong className="between">
              Total paid <span>{money(o.pricing.total)}</span>
            </strong>
            <h2 className="small-title">Delivery address</h2>
            <Address a={o.shippingAddress} />
            <p>
              {s?.shipping.dispatchText} · {s?.shipping.deliveryText}
            </p>
          </div>
          <Link className="pill" to={'/account/orders/' + o.id}>
            View order
          </Link>
        </>
      ) : (
        <>
          <h1 className="heading">
            {o.status !== 'pending_payment'
              ? names[o.status]
              : slow
                ? 'We’re confirming your payment. You’ll get an email shortly.'
                : 'Confirming your payment…'}
          </h1>
          <Link className="link" to="/account/orders">
            My orders
          </Link>
        </>
      )}
      <Link className="more self-center" to="/shop">
        Continue shopping
      </Link>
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
  return (
    <AccountLayout title={title}>
      <PageMeta title={title} noindex />
      <div className="stack">
        {!id ? (
          <>
            {!o.total && (
              <div className="panel stack">
                No orders yet.
                <Link to="/shop" className="pill self-start">
                  Shop candles
                </Link>
              </div>
            )}
            {o.items.map((x) => (
              <Link className="panel stack" to={'/account/orders/' + x.id} key={x.id}>
                <div className="between">
                  <h2 className="small-title">{x.orderNumber}</h2>
                  <Badge status={x.status} />
                </div>
                <div className="between text-sm">
                  <span>
                    {formatDate(x.createdAt)} · {x.items.reduce((n, l) => n + l.qty, 0)} items
                  </span>
                  <strong>{money(x.pricing.total)}</strong>
                </div>
                <div className="flex gap-2">
                  {x.items.slice(0, 4).map((l) => (
                    <div key={l.variantId} className="w-16">
                      <Picture image={{ url: l.image, alt: l.name }} />
                    </div>
                  ))}
                </div>
                <span className="link">View order</span>
              </Link>
            ))}
            <div className="between">
              {page > 1 && <button onClick={() => set({ page: page - 1 })}>Previous</button>}
              {page < o.totalPages && <button onClick={() => set({ page: page + 1 })}>Next</button>}
            </div>
          </>
        ) : (
          <>
            <div className="between">
              <Badge status={o.status} />
              <span>{formatDateTime(o.createdAt)}</span>
            </div>
            <Tracking o={o} />
            <section className="panel stack">
              <History o={o} />
              {o.refund && (
                <p>
                  Refund · {money(o.refund.amount)} · {o.refund.status}
                </p>
              )}
            </section>
            <section className="panel stack">
              <OrderItems o={o} />
              <Totals pricing={o.pricing} code={o.coupon?.code} />
              <Documents o={o} />
            </section>
            <section className="panel stack">
              <h2 className="small-title">Delivery address</h2>
              <Address a={o.shippingAddress} />
              {o.giftNote && <p>Gift note · {o.giftNote}</p>}
            </section>
            <Link className="link" to={'/contact?order=' + o.orderNumber}>
              Need help? Contact us
            </Link>
          </>
        )}
      </div>
    </AccountLayout>
  );
}
