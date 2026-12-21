import { Link } from 'react-router';
import { useSettings } from '@/hooks/useSettings';

function linkLabel(link) {
  return link === '/' || link.startsWith('/shop') ? 'Shop candles' : 'Find out more';
}

function SmartLink({ to, className, children }) {
  if (/^https?:\/\//.test(to)) {
    return (
      <a href={to} className={className} rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={className}>
      {children}
    </Link>
  );
}

// Propolis bar above the header, only when switched on in Settings.
export function AnnouncementBar() {
  const { data, isPending } = useSettings();
  if (isPending) return <div aria-hidden="true" className="h-9 bg-propolis md:h-10" />;
  const a = data?.announcement;
  if (!a?.isActive || !a.text) return null;
  const link = a.link?.trim();

  return (
    <div className="on-dark bg-propolis text-on-dark">
      {/* phone */}
      <div className="flex min-h-9 items-center justify-center px-3 text-center text-xs md:hidden">
        {link ? (
          <SmartLink to={link} className="text-on-dark no-underline hover:text-honey">
            {a.text}
          </SmartLink>
        ) : (
          <span>{a.text}</span>
        )}
      </div>
      {/* desktop */}
      <div className="hidden min-h-10 flex-wrap items-center justify-center gap-2.5 px-4 text-[13px] md:flex">
        <span>{a.text}</span>
        {link && (
          <>
            <span aria-hidden="true" className="text-on-dark-muted">
              ·
            </span>
            <SmartLink
              to={link}
              className="text-honey underline underline-offset-[3px] hover:text-on-dark"
            >
              {linkLabel(link)}
            </SmartLink>
          </>
        )}
      </div>
    </div>
  );
}
