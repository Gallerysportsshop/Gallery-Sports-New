import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  type CustomerOrderRecord,
  normalizeOrderId,
} from '../data/orderStatusCore.ts';
import {
  type ProductReviewItem,
  clampReviewRating,
  validateProductReviewInput,
  validateReviewPhotoDataUrl,
} from '../data/productReviewsLogic.ts';

interface StoredReviewRecord extends ProductReviewItem {
  orderId: string;
  verifiedBuyer: true;
  submittedAtIso: string;
}

interface StoredInviteToken {
  orderId: string;
  token: string;
  createdAtIso: string;
}

interface ReviewsStorageShape {
  reviews: StoredReviewRecord[];
  inviteTokens: StoredInviteToken[];
}

export interface ReviewInviteItem {
  productId: string;
  name: string;
  category: string;
  variant: string;
  image: string;
  alreadyReviewed: boolean;
}

export interface ReviewInviteDetails {
  orderId: string;
  firstName: string;
  deliveredAt?: string;
  items: ReviewInviteItem[];
}

export interface PendingReviewInvite extends ReviewInviteDetails {
  token: string;
}

export interface OrderLookupAdapter {
  findByOrderId: (orderId: string) => CustomerOrderRecord | null;
  findByCustomerIdentity?: (email?: string, phone?: string) => CustomerOrderRecord[];
}

export interface ReviewsStoreOptions {
  storageFilePath?: string;
}

