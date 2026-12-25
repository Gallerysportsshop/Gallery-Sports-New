export interface SlugProductLike {
  id: string;
  name: string;
}

/**
 * Explicit canonical slugs for every catalog product so URLs accurately match the product name
 * without altering the underlying product IDs stored in orders, cart, or CMS data.
 */
export const CANONICAL_PRODUCT_SLUGS: Readonly<Record<string, string>> = {
  'custom-product-1796923212530': 'speedo-full-sleeve-compression-skin-t-shirt-black',
  'custom-product-1796922850491': 'speedo-full-length-compression-skin-leggings-black',
  'custom-product-1796921253755': 'speedo-compression-skin-shorts-black',
  'custom-product-1796911640948': 'pro-young-single-table-tennis-bat-boxed',
  'custom-product-1796911233147': 'ninja-3-star-table-tennis-ball-pack-of-3',
  'custom-product-1796910941065': 'uno-regular-edition-card-game',
  'custom-product-1796910685728': 'uno-show-em-no-mercy-card-game',
  'custom-product-1796910142624': 'naruto-shippuden-uno-card-game-collector-edition',
  'custom-product-1796666217094': 'pro-young-table-tennis-racket-set-2-paddles-3-balls',
  'custom-product-1796665007215': 'dunlop-pro-all-court-tennis-ball-3-ball-jar',
  'padelon-orbit-pickleball-duo': 'ub-folding-magnetic-chess-board',
};

const SLUG_TO_PRODUCT_ID: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(CANONICAL_PRODUCT_SLUGS).map(([id, slug]) => [slug, id])
);

/**
 * Additional historical/shared slug aliases redirecting to the canonical product ID.
 */
export const LEGACY_PRODUCT_SLUG_REDIRECTS: Readonly<Record<string, string>> = {
  'padelon-orbit-pickleball-duo': 'ub-folding-magnetic-chess-board',
  ...CANONICAL_PRODUCT_SLUGS,
};

export function slugifyProductName(name: string): string {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function getCanonicalProductSlug(productId: string, productName?: string): string {
  const cleanId = productId.trim();
  const mapped = CANONICAL_PRODUCT_SLUGS[cleanId];
  if (mapped) return mapped;
  if (productName && productName.trim()) {
    const slug = slugifyProductName(productName);
    if (slug) return slug;
  }
  return cleanId;
}

export function buildCleanProductPath(productId: string, productName?: string): string {
  const cleanId = productId.trim();
  if (!cleanId) return '/shop';
  const slug = getCanonicalProductSlug(cleanId, productName);
  return slug ? `/shop/${encodeURIComponent(slug)}` : '/shop';
}

export function resolveLegacyRedirectSlug(rawSlugOrId: string): string | null {
  const clean = rawSlugOrId.trim().toLowerCase();
  if (!clean) return null;
  const canonical = LEGACY_PRODUCT_SLUG_REDIRECTS[clean];
  if (canonical && canonical !== clean) {
    return canonical;
  }
  // Exact-case check for any mixed-case IDs
  const exactMapped = CANONICAL_PRODUCT_SLUGS[rawSlugOrId.trim()];
  if (exactMapped && exactMapped !== rawSlugOrId.trim()) {
    return exactMapped;
  }
  return null;
}

export function resolveProductFromSlugOrId<T extends SlugProductLike>(
  rawSlugOrId: string,
  products: readonly T[]
): { product: T; canonicalSlug: string; isLegacy: boolean } | null {
  const raw = rawSlugOrId.trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();

  // 1. Direct match on canonical slug map
  const mappedId = SLUG_TO_PRODUCT_ID[lower];
  if (mappedId) {
    const product = products.find((p) => p.id === mappedId);
    if (product) {
      return {
        product,
        canonicalSlug: getCanonicalProductSlug(product.id, product.name),
        isLegacy: raw !== lower,
      };
    }
  }

  // 2. Match on dynamic slug derived from product name (for newly added CMS products)
  const byNameSlug = products.find((p) => getCanonicalProductSlug(p.id, p.name) === lower);
  if (byNameSlug) {
    const canonicalSlug = getCanonicalProductSlug(byNameSlug.id, byNameSlug.name);
    return {
      product: byNameSlug,
      canonicalSlug,
      isLegacy: raw !== canonicalSlug,
    };
  }

  // 3. Fallback match on legacy/internal product ID (redirect to clean slug)
  const byId = products.find((p) => p.id === raw || p.id.toLowerCase() === lower);
  if (byId) {
    const canonicalSlug = getCanonicalProductSlug(byId.id, byId.name);
    return {
      product: byId,
      canonicalSlug,
      isLegacy: raw !== canonicalSlug,
    };
  }

  return null;
}
