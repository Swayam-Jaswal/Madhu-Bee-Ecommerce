import { useId } from 'react';

// The Madhu-Bee lockup, rebuilt from design/source-dc/Logo.dc.html: the hexagon-bee mark plus
// live "Madhu•Bee" text in Fraunces and the tagline in Inter.
export function Logo({ size = 30, onDark = false, tagline = true, layout = 'row', className }) {
  const id = useId();
  const clipId = `mbCut${id.replace(/:/g, '')}`;
  const stack = layout === 'stack';
  const markOnly = layout === 'mark';
  const mh = markOnly ? size : stack ? size * 1.55 : size * 1.45;
  const mw = Math.round((mh * 48) / 54);
  const hex = onDark ? '#E3B04B' : '#D19A33';
  const flame = onDark ? '#F3EBDD' : '#2B2016';
  const ink = onDark ? '#F3EBDD' : '#2B2016';
  const muted = onDark ? '#C9B89D' : '#6E5F4E';

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        flexDirection: stack ? 'column' : 'row',
        alignItems: 'center',
        gap: Math.round(size * (stack ? 0.42 : 0.32)),
        color: ink,
      }}
    >
      <svg
        viewBox="0 0 48 54"
        aria-hidden="true"
        style={{ flex: 'none', display: 'block', width: mw, height: Math.round(mh) }}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x="0" y="0" width="48" height="30.2" />
            <rect x="0" y="32.8" width="48" height="3.4" />
            <rect x="0" y="38.8" width="48" height="20" />
          </clipPath>
        </defs>
        <path
          d="M24 2.5L44.5 14.25V39.75L24 51.5L3.5 39.75V14.25Z"
          fill="none"
          stroke={hex}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <ellipse
          cx="14"
          cy="21"
          rx="6"
          ry="3.4"
          transform="rotate(-28 14 21)"
          fill={hex}
          fillOpacity=".35"
          stroke={hex}
          strokeWidth="1.8"
        />
        <ellipse
          cx="34"
          cy="21"
          rx="6"
          ry="3.4"
          transform="rotate(28 34 21)"
          fill={hex}
          fillOpacity=".35"
          stroke={hex}
          strokeWidth="1.8"
        />
        <path
          d="M24 11C27.5 16.5 33.5 23 33.5 32.5C33.5 39.5 29 45 24 45C19 45 14.5 39.5 14.5 32.5C14.5 23 20.5 16.5 24 11Z"
          fill={flame}
          clipPath={`url(#${clipId})`}
        />
      </svg>
      {!markOnly && (
        <span
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: stack ? 'center' : 'flex-start',
            gap: Math.round(size * 0.24),
          }}
        >
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: size,
              lineHeight: 1,
              fontWeight: 500,
              letterSpacing: '-0.015em',
              whiteSpace: 'nowrap',
              display: 'flex',
              alignItems: 'center',
            }}
          >
            Madhu
            <svg
              viewBox="0 0 10 11"
              aria-hidden="true"
              style={{ width: '0.3em', height: '0.33em', margin: '0.12em 0.07em 0' }}
            >
              <path d="M5 .5L9.5 3v5L5 10.5.5 8V3z" fill={hex} />
            </svg>
            Bee
          </span>
          {tagline && (
            <span
              style={{
                fontSize: Math.max(9, Math.round(size * 0.27)),
                lineHeight: 1,
                fontWeight: 600,
                letterSpacing: '0.17em',
                textTransform: 'uppercase',
                color: muted,
                whiteSpace: 'nowrap',
              }}
            >
              pure Himalayan beeswax
            </span>
          )}
        </span>
      )}
    </span>
  );
}
