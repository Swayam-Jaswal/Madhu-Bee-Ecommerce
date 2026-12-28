import { Logo } from '@/components/brand/Logo';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { AdminPage } from './components/AdminPage';
import { Field, Money, Panel, Pager, Table, Toggle, Upload, useFilters, useSave } from './Shared';
import { Badge, Documents } from '@/pages/Orders';
import { Load, Address, Totals, Picture, useGet } from '@/components/Store';
import { Sheet } from '@/components/ui/sheet';
import { api } from '@/lib/api';
import { formatMoney as money } from '@/lib/money';
import { formatDate, formatDateTime } from '@/lib/dates';
import { STATE_OPTIONS } from '@/lib/states';
import { useAuth } from '@/hooks/useAuth';
import { useSettings } from '@/hooks/useSettings';
const tabs = {
  paid: 'To ship',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled & refunded',
  attention: 'Needs attention',
  pending_payment: 'Unpaid',
  all: 'All',
};
const issues = {
  refund_failed: 'The refund failed. Check the refund in Razorpay and contact the customer.',
  refund_unconfirmed:
    'Check Razorpay for this payment before retrying. If a refund exists, reconcile it manually. Only retry if you have verified no refund was created.',
  amount_mismatch:
    'The amount received doesn’t match the order total. Check this payment in Razorpay.',
  duplicate_payment:
    'A second payment arrived. Refund the extra payment from the Razorpay dashboard.',
  stock_conflict:
    'Paid, but stock ran out. Refund it, or mark it resolved if you can still fulfil it.',
};
const actionNames = {
  ship: 'Mark as shipped',
  cancel: 'Cancel & refund',
  refund: 'Refund',
  deliver: 'Mark as delivered',
  resolve: 'Mark resolved',
};
const count = (o) => o.items.reduce((n, l) => n + l.qty, 0);
export function Orders() {
  const [f, change, url] = useFilters(),
    q = useGet('/admin/orders?' + url, {
      placeholderData: (previous) => previous,
      refetchInterval: 60000,
      staleTime: 15000,
    });
  if (!q.data) return <Load query={q} />;
  const data = q.data;
  return (
    <AdminPage
      title="Orders"
      subtitle={f.coupon ? 'Coupon · ' + f.coupon : 'Pack, ship and refund orders'}
    >
      <div className="tabs">
        {Object.entries(tabs).map(([k, t]) => (
          <button
            key={k}
            aria-pressed={(f.status || 'paid') === k}
            onClick={() => change({ status: k })}
          >
            {t} {data.counts[k]}
          </button>
        ))}
      </div>
      <div className="row">
        <Field
          label="Search orders"
          placeholder="Order number or email"
          value={f.q}
          onChange={(q) => change({ q })}
        />
        {['from', 'to'].map((k) => (
          <Field
            key={k}
            type="date"
            label={k === 'from' ? 'From' : 'To'}
            value={f[k]}
            onChange={(v) => change({ [k]: v })}
          />
        ))}
        <Link to="/admin/orders" className="link py-3">
          Clear
        </Link>
      </div>
      {f.status === 'pending_payment' && <p>Payment started but not completed</p>}
      <Table
        headers={['Order', 'Placed', 'Customer', 'Items', 'Total', 'Status', 'Payment', '']}
        empty={!data.total && 'No orders here.'}
      >
        {data.items.map((o) => (
          <tr key={o.id}>
            <td>
              <Link className="font-semibold" to={o.id}>
                {o.orderNumber}
              </Link>
              {o.needsAttention && <p className="text-xs text-error">Needs attention</p>}
            </td>
            <td>{formatDateTime(o.createdAt)}</td>
            <td>
              {o.customer.name}
              <p className="text-xs text-muted">{o.customer.email}</p>
            </td>
            <td>{count(o)}</td>
            <td>{money(o.pricing.total)}</td>
            <td>
              <Badge status={o.status} admin />
            </td>
            <td className="uppercase">{o.payment?.method || '—'}</td>
            <td>
              <Link className="link" to={o.id}>
                View
              </Link>
            </td>
          </tr>
        ))}
      </Table>
      <Pager data={data} change={change} />
    </AdminPage>
  );
}
function Packing({ o }) {
  const { data: s } = useSettings();
  const a = s?.store?.address;
  return (
    <article className="packing stack mx-auto max-w-[794px] bg-white p-6 md:p-[72px] md:min-h-[1123px] text-black print:min-h-0 print:p-0">
      <div className="between">
        <Logo size={25} />
        <button className="pill" onClick={() => window.print()}>
          Print
        </button>
      </div>
      <p className="text-xs">
        {[a?.line1, a?.line2, a?.city, a?.state, a?.pincode, s?.store?.phone]
          .filter(Boolean)
          .join(', ')}
      </p>
      <h1 className="font-display text-[36px] border-b-2 border-black pb-3">Packing slip</h1>
      <div className="grid gap-5 sm:grid-cols-2 pb-4">
        <div>
          <h2 className="eyebrow text-black mb-2">Order</h2>
          <strong>{o.orderNumber}</strong>
          <p>Placed {formatDate(o.createdAt)}</p>
        </div>
        <div>
          <h2 className="eyebrow text-black mb-2">Ship to</h2>
          <Address a={o.shippingAddress} />
        </div>
      </div>
      <Table headers={['Item', 'SKU', 'Qty']}>
        {o.items.map((l) => (
          <tr key={l.variantId}>
            <td>
              <b>{l.name}</b>
              <p>{l.variantLabel}</p>
            </td>
            <td>{l.sku}</td>
            <td>{l.qty}</td>
          </tr>
        ))}
      </Table>
      <div className="between">
        <b>Total items</b>
        <strong>{count(o)}</strong>
      </div>
      {o.giftNote && (
        <div className="rounded-input border p-5 my-4">
          <h2 className="eyebrow text-black mb-2">Gift note</h2>
          <p className="font-display text-xl italic break-words">“{o.giftNote}”</p>
        </div>
      )}
      <p>
        Thank you for choosing Madhu-Bee. Trim the wick to 5 mm before each burn and never leave a
        candle unattended.
      </p>
    </article>
  );
}
function AccessDialog({ title, text, action, close, save, submit }) {
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && !save.isPending && close()}
      title={title}
      side="center"
    >
      <div className="stack p-7 pt-2 text-[15px]">
        <p>{text}</p>
        {save.error && (
          <div role="alert" className="text-error">
            {save.error.message}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button className="pill outline-btn" disabled={save.isPending} onClick={close}>
            Cancel
          </button>
          <button
            className="pill danger"
            disabled={save.isPending}
            onClick={() => save.mutate(submit, { onSuccess: close })}
          >
            {action}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
function Confirm({ o, action, close }) {
  const qc = useQueryClient();
  const [data, set] = useState({ courier: 'Delhivery' }),
    save = useSave();
  const field = (k, label, props = {}) => (
    <Field
      label={label}
      value={data[k]}
      onChange={(x) => set({ ...data, [k]: x })}
      required
      {...props}
    />
  );
  return (
    <Sheet
      open
      side="center"
      onOpenChange={(v) => !v && !save.isPending && close()}
      title={
        save.error && ['refund', 'cancel'].includes(action) ? 'Refund failed' : actionNames[action]
      }
      className="w-[min(480px,calc(100vw-32px))] md:mt-[min(120px,10vh)]"
    >
      <form
        className="stack px-7 pt-2 pb-7"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(() => api.post('/admin/orders/' + o.id + '/' + action, data), {
            onSuccess: close,
            onError: (err) => {
              if (err.code === 'REFUND_UNCONFIRMED') {
                qc.invalidateQueries();
                close();
              }
            },
          });
        }}
      >
        {action === 'ship' ? (
          <>
            {field('courier', 'Courier *', {
              options: [
                'Delhivery',
                'Blue Dart',
                'DTDC',
                'India Post',
                'Ekart',
                'Xpressbees',
                'Shiprocket',
                'Other',
              ],
            })}
            {field('trackingNumber', 'Tracking number *')}
            {field('trackingUrl', 'Tracking link', { type: 'url', required: false })}
            <p>We’ll email the customer their tracking details.</p>
          </>
        ) : ['cancel', 'refund'].includes(action) ? (
          <>
            {field('reason', 'Reason *', { type: 'textarea', maxLength: 200 })}
            <p className="rounded-input bg-[#f6e6c2] p-4">
              Refund {money(o.payment.amountPaid)} to the customer’s original payment method
              {action === 'cancel' ? ' and cancel this order' : ''}?{' '}
              {action === 'cancel' && o.stockDeducted && 'The items go back into stock.'} This can’t
              be undone.
            </p>
          </>
        ) : (
          <p>
            {actionNames[action]} for {o.orderNumber}?{' '}
            {action === 'resolve' &&
              o.needsAttention === 'refund_unconfirmed' &&
              'Confirm you checked Razorpay. Clearing this flag enables refund requests again.'}
          </p>
        )}
        {save.error && (
          <p role="alert" className="text-error rounded-input bg-[#f3ddd6] p-4">
            {save.error.message}
          </p>
        )}
        <div className="flex gap-2 justify-end flex-wrap">
          <button
            type="button"
            disabled={save.isPending}
            onClick={close}
            className="pill outline-btn"
          >
            Cancel
          </button>
          <button
            className={'pill ' + (['refund', 'cancel'].includes(action) ? 'danger' : '')}
            disabled={save.isPending}
          >
            {save.isPending
              ? 'Saving…'
              : actionNames[action] +
                (['cancel', 'refund'].includes(action) ? ' ' + money(o.payment.amountPaid) : '')}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
export function Order({ print = false }) {
  const { id } = useParams(),
    q = useGet('/admin/orders/' + id),
    [action, show] = useState(null);
  if (!q.data) return <Load query={q} />;
  const o = q.data,
    a = o.shippingAddress,
    p = o.payment;
  if (print) return <Packing o={o} />;
  const actions =
    o.needsAttention === 'refund_unconfirmed'
      ? []
      : {
          paid: o.needsAttention ? ['cancel'] : ['ship', 'cancel'],
          shipped: ['deliver', 'refund'],
          delivered: ['refund'],
        }[o.status] || [];
  return (
    <AdminPage
      title={o.orderNumber}
      back={
        <Link className="self-start text-sm text-muted hover:underline -mb-3" to="/admin/orders">
          ← Orders
        </Link>
      }
      badge={<Badge status={o.status} admin />}
      subtitle={'Placed ' + formatDateTime(o.createdAt)}
      actions={
        <>
          {actions.map((k) => (
            <button
              key={k}
              className={'pill ' + (['cancel', 'refund'].includes(k) ? 'outline-btn' : '')}
              onClick={() => show(k)}
            >
              {actionNames[k]}
            </button>
          ))}
          <Link
            className="link"
            to={'/admin/support?orderNumber=' + encodeURIComponent(o.orderNumber)}
          >
            Support enquiries
          </Link>
          <Link className="pill outline-btn" to="packing-slip">
            Print packing slip
          </Link>
        </>
      }
    >
      {action && <Confirm o={o} action={action} close={() => show(null)} />}
      {o.needsAttention && (
        <div className="panel stack bg-wax">
          <b>{o.needsAttention.replaceAll('_', ' ')}</b>
          {issues[o.needsAttention]}
          <button className="link self-start" onClick={() => show('resolve')}>
            Mark resolved
          </button>
        </div>
      )}
      <div className="columns">
        <div className="stack">
          <div className="panel stack">
            <Table headers={['Item', 'Price', 'Qty', 'Subtotal', 'Discount', 'Total']}>
              {o.items.map((l) => (
                <tr key={l.variantId}>
                  <td>
                    <div className="flex gap-2 items-center">
                      <div className="w-11 shrink-0">
                        <Picture image={{ alt: l.name, url: l.image }} />
                      </div>
                      <div>
                        <b>{l.name}</b>
                        <p className="text-xs text-muted">
                          {l.variantLabel} · {l.sku}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {money(l.unitPrice)}
                    {l.unitMrp > l.unitPrice && (
                      <s className="block text-xs text-muted">{money(l.unitMrp)}</s>
                    )}
                  </td>
                  <td>{l.qty}</td>
                  <td>{money(l.lineSubtotal)}</td>
                  <td>{money(l.lineDiscount)}</td>
                  <td>
                    <b>{money(l.lineTotal)}</b>
                  </td>
                </tr>
              ))}
            </Table>
            <div className="flex justify-between gap-5 flex-wrap text-xs">
              <p className="wrap-anywhere">
                {o.coupon && o.coupon.code + ' · ' + (o.coupon.description || '')}
              </p>
              <div className="w-72 max-w-full [&_.between]:text-sm">
                <Totals pricing={o.pricing} code={o.coupon?.code} compact />
              </div>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <Panel title="Payment">
              <dl className="grid grid-cols-[36%_1fr] gap-y-2 gap-x-3 text-[13px] [&_dd]:break-all [&_dt]:text-muted">
                <dt>Method</dt>
                <dd>{p?.method?.toUpperCase() || '—'}</dd>
                <dt>Amount paid</dt>
                <dd>{money(p?.amountPaid ?? 0)}</dd>
                <dt>Paid at</dt>
                <dd>{formatDateTime(p?.paidAt) || '—'}</dd>
                <dt>Payment ID</dt>
                <dd>{p?.razorpayPaymentId || '—'}</dd>
                <dt>Order ID</dt>
                <dd>{p?.razorpayOrderId || '—'}</dd>
              </dl>
            </Panel>
            <Panel title="Shipment">
              {o.shipment?.courier ? (
                <dl className="grid grid-cols-[36%_1fr] gap-y-2 gap-x-3 text-[13px] [&_dd]:break-words [&_dt]:text-muted">
                  <dt>Courier</dt>
                  <dd>{o.shipment.courier}</dd>
                  <dt>Tracking no.</dt>
                  <dd>{o.shipment.trackingNumber}</dd>
                  {o.shipment.trackingUrl && (
                    <>
                      <dt>Tracking link</dt>
                      <dd>
                        <a href={o.shipment.trackingUrl} className="link">
                          Open tracking
                        </a>
                      </dd>
                    </>
                  )}
                  <dt>Shipped at</dt>
                  <dd>{formatDateTime(o.shipment.shippedAt) || '—'}</dd>
                  <dt>Delivered at</dt>
                  <dd>{formatDateTime(o.shipment.deliveredAt) || 'Not yet'}</dd>
                </dl>
              ) : (
                <p>Not shipped</p>
              )}
            </Panel>
          </div>
          {o.refund && (
            <Panel title="Refund">
              {money(o.refund.amount)} · {o.refund.status} · {o.refund.razorpayRefundId}
              <p>
                {formatDateTime(o.refund.createdAt)} · {formatDateTime(o.refund.processedAt)}
              </p>
            </Panel>
          )}
          <Panel title="History">
            <Table headers={['Status', 'At', 'By', 'Note']}>
              {o.statusHistory
                .slice()
                .reverse()
                .map((h, i) => (
                  <tr key={i}>
                    <td>
                      <Badge status={h.status} admin />
                    </td>
                    <td>{formatDateTime(h.at)}</td>
                    <td>{h.by?.name || 'System'}</td>
                    <td>{h.note || '—'}</td>
                  </tr>
                ))}
            </Table>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Customer">
            <Link className="link" to={'/admin/customers/' + o.user}>
              {o.customer.name}
            </Link>
            <p className="break-all">
              {o.customer.email}
              <br />
              {o.customer.phone}
            </p>
          </Panel>
          <Panel
            title="Shipping address"
            action={
              <button
                className="link"
                onClick={async () => {
                  await navigator.clipboard.writeText(
                    [a.fullName, a.line1, a.line2, a.landmark, a.city, a.state, a.pincode, a.phone]
                      .filter(Boolean)
                      .join(', '),
                  );
                  toast('Address copied');
                }}
              >
                Copy address
              </button>
            }
          >
            <Address a={a} />
          </Panel>
          {o.giftNote && (
            <section className="rounded-panel bg-[#f6e6c2] p-5">
              <h2 className="text-sm font-medium mb-2">Gift note</h2>
              <p className="font-display text-[18px] italic">“{o.giftNote}”</p>
            </section>
          )}
          {o.invoice && (
            <Panel title="Documents">
              {[o.invoice, o.creditNote].filter(Boolean).map((x) => (
                <p key={x.number}>
                  {x.number} · {formatDate(x.date)}
                </p>
              ))}
              <Documents o={o} />
            </Panel>
          )}
        </div>
      </div>
    </AdminPage>
  );
}
export function Customers() {
  const [f, change, url] = useFilters(),
    q = useGet('/admin/customers?' + url, { placeholderData: (p) => p });
  if (!q.data) return <Load query={q} />;
  return (
    <AdminPage title="Customers" subtitle={q.data.total + ' customers'}>
      <Field
        aria-label="Search customers"
        placeholder="Search by name, email or mobile"
        value={f.q}
        onChange={(q) => change({ q })}
      />
      <Table
        headers={['Customer', 'Mobile', 'Joined', 'Orders', 'Total spent', 'Status', '']}
        empty={!q.data.total && 'No customers yet.'}
      >
        {q.data.items.map((x) => (
          <tr key={x.id}>
            <td>
              <Link to={x.id}>{x.name}</Link>
              <p className="text-muted">{x.email}</p>
            </td>
            <td>{x.phone || '—'}</td>
            <td>{formatDate(x.createdAt)}</td>
            <td>{x.orders}</td>
            <td>{money(x.spent)}</td>
            <td>
              <Badge status={x.isBlocked ? 'Blocked' : 'Active'} />
            </td>
            <td>
              <Link className="link" to={x.id}>
                View
              </Link>
            </td>
          </tr>
        ))}
      </Table>
      <Pager data={q.data} change={change} />
    </AdminPage>
  );
}
export function Customer() {
  const [confirm, show] = useState(false);
  const { id } = useParams(),
    [, change, url] = useFilters(),
    path = '/admin/customers/' + id,
    q = useGet(path + '?' + url),
    save = useSave();
  if (!q.data) return <Load query={q} />;
  const u = q.data;
  return (
    <AdminPage
      title={u.name}
      subtitle={'Joined ' + formatDate(u.createdAt)}
      actions={
        <>
          <Badge status={u.isBlocked ? 'Blocked' : 'Active'} />
          <button
            className={u.isBlocked ? 'pill outline-btn' : 'pill danger'}
            onClick={() => {
              save.reset();
              show(true);
            }}
          >
            {u.isBlocked ? 'Unblock' : 'Block'}
          </button>
        </>
      }
    >
      {confirm && (
        <AccessDialog
          title={(u.isBlocked ? 'Unblock ' : 'Block ') + u.name + '?'}
          text={
            u.isBlocked
              ? 'They’ll be able to log in again.'
              : 'They’ll be signed out and won’t be able to log in.'
          }
          action={u.isBlocked ? 'Unblock customer' : 'Block customer'}
          close={() => show(false)}
          save={save}
          submit={() => api.patch(path + '/block', { isBlocked: !u.isBlocked })}
        />
      )}
      <div className="grid grid-cols-2 gap-5">
        {[
          ['Orders', u.orders],
          ['Spent', money(u.spent)],
        ].map(([label, value]) => (
          <div className="panel" key={label}>
            <p className="eyebrow text-muted">{label}</p>
            <strong className="font-display text-[30px] font-normal">{value}</strong>
          </div>
        ))}
      </div>
      <div className="columns">
        <div className="stack">
          <Panel title="Orders" action={u.orders + ' orders · ' + money(u.spent) + ' spent'}>
            <Table
              headers={['Order', 'Date', 'Status', 'Total']}
              empty={!u.history.total && 'No orders yet.'}
            >
              {u.history.items.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link className="link" to={'/admin/orders/' + o.id}>
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>
                    <Badge status={o.status} admin />
                  </td>
                  <td>{money(o.pricing.total)}</td>
                </tr>
              ))}
            </Table>
            <Pager data={u.history} change={change} />
          </Panel>
          <Panel title={'Saved addresses (' + u.addresses.length + ' of 5)'}>
            <div className="fields">
              {u.addresses.map((a) => (
                <div key={a.id} className="border border-line rounded-input p-4">
                  <Address a={a} />
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <Panel title="Profile">
          <p className="break-all">
            {u.email}
            <br />
            {u.phone}
          </p>
          <p>
            {u.methods.join(' + ')} · {u.emailVerified ? 'Email confirmed' : 'Unconfirmed'}
          </p>
          Last login {formatDateTime(u.lastLoginAt) || '—'}
        </Panel>
      </div>
    </AdminPage>
  );
}
export function Admins() {
  const [role, setRole] = useState('catalog');
  const [removing, remove] = useState(null);
  const { user } = useAuth(),
    path = '/admin/admins',
    q = useGet(path),
    save = useSave(),
    [email, set] = useState('');
  if (!q.data) return <Load query={q} />;
  return (
    <AdminPage title="Admins" subtitle="People who can open this admin area">
      {removing && (
        <AccessDialog
          title={removing.role === 'catalog' ? 'Remove catalog access?' : 'Remove this admin?'}
          text="They’ll keep their customer account but lose access to the admin area."
          action={removing.role === 'catalog' ? 'Remove access' : 'Remove admin'}
          close={() => remove(null)}
          save={save}
          submit={() => api.delete(path + '/' + removing.id)}
        />
      )}
      <div className="columns">
        <Table headers={['Admin', 'Email', 'Last login', '']}>
          {q.data.map((a) => (
            <tr key={a.id}>
              <td>
                <span className="inline-grid place-items-center size-8 bg-propolis rounded-full text-wax mr-2">
                  {a.name?.[0]}
                </span>
                {a.name}{' '}
                {a.role === 'catalog' && <span className="text-xs text-muted">Catalog editor</span>}
                {a.id === user.id && (
                  <span className="rounded-full bg-wax px-2 py-1 text-xs">You</span>
                )}
              </td>
              <td>{a.email}</td>
              <td>{formatDateTime(a.lastLoginAt)}</td>
              <td>
                {a.id !== user.id && q.data.length > 1 && (
                  <button
                    className="text-error"
                    onClick={() => {
                      save.reset();
                      remove(a);
                    }}
                  >
                    Remove
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Table>
        <Panel title="Add staff">
          <Field label="Email" type="email" value={email} onChange={set} />
          <Field
            label="Access"
            value={role}
            onChange={setRole}
            options={[
              ['catalog', 'Catalog editor'],
              ['admin', 'Full administrator'],
            ]}
          />
          <p>
            They need a confirmed Madhu-Bee account.{' '}
            {role === 'catalog'
              ? 'Can manage products, stock, photos and categories only.'
              : 'Full access including customer details, refunds and staff permissions.'}
          </p>
          <button
            className="pill"
            disabled={save.isPending}
            onClick={() =>
              save.mutate(() => api.post(path, { email, role }), {
                onSuccess: () => {
                  set('');
                  setRole('catalog');
                },
              })
            }
          >
            {role === 'catalog' ? 'Add catalog editor' : 'Add admin'}
          </button>
        </Panel>
      </div>
    </AdminPage>
  );
}
const groups = {
  store: [
    'Store',
    {
      name: 'Store name',
      tagline: 'Tagline',
      legalName: 'Legal name',
      email: 'Email',
      phone: 'Phone',
      'address.line1': 'Address line 1',
      'address.line2': 'Address line 2',
      'address.city': 'City',
      'address.state': 'State',
      'address.pincode': 'Pincode',
    },
  ],
  grievance: [
    'Grievance officer',
    {
      'grievanceOfficer.name': 'Name',
      'grievanceOfficer.email': 'Email',
      'grievanceOfficer.phone': 'Phone',
    },
  ],
  shipping: [
    'Shipping',
    {
      flatFee: 'Shipping fee (₹)',
      freeAbove: 'Free shipping above (₹)',
      dispatchText: 'Dispatch text',
      deliveryText: 'Delivery text',
    },
  ],
  gst: [
    'GST & invoices',
    {
      enabled: 'GST enabled',
      gstin: 'GSTIN',
      legalName: 'Registered legal name',
      defaultRate: 'Default rate (%)',
      defaultHsn: 'Default HSN',
    },
  ],
  storefront: [
    'Storefront',
    {
      'announcement.text': 'Announcement text',
      'announcement.link': 'Announcement link',
      'announcement.isActive': 'Show announcement',
      storeOpen: 'Store open',
      closedMessage: 'Closed message',
    },
  ],
  inventory: ['Inventory', { lowStockThreshold: 'Low-stock alert level' }],
  social: [
    'Social',
    { instagram: 'Instagram link', facebook: 'Facebook link', whatsapp: 'WhatsApp number' },
  ],
};
function SettingsForm({ data }) {
  const [uploading, setUploading] = useState(false);
  const [s, set] = useState(data),
    save = useSave();
  return (
    <AdminPage
      title="Settings"
      subtitle={
        data.updatedBy
          ? 'Last updated by ' + data.updatedBy + ', ' + formatDateTime(data.updatedAt)
          : 'Store details, shipping, GST and more'
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[185px_minmax(0,1fr)]">
        <nav
          aria-label="Settings"
          className="flex gap-1 overflow-x-auto lg:sticky lg:top-5 lg:flex-col"
        >
          {Object.entries(groups).map(([key, [title]]) => (
            <a
              className="shrink-0 rounded-image hover:bg-wax px-4 py-3 font-medium"
              href={'#' + key}
              key={key}
            >
              {title}
            </a>
          ))}
        </nav>
        <div className="stack">
          {Object.entries(groups).map(([name, [title, fields]]) => {
            const group = name === 'grievance' ? 'store' : name;
            function patch(path, value) {
              const next = structuredClone(s),
                [key, sub] = path.split('.');
              if (sub) next[group][key][sub] = value;
              else next[group][key] = value;
              set(next);
            }
            return (
              <section key={name} id={name} className="panel stack scroll-mt-5">
                <h2 className="font-display text-[22px]">{title}</h2>
                <div className="fields">
                  {Object.entries(fields).map(([k, label]) => {
                    const value = k.split('.').reduce((a, b) => a[b], s[group]);
                    const Input = ['flatFee', 'freeAbove'].includes(k)
                      ? Money
                      : typeof value === 'boolean'
                        ? Toggle
                        : Field;
                    return (
                      <Input
                        key={k}
                        label={label}
                        value={value}
                        onChange={(v) => patch(k, v)}
                        type={['lowStockThreshold', 'defaultRate'].includes(k) ? 'number' : 'text'}
                        options={
                          k === 'address.state' ? ['', ...STATE_OPTIONS.map((x) => x.name)] : null
                        }
                      />
                    );
                  })}
                </div>
                {name === 'gst' && (
                  <>
                    <p className="rounded-input bg-[#f6e6c2] p-3">
                      To turn GST on, add a valid GSTIN and legal name.
                    </p>
                    Signature image
                    {s.gst.signatureImage ? (
                      <div>
                        <img alt="Signature" className="h-16" src={s.gst.signatureImage.url} />
                        <button className="link" onClick={() => patch('signatureImage', null)}>
                          Remove signature
                        </button>
                      </div>
                    ) : (
                      <Upload
                        signature
                        disabled={save.isPending}
                        onBusy={setUploading}
                        onAdd={(signatureImage) =>
                          set((prev) => ({ ...prev, gst: { ...prev.gst, signatureImage } }))
                        }
                      />
                    )}
                  </>
                )}

                {name === 'shipping' && (
                  <div className="text-sm text-muted">
                    Free shipping from {money(s.shipping.freeAbove)}. Standard fee{' '}
                    {money(s.shipping.flatFee)}.
                  </div>
                )}
                <div className="between border-t border-line pt-4">
                  <span className="text-[13px] text-muted">
                    {data.updatedAt && 'Last updated ' + formatDateTime(data.updatedAt)}
                  </span>
                  <button
                    className="pill"
                    disabled={save.isPending || uploading}
                    onClick={() =>
                      save.mutate(async () => {
                        const section =
                          name === 'grievance'
                            ? { ...data.store, grievanceOfficer: s.store.grievanceOfficer }
                            : name === 'store'
                              ? { ...s.store, grievanceOfficer: data.store.grievanceOfficer }
                              : s[group];
                        await api.put('/admin/settings', { [group]: section });
                      })
                    }
                  >
                    Save
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </AdminPage>
  );
}
export function Settings() {
  const q = useGet('/admin/settings');
  return q.data ? <SettingsForm data={q.data} /> : <Load query={q} />;
}
