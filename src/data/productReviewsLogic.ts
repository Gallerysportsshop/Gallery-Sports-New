import { buildCleanProductPath } from './productSlugs.ts';

export interface ProductReviewItem {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  sizeFit?: 'Runs small' | 'True to size' | 'Runs large';
  photoUrl?: string;
  verifiedBuyer?: boolean;
  createdAt: string;
}

export interface ProductReviewSummary {
  count: number;
  averageRating: number;
  breakdown: Record<number, number>;
}

export interface SizeChartRow {
  size: string;
  chestIn: string;
  lengthIn: string;
  chestCm: string;
  lengthCm: string;
}

export interface BottomSizeChartRow {
  size: string;
  waistIn: string;
  lengthIn: string;
  waistCm: string;
  lengthCm: string;
}

/**
 * Single configuration point for an optional photo-review discount incentive.
 * Disabled by default with no invented discount amount — update here once decided.
 */
export const PHOTO_REVIEW_DISCOUNT_CONFIG: {
  enabled: boolean;
  type: 'percent' | 'fixed';
  amount: number | null;
  label: string;
} = {
  enabled: false,
  type: 'percent',
  amount: null,
  label: '',
};

export const MAX_REVIEW_PHOTO_BYTES = 1_500_000;
export const ALLOWED_REVIEW_PHOTO_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const PRODUCT_REVIEWS_STORAGE_KEY = 'gallery_sports_product_reviews_v1';

export const APPAREL_SIZE_CHART: readonly SizeChartRow[] = [
  { size: 'L', chestIn: '40–42"', lengthIn: '28"', chestCm: '102–107 cm', lengthCm: '71 cm' },
  { size: 'XL', chestIn: '42–44"', lengthIn: '29"', chestCm: '107–112 cm', lengthCm: '74 cm' },
  { size: 'XXL', chestIn: '44–46"', lengthIn: '30"', chestCm: '112–117 cm', lengthCm: '76 cm' },
];

export const BOTTOMS_SIZE_CHART: readonly BottomSizeChartRow[] = [
  { size: 'L', waistIn: '32–34"', lengthIn: '19" / 38"', waistCm: '81–86 cm', lengthCm: '48 / 97 cm' },
  { size: 'XL', waistIn: '34–36"', lengthIn: '20" / 39"', waistCm: '86–91 cm', lengthCm: '51 / 99 cm' },
  { size: 'XXL', waistIn: '36–38"', lengthIn: '21" / 40"', waistCm: '91–97 cm', lengthCm: '53 / 102 cm' },
];

export function buildProductPath(productId: string, productName?: string): string {
  return buildCleanProductPath(productId, productName);
}

