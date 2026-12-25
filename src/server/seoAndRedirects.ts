import {
  CANONICAL_PRODUCT_SLUGS,
  resolveLegacyRedirectSlug,
} from '../data/productSlugs.ts';

export const DEFAULT_PUBLIC_ORIGIN = 'https://gallerysports.shop';

export const PUBLIC_STATIC_PATHS: readonly string[] = [
  '/',
  '/about',
  '/shop',
  '/track-order',
  '/contact',
  '/privacy-policy',
  '/delivery-policy',
  '/return-policy',
];

export const KNOWN_SPA_PATHS: readonly string[] = [
  ...PUBLIC_STATIC_PATHS,
  '/cms',
  '/review',
];

export function resolveSiteOrigin(reqHost?: string, proto?: string): string {
  const configured = (process.env.PUBLIC_SITE_URL ?? process.env.APP_URL ?? '').trim();
  if (/^https?:\/\/[^/\s]+/i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  if (reqHost && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(reqHost)) {
    const safeProto = proto === 'http' ? 'http' : 'https';
    return `${safeProto}://${reqHost}`.replace(/\/+$/, '');
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

export function buildRobotsTxt(origin = DEFAULT_PUBLIC_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /cms',
    'Disallow: /api/',
    'Disallow: /review',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(origin = DEFAULT_PUBLIC_ORIGIN): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const productSlugs = Object.values(CANONICAL_PRODUCT_SLUGS);

  const staticEntries = PUBLIC_STATIC_PATHS.map((routePath) => {
    const priority = routePath === '/' ? '1.0' : routePath === '/shop' ? '0.9' : '0.7';
    const changefreq = routePath === '/' || routePath === '/shop' ? 'weekly' : 'monthly';
    return [
      '  <url>',
      `    <loc>${escapeXml(`${cleanOrigin}${routePath}`)}</loc>`,
      `    <changefreq>${changefreq}</changefreq>`,
      `    <priority>${priority}</priority>`,
      '  </url>',
    ].join('\n');
  });

  const productEntries = productSlugs.map((slug) =>
    [
      '  <url>',
      `    <loc>${escapeXml(`${cleanOrigin}/shop/${encodeURIComponent(slug)}`)}</loc>`,
      '    <changefreq>weekly</changefreq>',
      '    <priority>0.8</priority>',
      '  </url>',
    ].join('\n')
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...staticEntries,
    ...productEntries,
    '</urlset>',
    '',
  ].join('\n');
}

export function isKnownFrontendRoute(pathname: string): boolean {
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const lower = trimmed.toLowerCase();
  if (KNOWN_SPA_PATHS.includes(lower)) return true;

  const productMatch = trimmed.match(/^\/shop\/([^/]+)$/i);
  if (productMatch && productMatch[1]) {
    let decoded = productMatch[1];
    try {
      decoded = decodeURIComponent(productMatch[1]);
    } catch {
      decoded = productMatch[1];
    }
    const lowerSlug = decoded.toLowerCase();
    const canonicalSlugs = new Set(Object.values(CANONICAL_PRODUCT_SLUGS));
    if (canonicalSlugs.has(lowerSlug)) return true;
    if (resolveLegacyRedirectSlug(decoded)) return true;
  }

  return false;
}

export { resolveLegacyRedirectSlug };