function constantTimeEquals(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function normalizePhoneTail(phone: string | undefined): string {
  if (!phone) return '';
  const digits = phone.replace(/\D+/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function toPublicReview(rec: StoredReviewRecord): ProductReviewItem {
  return {
    id: rec.id,
    productId: rec.productId,
    authorName: rec.authorName,
    rating: rec.rating,
    comment: rec.comment,
    ...(rec.sizeFit ? { sizeFit: rec.sizeFit } : {}),
    ...(rec.photoUrl ? { photoUrl: rec.photoUrl } : {}),
    verifiedBuyer: true,
    createdAt: rec.createdAt,
  };
}

function dedupeOrderItems(order: CustomerOrderRecord) {
  const seen = new Set<string>();
  const out: CustomerOrderRecord['items'] = [];
  for (const item of order.items) {
    const pid = item.productId.trim();
    if (!pid || seen.has(pid)) continue;
    seen.add(pid);
    out.push(item);
  }
  return out;
}

export function createReviewsStore(options: ReviewsStoreOptions = {}) {
  const storagePath = options.storageFilePath
    ? path.resolve(options.storageFilePath)
    : undefined;

  let data: ReviewsStorageShape = {
    reviews: [],
    inviteTokens: [],
  };

  if (storagePath && fs.existsSync(storagePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(storagePath, 'utf8')) as Partial<ReviewsStorageShape>;
      data = {
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
        inviteTokens: Array.isArray(parsed.inviteTokens) ? parsed.inviteTokens : [],
      };
    } catch {
      data = { reviews: [], inviteTokens: [] };
    }
  }

  const persist = () => {
    if (!storagePath) return;
    try {
      fs.mkdirSync(path.dirname(storagePath), { recursive: true });
      fs.writeFileSync(storagePath, JSON.stringify(data, null, 2), 'utf8');
    } catch {
      // Ignore write failures in read-only runtimes
    }
  };

  const ensureInviteTokenForOrder = (orderId: string): string => {
    const cleanId = normalizeOrderId(orderId);
    const existing = data.inviteTokens.find(
      (entry) => normalizeOrderId(entry.orderId) === cleanId
    );
    if (existing) return existing.token;

    const token = crypto.randomBytes(24).toString('base64url');
    data.inviteTokens.push({
      orderId: cleanId,
      token,
      createdAtIso: new Date().toISOString(),
    });
    persist();
    return token;
  };

  const findInviteEntryByToken = (rawToken: string): StoredInviteToken | null => {
    const cleanToken = rawToken.trim();
    if (cleanToken.length < 16 || cleanToken.length > 128) return null;
    for (const entry of data.inviteTokens) {
      if (constantTimeEquals(entry.token, cleanToken)) {
        return entry;
      }
    }
    return null;
  };

  const hasReviewed = (orderId: string, productId: string): boolean => {
    const cleanOrder = normalizeOrderId(orderId);
    const cleanProduct = productId.trim();
    return data.reviews.some(
      (rev) =>
        normalizeOrderId(rev.orderId) === cleanOrder &&
        rev.productId.trim() === cleanProduct
    );
  };

  const buildInviteDetails = (order: CustomerOrderRecord): ReviewInviteDetails => {
    const uniqueItems = dedupeOrderItems(order);
    return {
      orderId: normalizeOrderId(order.orderId),
      firstName: order.customerName.trim().split(/\s+/)[0] || 'Customer',
      deliveredAt: order.stageDates?.Delivered,
      items: uniqueItems.map((item) => ({
        productId: item.productId,
        name: item.name,
        category: item.category,
        variant: item.variant,
        image: item.image,
        alreadyReviewed: hasReviewed(order.orderId, item.productId),
      })),
    };
  };

  const getInviteByToken = (
    rawToken: string,
    orderLookup: OrderLookupAdapter
  ):
    | { ok: true; invite: ReviewInviteDetails }
    | { ok: false; status: number; error: string } => {
    const entry = findInviteEntryByToken(rawToken);
    if (!entry) {
      return {
        ok: false,
        status: 404,
        error: 'This review link is invalid or has expired.',
      };
    }

    const order = orderLookup.findByOrderId(entry.orderId);
    if (!order) {
      return {
        ok: false,
        status: 404,
        error: 'The order associated with this review link could not be found.',
      };
    }

    if (order.status !== 'Delivered') {
      return {
        ok: false,
        status: 403,
        error: 'Reviews can only be submitted after your order has been delivered.',
      };
    }

    return { ok: true, invite: buildInviteDetails(order) };
  };

  const getPendingInvitesForVerifiedOrders = (
    candidates: readonly { orderId?: string; email?: string; phone?: string }[],
    orderLookup: OrderLookupAdapter
  ): PendingReviewInvite[] => {
    const results: PendingReviewInvite[] = [];
    const seenOrders = new Set<string>();

    for (const candidate of candidates.slice(0, 20)) {
      const cleanId = typeof candidate.orderId === 'string' ? normalizeOrderId(candidate.orderId) : '';
      if (!cleanId || seenOrders.has(cleanId)) continue;

      const order = orderLookup.findByOrderId(cleanId);
      if (!order || order.status !== 'Delivered') continue;

      // Require matching email OR phone digits to prevent unauthenticated token enumeration
      const candidateEmail = (candidate.email ?? '').trim().toLowerCase();
      const orderEmail = (order.email ?? '').trim().toLowerCase();
      const candidatePhone = normalizePhoneTail(candidate.phone);
      const orderPhone = normalizePhoneTail(order.phone);

      const emailMatches = candidateEmail.length > 0 && candidateEmail === orderEmail;
      const phoneMatches = candidatePhone.length >= 7 && candidatePhone === orderPhone;
      if (!emailMatches && !phoneMatches) continue;

      const details = buildInviteDetails(order);
      const unreviewedItems = details.items.filter((item) => !item.alreadyReviewed);
      if (unreviewedItems.length === 0) continue;

      seenOrders.add(cleanId);
      const token = ensureInviteTokenForOrder(order.orderId);
      results.push({
        ...details,
        token,
      });
    }

    return results;
  };

  const listPublicReviews = (productId?: string): ProductReviewItem[] => {
    const cleanProduct = (productId ?? '').trim();
    const filtered = cleanProduct
      ? data.reviews.filter((r) => r.productId.trim() === cleanProduct)
      : data.reviews;
    return filtered.map(toPublicReview);
  };

  const submitVerifiedReview = (
    input: {
      token?: unknown;
      productId?: unknown;
      authorName?: unknown;
      rating?: unknown;
      comment?: unknown;
      sizeFit?: unknown;
      photoUrl?: unknown;
    },
    orderLookup: OrderLookupAdapter
  ):
    | { ok: true; review: ProductReviewItem }
    | { ok: false; status: number; error: string } => {
    const rawToken = typeof input.token === 'string' ? input.token.trim() : '';
    if (!rawToken) {
      return {
        ok: false,
        status: 403,
        error: 'Only customers with a delivered order link can submit a review.',
      };
    }

    const inviteRes = getInviteByToken(rawToken, orderLookup);
    if (!inviteRes.ok) {
      return inviteRes;
    }

    const orderId = inviteRes.invite.orderId;
    const productId = typeof input.productId === 'string' ? input.productId.trim() : '';
    if (!productId) {
      return { ok: false, status: 400, error: 'Please select a product to review.' };
    }

    const matchedItem = inviteRes.invite.items.find((item) => item.productId === productId);
    if (!matchedItem) {
      return {
        ok: false,
        status: 403,
        error: 'You can only review products from your delivered order.',
      };
    }

    if (hasReviewed(orderId, productId)) {
      return {
        ok: false,
        status: 409,
        error: 'You have already submitted a review for this product.',
      };
    }

    const authorName = typeof input.authorName === 'string' ? input.authorName.trim() : '';
    const rating = clampReviewRating(input.rating);
    const comment = typeof input.comment === 'string' ? input.comment.trim() : '';
    const rawFit = input.sizeFit;
    const sizeFit: ProductReviewItem['sizeFit'] =
      rawFit === 'Runs small' || rawFit === 'True to size' || rawFit === 'Runs large'
        ? rawFit
        : undefined;

    const photoCheck = validateReviewPhotoDataUrl(input.photoUrl);
    if (!photoCheck.ok) {
      return { ok: false, status: 400, error: photoCheck.error };
    }

    const validation = validateProductReviewInput({
      authorName,
      rating,
      comment,
      photoUrl: photoCheck.value,
    });
    if (!validation.ok) {
      return { ok: false, status: 400, error: validation.error };
    }

    const now = new Date();
    const record: StoredReviewRecord = {
      id: `rev-${now.getTime()}-${crypto.randomBytes(4).toString('hex')}`,
      productId,
      orderId,
      authorName,
      rating,
      comment,
      ...(sizeFit ? { sizeFit } : {}),
      ...(photoCheck.value ? { photoUrl: photoCheck.value } : {}),
      verifiedBuyer: true,
      createdAt: now.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      submittedAtIso: now.toISOString(),
    };

    data.reviews = [record, ...data.reviews];
    persist();
    return { ok: true, review: toPublicReview(record) };
  };

  return {
    ensureInviteTokenForOrder,
    getInviteByToken,
    getPendingInvitesForVerifiedOrders,
    listPublicReviews,
    submitVerifiedReview,
  };
}