export function parseProductIdFromPath(pathname: string): string | null {
  const match = pathname.match(/\/shop\/([^/?#]+)\/?$/);
  if (!match || !match[1]) return null;
  try {
    const decoded = decodeURIComponent(match[1]).trim();
    return decoded || null;
  } catch {
    return match[1].trim() || null;
  }
}

export function shouldShowApparelSizeGuide(product: {
  name: string;
  category: string;
  variants: readonly string[];
}): boolean {
  const text = `${product.name} ${product.category}`.toLowerCase();
  if (
    /jersey|shirt|tee|t-shirt|hoodie|short|legging|compression|jacket|apparel|clothing|wear|kit/.test(
      text
    )
  ) {
    return true;
  }
  return product.variants.some((v) => /^(XS|S|M|L|XL|XXL|2XL|3XL)$/i.test(v.trim()));
}

const EXPLICIT_SIZE_VARIANT_PATTERN =
  /^(XS|S|M|L|XL|XXL|XXXL|2XL|3XL|4XL|SM|MD|LG|Small|Medium|Large|Extra\s+Large)$/i;

export function requiresExplicitSizeSelection(product: {
  name: string;
  category: string;
  variants: readonly string[];
}): boolean {
  if (!Array.isArray(product.variants) || product.variants.length <= 1) {
    return false;
  }
  return product.variants.some((v) =>
    EXPLICIT_SIZE_VARIANT_PATTERN.test(v.trim())
  );
}

export function clampReviewRating(rating: unknown): number {
  const num = Number(rating);
  if (!Number.isFinite(num)) return 5;
  return Math.min(5, Math.max(1, Math.round(num)));
}

export function computeReviewSummary(
  reviews: readonly ProductReviewItem[]
): ProductReviewSummary {
  const breakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  if (reviews.length === 0) {
    return { count: 0, averageRating: 0, breakdown };
  }
  let sum = 0;
  for (const r of reviews) {
    const clamped = clampReviewRating(r.rating);
    sum += clamped;
    breakdown[clamped] = (breakdown[clamped] ?? 0) + 1;
  }
  return {
    count: reviews.length,
    averageRating: Math.round((sum / reviews.length) * 10) / 10,
    breakdown,
  };
}

export function validateReviewPhotoDataUrl(
  rawUrl: unknown
): { ok: true; value: string | undefined } | { ok: false; error: string } {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') {
    return { ok: true, value: undefined };
  }
  if (typeof rawUrl !== 'string') {
    return { ok: false, error: 'Invalid photo format.' };
  }
  const trimmed = rawUrl.trim();
  const match = trimmed.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return {
      ok: false,
      error: 'Only JPG, PNG, or WebP photos are allowed.',
    };
  }
  const base64Payload = match[2];
  const paddingBytes = base64Payload.endsWith('==') ? 2 : base64Payload.endsWith('=') ? 1 : 0;
  const approxBytes = Math.floor((base64Payload.length * 3) / 4) - paddingBytes;
  if (approxBytes <= 0) {
    return { ok: false, error: 'Uploaded photo appears empty.' };
  }
  if (approxBytes > MAX_REVIEW_PHOTO_BYTES) {
    return { ok: false, error: 'Photo must be 1.5 MB or smaller.' };
  }
  return { ok: true, value: trimmed };
}

export function validateProductReviewInput(input: {
  authorName: string;
  rating: number;
  comment: string;
  photoUrl?: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.authorName.trim() || input.authorName.trim().length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (input.authorName.trim().length > 60) {
    return { ok: false, error: 'Name must be 60 characters or fewer.' };
  }
  if (!Number.isFinite(input.rating) || input.rating < 1 || input.rating > 5) {
    return { ok: false, error: 'Please choose a star rating from 1 to 5.' };
  }
  if (!input.comment.trim() || input.comment.trim().length < 8) {
    return { ok: false, error: 'Please write a short review (at least 8 characters).' };
  }
  if (input.comment.trim().length > 1000) {
    return { ok: false, error: 'Review must be 1,000 characters or fewer.' };
  }
  const photoCheck = validateReviewPhotoDataUrl(input.photoUrl);
  if (!photoCheck.ok) {
    return photoCheck;
  }
  return { ok: true };
}

export function loadAllProductReviews(): Record<string, ProductReviewItem[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PRODUCT_REVIEWS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, ProductReviewItem[]>;
  } catch {
    return {};
  }
}

export function saveAllProductReviews(
  map: Record<string, ProductReviewItem[]>
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRODUCT_REVIEWS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function addProductReviewRecord(
  currentMap: Record<string, ProductReviewItem[]>,
  input: {
    productId: string;
    authorName: string;
    rating: number;
    comment: string;
    sizeFit?: ProductReviewItem['sizeFit'];
    photoUrl?: string;
    verifiedBuyer?: boolean;
  },
  now = new Date()
): Record<string, ProductReviewItem[]> {
  const cleanId = input.productId.trim();
  const nextReview: ProductReviewItem = {
    id: `rev-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: cleanId,
    authorName: input.authorName.trim(),
    rating: clampReviewRating(input.rating),
    comment: input.comment.trim(),
    sizeFit: input.sizeFit,
    ...(input.photoUrl ? { photoUrl: input.photoUrl } : {}),
    ...(input.verifiedBuyer ? { verifiedBuyer: true } : {}),
    createdAt: now.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }),
  };
  const existing = Array.isArray(currentMap[cleanId]) ? currentMap[cleanId] : [];
  return {
    ...currentMap,
    [cleanId]: [nextReview, ...existing],
  };
}
