import { env } from '../config/env.js';

// Server-side head tags (spec §16). M1 injects the default tags for every route; product and
// category tags + JSON-LD come in M8. Injected tags carry data-server-head so the client removes
// them on start-up and React 19's own <title>/<meta> take over in the browser.

const DEFAULT_TITLE = 'Madhu-Bee — pure Himalayan beeswax candles';
// [EDIT] default description
const DEFAULT_DESCRIPTION =
  'Pure Himalayan beeswax candles, hand-poured in small batches. Pillars, jars, tealights, tapers and gift sets, delivered across India.';

export function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function renderHead({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image,
  type = 'website',
  noindex = false,
} = {}) {
  const url = new URL(path, env.APP_URL).href;
  const img = image ?? new URL('/og-default.png', env.APP_URL).href;
  const tags = [
    `<title data-server-head>${escapeAttr(title)}</title>`,
    `<meta data-server-head name="description" content="${escapeAttr(description)}">`,
    `<link data-server-head rel="canonical" href="${escapeAttr(url)}">`,
    `<meta data-server-head property="og:site_name" content="Madhu-Bee">`,
    `<meta data-server-head property="og:title" content="${escapeAttr(title)}">`,
    `<meta data-server-head property="og:description" content="${escapeAttr(description)}">`,
    `<meta data-server-head property="og:url" content="${escapeAttr(url)}">`,
    `<meta data-server-head property="og:type" content="${escapeAttr(type)}">`,
    `<meta data-server-head property="og:image" content="${escapeAttr(img)}">`,
    `<meta data-server-head name="twitter:card" content="summary_large_image">`,
  ];
  if (noindex) tags.push('<meta data-server-head name="robots" content="noindex">');
  return tags.join('\n    ');
}

const NOINDEX_SECTIONS = ['/admin', '/account', '/checkout', '/cart', '/order'];

/** Head tags for a request path. Async because M8 looks up products and categories. */
export async function headForPath(path) {
  const noindex = NOINDEX_SECTIONS.some((p) => path === p || path.startsWith(`${p}/`));
  return { status: 200, head: renderHead({ path, noindex }) };
}
