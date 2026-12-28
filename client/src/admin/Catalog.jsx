import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { AdminPage } from './components/AdminPage';
import {
  Field,
  Money,
  Panel,
  Pager,
  Table,
  Toggle,
  Upload,
  slugify,
  useFilters,
  useSave,
} from './Shared';
import { Badge } from '@/pages/Orders';
import { Load, Picture, useGet } from '@/components/Store';
import { api } from '@/lib/api';
import { formatMoney as money } from '@/lib/money';
import { formatDate, formatDateTime } from '@/lib/dates';
const active = [
  ['', 'All statuses'],
  ['1', 'Active'],
  ['0', 'Inactive'],
];
export function Products() {
  const [f, change, url] = useFilters(),
    q = useGet('/admin/products?' + url, { placeholderData: (p) => p }),
    cats = useGet('/admin/categories?limit=100'),
    save = useSave(),
    navigate = useNavigate();
  if (!q.data || !cats.data) return <Load query={q.data ? cats : q} />;
  const data = q.data;
  return (
    <AdminPage
      title="Products"
      subtitle={
        data.total +
        ' products · ' +
        data.items.reduce((s, p) => s + p.variants.length, 0) +
        ' variants on this page'
      }
      actions={
        <Link className="pill" to="new">
          + Add product
        </Link>
      }
    >
      <div className="row">
        <Field
          aria-label="Search"
          placeholder="Search by name or SKU"
          value={f.q}
          onChange={(q) => change({ q })}
        />
        <Field
          aria-label="Category"
          options={[['', 'All categories'], ...cats.data.items.map((c) => [c.id, c.name])]}
          value={f.category}
          onChange={(category) => change({ category })}
        />
        <Field
          aria-label="Status"
          options={[
            ['', 'All statuses'],
            ['1', 'Published'],
            ['0', 'Draft'],
          ]}
          value={f.active}
          onChange={(active) => change({ active })}
        />
        <Field
          aria-label="Stock"
          options={[
            ['', 'All stock'],
            ['low', 'Low stock'],
            ['out', 'Out of stock'],
          ]}
          value={f.stock}
          onChange={(stock) => change({ stock })}
        />
      </div>
      <Table
        headers={[
          'Product',
          'Category',
          'Price',
          'Stock',
          'Status',
          'Featured',
          'Updated',
          'Actions',
        ]}
        empty={!data.total && 'No products yet.'}
      >
        {data.items.map((p) => {
          const path = '/admin/products/' + p.id;
          return (
            <tr key={p.id}>
              <td>
                <Link className="flex items-center gap-3 font-medium" to={path}>
                  <div className="w-12 shrink-0">
                    <Picture image={p.images[0]} />
                  </div>
                  <div>
                    {p.name}
                    <div className="text-xs text-muted">
                      {p.variants.length} {p.variants.length === 1 ? 'variant' : 'variants'}
                    </div>
                  </div>
                </Link>
              </td>
              <td>{cats.data.items.find((c) => c.id === p.category)?.name}</td>
              <td>
                {p.comingSoon ? 'Coming soon' : money(p.priceMin)}
                {p.priceMax !== p.priceMin && ' – ' + money(p.priceMax)}
              </td>
              <td>{p.variants.filter((v) => v.isActive).reduce((s, v) => s + v.stock, 0)}</td>
              <td>
                <Badge status={p.isActive ? 'Published' : 'Draft'} />
                {p.isSample && <p>Sample · checkout off</p>}
              </td>
              <td>{p.isFeatured ? '★ Yes' : 'No'}</td>
              <td>{formatDate(p.updatedAt)}</td>
              <td>
                <Link className="link" to={path}>
                  Edit
                </Link>
                <details name="product-menu" className="relative">
                  <summary aria-label="More actions">
                    <span className="lg:hidden link">More actions</span>
                    <span className="hidden lg:inline">•••</span>
                  </summary>
                  <div className="stack items-start gap-3 bg-surface shadow-float p-4 rounded-panel absolute z-10 right-5 min-w-36">
                    <button
                      onClick={() =>
                        save.mutate(async () =>
                          navigate('/admin/products/' + (await api.post(path + '/duplicate')).id),
                        )
                      }
                    >
                      Duplicate
                    </button>
                    <button
                      onClick={() =>
                        save.mutate(() => api.patch(path + '/publish', { isActive: !p.isActive }))
                      }
                    >
                      {p.isActive ? 'Unpublish' : 'Publish'}
                    </button>
                    <button
                      className="text-error"
                      onClick={() =>
                        window.confirm('Delete ' + p.name + '?') &&
                        save.mutate(() => api.delete(path))
                      }
                    >
                      Delete
                    </button>
                  </div>
                </details>
              </td>
            </tr>
          );
        })}
      </Table>
      <Pager data={data} change={change} />
    </AdminPage>
  );
}
function Actions({ path, item: x, edit }) {
  const save = useSave();
  return (
    <div className="flex flex-wrap gap-3 text-[13px]">
      <button className="link" onClick={edit}>
        Edit
      </button>
      <button
        onClick={() =>
          save.mutate(() => api.put(path + '/' + x.id, { ...x, isActive: !x.isActive }))
        }
      >
        {x.isActive ? 'Deactivate' : 'Activate'}
      </button>
      <button
        className="text-error"
        onClick={() =>
          window.confirm('Delete ' + (x.name || x.code) + '?') &&
          save.mutate(() => api.delete(path + '/' + x.id))
        }
      >
        Delete
      </button>
    </div>
  );
}
const blank = { name: '', slug: '', description: '', sortOrder: 0, isActive: true, image: null };
export function Categories() {
  const [uploading, setUploading] = useState(false);
  const nameInput = useRef(null);
  const path = '/admin/categories',
    q = useGet(path + '?limit=100'),
    [c, set] = useState(blank),
    save = useSave();
  if (!q.data) return <Load query={q} />;
  const patch = (x) => set({ ...c, ...x });
  function openEditor(category) {
    if (uploading || save.isPending) return;
    set(category);
    nameInput.current?.focus({ preventScroll: true });
    nameInput.current?.scrollIntoView({ block: 'center' });
  }
  return (
    <AdminPage
      title="Categories"
      subtitle="How the shop is organised"
      actions={
        <button
          className="pill"
          disabled={uploading || save.isPending}
          onClick={() => openEditor(blank)}
        >
          + Add category
        </button>
      }
    >
      <div className="columns">
        <Table
          headers={['Category', 'Products', 'Sort', 'Status', 'Actions']}
          empty={!q.data.total && 'No categories yet.'}
        >
          {q.data.items.map((x) => (
            <tr key={x.id}>
              <td>
                <div className="flex items-center gap-3">
                  <div className="w-12">
                    <Picture image={x.image} />
                  </div>
                  <div>
                    {x.name}
                    <p className="text-xs text-muted">/shop/{x.slug}</p>
                  </div>
                </div>
              </td>
              <td>{x.productCount}</td>
              <td>{x.sortOrder}</td>
              <td>
                <Badge status={x.isActive ? 'Active' : 'Inactive'} />
              </td>
              <td>
                <Actions path={path} item={x} edit={() => openEditor(x)} />
              </td>
            </tr>
          ))}
        </Table>
        <Panel title={c.id ? 'Edit category' : 'Add category'}>
          <Field
            ref={nameInput}
            label="Name *"
            value={c.name}
            onChange={(name) =>
              patch({
                name,
                ...((!c.slug || c.slug === slugify(c.name)) && { slug: slugify(name) }),
              })
            }
          />
          <Field label="Page address *" value={c.slug} onChange={(slug) => patch({ slug })} />
          <Field
            type="textarea"
            label="Description"
            value={c.description}
            onChange={(description) => patch({ description })}
          />
          <Field
            type="number"
            label="Sort order"
            value={c.sortOrder}
            onChange={(sortOrder) => patch({ sortOrder })}
          />
          {c.image ? (
            <div className="between">
              <div className="w-20">
                <Picture image={c.image} />
              </div>
              <button className="link" onClick={() => patch({ image: null })}>
                Remove
              </button>
            </div>
          ) : (
            <Upload
              key={c.id || 'new'}
              disabled={save.isPending}
              onBusy={setUploading}
              onAdd={(image) => set((prev) => (prev.id === c.id ? { ...prev, image } : prev))}
            />
          )}
          <Toggle label="Active" value={c.isActive} onChange={(isActive) => patch({ isActive })} />
          <button
            className="pill"
            disabled={save.isPending || uploading}
            onClick={() =>
              save.mutate(async () => {
                if (c.id) await api.put(path + '/' + c.id, c);
                else await api.post(path, c);
                set(blank);
              })
            }
          >
            Save category
          </button>
        </Panel>
      </div>
    </AdminPage>
  );
}
const offer = (c) =>
  c.type === 'free_shipping'
    ? 'Free shipping'
    : c.type === 'flat'
      ? money(c.value) + ' off'
      : (c.value ?? 0) + '% off' + (c.maxDiscount ? ', up to ' + money(c.maxDiscount) : '');
