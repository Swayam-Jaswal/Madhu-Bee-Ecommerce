import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';
import { pageMetadata } from '../../../../shared/seo.js';

// Keep the configured storefront domain even when the host has more than one URL.
const initialCanonical = document.querySelector('link[rel="canonical"][data-server-head]');
const canonicalOrigin = initialCanonical
  ? new URL(initialCanonical.href).origin
  : window.location.origin;

// Replace the server head only once this route's metadata is ready.
export function PageMeta(props) {
  const { pathname, search } = useLocation();
  const { title, description, noindex, url, type, image, json } = pageMetadata(
    canonicalOrigin,
    pathname,
    {
      ...props,
      noindex: props.noindex || (props.product && new URLSearchParams(search).has('preview')),
    },
  );
  useLayoutEffect(() => {
    document.querySelectorAll('[data-server-head]').forEach((el) => el.remove());
    if (!json) return;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = json;
    document.head.append(script);
    return () => script.remove();
  }, [json]);
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noindex ? (
        <meta name="robots" content="noindex" />
      ) : (
        <>
          <link rel="canonical" href={url} />
          <meta property="og:site_name" content="Madhu-Bee" />
          <meta property="og:title" content={title} />
          <meta property="og:description" content={description} />
          <meta property="og:url" content={url} />
          <meta property="og:type" content={type} />
          <meta property="og:image" content={image} />
          <meta name="twitter:card" content="summary_large_image" />
        </>
      )}
    </>
  );
}
