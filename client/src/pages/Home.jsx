import { Link } from 'react-router';
import { Truck, Package, LockKeyhole, ArrowRight, Flame } from 'lucide-react';
import { InstagramIcon } from '@/components/brand/icons';
import { Cards, Load, useGet, Picture } from '@/components/Store';
import { PageMeta } from '@/components/common/PageMeta';
import { useSettings } from '@/hooks/useSettings';
import { formatMoney } from '@/lib/money';
function Collection({ best = false }) {
  const sort = best ? 'sort=bestselling' : 'featured=1';
  const q = useGet('/products?limit=4&' + sort);
  if (!q.data) return <Load query={q} />;
  if (!q.data.items.length || (best && !q.data.items.some((item) => item.hasSales))) return null;
  return (
    <section
      className={
        'wrap stack gap-[22px] pb-14 md:gap-9 md:pb-24 ' + (best ? 'pt-14 md:pt-24' : 'md:pt-6')
      }
    >
      <div className="between items-end">
        <div>
          <p className="eyebrow mb-3.5">{best ? 'Loved most' : 'Featured'}</p>
          <h2 className="heading">{best ? 'Bestsellers' : 'Featured candles'}</h2>
        </div>
        <Link
          className="more max-md:text-sm max-md:text-amber max-md:mb-1.5"
          to={'/shop?' + (best ? sort : '')}
        >
          <span className="hidden md:inline">{best ? 'View all' : 'Shop all candles'}</span>
          <span className="md:hidden">See all</span>
        </Link>
      </div>
      <Cards items={best ? q.data.items.filter((p) => p.hasSales) : q.data.items} />
    </section>
  );
}
export default function Home() {
  const { data: s } = useSettings();
  const home = useGet('/settings/pages/home');
  const about = useGet('/settings/pages/about');
  const cats = useGet('/categories');
  if (!home.data) return <Load query={home} />;
  const page = home.data.values;
  const storyTitle = about.data?.values.heading ?? 'Our story';
  return (
    <>
      <PageMeta description="Pure Himalayan beeswax candles, hand-poured in small batches." />
      <section className="wrap grid items-center gap-5 pt-7 pb-12 md:grid-cols-2 md:gap-x-12 md:gap-y-10 md:pt-16 md:pb-[88px]">
        <div className="stack max-w-[560px] md:self-end md:gap-7">
          <span className="eyebrow">{page.label}</span>
          <h1 className="font-display text-[44px] max-md:min-h-[3.12em] leading-[1.04] font-light tracking-display md:text-[clamp(48px,5.5vw,76px)] md:leading-[1.02] md:text-balance">
            {page.heading === 'Candlelight from the Himalayan hive' ? (
              <>
                Candlelight from the <em className="text-amber">Himalayan</em> hive
              </>
            ) : (
              page.heading
            )}
          </h1>
          <p className="max-w-[460px] max-md:min-h-[4.8em] leading-[1.6] text-muted md:text-lg md:leading-[1.65]">
            {page.intro}
          </p>
          <Link className="pill md:self-start" to="/shop">
            Shop candles <ArrowRight size={18} />
          </Link>
        </div>
        <div className="relative mt-3 h-[min(108vw,500px)] md:col-start-2 md:row-span-2 md:row-start-1 md:mt-0 md:h-[min(50vw,620px)]">
          <img
            alt="Madhu-Bee candle collection"
            src={page.hero}
            fetchPriority="high"
            className="absolute top-0 right-0 w-[76%] aspect-[4/5] object-cover rounded-panel bg-sand md:w-[72%]"
          />
          <img
            alt="Hand-poured candle detail"
            src={page.inset}
            className="absolute bottom-0 left-0 w-[44%] aspect-[4/5] object-cover rounded-panel bg-[#e6d6ba] ring-8 ring-ivory md:w-2/5 md:ring-[10px]"
          />
          <div className="absolute top-[18px] left-[4%] grid size-[92px] place-items-center rounded-full bg-honey p-3 text-center text-[10px] leading-[1.35] font-semibold tracking-[.08em] uppercase md:top-[30px] md:left-[17%] md:size-[124px] md:p-4 md:text-xs md:leading-[1.4]">
            {page.badge}
          </div>
        </div>
        <ul className="mt-2 flex max-w-[560px] flex-col flex-wrap gap-x-7 gap-y-3 self-start border-t border-line pt-[18px] text-sm md:mt-0 md:flex-row md:gap-y-3.5 md:pt-6">
          {[
            [Truck, 'Free shipping above ' + formatMoney(s?.shipping.freeAbove ?? 99900)],
            [Package, s?.shipping.dispatchText || 'Ships in 1–2 business days'],
            [LockKeyhole, 'Secure payments'],
          ].map(([Icon, t]) => (
            <li className="flex items-center gap-2.5" key={t}>
              <Icon className="text-amber" strokeWidth={1.6} size={20} />
              {t}
            </li>
          ))}
        </ul>
      </section>
      <Collection />
      <section className="bg-wax">
        <div className="wrap py-12 md:py-[88px]">
          <p className="eyebrow mb-3.5">Collections</p>
          <h2 className="heading">Shop by category</h2>
          <div className="mt-6 flex gap-3 overflow-x-auto max-md:-mr-5 max-md:pr-5 md:mt-9 md:gap-5">
            {cats.data?.map((c) => (
              <Link
                key={c.id}
                to={'/shop/' + c.slug}
                className="min-w-[150px] flex-1 font-display text-[17px] md:text-[21px] md:min-w-0"
              >
                <Picture image={c.image} className="mb-4" />
                <span className="between">
                  {c.name}
                  <ArrowRight size={18} className="hidden md:block text-amber" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap grid gap-7 py-14 md:gap-8 md:grid-cols-2 md:gap-20 md:py-[104px]">
        <div className="stack max-w-[440px] max-md:gap-3.5">
          <span className="eyebrow">Why beeswax</span>
          <h2 className="title">{page.whyTitle}</h2>
          <p className="text-[15px] md:text-[17px] leading-relaxed text-muted">{page.whyText}</p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-x-10 gap-y-6 md:gap-y-11">
          {[0, 1, 2, 3]
            .map((i) => [page['benefit' + i], page['detail' + i]])
            .map(([t, d], i) => (
              <div key={t} className="stack max-md:flex-row gap-3.5">
                <svg
                  className="shrink-0"
                  width="38"
                  height="42"
                  viewBox="0 0 38 42"
                  aria-hidden="true"
                >
                  <path
                    d="M19 2L36 11V31L19 40L2 31V11Z"
                    fill="none"
                    stroke="#d19a33"
                    strokeWidth="1.5"
                  />
                  <text x="19" y="27" fontSize="17" textAnchor="middle" fill="#8a5a0e">
                    {i + 1}
                  </text>
                </svg>
                <div>
                  <h3 className="mb-1 md:mb-2 font-display text-xl md:text-2xl font-medium">{t}</h3>
                  <p className="text-sm md:text-[15px] leading-relaxed text-muted">{d}</p>
                </div>
              </div>
            ))}
        </div>
      </section>
      <section className="bg-propolis text-wax">
        <div className="wrap grid items-center gap-6 py-12 md:grid-cols-2 md:gap-20 md:py-0">
          <img
            className="aspect-square w-full rounded-panel bg-[#3a2c1f] md:my-[72px] object-cover"
            src={page.storyPhoto}
            loading="lazy"
            alt="Beeswax jar candle"
          />
          <div className="stack items-start md:py-10">
            <span className="eyebrow text-honey">Our story</span>
            <h2 className="title">
              {storyTitle === 'Madhu means honey' ? (
                <>
                  Madhu means <em className="text-honey">honey</em>
                </>
              ) : (
                storyTitle
              )}
            </h2>
            <p className="text-[15px] md:text-[17px] leading-[1.7] text-on-dark-muted">
              {page.story}
            </p>
            <Link
              to="/about"
              className="more hover:text-honey max-md:min-h-11 max-md:decoration-wax max-md:text-base"
            >
              Read our story
            </Link>
          </div>
        </div>
      </section>
      <Collection best />
      <section className="wrap flex max-md:flex-col gap-3.5 pb-14 md:gap-6 md:pb-[104px]">
        <div className="flex flex-1 items-center gap-8 rounded-card bg-wax p-7 lg:p-12">
          <Flame
            className="hidden shrink-0 text-amber lg:block"
            size={56}
            strokeWidth={1.2}
            aria-hidden
          />
          <div className="stack gap-3 items-start">
            <h2 className="small-title text-[26px] md:text-[30px]">Make every candle last</h2>
            <p className="text-sm leading-relaxed text-muted md:text-[15px]">
              Let the first burn melt to the edges, trim the wick and keep candles away from drafts.
              <span className="hidden md:inline"> A few small habits go a long way.</span>
            </p>
            <Link
              to="/candle-care"
              className="more max-md:min-h-11 max-md:text-base max-md:text-amber"
            >
              Candle care guide
            </Link>
          </div>
        </div>
        {s?.social.instagram && (
          <div className="flex flex-1 items-center gap-8 rounded-card bg-sand p-7 lg:p-12">
            <InstagramIcon
              className="hidden shrink-0 text-amber lg:block"
              size={56}
              strokeWidth={1.2}
            />
            <div className="stack gap-3 items-start">
              <h2 className="small-title text-[26px] md:text-[30px]">Candlelit evenings, shared</h2>
              <p className="text-sm leading-relaxed text-muted md:text-[15px]">
                See new candles first and how others light their homes.
              </p>
              <a
                className="more max-md:min-h-11 max-md:text-base max-md:text-amber"
                href={s.social.instagram}
              >
                Follow us on Instagram
              </a>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
