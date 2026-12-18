import { PageMeta } from '@/components/common/PageMeta';

// Admin page header (36 px Fraunces title + muted subtitle, design A-*.dc.html).
export function AdminPage({ title, subtitle, actions, children }) {
  return (
    <div className="flex flex-col gap-6">
      <PageMeta title={`${title} · Admin`} noindex />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display m-0 text-[36px] leading-[1.1] font-normal">{title}</h1>
          {subtitle && <span className="text-sm text-muted">{subtitle}</span>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function ComingSoon({ milestone }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-panel bg-surface p-6 shadow-ring">
      <span className="eyebrow">Coming in {milestone}</span>
      <p className="m-0 text-sm text-muted">This screen is being built.</p>
    </div>
  );
}
