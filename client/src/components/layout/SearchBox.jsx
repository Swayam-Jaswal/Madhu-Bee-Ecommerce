import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { SearchIcon } from '@/components/brand/icons';
import { cn } from '@/lib/utils';

// Pill search field ("Search candles") → /search?q=
export function SearchBox({
  className,
  height = 44,
  autoFocus = false,
  onSearched,
  id = 'site-search',
  showIcon = true,
}) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');

  return (
    <form
      role="search"
      className={cn('m-0', className)}
      onSubmit={(e) => {
        e.preventDefault();
        const term = q.trim();
        if (term.length < 2) return;
        navigate(`/search?q=${encodeURIComponent(term)}`);
        onSearched?.();
      }}
    >
      <label
        htmlFor={id}
        className="box-border flex w-full items-center gap-2.5 rounded-full border border-solid border-input-border bg-surface px-[18px] text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-amber"
        style={{ height }}
      >
        {showIcon && <SearchIcon />}
        <span className="sr-only">Search candles</span>
        <input
          id={id}
          type="search"
          name="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search candles"
          maxLength={60}
          autoFocus={autoFocus}
          className="min-w-0 flex-1 border-0 bg-transparent font-sans text-base md:text-[15px] text-propolis outline-none placeholder:text-muted focus-visible:outline-none"
        />
      </label>
    </form>
  );
}
