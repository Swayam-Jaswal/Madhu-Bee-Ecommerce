import { cn } from '@/lib/utils';

// Candle drawings from design/assets/candles — stand-ins until real product photos exist.
export function CandleArt({
  kind = 'pillar',
  tone = 'ivory',
  lit = false,
  bg = '#F3EBDD',
  className,
  ratio = '4 / 5',
}) {
  return (
    <div
      className={cn('relative overflow-hidden', className)}
      style={{ background: bg, aspectRatio: ratio }}
      aria-hidden="true"
    >
      <img
        src={`/images/candles/candle-${kind}-${tone}-${lit ? 'lit' : 'unlit'}.svg`}
        alt=""
        className="absolute inset-0 size-full object-contain"
        loading="lazy"
      />
    </div>
  );
}
