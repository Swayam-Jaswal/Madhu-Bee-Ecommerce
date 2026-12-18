import { ButtonLink, Button } from '@/components/ui/button';
import { CandleArt } from '@/components/brand/CandleArt';
import { PageMeta } from '@/components/common/PageMeta';
import { SearchBox } from '@/components/layout/SearchBox';

// Not found / error page (design/source-dc/NotFound.dc.html and M-NotFound.dc.html).
export function ErrorScreen({ kind = 'not-found', onRetry }) {
  const error = kind === 'error';
  const retry = onRetry ?? (() => window.location.reload());
  const copy = error
    ? {
        code: 'Oops',
        title: 'Something went wrong.',
        text: 'This part of the page didn’t load. Please try again in a moment.',
      }
    : {
        code: '404',
        title: 'We couldn’t find that page.',
        text: 'The flame went out on this one. Try a search, or head back to the shop.',
      };

  return (
    <>
      <PageMeta title={error ? 'Something went wrong' : 'Page not found'} noindex />

      {/* phone */}
      <div className="flex flex-col gap-5 px-5 pt-9 pb-14 md:hidden">
        <div aria-hidden="true" className="h-[260px] overflow-hidden rounded-card">
          <CandleArt kind="pillar" tone="ivory" ratio="3 / 2" className="w-full" />
        </div>
        <span className="font-display text-[72px] leading-none font-light text-amber-mid">
          {copy.code}
        </span>
        <h1 className="font-display m-0 text-[34px] leading-[1.08] font-light">{copy.title}</h1>
        <p className="m-0 text-[15px] leading-[1.6] text-propolis-line">{copy.text}</p>
        {!error && <SearchBox id="notfound-search-m" height={50} showIcon={false} />}
        {error && (
          <Button block onClick={retry}>
            Try again
          </Button>
        )}
        <ButtonLink to="/" block variant={error ? 'outline' : 'primary'}>
          Home
        </ButtonLink>
        {!error && (
          <ButtonLink to="/shop" block variant="outline" className="-mt-1.5">
            Shop candles
          </ButtonLink>
        )}
      </div>

      {/* desktop */}
      <div className="mx-auto box-border hidden w-full max-w-[1280px] grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] items-center gap-x-20 gap-y-14 px-10 pt-[72px] pb-28 md:grid">
        <div className="flex max-w-[520px] flex-col gap-6">
          <span className="font-display text-[120px] leading-none font-light text-amber-mid">
            {copy.code}
          </span>
          <h1 className="font-display m-0 text-[52px] leading-[1.05] font-light">{copy.title}</h1>
          <p className="m-0 text-[17px] leading-[1.6] text-propolis-line">{copy.text}</p>
          {!error && <SearchBox id="notfound-search" height={52} />}
          <div className="flex flex-wrap gap-3">
            {error && <Button onClick={retry}>Try again</Button>}
            <ButtonLink to="/" variant={error ? 'outline' : 'primary'}>
              Home
            </ButtonLink>
            {!error && (
              <ButtonLink to="/shop" variant="outline">
                Shop candles
              </ButtonLink>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="h-[520px] overflow-hidden rounded-[20px]">
          <CandleArt kind="pillar" tone="ivory" ratio="1 / 1" className="w-full" />
        </div>
      </div>
    </>
  );
}

export default function NotFound() {
  return <ErrorScreen kind="not-found" />;
}
