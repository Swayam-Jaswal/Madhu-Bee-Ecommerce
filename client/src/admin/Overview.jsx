import { useState } from 'react';
import { Link } from 'react-router';
import { AdminPage } from './components/AdminPage';
import { Panel, Table } from './Shared';
import { Badge } from '@/pages/Orders';
import { Load, useGet } from '@/components/Store';
import { formatMoney as money } from '@/lib/money';
import { formatDate } from '@/lib/dates';
import { useAuth } from '@/hooks/useAuth';
function Chart({ days }) {
  const [hover, set] = useState(null),
    [table, toggle] = useState(false);
  return (
    <Panel
      title="Revenue and orders per day"
      action={
        <button className="link" onClick={() => toggle(!table)}>
          {table ? 'Show chart' : 'Show as table'}
        </button>
      }
    >
      {table ? (
        <Table headers={['Date', 'Revenue', 'Orders']}>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{formatDate(d.date)}</td>
              <td>{money(d.revenue)}</td>
              <td>{d.orders}</td>
            </tr>
          ))}
        </Table>
      ) : (
        <>
          <div className="-mt-5 text-xs text-muted" aria-live="polite">
            {hover
              ? formatDate(hover.date) +
                ' · ' +
                money(hover.revenue) +
                ' · ' +
                hover.orders +
                ' orders'
              : 'Select a day to see its numbers'}
          </div>
          {['revenue', 'orders'].map((k) => {
            const max = Math.max(k === 'revenue' ? 100 : 1, ...days.map((d) => d[k]));
            const revenue = k === 'revenue';
            return (
              <div className="stack gap-2" key={k}>
                <b className="text-xs capitalize">{k}</b>
                <div className="flex gap-3">
                  <div className="stack min-w-10 shrink-0 justify-between text-right text-[11px] text-muted">
                    {revenue ? money(max) : max}
                    <span>0</span>
                  </div>
                  <div
                    className={
                      'flex flex-1 min-w-0 items-end border-b border-line bg-[linear-gradient(#e4d9c6_1px,transparent_1px)] bg-size-[100%_25%] ' +
                      (days.length > 31 ? 'gap-px lg:gap-1 ' : 'gap-1 ') +
                      (revenue ? 'h-44' : 'h-24')
                    }
                  >
                    {days.map((d) => (
                      <button
                        key={d.date}
                        aria-label={
                          formatDate(d.date) + ' ' + (revenue ? money(d[k]) : d[k] + ' orders')
                        }
                        onMouseEnter={() => set(d)}
                        onClick={() => set(d)}
                        onFocus={() => set(d)}
                        className="flex h-full min-w-0 flex-1 items-end justify-center hover:bg-wax"
                      >
                        <span
                          className={
                            'w-full max-w-20 rounded-t-sm ' +
                            (revenue ? 'bg-amber-mid' : 'bg-chart-orders')
                          }
                          style={{ height: (d[k] / max) * 100 + '%' }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
          <div className="between ml-14 text-xs text-muted">
            {days
              .filter((_, i) => i % Math.ceil(days.length / 4) === 0 || i === days.length - 1)
              .map((d) => (
                <span key={d.date}>{formatDate(d.date).slice(0, -5)}</span>
              ))}
          </div>
        </>
      )}
    </Panel>
  );
}
export default function Overview({ unread }) {
  const [range, set] = useState('30d'),
    q = useGet('/admin/stats?range=' + range, { refetchInterval: 60000, staleTime: 15000 }),
    { user } = useAuth();
  const now = q.dataUpdatedAt;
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
      <div className="between">
        <div className="flex flex-wrap gap-3">
          <Link className="pill" to="products/new">
            + Add candle
          </Link>
          <Link className="pill outline-btn" to="orders">
            Manage orders
          </Link>
          <Link className="pill outline-btn" to="support">
            Support {unread > 0 && '(' + unread + ' unread)'}
          </Link>
        </div>
        <button className="link" disabled={q.isFetching} onClick={() => q.refetch()}>
          {q.isFetching ? 'Refreshing…' : 'Refresh figures'}
        </button>
      </div>
      {q.isRefetchError && <p role="alert">Refresh failed. Showing the last successful result.</p>}
      <p className="text-xs text-muted">
        India time · Revenue includes paid, shipped and delivered orders. Refunds are counted when
        processed.
      </p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(165px,100%),1fr))] gap-3.5">
        {Object.entries({
          Revenue: money(d.revenue),
          Orders: d.orders,
          'Average order value': money(d.average),
          'New customers': d.newCustomers,
          Refunds: d.refunds.count,
        }).map(([k, v]) => (
          <div className="panel stack gap-2" key={k}>
            <span className="text-[13px] text-muted">{k}</span>
            <span className="font-display text-[clamp(22px,2vw,32px)] leading-tight break-words">
              {v}
            </span>
            {k === 'Refunds' && (
              <span className="text-xs text-muted">{money(d.refunds.amount)} refunded</span>
            )}
          </div>
        ))}
      </div>
      <Chart key={range} days={d.days} />
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <Panel
          title="To ship · oldest first"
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
      <div className="grid gap-4 xl:grid-cols-3">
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
