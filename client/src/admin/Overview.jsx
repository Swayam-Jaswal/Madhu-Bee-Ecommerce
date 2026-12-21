import { useState } from 'react';
import { Link } from 'react-router';
import { AdminPage } from './components/AdminPage';
import { Panel, Table } from './Shared';
import { Badge } from '@/pages/Orders';
import { Load, useGet } from '@/components/Store';
import { formatMoney as money } from '@/lib/money';
import { formatDate } from '@/lib/dates';
import { useAuth } from '@/hooks/useAuth';
function Chart({ days, metric }) {
  const [hover, set] = useState(null),
    [table, toggle] = useState(false);
  const max = Math.max(...days.map((d) => d[metric]), 1);
  const fmt = (d) => (metric === 'revenue' ? money(d.revenue) : d.orders);
  const title = metric === 'orders' ? 'Orders' : 'Revenue';
  return (
    <Panel
      title={title}
      action={
        <button className="link" onClick={() => toggle(!table)}>
          {table ? 'Show chart' : 'Show as table'}
        </button>
      }
    >
      {table ? (
        <Table headers={['Date', title]}>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{formatDate(d.date)}</td>
              <td>{fmt(d)}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <>
          <span className="h-5 text-muted">
            {hover ? formatDate(hover.date) + ' · ' + fmt(hover) : 'Daily ' + metric}
          </span>
          <div className="flex h-40 items-end gap-[2px] border-b border-line bg-[linear-gradient(#e4d9c6_1px,transparent_1px)] bg-size-[100%_25%]">
            {days.map((d) => (
              <button
                key={d.date}
                aria-label={formatDate(d.date) + ' ' + fmt(d)}
                onMouseEnter={() => set(d)}
                onFocus={() => set(d)}
                className="flex h-full flex-1 items-end hover:bg-wax"
              >
                <span
                  className={
                    'w-full rounded-t-sm ' +
                    (metric === 'orders' ? 'bg-chart-orders' : 'bg-amber-mid')
                  }
                  style={{ height: (d[metric] / max) * 100 + '%' }}
                />
              </button>
            ))}
          </div>
          <div className="between text-xs text-muted">
            {formatDate(days[0].date)}
            <span>{formatDate(days.at(-1).date)}</span>
          </div>
        </>
      )}
    </Panel>
  );
}
export default function Overview() {
  const [range, set] = useState('30d'),
    q = useGet('/admin/stats?range=' + range, { placeholderData: (p) => p }),
    { user } = useAuth();
  const [now] = useState(() => Date.now());
  if (!q.data) return <Load query={q} />;
  const d = q.data;
  return (
    <AdminPage
      title="Overview"
      subtitle={'Namaste, ' + user.name.split(' ')[0] + '. Here’s how the shop is doing.'}
      actions={
        <div className="tabs">
          {['today', '7d', '30d', '90d'].map((r) => (
            <button key={r} aria-pressed={r === range} onClick={() => set(r)}>
              {r === 'today' ? 'Today' : r.slice(0, -1) + ' days'}
            </button>
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-[repeat(auto-fit,minmax(165px,1fr))] gap-3.5">
        {Object.entries({
          Revenue: money(d.revenue),
          Orders: d.orders,
          'Average order value': money(d.average),
          'New customers': d.newCustomers,
          Refunds: d.refunds.count + ' · ' + money(d.refunds.amount),
        }).map(([k, v]) => (
          <div className="panel stack gap-2" key={k}>
            <span className="text-[13px] text-muted">{k}</span>
            <span className="font-display text-[32px] leading-tight">{v}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Chart key={range} days={d.days} metric="revenue" />
        <Chart key={'o' + range} days={d.days} metric="orders" />
      </div>
      <div className="columns">
        <Panel
          title="To ship"
          action={
            <Link className="link" to="orders">
              View all
            </Link>
          }
        >
          {!d.toShip.length && 'Nothing to ship right now.'}
          {d.toShip.map((o) => (
            <Link key={o.id} className="between" to={'orders/' + o.id}>
              <b>{o.orderNumber}</b>
              {o.customer.name} · {o.items.reduce((s, l) => s + l.qty, 0)} items
              <span>{money(o.pricing.total)}</span>
              <span>
                {formatDate(o.payment.paidAt)} ·{' '}
                {Math.max(0, Math.floor((now - Date.parse(o.payment.paidAt)) / 86400000))} days
              </span>
            </Link>
          ))}
        </Panel>
        <Panel title="Needs attention">
          {!d.attention.length && 'No orders need attention.'}
          {d.attention.map((o) => (
            <Link className="text-error" key={o.id} to={'orders/' + o.id}>
              {o.orderNumber} · {o.needsAttention.replaceAll('_', ' ')} · {formatDate(o.createdAt)}
            </Link>
          ))}
        </Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Low stock">
          {!d.lowStock.length && 'No low-stock items.'}
          {d.lowStock.map((v) => (
            <Link key={v.sku} to={'products/' + v._id}>
              {v.name} · {v.label.join(' / ')}
              <div className="between text-xs text-muted">
                {v.sku}
                <b>{v.stock} left</b>
              </div>
            </Link>
          ))}
        </Panel>
        <Panel title="Top products">
          {!d.products.length && 'No sales in this period.'}
          {d.products.map((x) => (
            <Link key={x._id} className="between" to={'products/' + x._id}>
              {x.name}
              <b>{x.units} units</b>
            </Link>
          ))}
        </Panel>
        <Panel title="Top coupons">
          {!d.coupons.length && 'No coupon uses in this period.'}
          {d.coupons.map((x) => (
            <p key={x._id}>
              {x._id} · {x.uses} uses · {money(x.discount)}
            </p>
          ))}
        </Panel>
      </div>
      <Panel title="Recent orders">
        <Table
          headers={['Order', 'Customer', 'Total', 'Status', 'Date']}
          empty={!d.recent.length && 'No orders yet.'}
        >
          {d.recent.map((o) => (
            <tr key={o.id}>
              <td>
                <Link to={'orders/' + o.id}>{o.orderNumber}</Link>
              </td>
              <td>{o.customer.name}</td>
              <td>{money(o.pricing.total)}</td>
              <td>
                <Badge status={o.status} admin />
              </td>
              <td>{formatDate(o.createdAt)}</td>
            </tr>
          ))}
        </Table>
      </Panel>
    </AdminPage>
  );
}
