import { useGet } from '@/components/Store';
import { Link } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { FacebookIcon, InstagramIcon, LockIcon, WhatsAppIcon } from '@/components/brand/icons';
import { useSettings } from '@/hooks/useSettings';
import { formatPhone, whatsappUrl } from '@/lib/format';

const HELP = [
  { label: 'About', to: '/about' },
  { label: 'Candle care', to: '/candle-care' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Contact', to: '/contact' },
];
const POLICIES = [
  { label: 'Shipping', to: '/shipping-policy' },
  { label: 'Refund & cancellation', to: '/refund-policy' },
  { label: 'Privacy', to: '/privacy-policy' },
  { label: 'Terms', to: '/terms' },
];

function HexPattern({ id, className }) {
  return (
    <svg aria-hidden="true" className={className}>
      <defs>
        <pattern id={id} width="36" height="63" patternUnits="userSpaceOnUse">
          <path
            d="M18 0L36 10.5V31.5L18 42L0 31.5V10.5Z M18 42V63"
            fill="none"
            stroke="#E3B04B"
            strokeOpacity=".16"
            strokeWidth="1.2"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

function Column({ title, children, label }) {
  return (
    <nav aria-label={label ?? title} className="flex flex-col gap-0.5 md:gap-3">
      <span className="pb-2 text-xs font-semibold tracking-[0.14em] text-honey uppercase md:pb-1">
        {title}
      </span>
      {children}
    </nav>
  );
}

const linkClass =
  'py-2 text-sm leading-[normal] text-on-dark no-underline hover:text-honey md:py-0';

function Social({ social }) {
  const items = [
    social?.instagram && {
      href: social.instagram,
      label: 'Madhu-Bee on Instagram',
      Icon: InstagramIcon,
    },
    social?.facebook && {
      href: social.facebook,
      label: 'Madhu-Bee on Facebook',
      Icon: FacebookIcon,
    },
    social?.whatsapp && {
      href: whatsappUrl(social.whatsapp),
      label: 'Madhu-Bee on WhatsApp',
      Icon: WhatsAppIcon,
    },
  ].filter(Boolean);
  if (!items.length) return null;
  return (
    <div className="flex gap-2.5">
      {items.map(({ href, label, Icon }) => (
        <a
          key={label}
          href={href}
          aria-label={label}
          target="_blank"
          rel="noopener noreferrer"
          className="flex size-11 items-center justify-center rounded-full text-on-dark shadow-[inset_0_0_0_1px_#6E5F4E] hover:text-honey"
        >
          <Icon />
        </a>
      ))}
    </div>
  );
}

// Storefront footer (design/source-dc/Footer.dc.html and FooterM.dc.html).
export function Footer() {
  const { data } = useSettings();
  const store = data?.store;
  const categories = useGet('/categories').data ?? [];
  const a = store?.address;
  const addressLines =
    a && [a.line1, a.line2, a.city, [a.state, a.pincode].filter(Boolean).join(' ')].filter(Boolean);
  const year = new Intl.DateTimeFormat('en-IN', {
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());

  return (
    <footer className="on-dark relative mt-auto w-full overflow-hidden bg-propolis font-sans text-on-dark">
      <HexPattern
        id="mbFootHexM"
        className="absolute top-0 right-0 h-[260px] w-[220px] opacity-60 md:hidden"
      />
      <HexPattern
        id="mbFootHex"
        className="absolute top-0 right-0 hidden h-full w-[520px] opacity-50 md:block"
      />

      <div className="relative mx-auto box-border flex max-w-[1280px] flex-col gap-9 px-6 pt-12 md:grid md:grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] md:gap-x-8 md:gap-y-10 md:px-10 md:pt-[72px]">
        <div className="flex min-w-0 flex-col gap-5 md:col-span-2 md:gap-6">
          <Link
            to="/"
            aria-label="MadhuBee pure Himalayan beeswax home"
            className="flex w-fit no-underline"
          >
            <span className="md:hidden">
              <Logo size={28} onDark />
            </span>
            <span className="hidden md:inline-flex">
              <Logo size={32} onDark />
            </span>
          </Link>
          <Social social={data?.social} />
        </div>

        <div className="grid grid-cols-2 gap-x-5 gap-y-8 md:contents">
          <Column title="Shop">
            <Link to="/shop" className={linkClass}>
              Shop all
            </Link>
            {categories.map((c) => (
              <Link key={c.slug} to={`/shop/${c.slug}`} className={linkClass}>
                {c.name}
              </Link>
            ))}
          </Column>
          <Column title="Help">
            {HELP.map((l) => (
              <Link key={l.to} to={l.to} className={linkClass}>
                {l.label}
              </Link>
            ))}
          </Column>
          <Column title="Policies">
            {POLICIES.map((l) => (
              <Link key={l.to} to={l.to} className={linkClass}>
                {l.label}
              </Link>
            ))}
          </Column>
          <div className="flex flex-col gap-2 md:gap-3">
            <span className="pb-2 text-xs font-semibold tracking-[0.14em] text-honey uppercase md:pb-1">
              Contact
            </span>
            {store?.email ? (
              <a
                href={`mailto:${store.email}`}
                className="text-sm text-on-dark no-underline hover:text-honey"
              >
                {store.email}
              </a>
            ) : (
              <span className="text-sm leading-[normal]">[Store email]</span>
            )}
            {store?.phone ? (
              <a
                href={`tel:+91${store.phone}`}
                className="text-sm text-on-dark no-underline hover:text-honey"
              >
                {formatPhone(store.phone)}
              </a>
            ) : (
              <span className="text-sm leading-[normal]">[Phone number]</span>
            )}
            <span className="text-sm leading-normal text-on-dark-muted">
              {addressLines?.length ? (
                addressLines.map((line, i) => (
                  <span key={i} className="block">
                    {line}
                  </span>
                ))
              ) : (
                <>
                  [Store address, <br className="hidden md:inline" />
                  city, state, pincode]
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="relative mx-auto mt-10 box-border flex max-w-[1280px] flex-col gap-2 border-t border-propolis-line px-6 pt-5 pb-7 text-[13px] text-on-dark-muted md:mt-14 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-6 md:gap-y-3 md:px-10 md:pt-[22px] md:pb-[26px]">
        <span className="flex items-center gap-2">
          <LockIcon />
          Secure payments by Razorpay
        </span>
        <span>© {year} Madhu-Bee</span>
      </div>
    </footer>
  );
}
