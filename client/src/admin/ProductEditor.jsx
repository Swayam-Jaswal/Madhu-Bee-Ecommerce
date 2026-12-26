import { useState } from 'react';
import { Link, useNavigate, useParams, useBeforeUnload } from 'react-router';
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
                onClick={() =>
                  window.confirm('Delete this product?') &&
                  save.mutate(async () => {
                    await api.delete(path + '/' + p.id);
                    navigate(path);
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
      <div className="columns">
        <div className="stack">
          <Panel n="1" title="Basics">
            <div className="fields">
              {field('name', 'Name *', { maxLength: 120 })}
              {field('category', 'Category *', {
                options: [['', 'Choose category'], ...categories.map((c) => [c.id, c.name])],
              })}
            </div>
            {field('slug', 'Page address *')}
            <small>/products/{p.slug} · Filled in from the name. You can edit it.</small>
            {field('genericName', 'Generic name')}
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
                set((prev) => ({ ...prev, images: [...prev.images, { ...photo, alt: '' }] }));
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
          <Variants p={p} patch={patch} />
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
              Leave off to save a draft. To publish, add a photo with alt text and an active
              variant, then save.
            </p>
            <Toggle
              label="Featured"
              value={p.isFeatured}
              onChange={(isFeatured) => patch({ isFeatured })}
            />
            {field('sortOrder', 'Sort order', { type: 'number' })}
          </Panel>
          <div className="stack gap-1.5 rounded-panel bg-wax p-5">
            <span className="eyebrow text-muted">Total stock</span>
            <strong className="font-display font-normal text-[30px]">
              {p.variants.filter((v) => v.isActive).reduce((n, v) => n + (v.stock || 0), 0)}
            </strong>
            <span>Across {p.variants.filter((v) => v.isActive).length} active variants</span>
          </div>
          {dirty && (
            <button
              className="pill md:hidden"
              disabled={save.isPending || uploading}
              onClick={update}
            >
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
          {save.error && <p className="md:hidden text-error">{problem(save.error)}</p>}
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
