import { CandleArt } from '@/components/brand/CandleArt';

function Tagline({ className }) {
  return (
    <span className={`font-display font-light text-on-dark ${className}`}>
      Pure Himalayan beeswax, <em className="text-honey">poured by hand</em>
    </span>
  );
}

// Shared layout of Log in, Sign up, Complete sign-up, Forgot and Reset password
// (desktop: form + dark candle panel; phone: dark banner above the form). Children render once.
export function AuthLayout({ candle = 'taper', children }) {
  return (
    <div className="mx-auto box-border flex w-full max-w-[1280px] flex-col gap-[22px] px-5 pt-8 pb-14 md:grid md:grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] md:items-center md:gap-14 md:px-10 md:pt-14 md:pb-[104px]">
      <div
        aria-hidden="true"
        className="flex h-[150px] items-center gap-3 overflow-hidden rounded-[18px] bg-propolis pl-[22px] md:hidden"
      >
        <Tagline className="flex-1 text-[22px] leading-[1.2]" />
        <CandleArt kind={candle} tone="natural" lit bg="#2B2016" className="h-full flex-none" />
      </div>
      <div className="flex w-full flex-col gap-[22px] md:max-w-[440px] md:gap-6 md:justify-self-center">
        {children}
      </div>
      <div
        aria-hidden="true"
        className="hidden h-[640px] flex-col overflow-hidden rounded-[20px] bg-propolis md:flex"
      >
        <div className="px-11 pt-10">
          <Tagline className="text-[30px] leading-[1.2]" />
        </div>
        <div className="flex min-h-0 flex-1 justify-center">
          <CandleArt kind={candle} tone="natural" lit bg="#2B2016" className="h-full" />
        </div>
      </div>
    </div>
  );
}

export function AuthHeading({ eyebrow, title, subtitle, size = 'lg' }) {
  return (
    <div className="flex flex-col gap-2.5">
      {eyebrow && <span className="eyebrow">{eyebrow}</span>}
      <h1
        className={`font-display m-0 leading-[1.08] font-light md:leading-[1.05] ${size === 'lg' ? 'text-[34px] md:text-[48px]' : 'text-[34px] md:text-[44px]'}`}
      >
        {title}
      </h1>
      {subtitle && <p className="m-0 text-[15px] text-muted">{subtitle}</p>}
    </div>
  );
}

export function MailHex() {
  return (
    <svg viewBox="0 0 48 54" width="72" height="81" aria-hidden="true">
      <path
        d="M24 2.5L44.5 14.25V39.75L24 51.5L3.5 39.75V14.25Z"
        fill="#F3EBDD"
        stroke="#D19A33"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M13 20h22v15H13z M13 20l11 8 11-8"
        fill="none"
        stroke="#8A5A0E"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
