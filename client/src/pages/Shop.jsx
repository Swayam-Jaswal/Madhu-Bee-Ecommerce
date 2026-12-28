import { SlidersHorizontal, Hexagon, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Cards, Load, useGet, Picture } from '@/components/Store';
import { api } from '@/lib/api';
import { Sheet } from '@/components/ui/sheet';
import { PageMeta } from '@/components/common/PageMeta';
import NotFound from './NotFound';
const ranges = [
  ['Under ₹500', '', '', '500'],
  ['₹500–1,000', '500', '1000'],
  ['₹1,000–2,000', '1000', '2000'],
  ['₹2,000+', '2000', ''],
];
export default function Shop() {
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const [params, set] = useSearchParams();
  const [open, show] = useState(false);
  const cats = useGet('/categories');
  const cat = cats.data?.find((x) => x.slug === categorySlug);
  const f = Object.fromEntries(params);
  const colors = f.color?.split(',').filter(Boolean) ?? [];
  const url = new URLSearchParams(params);
  if (categorySlug) url.set('category', categorySlug);
  const result = useInfiniteQuery({
    queryKey: ['shop', url.toString()],
    queryFn: ({ pageParam, signal }) =>
      api.get('/products?' + url + '&page=' + pageParam, { signal }),
    initialPageParam: 1,
    getNextPageParam: (p) => (p.page < p.totalPages ? p.page + 1 : undefined),
    staleTime: 60000,
  });
  const first = result.data?.pages[0];
  const items = result.data?.pages.flatMap((p) => p.items) ?? [];
  function change(data) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(data))
      if (v) next.set(k, v);
      else next.delete(k);
    set(next, { preventScrollReset: true });
  }
  const clear = () => {
    show(false);
    if (categorySlug) navigate('/shop');
    else set(f.q ? { q: f.q } : {});
  };
  const categoryPath = (slug) => {
    const query = new URLSearchParams(params);
    query.delete('category');
    return { pathname: slug ? '/shop/' + slug : '/shop', search: query.toString() };
  };
  const toggle = (value) =>
    change({
      color: (colors.includes(value) ? colors.filter((x) => x !== value) : [...colors, value]).join(
        ',',
      ),
    });
  if (categorySlug && cats.data && !cat) return <NotFound />;
  const title = cat?.name ?? (f.q ? 'Results for “' + f.q + '”' : 'All candles');
  const count = first?.total ?? 0;
  const range = ranges.find(
    ([, min, max, under]) =>
      under === f.underPrice && min === (f.minPrice ?? '') && max === (f.maxPrice ?? ''),
  );
  const chips = [
    cat
      ? [cat.name, () => navigate(categoryPath())]
      : f.category && [
          cats.data?.find((c) => c.slug === f.category)?.name ?? f.category,
          () => change({ category: null }),
        ],
    ...colors.map((value) => [value, () => toggle(value)]),
    range && [range[0], () => change({ underPrice: null, minPrice: null, maxPrice: null })],
    !range &&
      (f.minPrice || f.maxPrice || f.underPrice) && [
        'Price',
        () => change({ underPrice: null, minPrice: null, maxPrice: null }),
      ],
    f.inStock && ['In stock only', () => change({ inStock: null })],
  ].filter(Boolean);
  const noResults = first && count === 0 && !chips.length && f.q;
  const filters = (
    <div className="shop-filters stack gap-7 text-sm [&_fieldset]:border-b [&_fieldset]:border-line [&_fieldset]:pb-6 [&_input]:size-5 [&_label]:flex [&_label]:min-h-10 [&_label]:cursor-pointer [&_label]:items-center [&_label]:gap-3 [&_legend]:mb-3 [&_legend]:text-xs [&_legend]:font-semibold [&_legend]:tracking-eyebrow [&_legend]:uppercase">
      <fieldset>
        <legend>Category</legend>
        {cats.data?.map((c) =>
          categorySlug ? (
            <Link
              className="flex min-h-10 items-center gap-3"
              key={c.slug}
              to={categoryPath(categorySlug === c.slug ? '' : c.slug)}
              onClick={() => show(false)}
            >
              <span
                className={
                  'size-5 rounded border border-input-border ' +
                  (categorySlug === c.slug ? 'bg-propolis text-center text-white' : '')
                }
              >
                {categorySlug === c.slug ? '✓' : ''}
              </span>
              {c.name}
            </Link>
          ) : (
            <label key={c.slug}>
              <input
                type="checkbox"
                checked={f.category === c.slug}
                onChange={() => change({ category: f.category === c.slug ? '' : c.slug })}
              />
              {c.name}
            </label>
          ),
        )}
      </fieldset>
      {!!first?.facets.colors.length && (
        <fieldset>
          <legend>Colour</legend>
          {first?.facets.colors.map(({ value, swatch }) => (
            <label key={value}>
              <input
                type="checkbox"
                checked={colors.includes(value)}
                onChange={() => toggle(value)}
              />
              <span
                className="size-[18px] rounded-full border border-propolis/30"
                style={{ background: swatch }}
              />
              {value}
            </label>
          ))}
        </fieldset>
      )}
      <fieldset>
        <legend>Price</legend>
        {ranges.map((r) => (
          <label key={r[0]}>
            <input
              type="radio"
              checked={r === range}
              onChange={() => change({ underPrice: r[3], minPrice: r[1], maxPrice: r[2] })}
            />
            {r[0]}
          </label>
        ))}
      </fieldset>
      <label className="justify-between font-medium">
        In stock only
        <input
          type="checkbox"
          className="switch"
          checked={!!f.inStock}
          onChange={() => change({ inStock: f.inStock ? '' : '1' })}
        />
      </label>
    </div>
  );
  return (
    <section className="wrap stack gap-4 pt-5 pb-14 md:pb-24 md:gap-8 md:pt-8">
      <PageMeta
        category={cat}
        title={title}
        description={cat?.description || 'Shop hand-poured Himalayan beeswax candles.'}
      />
      <div className="text-sm text-muted">
        <Link className="underline" to="/">
          Home
        </Link>{' '}
        /{' '}
        {f.q ? (
          'Search'
        ) : cat ? (
          <>
            <span className="hidden md:inline">
              <Link className="underline" to="/shop">
                Shop
              </Link>{' '}
              /{' '}
            </span>
            {cat.name}
          </>
        ) : (
          <Link to="/shop">Shop</Link>
        )}
      </div>
      <div
        className={'between ' + (cat ? 'overflow-hidden rounded-card bg-wax gap-0' : 'items-end')}
      >
        <div className={cat ? 'stack p-5 gap-2 w-full md:w-[53%] md:p-12 md:gap-4' : ''}>
          <h1 className="title md:text-[56px]">{title}</h1>
          {cat && (
            <>
              <p className="text-muted text-[15px] leading-relaxed md:max-w-[420px] md:text-base">
                {cat.description}
              </p>
              <span className="hidden md:block text-sm">
                {count} {count === 1 ? 'candle' : 'candles'}
              </span>
            </>
          )}
        </div>
        {cat ? (
          <div className="max-md:order-first flex justify-center overflow-hidden bg-sand w-full h-[180px] md:h-auto md:self-stretch md:min-h-[280px] md:w-[47%] relative">
            <Picture
              image={cat.image}
              className={
                cat.image?.url?.startsWith('/images/candles/')
                  ? 'absolute max-w-[180px] md:max-w-[320px] top-0 rounded-none'
                  : 'absolute inset-0 h-full object-cover rounded-none'
              }
            />
          </div>
        ) : (
          <span className="hidden text-sm text-muted md:block">
            {count} {count === 1 ? 'candle' : 'candles'}
          </span>
        )}
      </div>
      {f.q && (
        <form action="/search" className="relative flex max-w-xl gap-3">
          <input
            className="box flex-1 rounded-full pl-11"
            aria-label="Search candles"
            name="q"
            minLength={2}
            maxLength={60}
            key={f.q}
            defaultValue={f.q}
          />
          <Search size={17} className="absolute left-4 top-[17px] text-muted" />
          <button className="pill max-md:sr-only">Search</button>
        </form>
      )}
      {noResults ? (
        <div className="stack items-center text-center py-10 md:py-14 border-t border-line">
          <Hexagon size={64} strokeWidth={1.25} className="hidden md:block text-honey" />
          <h2 className="small-title">No results for “{f.q}”.</h2>
          <p className="text-muted">Check the spelling, or try “pillar” or “tealight”.</p>
          <Link to="/shop" className="pill max-md:w-full">
            Browse all candles
          </Link>
        </div>
      ) : (
        <div className="grid items-start gap-12 md:grid-cols-[minmax(180px,20%)_1fr]">
          <aside className="hidden md:block">{filters}</aside>
          <Sheet title="Filters" side="bottom" open={open} onOpenChange={show}>
            <div className="stack p-5 pt-1">
              {filters}
              <div className="flex gap-3 sticky bottom-0 bg-ivory py-2">
                <button onClick={clear} className="pill outline-btn">
                  Clear
                </button>
                <button className="pill flex-1 px-3" onClick={() => show(false)}>
                  Show {count} candles
                </button>
              </div>
            </div>
          </Sheet>
          <div className="stack gap-5 md:gap-7">
            <div className="between border-line text-sm md:border-b md:pb-5">
              <button
                className="pill outline-btn min-h-11 flex-1 px-3 md:hidden"
                onClick={() => show(true)}
              >
                <SlidersHorizontal size={16} />
                Filters {chips.length > 0 && '(' + chips.length + ')'}
              </button>
              <div className="order-last flex max-w-full max-md:w-full max-md:empty:hidden gap-2 overflow-x-auto whitespace-nowrap md:order-first md:flex-wrap">
                {chips.map(([name, remove]) => (
                  <button className="rounded-full bg-wax px-3 py-2" key={name} onClick={remove}>
                    {name} ×
                  </button>
                ))}
                {!!chips.length && (
                  <button className="link" onClick={clear}>
                    Clear all
                  </button>
                )}
              </div>
              <label className="relative flex items-center max-md:w-[47%]">
                <span aria-hidden className="absolute left-4 pointer-events-none md:hidden">
                  Sort:
                </span>
                <span className="mr-2 hidden text-muted md:inline">Sort</span>
                <select
                  aria-label="Sort"
                  value={f.sort ?? 'featured'}
                  onChange={(e) => change({ sort: e.target.value })}
                  className="box min-h-11 rounded-full text-sm max-md:w-full max-md:pl-[50px] max-md:pr-1 md:min-w-[174px]"
                >
                  <option value="featured">Featured</option>
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: low to high</option>
                  <option value="price_desc">Price: high to low</option>
                  <option value="bestselling">Bestselling</option>
                </select>
              </label>
            </div>
            {!first ? (
              <Load query={result} />
            ) : count ? (
              <>
                <p className="text-sm text-muted md:hidden">
                  {count} {count === 1 ? 'candle' : 'candles'}
                </p>
                <Cards items={items} listing />
                <p className="text-center text-sm text-muted" aria-live="polite">
                  Showing {items.length} of {count}
                  {result.hasNextPage && (
                    <span
                      aria-hidden
                      className="block h-[3px] mt-2.5 mx-auto w-[180px] rounded-full bg-line overflow-hidden"
                    >
                      <span
                        className="block h-full bg-honey"
                        style={{ width: Math.min(100, (items.length / count) * 100) + '%' }}
                      />
                    </span>
                  )}
                </p>
                {result.hasNextPage && (
                  <button
                    className="pill outline-btn self-center max-md:w-full"
                    disabled={result.isFetching}
                    onClick={() => result.fetchNextPage()}
                  >
                    Load more
                  </button>
                )}
              </>
            ) : (
              <div className="stack items-center py-16 text-center">
                <h2 className="small-title">
                  {f.q && !chips.length
                    ? 'No results for “' + f.q + '”.'
                    : 'No candles match these filters.'}
                </h2>
                {chips.length ? (
                  <button className="pill" onClick={clear}>
                    Clear filters
                  </button>
                ) : (
                  <Link className="pill" to="/shop">
                    Browse all candles
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
