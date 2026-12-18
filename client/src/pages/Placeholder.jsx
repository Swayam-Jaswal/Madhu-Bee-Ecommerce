import { PageMeta } from '@/components/common/PageMeta';
import { ButtonLink } from '@/components/ui/button';

// Placeholder for pages built in later milestones.
export function Placeholder({ title, milestone, noindex = false }) {
  return (
    <section className="mx-auto box-border w-full max-w-[1280px] px-5 py-16 md:px-10 md:py-24">
      <PageMeta title={title} noindex={noindex} />
      <div className="flex max-w-[640px] flex-col gap-5">
        <span className="eyebrow">Coming soon{milestone ? ` · ${milestone}` : ''}</span>
        <h1 className="font-display m-0 text-[34px] leading-[1.05] font-light md:text-[52px]">
          {title}
        </h1>
        <p className="m-0 text-base leading-relaxed text-muted">This page is being built.</p>
        <div>
          <ButtonLink to="/" variant="outline">
            Home
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
