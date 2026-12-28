import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AddressForm } from '@/components/account/AddressForm';
import { useAddresses, addressesKey } from './account/Addresses';
import { Address, Totals, Load } from '@/components/Store';
import { PageMeta } from '@/components/common/PageMeta';
import { useSettings } from '@/hooks/useSettings';
import { useAuth } from '@/hooks/useAuth';
import { formatMoney as money } from '@/lib/money';
import { api } from '@/lib/api';
import { useQuote, Coupon, CartLine, Empty } from './Cart';
let script;
function loadPayment() {
  if (window.Razorpay) return Promise.resolve();
  return (script ??= new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://checkout.razorpay.com/v1/checkout.js';
    tag.onload = resolve;
    tag.onerror = () => {
      script = null;
      reject(Error('Could not load Razorpay. Please try again.'));
    };
    document.head.append(tag);
  }));
}
function Heading({ n, children }) {
  return (
    <h2 className="small-title flex items-center gap-3">
      <span className="grid size-8 place-items-center rounded-full bg-propolis text-ivory font-sans text-sm font-semibold">
        {n}
      </span>
      {children}
    </h2>
  );
}
export default function Checkout() {
  const addresses = useAddresses(),
    query = useQuote(),
    { user } = useAuth(),
    settings = useSettings();
  const [changed, setChanged] = useState(null);
  const [chosen, select] = useState(''),
    [adding, add] = useState(false),
    [gift, toggleGift] = useState(false),
    [giftNote, note] = useState(''),
    [busy, wait] = useState(false),
    [error, fail] = useState('');
  const key = useRef(null),
    navigate = useNavigate(),
    qc = useQueryClient();
  if (!addresses.data || !query.data) return <Load query={addresses.data ? query : addresses} />;
  const saved = addresses.data,
    q = query.data;
  const addressId =
    saved.find((a) => a.id === chosen)?.id ?? saved.find((a) => a.isDefault)?.id ?? saved[0]?.id;
  if (!q.lines.length) return <Empty />;
  async function pay() {
    if (busy) return;
    wait(true);
    setChanged(null);
    fail('');
    const data = {
      addressId,
      giftNote,
      items: q.lines.map(({ productId, variantId, qty }) => ({ productId, variantId, qty })),
      couponCode: q.coupon?.code,
      expectedTotal: q.total,
      prices: q.lines.map((l) => l.unitPrice),
    };
    const fingerprint = JSON.stringify(data);
    if (key.current?.fingerprint !== fingerprint)
      key.current = { fingerprint, checkoutKey: crypto.randomUUID() };
    try {
      const { orderId, razorpay: r } = await api.post('/orders', {
        ...data,
        checkoutKey: key.current.checkoutKey,
      });
      await loadPayment();
      let submitted = false,
        failed = false;
      const instance = new window.Razorpay({
        key: r.keyId,
        order_id: r.orderId,
        amount: r.amount,
        currency: r.currency,
        name: r.name,
        description: r.description,
        image: r.image,
        prefill: r.prefill,
        theme: { color: '#E3B04B' },
        modal: {
          ondismiss() {
            if (!submitted) {
              wait(false);
              if (!failed) fail('Payment cancelled — your cart is saved.');
            }
          },
        },
        async handler(response) {
          submitted = true;
          try {
            await api.post('/orders/' + orderId + '/verify-payment', response);
          } catch {
            /* Poll the signed-in order even if verification lost its response. */
          }
          navigate('/order/' + orderId + '/success', {
            replace: true,
            state: { cart: JSON.stringify(data.items) },
          });
        },
      });
      instance.on('payment.failed', (e) => {
        failed = true;
        fail(e.error?.description || 'Payment failed. Try again.');
      });
      instance.open();
    } catch (e) {
      if (e.code === 'CART_CHANGED') {
        query.refetch();
        setChanged(
          q.lines.flatMap((old) => {
            const fresh = e.details?.lines?.find((l) => l.variantId === old.variantId);
            if (!fresh) return [];
            if (!fresh.qty) return [old.name + ' · No longer available'];
            if (fresh.qty !== old.qty) return [old.name + ' · Quantity adjusted to ' + fresh.qty];
            if (fresh.unitPrice !== old.unitPrice)
              return [
                old.name +
                  ' · Price changed from ' +
                  money(old.unitPrice) +
                  ' to ' +
                  money(fresh.unitPrice),
              ];
            return [];
          }),
        );
        globalThis.scrollTo(0, 0);
      } else fail(e.message);
      if (e.status && e.code !== 'PAYMENT_STARTING') key.current = null;
      wait(false);
    }
  }
  return (
    <section className="wrap stack gap-5 pt-6 pb-12 md:pb-24 md:gap-7 md:pt-10 max-md:[&_.panel]:p-4 max-md:[&_.panel]:gap-3 max-md:[&_.small-title]:text-[21px]">
      <PageMeta title="Checkout" noindex />
      <Link className="text-sm font-medium" to="/cart">
        ← Back to cart
      </Link>
      <h1 className="title">Checkout</h1>
      {changed && (
        <div role="alert" className="rounded-panel p-5 bg-[#f6e6c2] text-sm leading-relaxed">
          <strong>Some items changed — please review</strong>
          {changed.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          <p>Updated total · {money(q.total)}</p>
        </div>
      )}
      <div className="split max-md:gap-5">
        <div className="stack gap-4 md:gap-7">
          <section className="panel stack">
            <Heading n={1}>Delivery address</Heading>
            <div className="grid gap-4 lg:grid-cols-2">
              {saved.map((a) => (
                <label
                  key={a.id}
                  className={
                    'relative flex cursor-pointer items-start gap-3 rounded-panel p-4 [&_div]:text-sm [&_strong]:inline-block [&_strong]:pr-12 ' +
                    (a.id === addressId
                      ? 'ring-2 ring-propolis bg-ivory'
                      : 'ring-1 ring-input-border')
                  }
                >
                  <input
                    className="mt-1 size-4 shrink-0"
                    type="radio"
                    name="address"
                    checked={a.id === addressId}
                    onChange={() => select(a.id)}
                  />
                  <Address a={a} />
                  {a.isDefault && (
                    <span className="absolute top-4 right-3 rounded-full bg-honey px-2 py-1 text-[9px] font-semibold uppercase">
                      Default
                    </span>
                  )}
                </label>
              ))}
            </div>
            {adding || !saved.length ? (
              <AddressForm
                defaultName={user.name}
                onCancel={saved.length ? () => add(false) : null}
                onSave={async (values) => {
                  const data = await api.post('/me/addresses', values);
                  qc.setQueryData(addressesKey, { addresses: data.addresses });
                  select(data.address.id);
                  add(false);
                  toast('Address saved');
                }}
              />
            ) : (
              saved.length < 5 && (
                <button
                  className="min-h-11 rounded-full border border-propolis font-medium md:px-5 md:self-start"
                  onClick={() => add(true)}
                >
                  + Add a new address
                </button>
              )
            )}
          </section>
          <section className="panel stack">
            <Heading n={2}>
              Gift note <span className="font-sans text-sm text-muted">optional</span>
            </Heading>
            <label className="flex gap-3 text-sm items-center">
              <input
                type="checkbox"
                className="size-5"
                checked={gift}
                onChange={(e) => {
                  toggleGift(e.target.checked);
                  if (!e.target.checked) note('');
                }}
              />
              Add a gift note
            </label>
            {gift && (
              <>
                <label className="stack gap-2 text-sm">
                  <span className="max-md:hidden">Your note</span>
                  <textarea
                    aria-label="Gift note"
                    className="box"
                    rows={3}
                    maxLength={200}
                    placeholder="Add a gift note"
                    value={giftNote}
                    onChange={(e) => note(e.target.value)}
                  />
                </label>
                <span className="self-end text-xs text-muted">{giftNote.length}/200</span>
              </>
            )}
          </section>
          <section className="panel">
            <Heading n={3}>Review your order</Heading>
            {q.lines.map((l) => (
              <CartLine line={l} review key={l.variantId} />
            ))}
          </section>
        </div>
        <div className="stack rounded-card max-md:[&_p]:text-[13px] md:bg-wax md:p-8 md:sticky md:top-6">
          <h2 className="small-title max-md:hidden">Payment</h2>
          <Coupon q={q} />
          <Totals pricing={q} code={q.coupon?.code} />
          {error && (
            <p role="alert" className="text-error bg-[#f3ddd6] p-4 rounded-input text-sm">
              {error}
            </p>
          )}
          {q.lines.some((line) => line.isSample) ? (
            <p role="alert" className="rounded-input p-4 bg-surface">
              Remove preview candles from your cart before paying.
            </p>
          ) : q.storeOpen ? (
            <button
              className="pill"
              onClick={pay}
              disabled={!addressId || busy || adding || !q.canCheckout || query.isFetching}
            >
              {busy ? 'Opening secure payment…' : 'Pay ' + money(q.total)}
            </button>
          ) : (
            <p role="alert" className="rounded-input p-4 bg-surface">
              {settings.data?.closedMessage || 'Orders are paused right now.'}
            </p>
          )}
          {q.storeOpen && (
            <p className="text-center text-[13px] text-muted">
              Secure payment by Razorpay — UPI, cards, netbanking, wallets
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
