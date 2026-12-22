import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { PageMeta } from '@/components/common/PageMeta';
import { useSettings } from '@/hooks/useSettings';
import { useAuth } from '@/hooks/useAuth';
import { formatMoney } from '@/lib/money';
import { api } from '@/lib/api';
import { Load } from '@/components/Store';
import copy from './copy.json';
// [EDIT] Owner-supplied brand copy. Terms and policies are drafts pending review.
const policyPaths = ['/shipping-policy', '/refund-policy', '/privacy-policy', '/terms'];
const stories = [
  [
    'pillar',
    'The Himalayan beekeepers',
    'Our wax comes from hives in the Himalayas. We work with beekeepers who care for their bees, and buy the wax they gather after the honey harvest.',
  ],
  [
    'jar',
    'How the candles are made',
    'We melt the wax gently, filter it through cloth and pour it by hand. Each candle cools slowly, is trimmed and wrapped, and is ready to light.',
  ],
  [
    'taper',
    'What we stand for',
    'Nothing added. No paraffin, no synthetic fragrance, no dyes. Just beeswax and a cotton wick — honest light for your home.',
  ],
];
function Intro({ label, title, children }) {
  return (
    <div className="stack gap-4 md:gap-5">
      <span className="eyebrow">{label}</span>
      <h1 className="title max-md:text-[42px] md:text-[72px] md:max-w-[820px]">{title}</h1>
      <p className="max-w-[700px] text-[15px] leading-relaxed text-propolis-line md:text-lg">
        {children}
      </p>
    </div>
  );
}
function About() {
  return (
    <>
      <div className="stack gap-4 pb-7 md:items-center md:gap-6 md:pb-14 md:text-center">
        <span className="eyebrow">Our story</span>
        <h1 className="title max-md:text-[46px] md:text-[80px]">
          Madhu means <em className="text-amber">honey</em>
        </h1>
        <p className="max-w-[720px] text-[16px] md:text-lg leading-relaxed text-muted">
          Madhu-Bee began with a simple wish: to bring the warm, clean light of pure beeswax into
          Indian homes. Every candle we make is wax from Himalayan hives, a cotton wick, and nothing
          else.
        </p>
      </div>
      <img
        className="h-[240px] w-full rounded-[20px] bg-propolis object-contain md:h-[520px]"
        src="/images/candles/candle-tealight-natural-lit.svg"
        alt="Lit tealights"
      />
      {stories.map(([kind, title, body], i) => (
        <section
          key={kind}
          className="grid items-center gap-5 pt-11 md:grid-cols-[1.2fr_1fr] md:gap-[88px] md:pt-[104px] md:even:grid-cols-[1fr_1.2fr]"
        >
          <img
            className={
              'aspect-square w-full rounded-card bg-sand object-contain ' +
              (i === 1 ? 'md:order-last bg-[#e7d6ba]' : '')
            }
            src={
              '/images/candles/candle-' + kind + '-' + (i === 2 ? 'ivory' : 'natural') + '-lit.svg'
            }
            alt={kind}
          />
          <div className="stack">
            <span className="font-display text-[38px] md:text-[64px] font-light leading-none text-amber-mid">
              0{i + 1}
            </span>
            <h2 className="heading font-light max-w-[420px]">{title}</h2>
            <p className="text-[15px] md:text-[17px] leading-relaxed text-propolis-line">{body}</p>
          </div>
        </section>
      ))}
      <div className="stack mt-14 rounded-card bg-wax p-7 md:p-14 md:mt-28 md:flex-row md:items-center md:justify-between">
        <h2 className="heading font-light max-w-[600px] max-md:text-[28px]">
          Light one, and you’ll see the difference
        </h2>
        <Link className="pill" to="/shop">
          Shop candles <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  );
}
function Care() {
  return (
    <>
      <div className="grid items-center gap-4 md:grid-cols-2 md:gap-20">
        <Intro label="Candle care guide" title="A little care, a lot more light">
          Beeswax rewards a few good habits. Follow these and your candles will burn longer, cleaner
          and more evenly.
        </Intro>
        <img
          className="h-[230px] w-full rounded-[20px] bg-wax object-contain md:h-[440px]"
          src="/images/candles/candle-pillar-natural-lit.svg"
          alt="Honeycomb candle"
        />
      </div>
      <ol className="mt-8 mb-12 grid gap-3 md:gap-5 md:my-20 md:grid-cols-2 lg:grid-cols-3">
        {copy.tips.map((t) => (
          <li className="panel flex items-start gap-4" key={t.n}>
            <svg
              viewBox="0 0 48 54"
              width="38"
              height="43"
              className="shrink-0 md:w-11"
              aria-hidden="true"
            >
              <path
                d="M24 2.5L44.5 14.25V39.75L24 51.5L3.5 39.75V14.25Z"
                fill="#F3EBDD"
                stroke="#D19A33"
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <text x="24" y="33" textAnchor="middle" className="font-display text-lg fill-amber">
                {t.n}
              </text>
            </svg>
            <div>
              <h2 className="font-display text-[19px] md:text-[24px] leading-tight font-medium mb-1.5">
                {t.title}
              </h2>
              <p className="text-sm md:text-base leading-[1.6] text-propolis-line">{t.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="stack md:flex-row md:items-center md:justify-between rounded-card bg-propolis text-wax p-7 md:p-14">
        <div>
          <h2 className="heading font-light max-md:text-[26px]">Ready for your next candle?</h2>
          <p className="hidden md:block mt-2">
            Every Madhu-Bee candle comes with these care tips in the box.
          </p>
        </div>
        <Link className="pill gold" to="/shop">
          Shop candles
        </Link>
      </div>
    </>
  );
}
function Contact({ store, social }) {
  const { user } = useAuth(),
    [params] = useSearchParams();
  const [length, setLength] = useState(0);
  const [status, set] = useState(''),
    [errors, report] = useState({});
  const a = store.address,
    g = store.grievanceOfficer;
  async function send(e) {
    e.preventDefault();
    set('sending');
    report({});
    try {
      await api.post('/contact', Object.fromEntries(new FormData(e.currentTarget)));
      set('sent');
    } catch (e) {
      set('failed');
      report(e.details || {});
    }
  }
  const field = (name, label, value, type = 'text') => (
    <label className="stack gap-2 text-[13px] font-medium">
      {label}
      <input
        name={name}
        required={label.endsWith('*')}
        className="box"
        defaultValue={value}
        type={type}
      />
      {errors[name] && <span className="text-error">{errors[name]}</span>}
    </label>
  );
  return (
    <>
      <Intro label="Contact" title="We’d love to hear from you">
        <span className="hidden md:inline">
          Questions about an order, a gift or our candles? Write to us and we’ll reply within a
          business day.
        </span>
        <span className="md:hidden">We reply within a business day.</span>
      </Intro>
      <div className="mt-5 md:mt-12 grid items-start gap-5 md:grid-cols-[29%_1fr] md:gap-x-20 md:grid-rows-[auto_1fr]">
        <section className="stack gap-3 rounded-card bg-wax p-5 md:p-7">
          <h2 className="eyebrow text-muted">{store.name}</h2>
          <a className="link" href={store.email ? 'mailto:' + store.email : undefined}>
            {store.email || '[Store email]'}
          </a>
          <a href={store.phone ? 'tel:' + store.phone : undefined}>
            {store.phone || '[Phone number]'}
          </a>
          <p>
            {[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(', ') ||
              '[Store address, city, state, pincode]'}
          </p>
          {social.whatsapp && (
            <a className="link" href={'https://wa.me/91' + social.whatsapp}>
              Chat on WhatsApp
            </a>
          )}
        </section>
        <section className="panel max-md:order-last text-sm">
          <h2 className="eyebrow text-muted mb-4">Grievance officer</h2>
          <p className="leading-loose">
            {g.name || '[Officer name]'}
            <br />
            {g.email || '[Officer email]'}
            <br />
            {g.phone || '[Officer phone]'}
          </p>
        </section>
        {status === 'sent' ? (
          <h2 className="panel heading md:row-span-2 md:col-start-2 md:row-start-1" role="status">
            Thanks — we’ll get back to you soon.
          </h2>
        ) : (
          <form
            onSubmit={send}
            className="panel stack md:p-10 md:row-span-2 md:col-start-2 md:row-start-1"
          >
            <h2 className="small-title">Send us a message</h2>
            <input type="hidden" name="website" />
            <div className="grid gap-5 lg:grid-cols-2">
              {field('name', 'Name *', user?.name)}
              {field('email', 'Email *', user?.email, 'email')}
              {field('phone', 'Mobile number (optional)', user?.phone, 'tel')}
              {field('orderNumber', 'Order number (optional)', params.get('order'))}
            </div>
            <label className="stack gap-2 text-sm">
              Message *
              <textarea
                required
                maxLength={2000}
                name="message"
                rows={6}
                className="box"
                onChange={(e) => setLength(e.target.value.length)}
              />
              <span className="self-end text-xs text-muted">{length} / 2000</span>
              {errors.message}
            </label>
            {status === 'failed' && (
              <p role="alert" className="text-error">
                {Object.keys(errors).length
                  ? 'Check the fields above.'
                  : 'We couldn’t send your message. Please email us at ' +
                    (store.email || '[Store email]') +
                    '.'}
              </p>
            )}
            <button className="pill md:self-start" disabled={status === 'sending'}>
              Send message
            </button>
          </form>
        )}
      </div>
    </>
  );
}
function Guide({ faq, title, s }) {
  const sections = faq ? copy.faq : copy.policies[title];
  const g = s.store.grievanceOfficer;
  function content(t) {
    if (t.h === 'Grievance officer')
      return [g.name || '[Officer name]', g.email || '[email]', g.phone || '[phone]'].join(', ');
    if (t.h === 'Dispatch time') return s.shipping.dispatchText;
    if (t.h === 'Delivery time') return s.shipping.deliveryText;
    return t.p.replace(/₹999|₹99/g, (x) =>
      formatMoney(x === '₹999' ? s.shipping.freeAbove : s.shipping.flatFee),
    );
  }
  return (
    <>
      {faq ? (
        <Intro label="Help" title="Questions, answered">
          <span className="hidden md:block">
            Everything about orders, delivery, payments and our candles.
          </span>
        </Intro>
      ) : (
        <div className="stack gap-4 border-b border-line pb-8">
          <span className="eyebrow">Policies</span>
          <h1 className="title md:text-[64px]">{title}</h1>
          <span className="text-sm text-muted">Last updated 18 Dec 2026</span>
        </div>
      )}
      <div className="mt-6 md:mt-10 grid items-start gap-6 md:gap-10 md:grid-cols-[22%_1fr] md:gap-20">
        {faq ? (
          <nav
            className="no-scrollbar flex overflow-x-auto -mx-5 px-5 gap-2 md:hidden"
            aria-label="Topics"
          >
            {sections.map((t) => (
              <a
                key={t.id}
                href={'#' + t.id}
                className="inline-flex items-center shrink-0 h-11 rounded-full border border-input-border px-4 text-sm font-medium"
              >
                {t.g}
              </a>
            ))}
          </nav>
        ) : (
          <details className="md:hidden bg-wax p-4 rounded-panel text-sm">
            <summary className="font-semibold">On this page</summary>
            {sections.map((t) => (
              <a key={t.id} href={'#' + t.id} className="block py-2">
                {t.h}
              </a>
            ))}
          </details>
        )}
        <nav className="stack gap-1 text-sm max-md:hidden" aria-label="On this page">
          <span className="eyebrow mb-2 px-4 text-muted">{faq ? 'Topics' : 'On this page'}</span>
          {sections.map((t) => (
            <a className="rounded-image px-4 py-3 hover:bg-wax" key={t.id} href={'#' + t.id}>
              {t.g || t.h}
            </a>
          ))}
          {!faq && (
            <div className="stack mt-5 gap-2 rounded-panel bg-wax p-4">
              {Object.keys(copy.policies).map((t, i) => (
                <Link key={t} to={policyPaths[i]}>
                  {t}
                </Link>
              ))}
            </div>
          )}
        </nav>
        <article className="stack max-w-[760px] gap-6 md:gap-10">
          {sections.map((t) => (
            <section key={t.id} id={t.id} className="scroll-mt-28">
              <h2 className="small-title mb-2 md:mb-3.5 md:text-[30px]">{t.g || t.h}</h2>
              {faq ? (
                t.qs.map((x) => (
                  <details
                    key={x.q}
                    className="fold max-md:py-3.5 max-md:text-[15px]"
                    open={x.open}
                  >
                    <summary className="max-md:text-[15px]">{x.q}</summary>
                    {x.q === 'How long does delivery take?'
                      ? s.shipping.dispatchText + ' · ' + s.shipping.deliveryText
                      : x.a}
                  </details>
                ))
              ) : (
                <>
                  <p className="max-md:text-[15px] leading-[1.65] text-propolis-line">
                    {content(t)}
                  </p>
                  <ul className="mt-3 list-disc pl-6">
                    {t.list.map((l) => (
                      <li key={l}>{content({ p: l })}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          ))}
          <p className="rounded-panel bg-wax p-6 flex flex-wrap items-center justify-between gap-4 max-md:[&_a]:w-full">
            {faq ? (
              <span className="small-title">Still have a question?</span>
            ) : (
              'Questions about this policy?'
            )}{' '}
            <Link className={faq ? 'pill' : 'link'} to="/contact">
              Contact us
            </Link>
          </p>
        </article>
      </div>
    </>
  );
}
export default function Content() {
  const { pathname: path } = useLocation(),
    q = useSettings();
  if (!q.data) return <Load query={q} />;
  const title =
    {
      '/about': 'Our story',
      '/candle-care': 'Candle care guide',
      '/faq': 'FAQ',
      '/contact': 'Contact',
    }[path] || Object.keys(copy.policies)[policyPaths.indexOf(path)];
  return (
    <section className="wrap pt-9 pb-16 md:pt-16 md:pb-28">
      <PageMeta
        title={title}
        description={title + ' · Madhu-Bee pure Himalayan beeswax candles, delivered across India.'}
      />
      {path === '/about' ? (
        <About />
      ) : path === '/candle-care' ? (
        <Care />
      ) : path === '/contact' ? (
        <Contact {...q.data} />
      ) : (
        <Guide key={path} s={q.data} title={title} faq={path === '/faq'} />
      )}
    </section>
  );
}
