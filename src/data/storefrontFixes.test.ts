import assert from 'node:assert/strict';
import test from 'node:test';
import {
  generateRandomOrderId,
  isRandomOrderId,
  normalizeOrderId,
} from './orderStatusCore.ts';
import { nextLiveOrderId } from './ordersWorkflowLogic.ts';
import {
  PHOTO_REVIEW_DISCOUNT_CONFIG,
  buildProductPath,
  validateReviewPhotoDataUrl,
} from './productReviewsLogic.ts';
import {
  CANONICAL_PRODUCT_SLUGS,
  resolveLegacyRedirectSlug,
  resolveProductFromSlugOrId,
} from './productSlugs.ts';
import { createOrderStore } from '../server/orderStore.ts';
import { createReviewsStore } from '../server/reviewsStore.ts';
import {
  buildRobotsTxt,
  buildSitemapXml,
  isKnownFrontendRoute,
} from '../server/seoAndRedirects.ts';

test('random order IDs follow GS-XXXXX format, avoid collisions, and keep legacy IDs valid', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const id = generateRandomOrderId(seen);
    assert.match(id, /^GS-[A-Z0-9]{5}$/);
    assert.equal(isRandomOrderId(id), true);
    assert.equal(seen.has(id), false);
    seen.add(id);
  }

  // nextLiveOrderId produces non-sequential GS-XXXXX IDs
  const nextId = nextLiveOrderId([{ orderId: 'PDL-1042' }, { orderId: 'GS-1042' }]);
  assert.match(nextId, /^GS-[A-Z0-9]{5}$/);
  assert.notEqual(nextId, 'PDL-1043');
  assert.notEqual(nextId, 'GS-1043');

  // Legacy order IDs continue to normalize and look up cleanly
  assert.equal(normalizeOrderId('#pdl-1042'), 'PDL-1042');
  assert.equal(normalizeOrderId('#gs-8k4p2'), 'GS-8K4P2');

  const store = createOrderStore({ initialOrders: [] });
  const created = store.createOrder({
    orderId: 'PDL-1099',
    customerName: 'Sajid Rahman',
    email: 'sajid@example.com',
    phone: '01712345678',
    address: 'House 10, Road 4',
    city: 'Dhaka',
    paymentMethod: 'cod',
    items: [
      {
        productId: 'padelon-orbit-pickleball-duo',
        name: 'UB Folding Magnetic Chess Board',
        category: 'outdoor',
        variant: 'Standard',
        price: 650,
        quantity: 1,
        image: 'https://example.com/chess.jpg',
      },
    ],
    subtotal: 650,
    shipping: 60,
    total: 710,
  });
  assert.ok(created);
  assert.match(created.orderId, /^GS-[A-Z0-9]{5}$/);
  assert.ok(store.findByOrderId(created.orderId));
});

test('clean product slugs match actual products and resolve legacy redirects', () => {
  const chessSlug = CANONICAL_PRODUCT_SLUGS['padelon-orbit-pickleball-duo'];
  assert.equal(chessSlug, 'ub-folding-magnetic-chess-board');
  assert.equal(chessSlug.includes('pickleball'), false);

  const speedoTeeSlug = CANONICAL_PRODUCT_SLUGS['custom-product-1796923212530'];
  assert.equal(speedoTeeSlug, 'speedo-full-sleeve-compression-skin-t-shirt-black');
  assert.equal(speedoTeeSlug.includes('custom-product'), false);

  assert.equal(
    buildProductPath('padelon-orbit-pickleball-duo'),
    '/shop/ub-folding-magnetic-chess-board'
  );
  assert.equal(
    resolveLegacyRedirectSlug('padelon-orbit-pickleball-duo'),
    'ub-folding-magnetic-chess-board'
  );
  assert.equal(
    resolveLegacyRedirectSlug('custom-product-1796923212530'),
    'speedo-full-sleeve-compression-skin-t-shirt-black'
  );

  const products = [
    { id: 'padelon-orbit-pickleball-duo', name: 'UB Folding Magnetic Chess Board' },
    { id: 'custom-product-1796923212530', name: 'Speedo Full-Sleeve Compression Skin T-Shirt (Black)' },
  ];
  const byLegacy = resolveProductFromSlugOrId('padelon-orbit-pickleball-duo', products);
  assert.ok(byLegacy);
  assert.equal(byLegacy.isLegacy, true);
  assert.equal(byLegacy.canonicalSlug, 'ub-folding-magnetic-chess-board');

  const byClean = resolveProductFromSlugOrId('ub-folding-magnetic-chess-board', products);
  assert.ok(byClean);
  assert.equal(byClean.isLegacy, false);
  assert.equal(byClean.product.id, 'padelon-orbit-pickleball-duo');
});

