// React 19 hoists <title> and <meta> into <head> (spec §16).
export function PageMeta({ title, description, noindex = false }) {
  const full = title ? `${title} · Madhu-Bee` : 'Madhu-Bee — pure Himalayan beeswax candles';
  return (
    <>
      <title>{full}</title>
      {description && <meta name="description" content={description} />}
      {noindex && <meta name="robots" content="noindex" />}
    </>
  );
}
