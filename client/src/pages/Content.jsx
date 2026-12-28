import { supportAddress } from '../../../shared/support';
import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { PageMeta } from '@/components/common/PageMeta';
import { useSettings } from '@/hooks/useSettings';
import { useAuth } from '@/hooks/useAuth';
import { formatMoney } from '@/lib/money';
import { api } from '@/lib/api';
import { Load, useGet } from '@/components/Store';
import { copy, policyPaths as policySlugs, policyNames } from '../../../shared/pages';
import { formatDate } from '@/lib/dates';
const policyPaths = policySlugs.map((s) => '/' + s);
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
function About({ page }) {
  return (
    <>
      <div className="stack gap-4 pb-7 md:items-center md:gap-6 md:pb-14 md:text-center">
        <span className="eyebrow">Our story</span>
        <h1 className="title max-md:text-[46px] md:text-[80px]">
          {page.heading === 'Madhu means honey' ? (
            <>
              Madhu means <em className="text-amber">honey</em>
            </>
          ) : (
            page.heading
          )}
        </h1>
        <p className="max-w-[720px] text-[16px] md:text-lg leading-relaxed text-muted">
          {page.intro}
        </p>
      </div>
      <img
        className="h-[240px] w-full rounded-[20px] bg-propolis object-cover md:h-[520px]"
        src={page.hero}
        alt="The Madhu-Bee collection"
      />
      {[0, 1, 2].map((i) => (
        <section
          key={i}
          className="grid items-center gap-5 pt-11 md:grid-cols-[1.2fr_1fr] md:gap-[88px] md:pt-[104px] md:even:grid-cols-[1fr_1.2fr]"
        >
          <img
            className={
              'aspect-square w-full rounded-card bg-sand object-cover ' +
              (i === 1 ? 'md:order-last bg-[#e7d6ba]' : '')
            }
            src={page['image' + i]}
            loading="lazy"
            alt={page['title' + i]}
          />
          <div className="stack">
            <span className="font-display text-[38px] md:text-[64px] font-light leading-none text-amber-mid">
              0{i + 1}
            </span>
            <h2 className="heading font-light max-w-[420px]">{page['title' + i]}</h2>
            <p className="text-[15px] md:text-[17px] leading-relaxed text-propolis-line whitespace-pre-line">
              {page['body' + i]}
            </p>
          </div>
        </section>
      ))}
      <div className="stack mt-14 rounded-card bg-wax p-7 md:p-14 md:mt-28 md:flex-row md:items-center md:justify-between">
        <h2 className="heading font-light max-w-[600px] max-md:text-[28px]">{page.closing}</h2>
        <Link className="pill" to="/shop">
          Shop candles <span aria-hidden="true">→</span>
        </Link>
      </div>
    </>
  );
}
function Care({ page }) {
  return (
    <>
      <div className="grid items-center gap-4 md:grid-cols-2 md:gap-20">
        <Intro label="Candle care guide" title={page.heading}>
          {page.intro}
        </Intro>
        <img
          className="h-[230px] w-full rounded-[20px] bg-wax object-cover md:h-[440px]"
          src={page.hero}
          alt="Beeswax pillars"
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
                {page['title' + t.n]}
              </h2>
              <p className="text-sm md:text-base leading-[1.6] text-propolis-line">
                {page['text' + t.n]}
              </p>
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
function Contact({ store, social, page }) {
  const { user } = useAuth(),
    [params] = useSearchParams();
  const [reference, setReference] = useState('');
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
      const receipt = await api.post('/contact', Object.fromEntries(new FormData(e.currentTarget)));
      setReference(receipt?.reference || '');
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
      <Intro label="Contact" title={page.heading}>
        {page.intro}
      </Intro>
      <div className="mt-5 md:mt-12 grid items-start gap-5 md:grid-cols-[29%_1fr] md:gap-x-20 md:grid-rows-[auto_1fr]">
        <section className="stack gap-3 rounded-card bg-wax p-5 md:p-7">
          <h2 className="eyebrow text-muted">{store.name}</h2>
          <a className="link wrap-anywhere" href={'mailto:' + supportAddress}>
            {supportAddress}
          </a>
          {store.phone && <a href={'tel:' + store.phone}>{store.phone}</a>}
          <p>{[a.line1, a.line2, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</p>
          {social.whatsapp && (
            <a className="link" href={'https://wa.me/91' + social.whatsapp}>
              Chat on WhatsApp
            </a>
          )}
        </section>
        {(g.name || g.email || g.phone) && (
          <section className="panel max-md:order-last text-sm">
            <h2 className="eyebrow text-muted mb-4">Grievance officer</h2>
            <p className="leading-loose wrap-anywhere whitespace-pre-line">
              {[g.name, g.email, g.phone].filter(Boolean).join('\n')}
            </p>
          </section>
        )}
        {status === 'sent' ? (
          <div className="panel stack md:row-span-2 md:col-start-2 md:row-start-1" role="status">
            <h2 className="heading">Thanks — we’ll get back to you soon.</h2>
            {reference && (
              <p>
                Your support reference is <strong>{reference}</strong>. Keep it handy for
                follow-ups.
              </p>
            )}
          </div>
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
                  : 'We couldn’t send your message. Please email us at ' + supportAddress + '.'}
              </p>
            )}
            <p className="text-sm text-muted">
              We save your enquiry to follow up by email. Please leave out passwords and payment
              details.
            </p>
            <button className="pill md:self-start" disabled={status === 'sending'}>
              Send message
            </button>
          </form>
        )}
      </div>
    </>
  );
}
function Guide({ faq, title, s, fields, updatedAt }) {
  const sections = faq
    ? copy.faq.map((g) => ({
        ...g,
        qs: g.qs.map((x, i) => ({
          ...x,
          q: fields[g.id + 'q' + i],
          a: fields[g.id + 'a' + i] ?? s.shipping.dispatchText + ' · ' + s.shipping.deliveryText,
        })),
      }))
    : copy.policies[title].map((t) => ({
        ...t,
        p: fields[t.id] ?? t.p,
        list: t.list.map((l, i) => fields[t.id + 'item' + i] ?? l),
      }));
  const g = s.store.grievanceOfficer;
  function content(t) {
    if (t.h === 'Grievance officer')
      return (
        [g.name, g.email, g.phone].filter(Boolean).join(', ') || 'Please contact us for details.'
      );
    if (t.h === 'Dispatch time') return s.shipping.dispatchText;
    if (t.h === 'Delivery time') return s.shipping.deliveryText;
    if (t.p.includes('[EDIT]'))
      return 'We’re finalising this section. Please contact us for details.';
    return t.p.replace(/₹999|₹99/g, (x) =>
      formatMoney(x === '₹999' ? s.shipping.freeAbove : s.shipping.flatFee),
    );
  }
  return (
    <>
      {faq ? (
        <Intro label="Help" title={fields.heading}>
          <span className="hidden md:block">
            Everything about orders, delivery, payments and our candles.
          </span>
        </Intro>
      ) : (
        <div className="stack gap-4 border-b border-line pb-8">
          <span className="eyebrow">Policies</span>
          <h1 className="title md:text-[64px]">{title}</h1>
          <span className="text-sm text-muted">
            {updatedAt ? 'Last updated ' + formatDate(updatedAt) : 'Draft for review'}
          </span>
        </div>
      )}
      {!faq && sections.every((t) => t.p.includes('[Terms text')) ? (
        <p className="my-8">
          We’re preparing our terms before orders open.{' '}
          <Link className="link" to="/contact">
            Contact us
          </Link>{' '}
          with any questions.
        </p>
      ) : (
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
                {policyNames.map((t, i) => (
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
                      {x.a}
                    </details>
                  ))
                ) : (
                  <>
                    <p className="whitespace-pre-line max-md:text-[15px] leading-[1.65] text-propolis-line">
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
      )}
    </>
  );
}
export default function Content() {
  const path = useLocation().pathname.replace(/\/+$/, ''),
    q = useSettings();
  const content = useGet('/settings/pages' + path);
  if (!q.data || !content.data) return <Load query={q.data ? content : q} />;
  const { values, updatedAt } = content.data;
  const title =
    {
      '/about': 'Our story',
      '/candle-care': 'Candle care guide',
      '/faq': 'FAQ',
      '/contact': 'Contact',
    }[path] || policyNames[policyPaths.indexOf(path)];
  return (
    <section className="wrap pt-9 pb-16 md:pt-16 md:pb-28">
      <PageMeta
        title={title}
        description={title + ' · Madhu-Bee pure Himalayan beeswax candles, delivered across India.'}
      />
      {path === '/about' ? (
        <About page={values} />
      ) : path === '/candle-care' ? (
        <Care page={values} />
      ) : path === '/contact' ? (
        <Contact {...q.data} page={values} />
      ) : (
        <Guide
          fields={values}
          updatedAt={updatedAt}
          key={path}
          s={q.data}
          title={title}
          faq={path === '/faq'}
        />
      )}
    </section>
  );
}
