export interface ProductReviewItem {
  id: string;
  productId: string;
  authorName: string;
  rating: number;
  comment: string;
  sizeFit?: 'Runs small' | 'True to size' | 'Runs large';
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

export function buildProductPath(productId: string): string {
  const clean = productId.trim();
  return clean ? `/shop/${encodeURIComponent(clean)}` : '/shop';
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

export function requiresExplicitSizeSelection(product: {
  name: string;
  category: string;
  variants: readonly string[];
}): boolean {
  if (!Array.isArray(product.variants) || product.variants.length <= 1) {
    return false;
  }
  const hasApparelLetterSizes = product.variants.some((v) =>
    /^(XS|S|M|L|XL|XXL|2XL|3XL)$/i.test(v.trim())
  );
  if (!hasApparelLetterSizes) {
    return false;
  }
  return product.category === 'clothing' || shouldShowApparelSizeGuide(product);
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

export function validateProductReviewInput(input: {
  authorName: string;
  rating: number;
  comment: string;
}): { ok: true } | { ok: false; error: string } {
  if (!input.authorName.trim() || input.authorName.trim().length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (!Number.isFinite(input.rating) || input.rating < 1 || input.rating > 5) {
    return { ok: false, error: 'Please choose a star rating from 1 to 5.' };
  }
  if (!input.comment.trim() || input.comment.trim().length < 8) {
    return { ok: false, error: 'Please write a short review (at least 8 characters).' };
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
