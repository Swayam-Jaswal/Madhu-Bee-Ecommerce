import { PageMeta } from '@/components/common/PageMeta';

// Admin page header (36 px Fraunces title + muted subtitle, design A-*.dc.html).
export function AdminPage({ title, subtitle, actions, children, back, badge, compactTitle }) {
  return (
    <div className="flex flex-col gap-6">
      <PageMeta title={`${title} · Admin`} noindex />
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1
              className={
                'font-display m-0 leading-[1.1] font-normal ' +
                (compactTitle ? 'text-[clamp(20px,6.25vw,36px)]' : 'text-[36px]')
              }
            >
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && <span className="text-sm text-muted">{subtitle}</span>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