const state = (c, now) =>
  !c.isActive
    ? 'Inactive'
    : new Date(c.startsAt) > now
      ? 'Scheduled'
      : c.endsAt && new Date(c.endsAt) < now
        ? 'Expired'
        : c.usageLimit && c.usedCount >= c.usageLimit
          ? 'Used up'
          : 'Active';
const path = '/admin/coupons';
export function Coupons() {
  const [f, change, url] = useFilters(),
    q = useGet(path + '?' + url, { placeholderData: (p) => p }),
    navigate = useNavigate();
  const [now] = useState(() => new Date());
  if (!q.data) return <Load query={q} />;
  return (
    <AdminPage
      title="Coupons"
      subtitle="Discount codes"
      actions={
        <Link className="pill" to="new">
          + Create coupon
        </Link>
      }
    >
      <div className="row">
        <Field
          aria-label="Search by code"
          placeholder="Search by code"
          value={f.q}
          onChange={(q) => change({ q })}
        />
        <Field
          aria-label="Status"
          options={active}
          value={f.active}
          onChange={(active) => change({ active })}
        />
      </div>
      <Table
        headers={['Code', 'Offer', 'Minimum', 'Uses', 'Per customer', 'Valid', 'Status', 'Actions']}
        empty={!q.data.total && 'No coupons yet.'}
      >
        {q.data.items.map((c) => (
          <tr key={c.id}>
            <td>
              <Link to={c.id} className="font-semibold">
                {c.code}
              </Link>
              {c.firstOrderOnly && <p className="text-xs text-muted">First orders only</p>}
            </td>
            <td>{offer(c)}</td>
            <td>{money(c.minSubtotal)}</td>
            <td>
              {c.usedCount} / {c.usageLimit || 'unlimited'}
            </td>
            <td>{c.perUserLimit}</td>
            <td>
              {formatDate(c.startsAt) || 'Any time'} – {formatDate(c.endsAt) || 'No end'}
            </td>
            <td>
              <Badge status={state(c, now)} />
            </td>
            <td>
              <Actions item={c} path={path} edit={() => navigate(c.id)} />
              <Link className="link" to={'/admin/orders?status=all&coupon=' + c.code}>
                View orders
              </Link>
            </td>
          </tr>
        ))}
      </Table>
      <Pager data={q.data} change={change} />
    </AdminPage>
  );
}
const initial = {
  type: 'percent',
  code: '',
  value: 10,
  minSubtotal: 0,
  perUserLimit: 1,
  isActive: true,
  firstOrderOnly: false,
};
function CouponForm({ initial }) {
  const [c, set] = useState(initial),
    save = useSave(),
    navigate = useNavigate();
  const field = (key, label, Input = Field, props = {}) => (
    <Input
      key={key}
      label={label}
      value={c[key]}
      onChange={(v) => set({ ...c, [key]: v })}
      {...props}
    />
  );
  const submit = () =>
    save.mutate(async () => {
      const data = {
        ...c,
        maxDiscount: c.type === 'percent' ? c.maxDiscount : null,
        value: c.type === 'free_shipping' ? 0 : c.value,
      };
      if (c.id) await api.put(path + '/' + c.id, data);
      else await api.post(path, data);
      navigate(path);
    });
  return (
    <AdminPage
      title={c.id ? c.code : 'Create coupon'}
      subtitle={c.id ? 'Used ' + c.usedCount + ' times' : 'Coupons / New'}
      actions={
        <>
          <Link to={path}>Cancel</Link>
          <button className="pill" disabled={save.isPending} onClick={submit}>
            Save
          </button>
        </>
      }
    >
      <div className="columns">
        <div className="stack">
          <Panel title="Code">
            <div className="fields">
              {field('code', 'Code *', Field, { maxLength: 20 })}
              <div className="min-w-0">
                {field('description', 'Description shown to customers', Field, {
                  type: 'textarea',
                  rows: 2,
                  maxLength: 120,
                  'aria-describedby': 'coupon-length',
                })}
                <p id="coupon-length" className="mt-1 text-right text-xs text-muted">
                  {c.description?.length ?? 0} / 120
                </p>
              </div>
            </div>
          </Panel>
          <Panel title="Offer">
            <fieldset className="grid gap-3 md:grid-cols-3">
              <legend className="text-[13px] font-medium mb-2">Type *</legend>
              {[
                ['percent', 'Percent off', '10%'],
                ['flat', 'Flat amount off', '₹100'],
                ['free_shipping', 'Free shipping', 'Shipping on us'],
              ].map(([key, label, sample]) => (
                <label
                  key={key}
                  className={
                    'rounded-input p-4 border cursor-pointer ' +
                    (c.type === key ? 'border-propolis bg-ivory' : 'border-line')
                  }
                >
                  <input
                    type="radio"
                    name="type"
                    value={key}
                    checked={c.type === key}
                    onChange={() => set({ ...c, type: key, value: key === 'percent' ? 10 : 0 })}
                  />{' '}
                  <b className="text-[13px]">{label}</b>
                  <p className="text-muted text-xs ml-4 mt-1">{sample}</p>
                </label>
              ))}
            </fieldset>
            <div className="fields">
              {c.type === 'percent' ? (
                <>
                  {field('value', 'Percent *', Field, { type: 'number' })}
                  {field('maxDiscount', 'Maximum discount (₹)', Money)}
                </>
              ) : (
                c.type === 'flat' && field('value', 'Amount (₹) *', Money)
              )}
              {field('minSubtotal', 'Minimum order subtotal (₹)', Money)}
            </div>
          </Panel>
          <Panel title="Dates & usage limits">
            <div className="fields">
              {['startsAt', 'endsAt'].map((k) =>
                field(k, k === 'startsAt' ? 'Starts (IST)' : 'Ends (IST)', Field, {
                  type: 'datetime-local',
                  value: c[k]
                    ? new Date(+new Date(c[k]) + 19800000).toISOString().slice(0, 16)
                    : '',
                  onChange: (x) => set({ ...c, [k]: x ? x + '+05:30' : null }),
                }),
              )}
              {field('usageLimit', 'Total uses allowed', Field, {
                type: 'number',
                placeholder: 'Unlimited',
              })}
              {field('perUserLimit', 'Uses per customer', Field, { type: 'number' })}
            </div>
            <div className="between">
              {field('firstOrderOnly', 'First order only', Toggle)}
              {field('isActive', 'Active', Toggle)}
            </div>
          </Panel>
        </div>
        <section className="stack wrap-anywhere bg-propolis text-ivory rounded-panel p-5">
          <span className="eyebrow text-honey">How customers see it</span>
          <div className="bg-surface rounded-input p-4 text-propolis">
            <b>{c.code?.toUpperCase() || 'Coupon code'}</b>
            <p>{c.description || offer(c)}</p>
          </div>
          <p>
            {offer(c)}
            {c.minSubtotal > 0 && ', on orders above ' + money(c.minSubtotal)}.{' '}
            {c.firstOrderOnly && 'First order only. '}
            {c.perUserLimit} per customer.{' '}
            {c.endsAt && 'Valid until ' + formatDateTime(c.endsAt) + '.'}
          </p>
          {c.id && (
            <Link
              className="link text-honey"
              to={'/admin/orders?status=all&coupon=' + initial.code}
            >
              View orders
            </Link>
          )}
        </section>
      </div>
    </AdminPage>
  );
}
export function CouponEditor() {
  const { id } = useParams(),
    q = useGet(path + '/' + id, { enabled: id !== 'new' });
  return id !== 'new' && !q.data ? (
    <Load query={q} />
  ) : (
    <CouponForm key={id} initial={id === 'new' ? initial : q.data} />
  );
}