test('verified-buyer review store blocks unverified/undelivered reviews and validates photos safely', () => {
  assert.equal(PHOTO_REVIEW_DISCOUNT_CONFIG.enabled, false);
  assert.equal(PHOTO_REVIEW_DISCOUNT_CONFIG.amount, null);

  const orderStore = createOrderStore({ initialOrders: [] });
  const created = orderStore.createOrder({
    customerName: 'Nadia Islam',
    email: 'nadia@example.com',
    phone: '01812345678',
    address: 'Banani Block C',
    city: 'Dhaka',
    paymentMethod: 'cod',
    items: [
      {
        productId: 'custom-product-1796923212530',
        name: 'Speedo Full-Sleeve Compression Skin T-Shirt (Black)',
        category: 'clothing',
        variant: 'L',
        price: 550,
        quantity: 1,
        image: 'https://example.com/tee.jpg',
      },
    ],
    subtotal: 550,
    shipping: 60,
    total: 610,
  });
  assert.ok(created);

  const reviewsStore = createReviewsStore();

  // Public unauthenticated post rejected
  const noToken = reviewsStore.submitVerifiedReview(
    {
      productId: 'custom-product-1796923212530',
      authorName: 'Guest',
      rating: 5,
      comment: 'Trying to post without an order token.',
    },
    orderStore
  );
  assert.equal(noToken.ok, false);
  assert.equal(noToken.status, 403);

  // Token issued before Delivered status still cannot review
  const token = reviewsStore.ensureInviteTokenForOrder(created.orderId);
  const beforeDelivery = reviewsStore.submitVerifiedReview(
    {
      token,
      productId: 'custom-product-1796923212530',
      authorName: 'Nadia',
      rating: 5,
      comment: 'Order has not been delivered yet.',
    },
    orderStore
  );
  assert.equal(beforeDelivery.ok, false);
  assert.equal(beforeDelivery.status, 403);

  // Mark Delivered -> valid photo review succeeds with verifiedBuyer badge
  orderStore.updateOrderStatus(created.orderId, 'Delivered');
  const validPngDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

  const badSvg = validateReviewPhotoDataUrl(
    'data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+'
  );
  assert.equal(badSvg.ok, false);

  const accepted = reviewsStore.submitVerifiedReview(
    {
      token,
      productId: 'custom-product-1796923212530',
      authorName: 'Nadia',
      rating: 5,
      comment: 'Comfortable compression fit and quick delivery in Dhaka.',
      sizeFit: 'True to size',
      photoUrl: validPngDataUrl,
    },
    orderStore
  );
  assert.equal(accepted.ok, true);
  assert.equal(accepted.review.verifiedBuyer, true);
  assert.equal(accepted.review.photoUrl, validPngDataUrl);

  // Duplicate review for same order+product blocked
  const duplicate = reviewsStore.submitVerifiedReview(
    {
      token,
      productId: 'custom-product-1796923212530',
      authorName: 'Nadia',
      rating: 4,
      comment: 'Trying to submit a duplicate review.',
    },
    orderStore
  );
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.status, 409);

  // Wrong product ID not in order blocked
  const wrongProduct = reviewsStore.submitVerifiedReview(
    {
      token,
      productId: 'padelon-orbit-pickleball-duo',
      authorName: 'Nadia',
      rating: 5,
      comment: 'I never purchased this chess board.',
    },
    orderStore
  );
  assert.equal(wrongProduct.ok, false);
  assert.equal(wrongProduct.status, 403);

  // Pending popup lookup requires matching phone/email
  const mismatch = reviewsStore.getPendingInvitesForVerifiedOrders(
    [{ orderId: created.orderId, phone: '01999999999' }],
    orderStore
  );
  assert.equal(mismatch.length, 0);
});

test('sitemap.xml, robots.txt, and known frontend route checks behave accurately', () => {
  const robots = buildRobotsTxt('https://gallerysports.shop');
  assert.match(robots, /Sitemap: https:\/\/gallerysports\.shop\/sitemap\.xml/);
  assert.match(robots, /Disallow: \/cms/);

  const sitemap = buildSitemapXml('https://gallerysports.shop');
  assert.match(sitemap, /https:\/\/gallerysports\.shop\/shop\/ub-folding-magnetic-chess-board/);
  assert.equal(sitemap.includes('pickleball'), false);
  assert.equal(sitemap.includes('custom-product-'), false);

  assert.equal(isKnownFrontendRoute('/'), true);
  assert.equal(isKnownFrontendRoute('/shop'), true);
  assert.equal(isKnownFrontendRoute('/shop/ub-folding-magnetic-chess-board'), true);
  assert.equal(isKnownFrontendRoute('/shop/padelon-orbit-pickleball-duo'), true);
  assert.equal(isKnownFrontendRoute('/does-not-exist-xyz'), false);
  assert.equal(isKnownFrontendRoute('/shop/unknown-item-999'), false);
});
