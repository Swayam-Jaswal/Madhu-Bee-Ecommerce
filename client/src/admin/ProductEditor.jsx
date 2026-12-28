import { useState } from 'react';
import { Link, useNavigate, useParams, useBeforeUnload, useBlocker } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AdminPage } from './components/AdminPage';
import {
  Field,
  Money,
  Panel,
  Reorder,
  Table,
  Toggle,
  Upload,
  problem,
  slugify,
  useSave,
  replaceAt,
  removeAt,
} from './Shared';
import { Load, useGet, Picture } from '@/components/Store';
import { api } from '@/lib/api';
import { formatMoney as money } from '@/lib/money';
import { formatDate } from '@/lib/dates';
const variant = {
  optionValues: [],
  sku: '',
  price: null,
  mrp: null,
  stock: 0,
  weightGrams: null,
  isActive: true,
};
const blank = {
  name: '',
  packSize: 1,
  slug: '',
  category: '',
  genericName: 'Beeswax candle',
  specs: { waxType: '100% pure Himalayan beeswax' },
  highlights: [],
  tags: [],
  images: [],
  options: [],
  variants: [variant],
  isActive: false,
  isFeatured: false,
  sortOrder: 0,
  gstRate: 5,
  hsnCode: '3406',
  countryOfOrigin: 'India',
};
function PriceAndStock({ p, patch }) {
  const item = p.variants[0];
  const change = (data) => patch({ variants: [{ ...item, ...data }] });
  return (
    <Panel n="3" title="Price & stock">
      <Toggle
        label="Coming soon"
        value={p.comingSoon}
        onChange={(comingSoon) => patch({ comingSoon })}
      />
      {p.comingSoon && (
        <p className="text-muted">
          Publish a preview with no price or purchase button. Keep stock at zero. Turn this off when
          you are ready to sell.
        </p>
      )}
      <div className="fields">
        <Money
          label="Selling price (₹)"
          aria-label="Price ₹"
          value={item.price || null}
          placeholder="e.g. 499"
          onChange={(price) =>
            change({ price, ...(!item.mrp || item.mrp === item.price ? { mrp: price } : {}) })
          }
        />
        <Money
          label="MRP on the pack (₹)"
          aria-label="MRP ₹"
          value={item.mrp || null}
          onChange={(mrp) => change({ mrp })}
        />
        <Field
          label="Stock available"
          aria-label="Stock"
          type="number"
          min={0}
          value={item.stock}
          onChange={(stock) => change({ stock })}
        />
        <Field
          label="Net weight (grams)"
          aria-label="Weight g"
          type="number"
          min={1}
          value={item.weightGrams || null}
          onChange={(weightGrams) => change({ weightGrams })}
        />
      </div>
      <p className="text-muted">
        MRP follows the selling price until you change it. Stock counts the number of packs you can
        sell.
      </p>
      <details>
        <summary className="link">Product code & extra details</summary>
        <div className="fields mt-4">
          <Field
            label="Stock code (SKU)"
            aria-label="SKU"
            value={item.sku}
            maxLength={32}
            onChange={(sku) => change({ sku: sku.toUpperCase() })}
          />
          <Field
            label="Dimensions"
            value={item.dimensions}
            onChange={(dimensions) => change({ dimensions })}
          />
          <Field
            label="Burn time (hours)"
            type="number"
            value={item.burnTimeHours}
            onChange={(burnTimeHours) => change({ burnTimeHours })}
          />
          <Toggle
            label="Active"
            value={item.isActive}
            onChange={(isActive) => change({ isActive })}
          />
        </div>
      </details>
      <div className="between">
        <span className="text-muted">Offer different sizes or colours?</span>
        <button
          className="link"
          onClick={() => patch({ options: [{ name: '', values: [{ value: '' }] }] })}
        >
          + Add option
        </button>
      </div>
    </Panel>
  );
}
function Variants({ p, patch }) {
  const { options, variants } = p;
  const opt = (i, data) => patch({ options: replaceAt(options, i, { ...options[i], ...data }) });
  const edit = (i, k, v) => patch({ variants: replaceAt(variants, i, { ...variants[i], [k]: v }) });
  function generate() {
    if (options.some((o) => !o.name || !o.values.length || o.values.some((v) => !v.value)))
      return toast.error('Finish the option names and values first.');
    if (options.reduce((n, o) => n * o.values.length, 1) > 200)
      return toast.error('Use up to 200 combinations.');
    const rows = options.reduce(
      (xs, o) => xs.flatMap((a) => o.values.map((v) => [...a, v.value])),
      [[]],
    );
    patch({
      variants: rows.map((values, i) => {
        const old = variants.find((v) => JSON.stringify(v.optionValues) === JSON.stringify(values));
        return (
          old ?? {
            ...variant,
            optionValues: values,
            sku:
              slugify([p.slug, ...values].join('-'))
                .toUpperCase()
                .slice(0, 26) +
              '-' +
              (i + 1),
          }
        );
      }),
    });
  }
  const columns = {
    price: 'Price ₹',
    mrp: 'MRP ₹',
    stock: 'Stock',
    weightGrams: 'Weight g',
    burnTimeHours: 'Burn h',
    dimensions: 'Dimensions',
  };
  return (
    <Panel title="Options & variants" n="3">
      <Toggle
        label="Coming soon"
        value={p.comingSoon}
        onChange={(comingSoon) => patch({ comingSoon })}
      />
      {options.map((o, i) => (
        <div className="stack rounded-input bg-wax p-4" key={i}>
          <div className="between">
            <Field label="Option name" value={o.name} onChange={(name) => opt(i, { name })} />
            <button className="link" onClick={() => patch({ options: removeAt(options, i) })}>
              Remove option
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            {o.values.map((x, j) => (
              <div key={j} className="flex max-w-52 items-center gap-2">
                <input
                  aria-label={'Option value ' + (j + 1)}
                  className="box w-full"
                  value={x.value}
                  onChange={(e) =>
                    opt(i, { values: replaceAt(o.values, j, { ...x, value: e.target.value }) })
                  }
                />
                {/^colou?r$/i.test(o.name) && (
                  <input
                    aria-label="Swatch"
                    className="w-10 shrink-0"
                    type="color"
                    value={x.swatch || '#e3b04b'}
                    onChange={(e) =>
                      opt(i, { values: replaceAt(o.values, j, { ...x, swatch: e.target.value }) })
                    }
                  />
                )}
                <button
                  aria-label="Remove value"
                  onClick={() => opt(i, { values: removeAt(o.values, j) })}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              className="link h-11"
              onClick={() =>
                opt(i, {
                  values: [
                    ...o.values,
                    { value: '', swatch: /^colou?r$/i.test(o.name) ? '#e3b04b' : null },
                  ],
                })
              }
            >
              + Add value
            </button>
          </div>
        </div>
      ))}
      <div className="between">
        {options.length < 3 && (
          <button
            className="link"
            onClick={() => patch({ options: [...options, { name: '', values: [{ value: '' }] }] })}
          >
            + Add option
          </button>
        )}
        <button className="pill outline-btn" onClick={generate}>
          Generate variants
        </button>
      </div>
      <p className="text-sm text-muted">
        Generate variants after changing options. Variants that have been ordered are switched off
        instead of removed.
      </p>
      <div className="variant-editor">
        <Table
          stack={false}
          headers={['Variant', 'SKU', ...Object.values(columns), 'Active', 'Remove']}
        >
          {variants.map((v, i) => (
            <tr key={i}>
              <td>{v.optionValues.join(' / ') || 'Default'}</td>
              <td>
                <div className="md:w-40">
                  <span className="md:hidden">SKU *</span>
                  <Field
                    aria-label="SKU"
                    value={v.sku}
                    onChange={(x) => edit(i, 'sku', x.toUpperCase())}
                  />
                </div>
              </td>
              {Object.entries(columns).map(([k, label]) => {
                const Input = ['price', 'mrp'].includes(k) ? Money : Field;
                return (
                  <td key={k}>
                    <div className="md:w-24">
                      <span className="md:hidden">
                        {label}
                        {['price', 'mrp', 'stock', 'weightGrams'].includes(k) && ' *'}
                      </span>
                      <Input
                        aria-label={label}
                        type={Input === Money || k === 'dimensions' ? 'text' : 'number'}
                        value={v[k]}
                        onChange={(x) => edit(i, k, x)}
                      />
                    </div>
                  </td>
                );
              })}
              <td>
                <Toggle
                  aria-label="Active"
                  label="Active"
                  value={v.isActive}
                  onChange={(x) => edit(i, 'isActive', x)}
                />
              </td>
              <td>
                <button
                  aria-label="Remove variant"
                  className="size-11 md:size-auto text-xl text-error"
                  disabled={variants.length === 1}
                  onClick={() => patch({ variants: removeAt(variants, i) })}
                >
                  ×
                </button>
              </td>
            </tr>
          ))}
        </Table>
      </div>
      {variants.length > 1 && (
        <div className="flex flex-wrap gap-4">
          Apply first row to all{' '}
          {Object.keys(columns)
            .slice(0, 4)
            .map((k) => (
              <button
                key={k}
                className="link"
                onClick={() =>
                  patch({ variants: variants.map((v) => ({ ...v, [k]: variants[0][k] })) })
                }
              >
                {columns[k]}
              </button>
            ))}
        </div>
      )}
    </Panel>
  );
}
const suggestedSku = (name) => slugify(name).slice(0, 26).toUpperCase();
function Editor({ initial, categories }) {
  const [p, set] = useState(() => ({
    ...initial,
    variants: initial.variants.filter((v) => !v.retired),
  }));
  const [newCategory, setNewCategory] = useState(null);
  const qc = useQueryClient();
  const addCategory = useSave();
  const [dirty, mark] = useState(false);
  const [uploading, setUploading] = useState(false);
  const save = useSave(),
    navigate = useNavigate();
  useBeforeUnload((e) => {
    if (dirty || uploading) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  useBlocker(
    () =>
      uploading ||
      (dirty && !save.isPending && !window.confirm('Discard unsaved changes to this candle?')),
  );
  const patch = (data) => {
    mark(true);
    set((prev) => ({ ...prev, ...data }));
  };
  const field = (key, label, props = {}) => (
    <Field
      key={key}
      label={label}
      value={p[key]}
      onChange={(x) =>
        patch({
          [key]: x,
          ...(key === 'name' &&
            !p.id &&
            p.variants.length === 1 &&
            !p.options.length &&
            (!p.variants[0].sku || p.variants[0].sku === suggestedSku(p.name)) && {
              variants: [{ ...p.variants[0], sku: suggestedSku(x) }],
            }),
          ...(key === 'name' && (!p.slug || p.slug === slugify(p.name)) && { slug: slugify(x) }),
        })
      }
      {...props}
    />
  );
  const path = '/admin/products';
  const update = () =>
    save.mutate(async () => {
      const data = {
        ...p,
        packSize: p.packSize ?? 1,
        tags: p.tags.map((t) => t.trim()).filter(Boolean),
        images: p.images.map((img) => ({ ...img, alt: img.alt?.trim() || p.name })),
        variants: p.variants.map((v) => ({
          ...v,
          price: v.price ?? 0,
          mrp: v.mrp ?? v.price ?? 0,
          stock: v.stock ?? 0,
          weightGrams: v.weightGrams ?? 0,
        })),
        options: p.options.map((o) => ({
          ...o,
          values: o.values.map((x) => ({
            ...x,
            swatch: /^colou?r$/i.test(o.name) ? x.swatch || '#e3b04b' : null,
          })),
        })),
      };
      const result = p.id ? await api.put(path + '/' + p.id, data) : await api.post(path, data);
      set({ ...result, variants: result.variants.filter((v) => !v.retired) });
      mark(false);
      navigate(path + '/' + result.id, { replace: true });
    });
  return (
    <AdminPage
      title={p.name || 'New product'}
      subtitle={
        dirty
          ? 'Unsaved changes'
          : p.id
            ? p.soldCount +
              ' sold · Created ' +
              formatDate(p.createdAt) +
              ' · Updated ' +
              formatDate(p.updatedAt)
            : 'Products / New product'
      }
      actions={
        <>
          <Link to={path} className="link">
            Products
          </Link>
          {p.id && (
            <>
              <a
                className="pill outline-btn"
                href={'/products/' + initial.slug + '?preview=1'}
                target="_blank"
                rel="noreferrer"
              >
                View on site ↗
              </a>
              <button
                className="link"
                disabled={dirty || save.isPending || uploading}
                onClick={() =>
                  save.mutate(async () =>
                    navigate(path + '/' + (await api.post(path + '/' + p.id + '/duplicate')).id),
                  )
                }
              >
                Duplicate
              </button>
              <button
                className="text-error"
                disabled={dirty || save.isPending || uploading}
                onClick={() =>
                  window.confirm('Delete this product?') &&
                  save.mutate(async () => {
                    const detail = path + '/' + p.id;
                    await api.delete(detail);
                    qc.removeQueries({ queryKey: ['store', detail], exact: true });
                    navigate(path, { replace: true });
                  })
                }
              >
                Delete
              </button>
            </>
          )}
          <button className="pill" disabled={save.isPending || uploading} onClick={update}>
            Save
          </button>
        </>
      }
    >
      {dirty && (
        <div className="between bg-[#f6e6c2] rounded-input py-3 px-5">
          <strong>You have unsaved changes.</strong>
          <div className="flex gap-3">
            <button
              className="pill outline-btn"
              disabled={save.isPending || uploading}
              onClick={() => {
                set({ ...initial, variants: initial.variants.filter((v) => !v.retired) });
                mark(false);
                save.reset();
              }}
            >
              Discard
            </button>
            <button className="pill" disabled={save.isPending || uploading} onClick={update}>
              Save changes
            </button>
          </div>
        </div>
      )}
      {save.error && (
        <p role="alert" className="text-error">
          {problem(save.error)}
        </p>
      )}
      {initial.isSample && (
        <div className="stack gap-3 rounded-panel p-5 bg-wax">
          <b>Sample listing</b>
          <p>
            Check the price, stock, weight, photos and description before selling. Shoppers can try
            the cart while this is a sample.
          </p>
          <Toggle
            label="I’ve checked the details. Replace this sample with a real listing."
            value={!p.isSample}
            onChange={(ready) => patch({ isSample: !ready })}
          />
        </div>
      )}
      <div className="columns">
        <div className="stack">
          <Panel n="1" title="Basics">
            <div className="fields">
              {field('name', 'Name *', { maxLength: 120 })}
              {field('category', 'Category *', {
                options: [['', 'Choose category'], ...categories.map((c) => [c.id, c.name])],
              })}
            </div>
            {newCategory === null ? (
              <button className="link self-start" onClick={() => setNewCategory('')}>
                + Create category
              </button>
            ) : (
              <div className="row">
                <Field
                  label="New category name"
                  autoFocus
                  value={newCategory}
                  maxLength={40}
                  onChange={setNewCategory}
                />
                <button
                  className="pill"
                  disabled={addCategory.isPending || newCategory.trim().length < 2}
                  onClick={() =>
                    addCategory.mutate(async () => {
                      const item = await api.post('/admin/categories', {
                        name: newCategory,
                        slug: slugify(newCategory),
                      });
                      patch({ category: item.id });
                      setNewCategory(null);
                    })
                  }
                >
                  Create category
                </button>
                <button className="link" onClick={() => setNewCategory(null)}>
                  Cancel
                </button>
              </div>
            )}
            <details>
              <summary className="link">Page address & product type</summary>
              {field('slug', 'Page address *')}
              <small>/products/{p.slug} · Filled in from the name. You can edit it.</small>
              {field('genericName', 'Generic name')}
            </details>
            <Field
              label="Candles per pack"
              type="number"
              min={1}
              max={1000}
              value={p.packSize === undefined ? 1 : p.packSize}
              onChange={(packSize) => patch({ packSize })}
            />
            <small>Use 1 for a single candle. Enter the price and weight for the whole pack.</small>
            {field('shortDescription', 'Short description', { maxLength: 200 })}
            {field('description', 'Description', { type: 'textarea', maxLength: 5000 })}
            Highlights (up to 6)
            {p.highlights.map((h, i) => (
              <div key={i} className="flex gap-3">
                <input
                  aria-label={'Highlight ' + (i + 1)}
                  className="box flex-1"
                  maxLength={80}
                  value={h}
                  onChange={(e) =>
                    patch({ highlights: replaceAt(p.highlights, i, e.target.value) })
                  }
                />
                <Reorder
                  items={p.highlights}
                  index={i}
                  onChange={(highlights) => patch({ highlights })}
                />
              </div>
            ))}
            {p.highlights.length < 6 && (
              <button
                className="link self-start"
                onClick={() => patch({ highlights: [...p.highlights, ''] })}
              >
                + Add highlight
              </button>
            )}
            <Field
              label="Tags · separate with commas"
              value={p.tags.join(',')}
              onChange={(v) => patch({ tags: v ? v.split(',') : [] })}
            />
          </Panel>
          <Panel n="2" title="Photos">
            <Upload
              multiple
              remaining={12 - p.images.length}
              disabled={save.isPending}
              onBusy={setUploading}
              onAdd={(photo) => {
                mark(true);
                set((prev) => ({
                  ...prev,
                  images: [...prev.images, { ...photo, alt: prev.name.trim() }],
                }));
              }}
            />
            {import.meta.env.DEV && !uploading && p.images.length < 12 && (
              <div className="flex flex-wrap gap-3">
                Sample art{' '}
                {['pillar', 'jar', 'tealight', 'taper', 'giftset'].map((kind) => (
                  <button
                    className="link"
                    key={kind}
                    onClick={() =>
                      patch({
                        images: [
                          ...p.images,
                          {
                            url: '/images/candles/candle-' + kind + '-natural-lit.svg',
                            publicId: '',
                            alt: p.name || kind,
                          },
                        ],
                      })
                    }
                  >
                    {kind}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
              {p.images.map((img, i) => {
                const change = (data) =>
                  patch({ images: replaceAt(p.images, i, { ...img, ...data }) });
                return (
                  <div key={i} className="stack gap-3 rounded-input p-3 shadow-ring">
                    <Picture image={img} />
                    {!i && <b>Main photo</b>}
                    <Field
                      label="Alt text *"
                      placeholder="Describe this candle"
                      maxLength={120}
                      value={img.alt}
                      onChange={(alt) => change({ alt })}
                    />
                    <Field
                      label="Show for"
                      value={img.optionValue}
                      options={[
                        ['', 'All'],
                        ...new Set(
                          p.options.flatMap((o) => o.values.map((x) => x.value)).filter(Boolean),
                        ),
                      ]}
                      onChange={(optionValue) => change({ optionValue })}
                    />
                    <Reorder items={p.images} index={i} onChange={(images) => patch({ images })} />
                  </div>
                );
              })}
            </div>
          </Panel>
          {p.variants.length === 1 && !p.options.length && !p.variants[0].optionValues.length ? (
            <PriceAndStock p={p} patch={patch} />
          ) : (
            <Variants p={p} patch={patch} />
          )}
          <Panel n="4" title="Details">
            <div className="fields">
              {Object.entries({
                waxType: 'Wax type',
                wick: 'Wick',
                scent: 'Scent',
                burnTimeHours: 'Burn time (hours)',
                dimensions: 'Dimensions',
                care: 'Care instructions',
              }).map(([k, t]) => (
                <Field
                  key={k}
                  label={t}
                  value={p.specs[k]}
                  type={k === 'burnTimeHours' ? 'number' : k === 'care' ? 'textarea' : 'text'}
                  onChange={(v) => patch({ specs: { ...p.specs, [k]: v } })}
                />
              ))}
              {field('countryOfOrigin', 'Country of origin')}
              {field('hsnCode', 'HSN code')}
              {field('gstRate', 'GST rate %', { type: 'number' })}
            </div>
          </Panel>
          <Panel n="5" title="Search engines">
            {field('seoTitle', 'SEO title', { placeholder: p.name, maxLength: 70 })}
            {field('seoDescription', 'SEO description', {
              placeholder: p.shortDescription,
              maxLength: 160,
              type: 'textarea',
            })}
          </Panel>
        </div>
        <div className="stack sticky top-5">
          <Panel n="6" title="Visibility">
            <Toggle
              label="Published"
              value={p.isActive}
              onChange={(isActive) => patch({ isActive })}
            />
            <p className="text-muted">
              Leave this off to save a draft. To publish, add a photo and an active option, then
              save. We use the product name for any missing photo descriptions.
            </p>
            <Toggle
              label="Featured"
              value={p.isFeatured}
              onChange={(isFeatured) => patch({ isFeatured })}
            />
            <p className="text-muted">
              Featured candles appear on the home page. Use a lower sort order to show them first.
            </p>
            {field('sortOrder', 'Sort order', { type: 'number' })}
          </Panel>
          <Panel title="Listing preview">
            {p.images[0] && <Picture image={p.images[0]} className="max-h-60 object-contain" />}
            <b className="font-display text-xl">{p.name || 'Your candle'}</b>
            {p.shortDescription && <p>{p.shortDescription}</p>}
            <span>
              {p.comingSoon
                ? 'Coming soon'
                : p.variants[0]?.price
                  ? money(p.variants[0].price)
                  : 'Enter your price'}
            </span>
            <ul className="text-sm space-y-1">
              {Object.entries({
                'Name and category': p.name.trim().length > 1 && p.category,
                'Cover photo': p.images.length,
                'Price and weight':
                  p.comingSoon ||
                  p.variants.every(
                    (v) =>
                      v.price >= 100 &&
                      (v.mrp ?? v.price) >= v.price &&
                      (p.isSample || v.weightGrams > 0),
                  ),
                'Active option': p.variants.some((v) => v.isActive),
              }).map(([label, ready]) => (
                <li className={ready ? 'text-green-800' : 'text-muted'} key={label}>
                  {ready ? '✓' : '○'} {label}
                </li>
              ))}
            </ul>
          </Panel>
          <div className="stack gap-1.5 rounded-panel bg-wax p-5">
            <span className="eyebrow text-muted">Total stock</span>
            <strong className="font-display font-normal text-[30px]">
              {p.variants.filter((v) => v.isActive).reduce((n, v) => n + (v.stock || 0), 0)}
            </strong>
            <span>Across {p.variants.filter((v) => v.isActive).length} active variants</span>
          </div>
          {dirty && (
            <button className="pill" disabled={save.isPending || uploading} onClick={update}>
              {save.isPending
                ? 'Saving…'
                : p.isActive
                  ? initial.isActive
                    ? 'Save product'
                    : 'Save and publish'
                  : initial.isActive
                    ? 'Save and unpublish'
                    : 'Save draft'}
            </button>
          )}
          {save.error && <p className="text-error">{problem(save.error)}</p>}
        </div>
      </div>
    </AdminPage>
  );
}
export default function ProductEditor() {
  const { id } = useParams(),
    cats = useGet('/admin/categories?limit=100'),
    q = useGet('/admin/products/' + id, { enabled: id !== 'new' });
  if (!cats.data || (id !== 'new' && !q.data)) return <Load query={cats.data ? q : cats} />;
  return <Editor key={id} categories={cats.data.items} initial={id === 'new' ? blank : q.data} />;
}
