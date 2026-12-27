import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MEMBERSHIP_PLANS,
  nextSlideIndex,
  prevSlideIndex,
  toggleFaqItem,
  validateContactForm,
} from './padelonData';
import {
  SEARCH_SYNONYM_GROUPS,
  SHOP_PRODUCTS,
  addCartItem,
  buildDynamicPriceFilters,
  buildWhatsAppTeamKitsUrl,
  calculateCartTotals,
  filterProducts,
  formatTakaPrice,
  getFeaturedProducts,
  isProductInStock,
  isValidBangladeshMobile,
  isValidCheckoutEmail,
  queryProducts,
  removeCartItem,
  resolveCartItemMaxStock,
  resolveProductPrice,
  resolveProductStock,
  updateCartQuantity,
  validateCheckoutField,
  validateCheckoutForm,
} from './shopData';
import {
  BANGLADESH_DISTRICTS,
  resolveZoneShippingFee,
} from './ordersWorkflowLogic';
import {
  LEADERSHIP_TEAM,
  getCarouselProgressRatio,
  getMaxCarouselOffset,
  stepCarouselOffset,
  toggleLeaderBio,
} from './aboutData';
import {
  DEFAULT_HERO_SLIDE_DURATION_SECONDS,
  DEFAULT_SITE_CONTENT,
  MAX_HERO_SLIDES,
  addHeroSlide,
  buildAnnouncementRepeatItems,
  clampHeroDurationSeconds,
  createCategoryId,
  deleteBrandFromContent,
  deleteCategoryFromContent,
  deleteHeroSlide,
  deleteProductFromContent,
  getActiveHeroSlides,
  mergeSiteContent,
  moveHeroSlide,
  recordLogoClick,
  resolveBrowserFaviconUrl,
  resolveBrowserTabTitle,
  resolveHeroSlideMedia,
  resolveHeroSlides,
  shouldShowTopOfferMarquee,
  shouldTriggerAdminShortcut,
  toggleHeroSlideActive,
  updateHeroSlide,
  upsertBrandInContent,
  upsertCategoryInContent,
  upsertProductInContent,
} from './cmsData';
import {
  encodeUtf8ToBase64,
  extractSafeErrorMessage,
  generateCustomersDbFileContent,
  generateSiteDataFileContent,
  publishCustomersDbToGitHub,
  publishSiteDataToGitHub,
  sanitizeGitHubSettings,
  validateGitHubSettings,
} from './githubSync';
import { SITE_DATA } from './siteData';
import {
  createCmsAuthService,
  hashPasswordScrypt,
  isAuthorizedAdminEmail,
  verifyPasswordScrypt,
} from '../server/cmsAuth';
import {
  createCustomerStore,
  sanitizeCustomerProfile,
  syncCustomersToGitHubIfConfigured,
} from '../server/customerStore';
import {
  DEFAULT_POLICIES,
  normalizePoliciesList,
  parsePolicyArticleBlocks,
  sanitizeDocumentUrl,
  upsertPolicyInContent,
} from './policyData';
import {
  DEFAULT_AUTH_SHOWCASE_CONFIG,
  MAX_AUTH_SLIDES,
  addAuthSlide,
  deleteAuthSlide,
  getActiveAuthSlides,
  mergeAuthShowcaseConfig,
  moveAuthSlide,
  toggleAuthSlideActive,
  updateAuthSlide,
} from './authShowcaseData';
import {
  ADMIN_ACCESS_DENIED_MESSAGE,
  consumeGoogleOAuthState,
  consumeOAuthHandoff,
  createGoogleOAuthState,
  createOAuthHandoff,
  isGoogleOAuthConfigured,
} from '../server/googleOAuth';
import {
  APPAREL_SIZE_CHART,
  BOTTOMS_SIZE_CHART,
  addProductReviewRecord,
  buildProductPath,
  computeReviewSummary,
  parseProductIdFromPath,
  requiresExplicitSizeSelection,
  shouldShowApparelSizeGuide,
  validateProductReviewInput,
} from './productReviewsLogic';
import {
  CONTACT_FORM_FIXED_SUBJECT,
  DEFAULT_CONTACT_RECIPIENT,
  buildContactMailPayload,
  createContactMailer,
} from '../server/contactMailer';

test('carousel index wraps cleanly forward and backward', () => {
  assert.equal(nextSlideIndex(0, 5), 1);
  assert.equal(nextSlideIndex(4, 5), 0);
  assert.equal(prevSlideIndex(0, 5), 4);
  assert.equal(prevSlideIndex(2, 5), 1);
  assert.equal(nextSlideIndex(0, 0), 0);
});

test('FAQ accordion toggle opens closed items and collapses active item', () => {
  assert.equal(toggleFaqItem(null, 'book-court'), 'book-court');
  assert.equal(toggleFaqItem('book-court', 'book-court'), null);
  assert.equal(toggleFaqItem('book-court', 'need-membership'), 'need-membership');
});

test('contact form validation rejects empty or malformed fields', () => {
  const emptyResult = validateContactForm({
    fullName: '',
    email: 'invalid-email',
    phone: '123',
    message: 'hi',
  });
  assert.equal(emptyResult.isValid, false);
  assert.ok(emptyResult.errors.fullName);
  assert.ok(emptyResult.errors.email);
  assert.ok(emptyResult.errors.phone);
  assert.ok(emptyResult.errors.message);
});

test('contact form validation accepts valid inquiry input', () => {
  const validResult = validateContactForm({
    fullName: 'Alex Carter',
    email: 'alex@padelon.club',
    phone: '+34 612 345 678',
    message: 'Looking to book a court session for Saturday morning.',
  });
  assert.equal(validResult.isValid, true);
  assert.deepEqual(validResult.errors, {});
});

test('shop filter narrows by category and search query', () => {
  const jerseys = filterProducts(SHOP_PRODUCTS, 'jersey', '');
  assert.ok(jerseys.length >= 3);
  assert.ok(jerseys.every((p) => p.category === 'jersey'));

  const badminton = filterProducts(SHOP_PRODUCTS, 'all', 'badminton');
  assert.equal(badminton.length, 1);
  assert.equal(badminton[0].category, 'indoor');
});

test('queryProducts supports price bracket filtering and ascending/descending sorting', () => {
  const under50 = queryProducts(SHOP_PRODUCTS, {
    category: 'all',
    priceRange: 'under-50',
    sortBy: 'price-asc',
    query: '',
  });
  assert.ok(under50.length > 0);
  assert.ok(under50.every((p) => p.price < 50));
  for (let i = 1; i < under50.length; i++) {
    assert.ok(under50[i].price >= under50[i - 1].price);
  }

  const over100Desc = queryProducts(SHOP_PRODUCTS, {
    category: 'all',
    priceRange: 'over-100',
    sortBy: 'price-desc',
    query: '',
  });
  assert.ok(over100Desc.length >= 2);
  assert.ok(over100Desc.every((p) => p.price > 100));
  for (let i = 1; i < over100Desc.length; i++) {
    assert.ok(over100Desc[i].price <= over100Desc[i - 1].price);
  }
});

test('cart state adds, increments, decrements, removes, and computes shipping totals', () => {
  const jersey = SHOP_PRODUCTS.find((p) => p.id === 'padelon-navy-match-jersey')!;
  const grip = SHOP_PRODUCTS.find((p) => p.id === 'padelon-carbon-grip-pack')!;

  let cart = addCartItem([], jersey, 'L', 1);
  cart = addCartItem(cart, jersey, 'L', 1);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);

  // ৳58 * 2 = ৳116 >= ৳80 -> free shipping
  let totals = calculateCartTotals(cart);
  assert.equal(totals.itemCount, 2);
  assert.equal(totals.subtotal, 116);
  assert.equal(totals.shipping, 0);
  assert.equal(totals.total, 116);

  // Decrement to 1 (৳58 < ৳80 -> ৳8 shipping)
  cart = updateCartQuantity(cart, cart[0].key, -1);
  totals = calculateCartTotals(cart);
  assert.equal(totals.subtotal, 58);
  assert.equal(totals.shipping, 8);
  assert.equal(totals.total, 66);
  assert.equal(totals.freeShippingRemaining, 22);

  // Add second item and remove first
  cart = addCartItem(cart, grip, '3-Pack', 1);
  assert.equal(cart.length, 2);
  cart = removeCartItem(cart, cart[0].key);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].productId, grip.id);
});

test('checkout validation enforces required shipping contact fields', () => {
  const bad = validateCheckoutForm({
    fullName: 'A',
    email: 'nope',
    phone: '99',
    address: '12',
    city: '',
    paymentMethod: 'cod',
  });
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.phone);
  assert.ok(bad.errors.address);
  assert.ok(bad.errors.city);

  const ok = validateCheckoutForm({
    fullName: 'Maya Bennett',
    email: 'maya@padelon.club',
    phone: '01711223344',
    address: '24 Banani Road 11',
    city: 'Dhaka',
    paymentMethod: 'cod',
  });
  assert.equal(ok.isValid, true);
  assert.deepEqual(ok.errors, {});
});

test('about leadership team has 2 partners (Founder and Director & CMO) and bio toggle works cleanly', () => {
  assert.equal(LEADERSHIP_TEAM.length, 2);
  assert.equal(LEADERSHIP_TEAM[0].role, 'Founder');
  assert.equal(LEADERSHIP_TEAM[1].role, 'Director & CMO');
  assert.equal(getMaxCarouselOffset(2, 2), 0);
  assert.equal(stepCarouselOffset(0, 2, 2, 'next'), 0);

  const ratio = getCarouselProgressRatio(0, 2, 2);
  assert.equal(ratio.thumbWidthPercent, 100);
  assert.equal(ratio.thumbLeftPercent, 0);

  assert.equal(toggleLeaderBio(null, 'founder'), 'founder');
  assert.equal(toggleLeaderBio('founder', 'founder'), null);
  assert.equal(toggleLeaderBio('founder', 'director-cmo'), 'director-cmo');
});

test('CMS 5-click logo trigger opens portal on 5 rapid clicks and resets stale taps', () => {
  let clicks: number[] = [];
  for (let i = 1; i <= 4; i++) {
    const res = recordLogoClick(clicks, 1000 + i * 200, 3000, 5);
    assert.equal(res.triggered, false);
    clicks = res.timestamps;
  }
  assert.equal(clicks.length, 4);

  const triggerRes = recordLogoClick(clicks, 2000, 3000, 5);
  assert.equal(triggerRes.triggered, true);
  assert.deepEqual(triggerRes.timestamps, []);

  // Old clicks beyond 3000ms expire so it doesn't accidentally fire
  const staleRes = recordLogoClick([1000, 1200, 1400, 1600], 6000, 3000, 5);
  assert.equal(staleRes.triggered, false);
  assert.equal(staleRes.timestamps.length, 1);
});

test('CMS content merger and product CRUD update cleanly without dropping defaults', () => {
  const merged = mergeSiteContent({
    hero: { headline: 'Custom Club Title' },
  });
  assert.equal(merged.hero.headline, 'Custom Club Title');
  assert.equal(merged.hero.primaryCtaLabel, DEFAULT_SITE_CONTENT.hero.primaryCtaLabel);
  assert.equal(merged.aboutPage.leaders.length, 2);

  const added = upsertProductInContent(DEFAULT_SITE_CONTENT.shopPage.products, {
    id: 'test-prod',
    name: 'Test Padel Bag',
    category: 'accessories',
    edition: 'TEST',
    price: 99,
    image: '/test.jpg',
    variants: ['Black'],
    description: 'Test description',
    specs: ['Spec A'],
  });
  assert.equal(added[0].id, 'test-prod');
  const removed = deleteProductFromContent(added, 'test-prod');
  assert.equal(removed.some((p) => p.id === 'test-prod'), false);
});

test('CMS supports company logo override and partner brand add, edit, and delete', () => {
  const initialCount = DEFAULT_SITE_CONTENT.brandMarquee.brands.length;
  assert.ok(initialCount >= 5);

  const merged = mergeSiteContent({
    global: {
      brandLogoUrl: 'https://example.com/logo.png',
      showBrandTextWithLogo: false,
    },
  });
  assert.equal(merged.global.brandLogoUrl, 'https://example.com/logo.png');
  assert.equal(merged.global.showBrandTextWithLogo, false);
  assert.equal(merged.brandMarquee.brands.length, initialCount);

  const addedBrands = upsertBrandInContent(DEFAULT_SITE_CONTENT.brandMarquee.brands, {
    id: 'asics',
    name: 'ASICS',
    logoUrl: 'https://example.com/asics.png',
  });
  assert.equal(addedBrands[0].id, 'asics');
  assert.equal(addedBrands.length, initialCount + 1);

  const updatedBrands = upsertBrandInContent(addedBrands, {
    id: 'asics',
    name: 'ASICS Padel',
    logoUrl: 'https://example.com/asics-v2.png',
  });
  assert.equal(updatedBrands[0].name, 'ASICS Padel');
  assert.equal(updatedBrands.length, initialCount + 1);

  const prunedBrands = deleteBrandFromContent(updatedBrands, 'asics');
  assert.equal(prunedBrands.length, initialCount);
});

test('SITE_DATA serves as canonical DEFAULT_SITE_CONTENT and generates valid TS code with Unicode', () => {
  assert.strictEqual(DEFAULT_SITE_CONTENT, SITE_DATA);

  const edited = mergeSiteContent({
    hero: { headline: 'Gallery Sports® — Live Club — ৳29' },
  });
  const tsCode = generateSiteDataFileContent(edited);
  assert.ok(tsCode.startsWith("import type { SiteContent } from './cmsData';"));
  assert.ok(tsCode.includes('export const SITE_DATA: SiteContent ='));
  assert.ok(tsCode.includes('Gallery Sports® — Live Club — ৳29'));
  assert.ok(tsCode.includes('৳29'));

  const encoded = encodeUtf8ToBase64('PADELON® ৳59 — “Play”');
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  assert.equal(decoded, 'PADELON® ৳59 — “Play”');
});

test('GitHub Sync settings sanitize repo URLs and validate required fields', () => {
  const sanitized = sanitizeGitHubSettings({
    token: '  ghp_secret123  ',
    repo: 'https://github.com/shoikotzaman-gss/gallery-sports.git/',
    branch: '  ',
    filePath: '/src/data/siteData.ts',
    commitMessage: '',
  });
  assert.equal(sanitized.token, 'ghp_secret123');
  assert.equal(sanitized.repo, 'shoikotzaman-gss/gallery-sports');
  assert.equal(sanitized.branch, 'main');
  assert.equal(sanitized.filePath, 'src/data/siteData.ts');

  const missingToken = validateGitHubSettings({ repo: 'shoikotzaman-gss/gallery-sports' });
  assert.equal(missingToken.isValid, false);
  assert.ok(missingToken.error?.includes('Token'));

  const badRepo = validateGitHubSettings({ token: 'ghp_abc', repo: 'invalid-repo' });
  assert.equal(badRepo.isValid, false);
  assert.ok(badRepo.error?.includes('owner/repo'));

  const valid = validateGitHubSettings({
    token: 'ghp_abc',
    repo: 'shoikotzaman-gss/gallery-sports',
    branch: 'main',
    filePath: 'src/data/siteData.ts',
  });
  assert.equal(valid.isValid, true);
});

test('publishSiteDataToGitHub fetches latest SHA and commits UTF-8 base64 payload', async () => {
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    calls.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });

    if (method === 'GET') {
      return new Response(JSON.stringify({ sha: 'existing-sha-999' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        commit: {
          sha: 'new-commit-sha-1234567',
          html_url: 'https://github.com/shoikotzaman-gss/gallery-sports/commit/new-commit-sha-1234567',
        },
        content: {
          html_url: 'https://github.com/shoikotzaman-gss/gallery-sports/blob/main/src/data/siteData.ts',
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const result = await publishSiteDataToGitHub(
    {
      token: 'ghp_testtoken',
      repo: 'shoikotzaman-gss/gallery-sports',
      branch: 'main',
      filePath: 'src/data/siteData.ts',
      commitMessage: 'Publish test update',
    },
    SITE_DATA,
    mockFetch
  );

  assert.equal(calls.length, 2);
  assert.equal(calls[0].method, 'GET');
  assert.ok(calls[0].url.includes('/repos/shoikotzaman-gss/gallery-sports/contents/src/data/siteData.ts?ref=main'));
  assert.equal(calls[1].method, 'PUT');
  const putBody = JSON.parse(calls[1].body!);
  assert.equal(putBody.sha, 'existing-sha-999');
  assert.equal(putBody.branch, 'main');
  assert.equal(putBody.message, 'Publish test update');
  const decodedContent = Buffer.from(putBody.content, 'base64').toString('utf8');
  assert.ok(decodedContent.includes('export const SITE_DATA: SiteContent ='));
  assert.equal(result.action, 'updated');
  assert.equal(result.commitSha, 'new-commit-sha-1234567');
});

test('publishSiteDataToGitHub handles 404 new file creation and surfaces API errors', async () => {
  const createFetch: typeof fetch = async (_input, init) => {
    if ((init?.method ?? 'GET') === 'GET') {
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 });
    }
    const body = JSON.parse(String(init?.body));
    assert.equal(body.sha, undefined);
    return new Response(
      JSON.stringify({
        commit: { sha: 'created-sha-111' },
      }),
      { status: 201 }
    );
  };

  const created = await publishSiteDataToGitHub(
    {
      token: 'ghp_testtoken',
      repo: 'shoikotzaman-gss/gallery-sports',
      branch: 'main',
      filePath: 'src/data/siteData.ts',
      commitMessage: 'Create file',
    },
    SITE_DATA,
    createFetch
  );
  assert.equal(created.action, 'created');

  const failingFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ message: 'Bad credentials' }), { status: 401 });

  await assert.rejects(
    publishSiteDataToGitHub(
      {
        token: 'ghp_bad',
        repo: 'shoikotzaman-gss/gallery-sports',
        branch: 'main',
        filePath: 'src/data/siteData.ts',
        commitMessage: 'Fail test',
      },
      SITE_DATA,
      failingFetch
    ),
    /GitHub read failed \(401\): Bad credentials/
  );
});

test('CMS auth enforces shoikotzaman@gmail.com and iftekharalamifti2213@gmail.com allowlist and locks setup after claim', () => {
  assert.equal(isAuthorizedAdminEmail('shoikotzaman@gmail.com', {}), true);
  assert.equal(isAuthorizedAdminEmail('  SHOIKOTZAMAN@GMAIL.COM ', {}), true);
  assert.equal(isAuthorizedAdminEmail('iftekharalamifti2213@gmail.com', {}), true);
  assert.equal(isAuthorizedAdminEmail('  IFTEKHARALAMIFTI2213@GMAIL.COM ', {}), true);
  assert.equal(isAuthorizedAdminEmail('someoneelse@gmail.com', {}), false);

  const auth = createCmsAuthService({});
  assert.deepEqual(auth.getStatus(), { configured: false, mode: 'setup' });

  // Login blocked until setup is claimed
  const preSetupLogin = auth.login({
    email: 'shoikotzaman@gmail.com',
    password: 'AnyPassword123',
  });
  assert.equal(preSetupLogin.ok, false);
  assert.equal(preSetupLogin.status, 409);

  // Wrong email cannot claim admin access
  const badEmailClaim = auth.claimAdminPassword({
    email: 'intruder@gmail.com',
    password: 'StrongPassword!1',
    confirmPassword: 'StrongPassword!1',
  });
  assert.equal(badEmailClaim.ok, false);
  assert.equal(badEmailClaim.status, 403);

  // Authorized email claims password and receives valid Bearer session token
  const claim = auth.claimAdminPassword({
    email: 'shoikotzaman@gmail.com',
    password: 'StrongPassword!1',
    confirmPassword: 'StrongPassword!1',
  });
  assert.equal(claim.ok, true);
  assert.equal(claim.status, 201);
  assert.equal(claim.email, 'shoikotzaman@gmail.com');
  assert.ok(claim.token);
  assert.deepEqual(auth.getStatus(), { configured: true, mode: 'claimed' });

  // Second authorized admin can sign in with the same password
  const coAdminLogin = auth.login({
    email: 'iftekharalamifti2213@gmail.com',
    password: 'StrongPassword!1',
  });
  assert.equal(coAdminLogin.ok, true);
  assert.equal(coAdminLogin.email, 'iftekharalamifti2213@gmail.com');
  assert.ok(coAdminLogin.token);
  assert.equal(auth.verifyBearerToken(`Bearer ${coAdminLogin.token}`).valid, true);

  // Setup route is locked once claimed
  const secondClaim = auth.claimAdminPassword({
    email: 'shoikotzaman@gmail.com',
    password: 'AnotherPassword!1',
    confirmPassword: 'AnotherPassword!1',
  });
  assert.equal(secondClaim.ok, false);
  assert.equal(secondClaim.status, 409);

  // Valid token verifies, logout revokes it
  const verified = auth.verifyBearerToken(`Bearer ${claim.token}`);
  assert.equal(verified.valid, true);
  auth.logout(`Bearer ${claim.token}`);
  assert.equal(auth.verifyBearerToken(`Bearer ${claim.token}`).valid, false);
});

test('CMS auth in env mode verifies shared password for both admin emails, blocks others, and rate-limits brute force', () => {
  const hashRecord = hashPasswordScrypt('test-pass-123');
  assert.equal(verifyPasswordScrypt('test-pass-123', hashRecord), true);
  assert.equal(verifyPasswordScrypt('wrong-pass', hashRecord), false);

  const auth = createCmsAuthService({
    CMS_ADMIN_EMAIL: 'shoikotzaman@gmail.com',
    CMS_ADMIN_PASSWORD: 'EnvTestPassword!9',
  });
  assert.deepEqual(auth.getStatus(), { configured: true, mode: 'env' });

  const wrongEmail = auth.login({
    email: 'other@gmail.com',
    password: 'EnvTestPassword!9',
    clientIp: '10.0.0.5',
  });
  assert.equal(wrongEmail.ok, false);
  assert.equal(wrongEmail.status, 401);

  const wrongPass = auth.login({
    email: 'shoikotzaman@gmail.com',
    password: 'wrong',
    clientIp: '10.0.0.5',
  });
  assert.equal(wrongPass.ok, false);
  assert.equal(wrongPass.status, 401);

  const successPrimary = auth.login({
    email: 'shoikotzaman@gmail.com',
    password: 'EnvTestPassword!9',
    clientIp: '10.0.0.5',
  });
  assert.equal(successPrimary.ok, true);
  assert.equal(successPrimary.status, 200);
  assert.equal(successPrimary.email, 'shoikotzaman@gmail.com');
  assert.ok(successPrimary.token);
  assert.equal(auth.verifyBearerToken(`Bearer ${successPrimary.token}`).valid, true);
  assert.equal(auth.verifyBearerToken(`Bearer ${successPrimary.token}tampered`).valid, false);

  const successSecondary = auth.login({
    email: 'iftekharalamifti2213@gmail.com',
    password: 'EnvTestPassword!9',
    clientIp: '10.0.0.6',
  });
  assert.equal(successSecondary.ok, true);
  assert.equal(successSecondary.status, 200);
  assert.equal(successSecondary.email, 'iftekharalamifti2213@gmail.com');
  assert.ok(successSecondary.token);
  assert.equal(auth.verifyBearerToken(`Bearer ${successSecondary.token}`).valid, true);

  // Trigger rate limit after 10 failures on a new IP
  for (let i = 0; i < 10; i++) {
    auth.login({
      email: 'shoikotzaman@gmail.com',
      password: 'bad',
      clientIp: '10.0.0.99',
    });
  }
  const rateLimited = auth.login({
    email: 'shoikotzaman@gmail.com',
    password: 'EnvTestPassword!9',
    clientIp: '10.0.0.99',
  });
  assert.equal(rateLimited.ok, false);
  assert.equal(rateLimited.status, 429);
});

import {
  DEMO_SEED_ORDERS,
  ORDER_STATUS_STEPS,
  applyOrderStatusUpdate,
  buildReorderItems,
  buildSignedInProfile,
  getOrderStatusIndex,
  mergeOrdersWithServer,
  normalizeOrderId,
  normalizeOrderStatus,
  prependCustomerOrder,
  validateCustomerProfileUpdate,
  validateCustomerSignIn,
  validateCustomerSignUp,
} from './customerPortalData';
import {
  createOrderStore,
  isValidOrderStatusInput,
  normalizePhoneDigits,
} from '../server/orderStore';

test('customer portal auth validation rejects invalid sign-in/sign-up input and accepts email or phone', () => {
  const badSignIn = validateCustomerSignIn('bad-email', '123');
  assert.equal(badSignIn.isValid, false);
  assert.ok(badSignIn.errors.email);
  assert.ok(badSignIn.errors.password);

  const okEmailSignIn = validateCustomerSignIn('member@gallerysports.club', 'secret123');
  assert.equal(okEmailSignIn.isValid, true);

  const okPhoneSignIn = validateCustomerSignIn('01711223344', 'secret123');
  assert.equal(okPhoneSignIn.isValid, true);

  const phoneProfile = buildSignedInProfile('01711223344');
  assert.equal(phoneProfile.phone, '01711223344');
  assert.equal(phoneProfile.email, '');

  const emailProfile = buildSignedInProfile('alex.rivera@gallerysports.club');
  assert.equal(emailProfile.email, 'alex.rivera@gallerysports.club');
  assert.equal(emailProfile.fullName, 'Alex Rivera');

  const badSignUp = validateCustomerSignUp('A', 'bad', '12');
  assert.equal(badSignUp.isValid, false);
  assert.ok(badSignUp.errors.fullName);
  assert.ok(badSignUp.errors.email);
  assert.ok(badSignUp.errors.password);

  const okSignUp = validateCustomerSignUp('Nadia Karim', '01799887766', 'pass1234');
  assert.equal(okSignUp.isValid, true);
});

test('customer portal profile update, order prepend, and reorder work cleanly', () => {
  const badProfile = validateCustomerProfileUpdate({
    fullName: '',
    email: 'invalid',
    phone: '12',
    address: '',
    city: '',
  });
  assert.equal(badProfile.isValid, false);
  assert.ok(badProfile.errors.fullName);
  assert.ok(badProfile.errors.email);
  assert.ok(badProfile.errors.phone);

  const seededOrder = DEMO_SEED_ORDERS[0];
  const updatedOrders = prependCustomerOrder(DEMO_SEED_ORDERS, {
    ...seededOrder,
    orderId: 'PDL-2099',
  });
  assert.equal(updatedOrders[0].orderId, 'PDL-2099');
  assert.equal(updatedOrders[0].status, 'Order Placed');

  const reorderedCart = buildReorderItems([], seededOrder.items, SHOP_PRODUCTS);
  assert.equal(reorderedCart.length, seededOrder.items.length);
  assert.equal(reorderedCart[0].quantity, seededOrder.items[0].quantity);
});

test('order status helpers normalize IDs/stages, advance dates, and merge server state', () => {
  assert.equal(ORDER_STATUS_STEPS.length, 5);
  assert.equal(normalizeOrderId('  #pdl-8821 '), 'PDL-8821');
  assert.equal(normalizeOrderStatus('Confirmed'), 'Order Placed');
  assert.equal(normalizeOrderStatus('Preparing'), 'Order Processing');
  assert.equal(getOrderStatusIndex('In Transit'), 2);
  assert.equal(getOrderStatusIndex('Delivered'), 4);

  const seeded = DEMO_SEED_ORDERS[0];
  const fixedDate = new Date('2026-12-06T12:00:00Z');
  const updated = applyOrderStatusUpdate(seeded, 'Out For Delivery', 'Dec 07 Monday', fixedDate);
  assert.equal(updated.status, 'Out For Delivery');
  assert.equal(updated.estimatedDelivery, 'Dec 07 Monday');
  assert.ok(updated.stageDates?.['Out For Delivery']);

  const merged = mergeOrdersWithServer([seeded], [{ ...seeded, status: 'Delivered' }]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].status, 'Delivered');
});

test('server orderStore creates orders, finds by Order ID/customer identity, and updates individual order status', () => {
  const store = createOrderStore({ initialOrders: DEMO_SEED_ORDERS });
  assert.equal(isValidOrderStatusInput('In Transit'), true);
  assert.equal(isValidOrderStatusInput('Unknown Stage'), false);
  assert.equal(normalizePhoneDigits('+880 1711-550210'), '8801711550210');

  const created = store.createOrder({
    orderId: '#pdl-7711',
    customerName: 'Samira Rahman',
    email: 'samira@club.test',
    phone: '01711998877',
    address: 'House 9, Gulshan 2',
    city: 'Dhaka',
    paymentMethod: 'cod',
    items: DEMO_SEED_ORDERS[0].items,
    subtotal: 94,
    shipping: 0,
    total: 94,
    placedAt: 'Dec 06, 2026',
  });
  assert.ok(created);
  assert.equal(created.orderId, 'PDL-7711');
  assert.equal(created.status, 'Order Placed');

  // Invalid empty order fails cleanly
  assert.equal(store.createOrder({ orderId: 'BAD' }), null);

  // Lookup by Order ID with or without # / lowercase
  const foundById = store.findByOrderId('#pdl-7711');
  assert.ok(foundById);
  assert.equal(foundById.email, 'samira@club.test');

  // Lookup by email or phone
  const byEmail = store.findByCustomerIdentity('SAMIRA@club.test');
  assert.equal(byEmail.length, 1);
  const byPhone = store.findByCustomerIdentity(undefined, '01711-998877');
  assert.equal(byPhone.length, 1);

  // Admin locates by Order ID and updates status for only that individual order
  const updated = store.updateOrderStatus('pdl-7711', 'Out For Delivery', 'Dec 08 Tuesday');
  assert.ok(updated);
  assert.equal(updated.status, 'Out For Delivery');
  assert.equal(updated.estimatedDelivery, 'Dec 08 Tuesday');

  // Existing seed order remains untouched
  const demoOrder = store.findByOrderId('PDL-1042');
  assert.equal(demoOrder?.status, 'In Transit');

  // Query filter by Order ID
  const filtered = store.listAllOrders('7711');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].orderId, 'PDL-7711');
});

test('top offer announcement marquee defaults, multi-text cycling, and independent footerLogoUrl merge & code generation', () => {
  assert.equal(DEFAULT_SITE_CONTENT.global.brandName, 'Gallery Sports');
  assert.equal(
    DEFAULT_SITE_CONTENT.global.copyrightText,
    '© Gallery Sports® All rights reserved.'
  );
  assert.ok(DEFAULT_SITE_CONTENT.global.announcementText.trim().length > 0);
  assert.ok(Array.isArray(DEFAULT_SITE_CONTENT.global.announcementTexts));
  assert.ok(DEFAULT_SITE_CONTENT.global.announcementTexts.length >= 1);
  assert.equal(DEFAULT_SITE_CONTENT.global.showAnnouncementBar, true);
  assert.equal(typeof DEFAULT_SITE_CONTENT.global.footerLogoUrl, 'string');
  assert.equal(DEFAULT_SITE_CONTENT.global.footerEmail, 'gallerysportsshop@gmail.com');
  assert.ok(MEMBERSHIP_PLANS.every((plan) => plan.price.startsWith('৳')));

  assert.deepEqual(buildAnnouncementRepeatItems('   '), []);
  assert.deepEqual(buildAnnouncementRepeatItems(['   ', '']), []);

  const items = buildAnnouncementRepeatItems('  12.12 off—Your favorite item now less.  ', 8);
  assert.equal(items.length, 8);
  assert.ok(items.every((item) => item === '12.12 off—Your favorite item now less.'));

  const multiItems = buildAnnouncementRepeatItems(
    ['12.12 off—Your favorite item now less.', 'Free shipping on orders over ৳80'],
    6
  );
  assert.equal(multiItems.length, 6);
  assert.equal(multiItems[0], '12.12 off—Your favorite item now less.');
  assert.equal(multiItems[1], 'Free shipping on orders over ৳80');
  assert.equal(multiItems[2], '12.12 off—Your favorite item now less.');

  const edited = mergeSiteContent({
    global: {
      announcementTexts: ['Winter Drop — 20% off rackets', 'Free grip on pro bags'],
      showAnnouncementBar: false,
      footerLogoUrl: 'https://example.com/dark-footer-logo.png',
      footerEmail: 'hello@gallerysports.club',
    },
  });
  assert.deepEqual(edited.global.announcementTexts, [
    'Winter Drop — 20% off rackets',
    'Free grip on pro bags',
  ]);
  assert.equal(edited.global.showAnnouncementBar, false);
  assert.equal(edited.global.footerLogoUrl, 'https://example.com/dark-footer-logo.png');
  assert.equal(edited.global.footerEmail, 'hello@gallerysports.club');
  assert.equal(edited.global.brandLogoUrl, DEFAULT_SITE_CONTENT.global.brandLogoUrl);

  const generated = generateSiteDataFileContent(edited);
  assert.ok(generated.includes('Winter Drop — 20% off rackets'));
  assert.ok(generated.includes('Free grip on pro bags'));
  assert.ok(generated.includes('https://example.com/dark-footer-logo.png'));
  assert.ok(generated.includes('hello@gallerysports.club'));
});

test('browser tab title and favicon resolvers default to Gallery Sports and preserve CMS overrides', () => {
  assert.ok(
    resolveBrowserTabTitle(DEFAULT_SITE_CONTENT.global).includes('Gallery Sports')
  );
  assert.equal(resolveBrowserFaviconUrl({ faviconUrl: '' }), '/favicon.ico');

  assert.equal(
    resolveBrowserTabTitle({ siteTitle: '  ', brandName: 'Gallery Sports Pro' }),
    'Gallery Sports Pro® — Sports Club & Pro Shop'
  );
  assert.equal(
    resolveBrowserTabTitle({ siteTitle: 'Custom Store Tab', brandName: 'Gallery Sports' }),
    'Custom Store Tab'
  );
  assert.equal(
    resolveBrowserFaviconUrl({ faviconUrl: ' https://example.com/tab-icon.png ' }),
    'https://example.com/tab-icon.png'
  );

  const merged = mergeSiteContent({
    global: {
      siteTitle: 'Gallery Sports — Official Shop',
      faviconUrl: 'https://example.com/gs-favicon.png',
    },
  });
  assert.equal(merged.global.siteTitle, 'Gallery Sports — Official Shop');
  assert.equal(merged.global.faviconUrl, 'https://example.com/gs-favicon.png');

  const generated = generateSiteDataFileContent(merged);
  assert.ok(generated.includes('Gallery Sports — Official Shop'));
  assert.ok(generated.includes('https://example.com/gs-favicon.png'));
});

import {
  MAX_SCROLL_SWING_DEG,
  computeEntranceDangleAngle,
  computeHoverTagAngle,
  computeRestingTagAngle,
  computeScrollTagSwing,
} from './shopMotion';

test('shopMotion hanging price tag helpers compute resting, scroll-velocity clamped swing, hover kick, and entrance dangle', () => {
  assert.equal(computeRestingTagAngle(0), -3);
  assert.equal(computeRestingTagAngle(1), 2.5);
  assert.equal(computeRestingTagAngle(2), -2.5);
  assert.equal(computeRestingTagAngle(3), -3);

  assert.equal(computeScrollTagSwing(0, 0), 0);
  assert.equal(computeScrollTagSwing(Number.NaN, 0), 0);
  assert.equal(computeScrollTagSwing(500, 0, true), 0);

  // Positive scroll velocity produces opposite alternating inertia across adjacent cards and clamps safely
  const downSwing0 = computeScrollTagSwing(950, 0);
  const downSwing1 = computeScrollTagSwing(950, 1);
  assert.ok(downSwing0 > 0 && downSwing0 <= MAX_SCROLL_SWING_DEG);
  assert.ok(downSwing1 < 0 && downSwing1 >= -MAX_SCROLL_SWING_DEG);
  assert.equal(computeScrollTagSwing(99999, 0), MAX_SCROLL_SWING_DEG);
  assert.equal(computeScrollTagSwing(-99999, 0), -MAX_SCROLL_SWING_DEG);

  // Hover kick adds directional impulse when hovered and respects reducedMotion
  assert.equal(computeHoverTagAngle(-3, false), -3);
  assert.equal(computeHoverTagAngle(-3, true), -13);
  assert.equal(computeHoverTagAngle(2.5, true), 12.5);
  assert.equal(computeHoverTagAngle(2.5, true, true), 2.5);

  // Entrance dangle swings wide before settling and skips offset under reducedMotion
  assert.equal(computeEntranceDangleAngle(-3, 0), -16);
  assert.equal(computeEntranceDangleAngle(2.5, 1), 15.5);
  assert.equal(computeEntranceDangleAngle(2.5, 1, true), 2.5);
});

test('real customer store enforces scrypt signup/login, duplicate checks, profile saves, rate limits, and GitHub DB sync', async () => {
  const githubCalls: Array<{ url: string; method: string; body?: string }> = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    githubCalls.push({
      url,
      method,
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    if (method === 'GET') {
      return new Response(JSON.stringify({ sha: 'cust-sha-001' }), { status: 200 });
    }
    return new Response(
      JSON.stringify({
        commit: {
          sha: 'cust-commit-abc123',
          html_url: 'https://github.com/shoikotzaman-gss/gallery-sports/commit/cust-commit-abc123',
        },
        content: {
          html_url: 'https://github.com/shoikotzaman-gss/gallery-sports/blob/main/src/data/customersDb.ts',
        },
      }),
      { status: 200 }
    );
  };

  const store = createCustomerStore(
    {
      GITHUB_TOKEN: 'ghp_server_test',
      GITHUB_REPO: 'shoikotzaman-gss/gallery-sports',
      GITHUB_BRANCH: 'main',
    },
    { initialCustomers: [], fetchImpl: mockFetch }
  );

  // Signup creates salted scrypt hash (never plaintext) and syncs to GitHub
  const signup = await store.signupCustomer({
    fullName: 'Tariq Hasan',
    emailOrPhone: 'tariq@gallerysports.test',
    password: 'StrongUserPass1',
    clientIp: '10.0.1.1',
  });
  assert.equal(signup.ok, true);
  assert.equal(signup.status, 201);
  assert.equal(signup.githubSynced, true);
  assert.ok(signup.token);
  assert.equal(signup.customer?.email, 'tariq@gallerysports.test');
  assert.equal('passwordHash' in (signup.customer ?? {}), false);

  const storedAccounts = store.listStoredAccounts();
  assert.equal(storedAccounts.length, 1);
  assert.ok(storedAccounts[0].passwordHash.salt);
  assert.ok(storedAccounts[0].passwordHash.hash);
  assert.notEqual(storedAccounts[0].passwordHash.hash, 'StrongUserPass1');

  // Sanitize strips passwordHash cleanly
  const sanitized = sanitizeCustomerProfile(storedAccounts[0]);
  assert.equal('passwordHash' in sanitized, false);

  // Duplicate signup blocked with 409
  const dupSignup = await store.signupCustomer({
    fullName: 'Tariq Duplicate',
    emailOrPhone: 'TARIQ@gallerysports.test',
    password: 'StrongUserPass1',
    clientIp: '10.0.1.1',
  });
  assert.equal(dupSignup.ok, false);
  assert.equal(dupSignup.status, 409);

  // Wrong password rejected with 401
  const badLogin = store.loginCustomer({
    emailOrPhone: 'tariq@gallerysports.test',
    password: 'WrongPassword',
    clientIp: '10.0.1.2',
  });
  assert.equal(badLogin.ok, false);
  assert.equal(badLogin.status, 401);

  // Valid login succeeds and token verifies
  const goodLogin = store.loginCustomer({
    emailOrPhone: 'tariq@gallerysports.test',
    password: 'StrongUserPass1',
    clientIp: '10.0.1.2',
  });
  assert.equal(goodLogin.ok, true);
  assert.equal(goodLogin.status, 200);
  const verified = store.verifyCustomerToken(`Bearer ${goodLogin.token}`);
  assert.equal(verified.valid, true);

  // Update customer profile updates stored record
  const updated = await store.updateCustomerProfile(signup.customer!.id, {
    phone: '01711223344',
    address: 'Road 11, Banani',
    city: 'Dhaka',
  });
  assert.equal(updated.ok, true);
  assert.equal(updated.customer?.phone, '01711223344');
  assert.equal(updated.customer?.city, 'Dhaka');

  // Logout revokes token
  store.logoutCustomer(`Bearer ${goodLogin.token}`);
  assert.equal(store.verifyCustomerToken(`Bearer ${goodLogin.token}`).valid, false);

  // Generated TypeScript DB module contains no plaintext password and compiles cleanly
  const dbSource = generateCustomersDbFileContent(store.listStoredAccounts());
  assert.ok(dbSource.includes('export const CUSTOMERS_DB: StoredCustomerAccount[] ='));
  assert.equal(dbSource.includes('StrongUserPass1'), false);

  const manualPublish = await publishCustomersDbToGitHub(
    {
      token: 'ghp_admin_token',
      repo: 'shoikotzaman-gss/gallery-sports',
      branch: 'main',
      filePath: 'src/data/siteData.ts',
      customersFilePath: 'src/data/customersDb.ts',
      commitMessage: 'Sync customers',
    },
    store.listStoredAccounts(),
    mockFetch
  );
  assert.equal(manualPublish.action, 'updated');
  assert.equal(manualPublish.commitSha, 'cust-commit-abc123');
  assert.ok(githubCalls.some((c) => c.url.includes('src/data/customersDb.ts')));

  // Unconfigured server env skips GitHub sync gracefully
  const unconfigured = await syncCustomersToGitHubIfConfigured(store.listStoredAccounts(), {});
  assert.equal(unconfigured.synced, false);
});

test('resolveProductPrice and addCartItem compute option-dependent pricing cleanly', () => {
  const grip = SHOP_PRODUCTS.find((p) => p.id === 'padelon-carbon-grip-pack')!;
  assert.equal(resolveProductPrice(grip, '3-Pack'), 18);
  assert.equal(resolveProductPrice(grip, '6-Pack'), 32);
  assert.equal(resolveProductPrice(grip, 'Unknown-Size'), 18);

  let cart = addCartItem([], grip, '3-Pack', 1);
  cart = addCartItem(cart, grip, '6-Pack', 1);
  assert.equal(cart.length, 2);
  assert.equal(cart[0].price, 18);
  assert.equal(cart[1].price, 32);

  const totals = calculateCartTotals(cart);
  assert.equal(totals.subtotal, 50);
  assert.equal(totals.itemCount, 2);
});

test('CMS category CRUD adds unique slugs, renumbers, reassigns orphaned products on delete, and protects last category', () => {
  const initialCategories = DEFAULT_SITE_CONTENT.shopPage.categories;
  const initialProducts = DEFAULT_SITE_CONTENT.shopPage.products;

  const newId = createCategoryId('Padel Shoes', initialCategories);
  assert.equal(newId, 'padel-shoes');
  const dupId = createCategoryId('Clothing', [
    { id: 'clothing', number: '01', label: 'Clothing', description: 'Apparel' },
  ]);
  assert.equal(dupId, 'clothing-2');

  const added = upsertCategoryInContent(initialCategories, {
    id: newId,
    number: '99',
    label: 'Padel Shoes',
    description: 'Grip-engineered court shoes.',
  });
  assert.equal(added.length, initialCategories.length + 1);
  assert.equal(
    added[added.length - 1].number,
    String(initialCategories.length + 1).padStart(2, '0')
  );

  const withMovedProduct = upsertProductInContent(initialProducts, {
    ...initialProducts[0],
    id: 'shoe-test-item',
    category: newId,
  });

  const deleted = deleteCategoryFromContent(added, withMovedProduct, newId);
  assert.equal(deleted.categories.length, initialCategories.length);
  const reassignedProduct = deleted.products.find((p) => p.id === 'shoe-test-item');
  assert.equal(reassignedProduct?.category, deleted.categories[0].id);

  // Deleting down to a single category stops at 1
  const singleCatOnly = [initialCategories[0]];
  const blockedDelete = deleteCategoryFromContent(
    singleCatOnly,
    initialProducts,
    initialCategories[0].id
  );
  assert.equal(blockedDelete.categories.length, 1);
});

test('WhatsApp Team Kits URL, product stock status helpers, and featured product filter work cleanly', () => {
  const waUrl = buildWhatsAppTeamKitsUrl('+880 1753-557125', 'Need custom team kits');
  assert.ok(waUrl.startsWith('https://wa.me/8801753557125?text='));
  assert.ok(waUrl.includes('Need%20custom%20team%20kits'));

  assert.equal(resolveProductStock({}), null);
  assert.equal(isProductInStock({}), true);
  assert.equal(resolveProductStock({ stock: 12 }), 12);
  assert.equal(isProductInStock({ stock: 12 }), true);
  assert.equal(resolveProductStock({ stock: 0 }), 0);
  assert.equal(isProductInStock({ stock: 0 }), false);
  assert.equal(resolveProductStock({ stock: -3 }), 0);
  assert.equal(isProductInStock({ stock: -3 }), false);

  const sampleProducts = [
    { ...SHOP_PRODUCTS[0], featured: true, stock: 5 },
    { ...SHOP_PRODUCTS[1], featured: false, stock: 0 },
    { ...SHOP_PRODUCTS[2], featured: true, stock: 0 },
  ];
  const featured = getFeaturedProducts(sampleProducts);
  assert.equal(featured.length, 2);
  assert.equal(featured[0].id, SHOP_PRODUCTS[0].id);
  assert.equal(featured[1].id, SHOP_PRODUCTS[2].id);

  const merged = mergeSiteContent({
    featuredProductsHeader: { badge: 'Top Picks', title: 'Featured Drops' },
    shopPage: {
      ...DEFAULT_SITE_CONTENT.shopPage,
      products: sampleProducts,
    },
  });
  assert.equal(merged.featuredProductsHeader?.badge, 'Top Picks');
  assert.equal(merged.featuredProductsHeader?.title, 'Featured Drops');
  assert.equal(getFeaturedProducts(merged.shopPage.products).length, 2);
  assert.equal(isProductInStock(merged.shopPage.products[1]), false);
});

import { computeSalesAnalytics, formatOrderDateShort, formatTaka } from './analyticsData';
import {
  DEFAULT_HUBS,
  sanitizeMediaUrl,
  summarizeProductsByHub,
} from './shopData';
import {
  createHubId,
  deleteHubFromContent,
  upsertHubInContent,
} from './cmsData';
import {
  buildCustomerWhatsAppDirectUrl,
  buildOrderReceivedWhatsAppMessage,
  normalizeWhatsAppPhoneDigits,
} from './orderStatusCore';
import { createWhatsAppNotifier } from '../server/whatsappNotifier';

test('sales analytics calculates revenue and popular products in Taka cleanly', () => {
  const sampleOrders = [
    ...DEMO_SEED_ORDERS,
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'PDL-2090',
      placedAt: 'Dec 08, 2026',
      total: 450,
      subtotal: 450,
      items: [
        {
          key: 'padelon-navy-match-jersey__M',
          productId: 'padelon-navy-match-jersey',
          name: 'Padelon® Match Pro Jersey',
          category: 'jersey',
          variant: 'M',
          price: 450,
          image: '/jersey.jpg',
          quantity: 1,
        },
      ],
    },
  ];

  const catalog = SHOP_PRODUCTS.map((p, idx) =>
    idx === 0 ? { ...p, hubId: 'dhaka-central', stock: 14 } : p
  );
  const summary = computeSalesAnalytics(sampleOrders, catalog, DEFAULT_HUBS);

  assert.equal(formatTaka(544), '৳544');
  assert.equal(summary.totalRevenueTaka, 544);
  assert.equal(summary.totalOrders, 2);
  assert.equal(summary.totalUnitsSold, 4);
  assert.equal(summary.averageOrderValueTaka, 272);
  assert.equal(summary.revenueByDate.length, 2);
  assert.equal(summary.popularProducts[0].productId, 'padelon-navy-match-jersey');
  assert.equal(summary.popularProducts[0].revenue, 508);
  assert.equal(summary.popularProducts[0].hubName, 'Dhaka Central Hub');
});

test('sanitizeMediaUrl and mergeSiteContent handle hero video banners and shop hubs safely', () => {
  assert.equal(sanitizeMediaUrl('javascript:alert(1)', true), '');
  assert.equal(sanitizeMediaUrl('vbscript:msgbox(1)', true), '');
  assert.equal(sanitizeMediaUrl('https://cdn.example.com/promo.mp4', true), 'https://cdn.example.com/promo.mp4');
  assert.equal(sanitizeMediaUrl('data:video/mp4;base64,AAAA', true), 'data:video/mp4;base64,AAAA');
  assert.equal(sanitizeMediaUrl('data:video/mp4;base64,AAAA', false), '');

  const mergedVideo = mergeSiteContent({
    hero: {
      backgroundMediaType: 'video',
      backgroundVideoUrl: 'https://cdn.example.com/hero.mp4',
    },
  });
  assert.equal(mergedVideo.hero.backgroundMediaType, 'video');
  assert.equal(mergedVideo.hero.backgroundVideoUrl, 'https://cdn.example.com/hero.mp4');
  assert.ok(Array.isArray(mergedVideo.shopPage.hubs) && mergedVideo.shopPage.hubs.length > 0);
});

test('hub monitor summarizes stock units per hub and reassigns orphaned products when a hub is removed', () => {
  const mirpurId = createHubId('Mirpur Hub', DEFAULT_HUBS);
  assert.equal(mirpurId, 'mirpur-hub');

  const nextHubs = upsertHubInContent(DEFAULT_HUBS, {
    id: mirpurId,
    name: 'Mirpur Hub',
    city: 'Dhaka',
  });
  const products = SHOP_PRODUCTS.map((p, idx) =>
    idx === 0
      ? { ...p, hubId: mirpurId, stock: 7 }
      : idx === 1
      ? { ...p, hubId: 'dhaka-central', stock: 0 }
      : p
  );

  const summaries = summarizeProductsByHub(products, nextHubs);
  const mirpurSummary = summaries.find((s) => s.hubId === mirpurId);
  assert.equal(mirpurSummary?.productCount, 1);
  assert.equal(mirpurSummary?.totalUnits, 7);

  const centralSummary = summaries.find((s) => s.hubId === 'dhaka-central');
  assert.equal(centralSummary?.outOfStockCount, 1);

  const deleted = deleteHubFromContent(nextHubs, products, mirpurId);
  assert.equal(deleted.hubs.some((h) => h.id === mirpurId), false);
  assert.equal(deleted.products[0].hubId, undefined);
});

test('WhatsApp Order Received automation normalizes local phone numbers, builds messages, and supports Cloud API + link fallback', async () => {
  assert.equal(normalizeWhatsAppPhoneDigits('01753557125'), '8801753557125');
  assert.equal(normalizeWhatsAppPhoneDigits('+880 1711-550210'), '8801711550210');

  const order = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-3055',
    phone: '01753557125',
    total: 1250,
  };
  const msg = buildOrderReceivedWhatsAppMessage(order, 'Gallery Sports');
  assert.ok(msg.includes('Order Received — Gallery Sports'));
  assert.ok(msg.includes('#GS-3055'));
  assert.ok(msg.includes('৳1,250'));

  const directUrl = buildCustomerWhatsAppDirectUrl(order.phone, msg);
  assert.ok(directUrl.startsWith('https://wa.me/8801753557125?text='));

  // Without server Cloud API credentials, returns manual whatsapp-link fallback
  const fallbackNotifier = createWhatsAppNotifier({});
  assert.equal(fallbackNotifier.isCloudApiConfigured(), false);
  const manualRes = await fallbackNotifier.sendOrderReceivedNotification(order, 'Gallery Sports');
  assert.equal(manualRes.status, 'manual');
  assert.equal(manualRes.mode, 'whatsapp-link');
  assert.equal(manualRes.recipientDigits, '8801753557125');

  // With Cloud API credentials, posts to Graph API
  let capturedBody = '';
  const mockGraphFetch: typeof fetch = async (_url, init) => {
    capturedBody = String(init?.body ?? '');
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.test.123' }] }), {
      status: 200,
    });
  };
  const cloudNotifier = createWhatsAppNotifier(
    {
      WHATSAPP_CLOUD_ACCESS_TOKEN: 'meta_token_123',
      WHATSAPP_PHONE_NUMBER_ID: '100200300400',
    },
    mockGraphFetch
  );
  assert.equal(cloudNotifier.isCloudApiConfigured(), true);
  const sentRes = await cloudNotifier.sendOrderReceivedNotification(order, 'Gallery Sports');
  assert.equal(sentRes.status, 'sent');
  assert.equal(sentRes.mode, 'cloud-api');
  assert.equal(sentRes.messageId, 'wamid.test.123');
  assert.ok(capturedBody.includes('8801753557125'));
});

test('encodeUtf8ToBase64 handles multi-MB UTF-8 + Taka payloads without stack overflow, and malformed settings/errors coerce safely', () => {
  const bigUnicode = 'Gallery Sports ৳450 — '.repeat(120_000); // ~2.8 MB UTF-8
  const b64 = encodeUtf8ToBase64(bigUnicode);
  assert.equal(Buffer.from(b64, 'base64').toString('utf8'), bigUnicode);

  const sanitizedNull = sanitizeGitHubSettings({
    token: null as unknown as string,
    repo: 123 as unknown as string,
    branch: null as unknown as string,
    filePath: undefined,
    commitMessage: {} as unknown as string,
  });
  assert.equal(sanitizedNull.token, '');
  assert.equal(sanitizedNull.repo, '');
  assert.equal(sanitizedNull.branch, 'main');
  assert.equal(sanitizedNull.filePath, 'src/data/siteData.ts');

  assert.equal(
    extractSafeErrorMessage({ message: 'Payload error' }, 'fallback'),
    'Payload error'
  );
  assert.equal(
    extractSafeErrorMessage({ error: 'Nested error' }, 'fallback'),
    'Nested error'
  );
  assert.equal(extractSafeErrorMessage({ unexpected: 42 }, 'fallback'), 'fallback');
});

test('CMS auth tokens issued for iftekharalamifti2213@gmail.com verify across cold-start instances sharing CMS_ADMIN_PASSWORD', () => {
  const env = { CMS_ADMIN_PASSWORD: 'shared-admin-secret-2026' };
  const instanceA = createCmsAuthService(env);
  const instanceB = createCmsAuthService(env);

  const loginRes = instanceA.login({
    email: 'iftekharalamifti2213@gmail.com',
    password: 'shared-admin-secret-2026',
  });
  assert.equal(loginRes.ok, true);
  assert.ok(loginRes.token);

  const verifiedOnB = instanceB.verifyBearerToken(`Bearer ${loginRes.token}`);
  assert.equal(verifiedOnB.valid, true);
  if (verifiedOnB.valid) {
    assert.equal(verifiedOnB.payload.sub, 'iftekharalamifti2213@gmail.com');
  }
});

test('policy article parser, URL sanitizer, and CMS policy merge behave safely', () => {
  const blocks = parsePolicyArticleBlocks(
    '## Main Section\n\n### Subheading\nFirst line\ncontinued.\n\n- Bullet one\n- Bullet two'
  );
  assert.deepEqual(blocks, [
    { type: 'h2', text: 'Main Section' },
    { type: 'h3', text: 'Subheading' },
    { type: 'p', text: 'First line continued.' },
    { type: 'ul', items: ['Bullet one', 'Bullet two'] },
  ]);

  assert.equal(sanitizeDocumentUrl('javascript:alert(1)'), '');
  assert.equal(
    sanitizeDocumentUrl('/assets/docs/gallery-sports-privacy-policy.pdf'),
    '/assets/docs/gallery-sports-privacy-policy.pdf'
  );
  assert.equal(
    sanitizeDocumentUrl('https://cdn.example.com/policy.pdf'),
    'https://cdn.example.com/policy.pdf'
  );
  assert.equal(
    sanitizeDocumentUrl('data:application/pdf;base64,JVBERi0x'),
    'data:application/pdf;base64,JVBERi0x'
  );

  const editedPolicy = {
    ...DEFAULT_POLICIES[2],
    articleContent: '## Custom Exchange Terms\n\n- Valid within 10 days.',
    attachments: [
      ...DEFAULT_POLICIES[2].attachments,
      {
        id: 'att-custom-1',
        title: 'Size Guide PDF',
        fileName: 'size-guide.pdf',
        fileType: 'PDF',
        url: '/assets/docs/size-guide.pdf',
      },
    ],
  };

  const upserted = upsertPolicyInContent(DEFAULT_POLICIES, editedPolicy);
  const normalized = normalizePoliciesList(upserted);
  const returnPolicy = normalized.find((p) => p.id === 'return-policy');
  assert.equal(returnPolicy?.attachments.length, 2);
  assert.ok(returnPolicy?.articleContent.includes('Custom Exchange Terms'));

  const merged = mergeSiteContent({ policies: upserted });
  assert.equal(merged.policies?.length, 3);
  assert.equal(
    merged.policies?.find((p) => p.id === 'return-policy')?.attachments[1].title,
    'Size Guide PDF'
  );
});

test('contactMailer enforces "Contact Us Form." subject, sets customer replyTo, and forwards via SMTP or Resend', async () => {
  assert.equal(CONTACT_FORM_FIXED_SUBJECT, 'Contact Us Form.');
  assert.equal(DEFAULT_CONTACT_RECIPIENT, 'gallerysportsshop@gmail.com');

  const payload = buildContactMailPayload({
    fullName: 'Rafi Ahmed\r\nBcc: attacker@evil.test',
    email: 'rafi@example.com\n',
    phone: '+8801711000111',
    message: 'Need <script>alert(1)</script> quote for jerseys',
    plan: 'Custom Team Kits',
  });
  assert.equal(payload.to, 'gallerysportsshop@gmail.com');
  assert.equal(payload.subject, 'Contact Us Form.');
  assert.equal(payload.replyTo.includes('\n'), false);
  assert.equal(payload.replyTo.includes('\r'), false);
  assert.ok(payload.replyTo.includes('rafi@example.com'));
  assert.ok(payload.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));

  // Mock SMTP transport ignores client-supplied subject
  const sentSmtpMails: Array<{ subject: string; to: string; replyTo: string }> = [];
  const smtpMailer = createContactMailer(
    {
      GMAIL_USER: 'gallerysportsshop@gmail.com',
      GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop',
    },
    {
      createSmtpTransport: () => ({
        async sendMail(mailOptions) {
          sentSmtpMails.push({
            subject: mailOptions.subject,
            to: mailOptions.to,
            replyTo: mailOptions.replyTo,
          });
          return { messageId: 'smtp-msg-1' };
        },
      }),
    }
  );
  const smtpRes = await smtpMailer.submitContactInquiry({
    fullName: 'Tanvir Hasan',
    email: 'tanvir@example.com',
    phone: '01753557125',
    subject: 'Malicious Custom Subject Override',
    message: 'Checking club jersey availability.',
  });
  assert.equal(smtpRes.ok, true);
  assert.equal(smtpRes.emailSent, true);
  assert.equal(smtpRes.provider, 'smtp');
  assert.equal(smtpRes.subject, 'Contact Us Form.');
  assert.equal(sentSmtpMails.length, 1);
  assert.equal(sentSmtpMails[0].subject, 'Contact Us Form.');
  assert.equal(sentSmtpMails[0].to, 'gallerysportsshop@gmail.com');
  assert.ok(sentSmtpMails[0].replyTo.includes('tanvir@example.com'));

  // Mock Resend API when SMTP is absent
  let resendBody = '';
  const resendMailer = createContactMailer(
    { RESEND_API_KEY: 're_test_123' },
    {
      fetchImpl: async (_url, init) => {
        resendBody = String(init?.body ?? '');
        return new Response(JSON.stringify({ id: 'resend-1' }), { status: 200 });
      },
    }
  );
  const resendRes = await resendMailer.submitContactInquiry({
    fullName: 'Nadia Islam',
    email: 'nadia@example.com',
    phone: '01811223344',
    subject: 'Customer Custom Subject',
    message: 'Can I exchange shoe size EU 42 for EU 43?',
  });
  assert.equal(resendRes.ok, true);
  assert.equal(resendRes.emailSent, true);
  assert.equal(resendRes.provider, 'resend');
  assert.equal(resendRes.subject, 'Contact Us Form.');
  const parsedResend = JSON.parse(resendBody) as {
    to: string[];
    reply_to: string;
    subject: string;
  };
  assert.deepEqual(parsedResend.to, ['gallerysportsshop@gmail.com']);
  assert.equal(parsedResend.reply_to, 'nadia@example.com');
  assert.equal(parsedResend.subject, 'Contact Us Form.');

  // Unconfigured server queue fallback returns ok + emailSent:false + mailto link
  const unconfiguredMailer = createContactMailer({});
  const queueRes = await unconfiguredMailer.submitContactInquiry({
    fullName: 'Karim Uddin',
    email: 'karim@example.com',
    phone: '01911223344',
    message: 'Do you deliver to Sylhet?',
  });
  assert.equal(queueRes.ok, true);
  assert.equal(queueRes.emailSent, false);
  assert.equal(queueRes.provider, 'local-queue');
  assert.equal(queueRes.subject, 'Contact Us Form.');
  assert.ok(queueRes.mailtoFallbackUrl.includes('Contact%20Us%20Form.'));
});

test('skip or empty WhatsApp and Resend env vars are skipped gracefully and Gmail SMTP sends email cleanly', async () => {
  const order = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-4011',
    phone: '01753557125',
    total: 900,
  };

  let whatsappFetchCalls = 0;
  const throwingFetch: typeof fetch = async () => {
    whatsappFetchCalls += 1;
    throw new Error('Should not have called fetch when skipped');
  };

  const skipCombos = [
    {
      WHATSAPP_CLOUD_ACCESS_TOKEN: 'skip',
      WHATSAPP_PHONE_NUMBER_ID: '100200300400',
      WHATSAPP_API_VERSION: 'v21.0',
    },
    {
      WHATSAPP_CLOUD_ACCESS_TOKEN: 'meta_token_123',
      WHATSAPP_PHONE_NUMBER_ID: 'SKIP',
      WHATSAPP_API_VERSION: 'v21.0',
    },
    {
      WHATSAPP_CLOUD_ACCESS_TOKEN: 'meta_token_123',
      WHATSAPP_PHONE_NUMBER_ID: '100200300400',
      WHATSAPP_API_VERSION: 'skip',
    },
    {
      WHATSAPP_CLOUD_ACCESS_TOKEN: '',
      WHATSAPP_PHONE_NUMBER_ID: '100200300400',
      WHATSAPP_API_VERSION: '',
    },
    {
      WHATSAPP_CLOUD_ACCESS_TOKEN: 'meta_token_123',
      WHATSAPP_PHONE_NUMBER_ID: '100200300400',
      WHATSAPP_API_VERSION: '',
    },
  ];

  for (const envCombo of skipCombos) {
    const notifier = createWhatsAppNotifier(envCombo, throwingFetch);
    assert.equal(notifier.isCloudApiConfigured(), false);
    const res = await notifier.sendOrderReceivedNotification(order, 'Gallery Sports');
    assert.equal(res.status, 'manual');
    assert.equal(res.mode, 'whatsapp-link');
  }
  assert.equal(whatsappFetchCalls, 0);

  // When RESEND_API_KEY="skip" and Gmail SMTP is absent, fall back without throwing or calling fetch
  let mailFetchCalls = 0;
  const skippedResendOnly = createContactMailer(
    { RESEND_API_KEY: 'skip' },
    {
      fetchImpl: async () => {
        mailFetchCalls += 1;
        throw new Error('Should not call Resend when RESEND_API_KEY is skip');
      },
    }
  );
  assert.equal(skippedResendOnly.isMailTransportConfigured(), false);
  const skippedOnlyRes = await skippedResendOnly.submitContactInquiry({
    fullName: 'Tariq Hassan',
    email: 'tariq@example.com',
    phone: '01711223344',
    message: 'Checking product availability.',
  });
  assert.equal(skippedOnlyRes.ok, true);
  assert.equal(skippedOnlyRes.provider, 'local-queue');
  assert.equal(mailFetchCalls, 0);

  // When RESEND_API_KEY="skip" and GMAIL_USER + GMAIL_APP_PASSWORD are set, send via Gmail SMTP
  let usedHost = '';
  let usedUser = '';
  const gmailOnlyMailer = createContactMailer(
    {
      RESEND_API_KEY: 'skip',
      GMAIL_USER: 'gallerysportsshop@gmail.com',
      GMAIL_APP_PASSWORD: 'app pass 1234 5678',
    },
    {
      fetchImpl: async () => {
        mailFetchCalls += 1;
        throw new Error('Should not call Resend');
      },
      createSmtpTransport: (cfg) => {
        usedHost = cfg.host;
        usedUser = cfg.auth.user;
        return {
          async sendMail() {
            return { messageId: 'gmail-msg-1' };
          },
        };
      },
    }
  );
  assert.equal(gmailOnlyMailer.isMailTransportConfigured(), true);
  const gmailRes = await gmailOnlyMailer.submitContactInquiry({
    fullName: 'Tariq Hassan',
    email: 'tariq@example.com',
    phone: '01711223344',
    message: 'Checking product availability via Gmail SMTP.',
  });
  assert.equal(gmailRes.ok, true);
  assert.equal(gmailRes.emailSent, true);
  assert.equal(gmailRes.provider, 'smtp');
  assert.equal(usedHost, 'smtp.gmail.com');
  assert.equal(usedUser, 'gallerysportsshop@gmail.com');
  assert.equal(mailFetchCalls, 0);
});

import crypto from 'node:crypto';
import {
  formatBangladeshPhoneForPathao,
  formatOrderStageLabel,
  formatPathaoStatusLabel,
  isPathaoExceptionStatus,
  mapPathaoStatusToOrderStatus,
  normalizePathaoCourierStatus,
} from './orderStatusCore';
import {
  generateOrdersDbModuleSource,
  syncOrdersToGitHubIfConfigured,
} from '../server/orderStore';
import {
  createPathaoCourierClient,
  validatePathaoBaseUrl,
} from '../server/pathaoCourier';

test('Pathao phone formatting, status normalization, stage labels, and base URL SSRF validation work cleanly', () => {
  assert.equal(formatBangladeshPhoneForPathao('+880 1753-557125'), '01753557125');
  assert.equal(formatBangladeshPhoneForPathao('01711-223344'), '01711223344');
  assert.equal(formatBangladeshPhoneForPathao('1711223344'), '01711223344');

  assert.equal(formatOrderStageLabel('In Transit'), 'Dispatched / In Transit');
  assert.equal(formatOrderStageLabel('Delivered'), 'Delivered');

  assert.equal(normalizePathaoCourierStatus('order.pickup-requested'), 'Pickup_Requested');
  assert.equal(normalizePathaoCourierStatus('order.picked'), 'Picked');
  assert.equal(normalizePathaoCourierStatus('In_Transit'), 'In_Transit');
  assert.equal(normalizePathaoCourierStatus('order.delivered'), 'Delivered');
  assert.equal(normalizePathaoCourierStatus('order.delivery-failed'), 'Delivery_Failed');
  assert.equal(normalizePathaoCourierStatus('order.returned'), 'Return');
  assert.equal(normalizePathaoCourierStatus('order.partial-delivery'), 'Partial_Delivery');

  assert.equal(formatPathaoStatusLabel('Pickup_Requested'), 'Pickup Requested');
  assert.equal(formatPathaoStatusLabel('Delivery_Failed'), 'Delivery Failed');
  assert.equal(isPathaoExceptionStatus('Delivery_Failed'), true);
  assert.equal(isPathaoExceptionStatus('Return'), true);
  assert.equal(isPathaoExceptionStatus('Partial_Delivery'), true);
  assert.equal(isPathaoExceptionStatus('Delivered'), false);

  assert.equal(mapPathaoStatusToOrderStatus('Pickup_Requested', 'Order Processing'), 'In Transit');
  assert.equal(mapPathaoStatusToOrderStatus('Picked', 'In Transit'), 'In Transit');
  assert.equal(mapPathaoStatusToOrderStatus('Assigned_for_Delivery', 'In Transit'), 'Out For Delivery');
  assert.equal(mapPathaoStatusToOrderStatus('Delivered', 'Out For Delivery'), 'Delivered');

  assert.equal(validatePathaoBaseUrl('').baseUrl, 'https://api-hermes.pathao.com');
  assert.equal(validatePathaoBaseUrl('skip').baseUrl, 'https://api-hermes.pathao.com');
  assert.equal(validatePathaoBaseUrl('http://api-hermes.pathao.com').valid, false);
  assert.equal(validatePathaoBaseUrl('https://127.0.0.1').valid, false);
  assert.equal(validatePathaoBaseUrl('https://localhost:3000').valid, false);
  assert.equal(validatePathaoBaseUrl('https://192.168.1.5').valid, false);
  assert.equal(
    validatePathaoBaseUrl('https://courier-api-sandbox.pathao.com/').baseUrl,
    'https://courier-api-sandbox.pathao.com'
  );
});

test('Pathao client issues cached OAuth token, creates parcel with COD/store_id, verifies webhooks, and syncs GitHub orders DB', async () => {
  // Unconfigured or "skip" env returns safe unconfigured result without calling fetch
  let unconfiguredCalls = 0;
  const skippedClient = createPathaoCourierClient(
    {
      PATHAO_CLIENT_ID: 'skip',
      PATHAO_CLIENT_SECRET: 'secret',
      PATHAO_USERNAME: 'merchant@gallerysports.club',
      PATHAO_PASSWORD: 'pass',
      PATHAO_STORE_ID: '12345',
      PATHAO_WEBHOOK_SECRET: 'skip',
    },
    async () => {
      unconfiguredCalls += 1;
      throw new Error('Should not fetch when Pathao is skipped');
    }
  );
  assert.equal(skippedClient.isDispatchConfigured(), false);
  assert.equal(skippedClient.isWebhookConfigured(), false);
  const skippedDispatch = await skippedClient.createOrderShipment(DEMO_SEED_ORDERS[0]);
  assert.equal(skippedDispatch.ok, false);
  assert.equal(skippedDispatch.status, 503);
  assert.equal(unconfiguredCalls, 0);

  const pathaoApiCalls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];
  const mockPathaoFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    const parsedBody =
      typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    pathaoApiCalls.push({ url, method, body: parsedBody });

    if (url.endsWith('/aladdin/api/v1/issue-token')) {
      return new Response(
        JSON.stringify({
          token_type: 'Bearer',
          expires_in: 3600,
          access_token: 'pathao-access-token-1',
        }),
        { status: 200 }
      );
    }
    if (url.endsWith('/aladdin/api/v1/city-list')) {
      return new Response(
        JSON.stringify({ data: { data: [{ city_id: 1, city_name: 'Dhaka' }] } }),
        { status: 200 }
      );
    }
    if (url.endsWith('/aladdin/api/v1/cities/1/zone-list')) {
      return new Response(
        JSON.stringify({
          data: {
            data: [
              { zone_id: 21, zone_name: 'Banani' },
              { zone_id: 22, zone_name: 'Gulshan' },
            ],
          },
        }),
        { status: 200 }
      );
    }
    if (url.endsWith('/aladdin/api/v1/orders')) {
      return new Response(
        JSON.stringify({
          message: 'Order Created Successfully',
          type: 'success',
          code: 200,
          data: {
            consignment_id: 'DA260825TEST99',
            merchant_order_id: parsedBody?.merchant_order_id,
            order_status: 'Pickup_Requested',
            delivery_fee: 80,
          },
        }),
        { status: 200 }
      );
    }
    return new Response('{}', { status: 404 });
  };

  const client = createPathaoCourierClient(
    {
      PATHAO_BASE_URL: 'https://api-hermes.pathao.com',
      PATHAO_CLIENT_ID: 'pathao_client_1',
      PATHAO_CLIENT_SECRET: 'pathao_secret_1',
      PATHAO_USERNAME: 'gallerysportsshop@gmail.com',
      PATHAO_PASSWORD: 'merchant_password',
      PATHAO_STORE_ID: '14820',
      PATHAO_WEBHOOK_SECRET: 'wh_secret_gallery_sports_2026',
    },
    mockPathaoFetch
  );

  assert.equal(client.isDispatchConfigured(), true);
  assert.equal(client.isWebhookConfigured(), true);

  const githubCommits: Array<{ url: string; body?: Record<string, unknown> }> = [];
  const mockGitHubFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    if (method === 'GET') {
      return new Response(JSON.stringify({ sha: 'orders-sha-001' }), { status: 200 });
    }
    githubCommits.push({
      url,
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    });
    return new Response(JSON.stringify({ commit: { sha: 'orders-commit-002' } }), { status: 200 });
  };

  const store = createOrderStore({
    initialOrders: [],
    env: {
      GITHUB_TOKEN: 'ghp_orders_test',
      GITHUB_REPO: 'shoikotzaman-gss/gallery-sports',
      GITHUB_BRANCH: 'main',
      GITHUB_ORDERS_PATH: 'src/data/ordersDb.ts',
    },
    fetchImpl: mockGitHubFetch,
  });

  const order = store.createOrder({
    orderId: 'GS-9101',
    customerName: 'Nadia Karim',
    email: 'nadia@gallerysports.club',
    phone: '+880 1753-557125',
    address: 'House 12, Road 4, Banani',
    city: 'Dhaka',
    paymentMethod: 'cod',
    items: DEMO_SEED_ORDERS[0].items,
    subtotal: 1200,
    shipping: 80,
    total: 1280,
    placedAt: 'Dec 11, 2026',
  });
  assert.ok(order);
  store.updateOrderStatus('GS-9101', 'Order Processing');

  const dispatchRes = await client.createOrderShipment(store.findByOrderId('GS-9101')!);
  assert.equal(dispatchRes.ok, true);
  if (dispatchRes.ok) {
    assert.equal(dispatchRes.consignmentId, 'DA260825TEST99');
    assert.equal(dispatchRes.storeId, 14820);
    assert.equal(dispatchRes.recipientCity, 'Dhaka');
    assert.equal(dispatchRes.recipientZone, 'Banani');
  }

  const orderCall = pathaoApiCalls.find((c) => c.url.endsWith('/aladdin/api/v1/orders'));
  assert.equal(orderCall?.body?.store_id, 14820);
  assert.equal(orderCall?.body?.recipient_phone, '01753557125');
  assert.equal(orderCall?.body?.amount_to_collect, 1280);
  assert.equal(orderCall?.body?.recipient_city, 1);
  assert.equal(orderCall?.body?.recipient_zone, 21);

  // Second dispatch reuses cached token & city/zone without extra issue-token call
  await client.createOrderShipment(store.findByOrderId('GS-9101')!);
  const tokenCalls = pathaoApiCalls.filter((c) => c.url.endsWith('/aladdin/api/v1/issue-token'));
  assert.equal(tokenCalls.length, 1);

  if (dispatchRes.ok) {
    const attached = await store.attachPathaoDispatch('GS-9101', dispatchRes);
    assert.ok(attached);
    assert.equal(attached.order.status, 'In Transit');
    assert.equal(attached.order.pathao?.consignmentId, 'DA260825TEST99');
    assert.equal(attached.githubSynced, true);
    assert.ok(githubCommits.some((c) => c.url.includes('src/data/ordersDb.ts')));
  }

  // Delivery events reject missing or tampered signatures
  const badSig = client.verifyAndParseWebhook({
    signatureHeader: 'wrong-secret',
    rawBody: JSON.stringify({
      consignment_id: 'DA260825TEST99',
      merchant_order_id: 'GS-9101',
      order_status: 'Delivered',
    }),
    body: {
      consignment_id: 'DA260825TEST99',
      merchant_order_id: 'GS-9101',
      order_status: 'Delivered',
    },
  });
  assert.equal(badSig.ok, false);
  assert.equal(badSig.status, 401);

  // Pathao integration verification handshake returns 202 + secret header even without signature header
  const handshake = client.verifyAndParseWebhook({
    signatureHeader: undefined,
    rawBody: JSON.stringify({ event: 'webhook_integration' }),
    body: { event: 'webhook_integration' },
  });
  assert.equal(handshake.ok, true);
  if (handshake.ok) {
    assert.equal(handshake.isHandshake, true);
    assert.equal(handshake.secret, 'wh_secret_gallery_sports_2026');
  }

  // Handshake falls back to Pathao default integration secret if PATHAO_WEBHOOK_SECRET is unset
  const fallbackHandshake = skippedClient.verifyAndParseWebhook({
    signatureHeader: undefined,
    rawBody: JSON.stringify({ event: 'webhook_integration' }),
    body: { event: 'webhook_integration' },
  });
  assert.equal(fallbackHandshake.ok, true);
  if (fallbackHandshake.ok) {
    assert.equal(fallbackHandshake.isHandshake, true);
    assert.equal(fallbackHandshake.secret, 'f3992ecc-59da-4cbe-a049-a13da2018d51');
  }

  // Webhook status updates (including HMAC-SHA256 verification) update order & GitHub DB
  const deliveredPayload = JSON.stringify({
    consignment_id: 'DA260825TEST99',
    merchant_order_id: 'GS-9101',
    order_status: 'Delivered',
    event: 'order.delivered',
    updated_at: '2026-12-11T15:30:00Z',
    reason: 'Handed over to recipient',
  });
  const hmacSig = crypto
    .createHmac('sha256', 'wh_secret_gallery_sports_2026')
    .update(deliveredPayload)
    .digest('hex');

  const parsedDelivered = client.verifyAndParseWebhook({
    signatureHeader: hmacSig,
    rawBody: deliveredPayload,
    body: JSON.parse(deliveredPayload),
  });
  assert.equal(parsedDelivered.ok, true);
  if (parsedDelivered.ok && !parsedDelivered.isHandshake) {
    const webhookApplied = await store.applyPathaoWebhookUpdate(
      {
        consignmentId: parsedDelivered.consignmentId,
        merchantOrderId: parsedDelivered.merchantOrderId,
      },
      {
        courierStatus: parsedDelivered.courierStatus,
        event: parsedDelivered.event,
        timestamp: parsedDelivered.timestamp,
        note: parsedDelivered.note,
      }
    );
    assert.ok(webhookApplied);
    assert.equal(webhookApplied.order.status, 'Delivered');
    assert.equal(webhookApplied.order.pathao?.courierStatus, 'Delivered');
    assert.equal(webhookApplied.githubSynced, true);
  }

  const dbModule = generateOrdersDbModuleSource(store.listAllOrders());
  assert.ok(dbModule.includes('export const ORDERS_DB: CustomerOrderRecord[] ='));
  assert.ok(dbModule.includes('DA260825TEST99'));

  const skipGithub = await syncOrdersToGitHubIfConfigured(store.listAllOrders(), {
    GITHUB_TOKEN: 'skip',
    GITHUB_REPO: 'shoikotzaman-gss/gallery-sports',
  });
  assert.equal(skipGithub.synced, false);
});

import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { registerApiRoutes } from '../server/apiRouter';

test('Express routes verify Pathao webhook handshake (202 + secret header), reject bad signatures, and sync /api/orders/track live', async () => {
  const prevSecret = process.env.PATHAO_WEBHOOK_SECRET;
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-pathao-test-'));
  process.env.PATHAO_WEBHOOK_SECRET = 'test_pathao_wh_secret_999';

  const app = express();
  registerApiRoutes(app, { dataDir: tempDir });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // 1. Place a fresh order via POST /api/orders
    const createRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: 'GS-HTTP-501',
        customerName: 'Samira Rahman',
        email: 'samira@gallerysports.club',
        phone: '01753557125',
        address: 'House 20, Road 7, Dhanmondi',
        city: 'Dhaka',
        paymentMethod: 'cod',
        items: DEMO_SEED_ORDERS[0].items,
        subtotal: 950,
        shipping: 60,
        total: 1010,
      }),
    });
    assert.equal(createRes.status, 201);

    // 2. Handshake without X-PATHAO-Signature returns HTTP 202 + { status: "accepted" } + secret header
    const handshakeRes = await fetch(`${base}/api/webhooks/pathao`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ event: 'webhook_integration' }),
    });
    assert.equal(handshakeRes.status, 202);
    assert.equal(
      handshakeRes.headers.get('x-pathao-merchant-webhook-integration-secret'),
      'test_pathao_wh_secret_999'
    );
    const handshakeJson = (await handshakeRes.json()) as { status: string };
    assert.deepEqual(handshakeJson, { status: 'accepted' });

    // 3. Reject tampered webhook signature on delivery events (401)
    const badRes = await fetch(`${base}/api/webhooks/pathao`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-PATHAO-Signature': 'tampered-secret',
      },
      body: JSON.stringify({
        consignment_id: 'DA260825HTTP501',
        merchant_order_id: 'GS-HTTP-501',
        order_status: 'Delivered',
      }),
    });
    assert.equal(badRes.status, 401);

    // 4. Real Pathao webhook status update verifies X-PATHAO-Signature and returns secret header
    const updateRes = await fetch(`${base}/api/webhooks/pathao`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-PATHAO-Signature': 'test_pathao_wh_secret_999',
      },
      body: JSON.stringify({
        consignment_id: 'DA260825HTTP501',
        merchant_order_id: 'GS-HTTP-501',
        order_status: 'Picked',
        event: 'order.picked',
        updated_at: '2026-12-11T16:00:00Z',
        reason: 'Picked up from Gallery Sports warehouse',
      }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(
      updateRes.headers.get('x-pathao-merchant-webhook-integration-secret'),
      'test_pathao_wh_secret_999'
    );
    const updateJson = (await updateRes.json()) as {
      status: string;
      matched: boolean;
      orderStatus: string;
      courierStatus: string;
    };
    assert.equal(updateJson.status, 'accepted');
    assert.equal(updateJson.matched, true);
    assert.equal(updateJson.orderStatus, 'In Transit');
    assert.equal(updateJson.courierStatus, 'Picked');

    // 5. Public order tracking endpoint exposes live Pathao tracking without admin secrets
    const trackRes = await fetch(`${base}/api/orders/track?orderId=GS-HTTP-501`);
    assert.equal(trackRes.status, 200);
    const trackJson = (await trackRes.json()) as {
      order: {
        status: string;
        pathao?: { consignmentId: string; courierStatus: string; courierStatusLabel: string };
      };
    };
    assert.equal(trackJson.order.status, 'In Transit');
    assert.equal(trackJson.order.pathao?.consignmentId, 'DA260825HTTP501');
    assert.equal(trackJson.order.pathao?.courierStatus, 'Picked');
    assert.equal(trackJson.order.pathao?.courierStatusLabel, 'Picked Up');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
    if (prevSecret === undefined) {
      delete process.env.PATHAO_WEBHOOK_SECRET;
    } else {
      process.env.PATHAO_WEBHOOK_SECRET = prevSecret;
    }
  }
});

import {
  ADMIN_PROFILES,
  CMS_MODULES,
  DEFAULT_SIDEBAR_EXPANDED_GROUPS,
  appendRecentSearch,
  computeOverviewKpis,
  computeProductTableMetrics,
  filterGlobalSearchItems,
  filterOrdersByCommerceQueue,
  filterOrdersByTimeframe,
  filterProductsForTable,
  getModuleDefinition,
  resolveBreadcrumbTrail,
  resolveCardPlacement,
  resolveGreetingForAdmin,
  resolveInitialAdminProfile,
  resolveSidebarGroupForRoute,
  toggleSidebarGroupExpanded,
} from './cmsDashboardLogic';

test('cmsDashboardLogic organizes 5 consolidated modules, dynamic breadcrumbs, and admin greetings', () => {
  assert.equal(CMS_MODULES.length, 5);
  assert.deepEqual(
    CMS_MODULES.map((m) => m.id),
    ['overview', 'commerce', 'storefront', 'assets', 'system']
  );

  assert.equal(getModuleDefinition('commerce').defaultSubtab, 'orders');
  assert.ok(
    getModuleDefinition('commerce').subtabs.some((s) => s.id === 'customers')
  );
  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'orders'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'All Orders',
  });
  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'customers'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'Customer Info',
  });
  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'team-roles'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'Team & Roles',
  });
  assert.deepEqual(
    resolveBreadcrumbTrail('assets', 'partner-brands', { brandCount: 8, mediaCount: 46 }),
    {
      moduleLabel: 'Brand & Media Hub',
      subtabLabel: 'Partner Brands (8)',
    }
  );
  assert.deepEqual(
    resolveBreadcrumbTrail('assets', 'media-library', { brandCount: 8, mediaCount: 46 }),
    {
      moduleLabel: 'Brand & Media Hub',
      subtabLabel: 'Media Library (46)',
    }
  );

  assert.equal(resolveInitialAdminProfile('iftekharalamifti2213@gmail.com').id, 'iftekhar');
  assert.equal(resolveInitialAdminProfile('shoikotzaman@gmail.com').id, 'whahed');
  assert.equal(ADMIN_PROFILES.length, 2);

  const morningWhahed = resolveGreetingForAdmin(
    'Whaheduzzaman Shoikot',
    new Date('2026-12-12T09:15:00')
  );
  assert.equal(morningWhahed.greeting, 'Good morning, Whahed');

  const eveningIftekhar = resolveGreetingForAdmin(
    'iftekhar@gallerysports.club',
    new Date('2026-12-12T19:30:00')
  );
  assert.equal(eveningIftekhar.greeting, 'Good evening, Iftekhar');
});

test('cmsDashboardLogic filters orders by timeframe/queue, computes KPIs, maps card placement, and filters global search', () => {
  const refNow = new Date('2026-12-12T12:00:00');
  const orders = [
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'GS-TODAY',
      status: 'Order Placed' as const,
      total: 1200,
      placedAt: 'Dec 12, 2026',
      updatedAt: '2026-12-12T08:00:00',
      pathao: undefined,
    },
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'GS-WEEK',
      status: 'In Transit' as const,
      total: 2400,
      placedAt: 'Dec 08, 2026',
      updatedAt: '2026-12-08T10:00:00',
      pathao: {
        consignmentId: 'DA26082501',
        merchantOrderId: 'GS-WEEK',
        courierStatus: 'In_Transit',
        courierStatusLabel: 'In Transit',
        dispatchedAt: '2026-12-08T09:00:00',
        updatedAt: '2026-12-08T10:00:00',
        events: [],
      },
    },
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'GS-MONTH',
      status: 'Delivered' as const,
      total: 3000,
      placedAt: 'Nov 20, 2026',
      updatedAt: '2026-11-20T10:00:00',
    },
  ];

  assert.deepEqual(
    filterOrdersByTimeframe(orders, 'today', refNow).map((o) => o.orderId),
    ['GS-TODAY']
  );
  assert.deepEqual(
    filterOrdersByTimeframe(orders, '7d', refNow).map((o) => o.orderId),
    ['GS-TODAY', 'GS-WEEK']
  );
  assert.deepEqual(
    filterOrdersByTimeframe(orders, '30d', refNow).map((o) => o.orderId),
    ['GS-TODAY', 'GS-WEEK', 'GS-MONTH']
  );

  assert.deepEqual(
    filterOrdersByCommerceQueue(orders, 'pending').map((o) => o.orderId),
    ['GS-TODAY']
  );
  assert.deepEqual(
    filterOrdersByCommerceQueue(orders, 'dispatched').map((o) => o.orderId),
    ['GS-WEEK', 'GS-MONTH']
  );

  const kpis = computeOverviewKpis(orders, SHOP_PRODUCTS, DEFAULT_HUBS);
  assert.equal(kpis.totalOrders, 3);
  assert.equal(kpis.pendingPathaoCount, 1);
  assert.equal(kpis.inTransitCount, 1);
  assert.equal(kpis.deliveredCount, 1);
  assert.equal(kpis.totalRevenueTaka, 6600);
  assert.equal(kpis.activeProductsCount, SHOP_PRODUCTS.length);

  assert.deepEqual(resolveCardPlacement('company-logo', 'global'), {
    module: 'assets',
    subtab: 'site-logos',
  });
  assert.deepEqual(resolveCardPlacement('brand:nike', 'brands'), {
    module: 'assets',
    subtab: 'partner-brands',
  });
  assert.deepEqual(resolveCardPlacement('product:jersey-1', 'shop'), {
    module: 'commerce',
    subtab: 'catalog',
  });
  assert.deepEqual(resolveCardPlacement('announcement-marquee', 'global'), {
    module: 'storefront',
    subtab: 'header-offer',
  });
  assert.deepEqual(resolveCardPlacement('hero-main', 'landing'), {
    module: 'storefront',
    subtab: 'landing-copy',
  });
  assert.deepEqual(resolveCardPlacement('policy:privacy-policy', 'policies'), {
    module: 'storefront',
    subtab: 'about-policies',
  });

  const searchItems = [
    {
      id: 'p1',
      scope: 'products' as const,
      title: 'Match Pro Jersey',
      subtitle: 'JERSEY · ৳58',
      module: 'commerce' as const,
      subtab: 'catalog' as const,
      cardId: 'product:p1',
    },
    {
      id: 'o1',
      scope: 'orders' as const,
      title: 'All Customer Orders',
      subtitle: 'Pathao & WhatsApp order queue',
      module: 'commerce' as const,
      subtab: 'orders' as const,
    },
    {
      id: 'c1',
      scope: 'content' as const,
      title: 'Hero Headline & Background',
      subtitle: 'Landing Fold #1',
      module: 'storefront' as const,
      subtab: 'landing-copy' as const,
      cardId: 'hero-main',
    },
  ];
  assert.equal(filterGlobalSearchItems(searchItems, 'jersey', 'all').length, 1);
  assert.equal(filterGlobalSearchItems(searchItems, '', 'orders').length, 1);
  assert.equal(filterGlobalSearchItems(searchItems, 'jersey', 'content').length, 0);

  const history = appendRecentSearch(['inventory', 'Jersey'], 'jersey', 4);
  assert.deepEqual(history, ['jersey', 'inventory']);

  assert.equal(formatOrderDateShort('', false), 'Recent');
  assert.equal(formatOrderDateShort('Dec 08, 2026', false), 'Dec 08, 2026');
  const formattedIso = formatOrderDateShort('2026-12-12T10:30:00.000Z', false);
  assert.ok(!formattedIso.includes('T') && formattedIso.includes('Dec'));
  const formattedIsoWithTime = formatOrderDateShort('2026-12-12T10:30:00.000Z', true);
  assert.ok(!formattedIsoWithTime.includes('T') && formattedIsoWithTime.includes(':'));
});

test('sidebar +/- group toggle helpers and ShopifyProductsTable metrics/filtering work cleanly', () => {
  assert.equal(resolveSidebarGroupForRoute('commerce', 'orders'), 'orders');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'catalog'), 'products');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'hubs'), 'products');
  assert.equal(resolveSidebarGroupForRoute('storefront', 'landing-copy'), 'content');
  assert.equal(resolveSidebarGroupForRoute('assets', 'site-logos'), 'content');
  assert.equal(resolveSidebarGroupForRoute('overview', 'summary'), null);
  assert.equal(resolveSidebarGroupForRoute('commerce', 'customers'), 'people');
  assert.equal(resolveSidebarGroupForRoute('system', 'github-webhook'), null);

  let expanded = DEFAULT_SIDEBAR_EXPANDED_GROUPS;
  assert.equal(expanded.orders, false);
  expanded = toggleSidebarGroupExpanded(expanded, 'orders');
  assert.equal(expanded.orders, true);
  assert.equal(expanded.products, false);
  expanded = toggleSidebarGroupExpanded(expanded, 'orders');
  assert.equal(expanded.orders, false);

  const sampleProducts = [
    { ...SHOP_PRODUCTS[0], price: 100, stock: 5, featured: true },
    { ...SHOP_PRODUCTS[1], price: 200, stock: 0, featured: false },
    { ...SHOP_PRODUCTS[3], price: 50, stock: 4, featured: true },
  ];
  const metrics = computeProductTableMetrics(sampleProducts);
  assert.equal(metrics.totalProducts, 3);
  assert.equal(metrics.inStockCount, 2);
  assert.equal(metrics.outOfStockCount, 1);
  assert.equal(metrics.featuredCount, 2);
  assert.equal(metrics.totalInventoryUnits, 9);
  assert.equal(metrics.estimatedStockValueTaka, 700);

  assert.equal(filterProductsForTable(sampleProducts, { status: 'active' }).length, 2);
  assert.equal(filterProductsForTable(sampleProducts, { status: 'out-of-stock' }).length, 1);
  assert.equal(filterProductsForTable(sampleProducts, { status: 'featured' }).length, 2);
  assert.equal(filterProductsForTable(sampleProducts, { category: 'jersey' }).length, 2);
  assert.equal(
    filterProductsForTable(sampleProducts, { query: 'overgrip' }).map((p) => p.id)[0],
    SHOP_PRODUCTS[3].id
  );
});

import {
  applyInventoryTransferCompletion,
  applyPurchaseOrderReceive,
  computePendingOutboundUnitsByProduct,
  computePurchaseOrderTotal,
  getHubUnitsForProduct,
  getTotalUnitsForProduct,
  nextPurchaseOrderNumber,
  nextTransferNumber,
  resolveProductSku,
  updateSingleHubStockForProduct,
  updateTotalStockForProduct,
  validatePurchaseOrderInput,
  validateTransferInput,
} from './inventoryWorkflowLogic';

test('Products navigation includes exact 4 subtabs and maps all 4 to products sidebar group', () => {
  const commerce = getModuleDefinition('commerce');
  const productSubtabs = commerce.subtabs.filter((s) =>
    ['catalog', 'hubs', 'purchase-orders', 'transfers'].includes(s.id)
  );
  assert.deepEqual(
    productSubtabs.map((s) => s.label),
    ['All Products', 'Inventory and Hubs', 'Purchase Order', 'Transfer Products']
  );

  assert.equal(resolveSidebarGroupForRoute('commerce', 'catalog'), 'products');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'hubs'), 'products');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'purchase-orders'), 'products');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'transfers'), 'products');

  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'catalog'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'All Products',
  });
  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'hubs'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'Inventory and Hubs',
  });
  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'purchase-orders'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'Purchase Order',
  });
  assert.deepEqual(resolveBreadcrumbTrail('commerce', 'transfers'), {
    moduleLabel: 'Commerce & Orders',
    subtabLabel: 'Transfer Products',
  });
});

test('Multi-hub stock helpers, Purchase Order receiving, and Hub/Vendor transfers synchronize hub and main inventory accurately', () => {
  const baseProd = {
    ...SHOP_PRODUCTS[0],
    hubId: 'dhaka-central',
    stock: 10,
    sku: undefined,
    hubStock: undefined,
  };
  assert.ok(resolveProductSku(baseProd).startsWith('GS-'));
  assert.notEqual(
    resolveProductSku({ id: 'custom-product-1796310424484', name: 'Speedo T-Shirt' }),
    resolveProductSku({ id: 'custom-product-1796310423800', name: 'Speedo Leggings' })
  );
  assert.equal(getHubUnitsForProduct(baseProd, 'dhaka-central', DEFAULT_HUBS), 10);
  assert.equal(getTotalUnitsForProduct(baseProd, DEFAULT_HUBS), 10);

  // Editing another hub's stock updates multi-hub distribution & main total stock
  const multiHubProd = updateSingleHubStockForProduct(baseProd, 'uttara-hub', 5, DEFAULT_HUBS);
  assert.equal(multiHubProd.stock, 15);
  assert.equal(getHubUnitsForProduct(multiHubProd, 'dhaka-central', DEFAULT_HUBS), 10);
  assert.equal(getHubUnitsForProduct(multiHubProd, 'uttara-hub', DEFAULT_HUBS), 5);
  assert.equal(getTotalUnitsForProduct(multiHubProd, DEFAULT_HUBS), 15);

  const hubSummaries = summarizeProductsByHub([multiHubProd], DEFAULT_HUBS);
  assert.equal(hubSummaries.find((h) => h.hubId === 'dhaka-central')?.totalUnits, 10);
  assert.equal(hubSummaries.find((h) => h.hubId === 'uttara-hub')?.totalUnits, 5);

  // Adjusting total stock keeps hubStock synced cleanly
  const loweredProd = updateTotalStockForProduct(multiHubProd, 8, DEFAULT_HUBS);
  assert.equal(loweredProd.stock, 8);
  assert.equal(getTotalUnitsForProduct(loweredProd, DEFAULT_HUBS), 8);

  // Purchase Order workflow: validation, total cost, and Receive Inventory updating destination hub & total stock
  assert.equal(nextPurchaseOrderNumber([]), '#PO-1001');
  assert.equal(nextPurchaseOrderNumber([{ poNumber: '#PO-1004' }]), '#PO-1005');

  const poValidation = validatePurchaseOrderInput({
    vendorName: 'Padel Tech BD',
    destinationHubId: 'uttara-hub',
    purchaseDate: '2026-12-12',
    expectedArrival: '2026-12-16',
    items: [{ productId: multiHubProd.id, unitCost: 240, orderedQty: 6 }],
  });
  assert.equal(poValidation.valid, true);
  assert.equal(computePurchaseOrderTotal([{ unitCost: 240, orderedQty: 6 }]), 1440);

  const poRecord = {
    id: 'po-1',
    poNumber: '#PO-1001',
    vendorName: 'Padel Tech BD',
    destinationHubId: 'uttara-hub',
    purchaseDate: '2026-12-12',
    expectedArrival: '2026-12-16',
    status: 'Ordered' as const,
    items: [
      {
        productId: multiHubProd.id,
        productName: multiHubProd.name,
        sku: resolveProductSku(multiHubProd),
        unitCost: 240,
        orderedQty: 6,
        receivedQty: 0,
      },
    ],
    totalCost: 1440,
    createdAt: '2026-12-12T10:00:00Z',
  };

  // Partial receive (+2 units to Jatrabari)
  const partialRes = applyPurchaseOrderReceive({
    purchaseOrders: [poRecord],
    products: [multiHubProd],
    hubs: DEFAULT_HUBS,
    poId: 'po-1',
    receivedQtyByProductId: { [multiHubProd.id]: 2 },
  });
  assert.equal(partialRes.ok, true);
  assert.equal(partialRes.purchaseOrders[0].status, 'Partial');
  assert.equal(getHubUnitsForProduct(partialRes.products[0], 'uttara-hub', DEFAULT_HUBS), 7);
  assert.equal(partialRes.products[0].stock, 17);

  // Full receive (+4 remaining units to Jatrabari -> total 11 in Jatrabari, 21 overall)
  const fullRes = applyPurchaseOrderReceive({
    purchaseOrders: partialRes.purchaseOrders,
    products: partialRes.products,
    hubs: DEFAULT_HUBS,
    poId: 'po-1',
  });
  assert.equal(fullRes.ok, true);
  assert.equal(fullRes.purchaseOrders[0].status, 'Received');
  assert.equal(getHubUnitsForProduct(fullRes.products[0], 'uttara-hub', DEFAULT_HUBS), 11);
  assert.equal(fullRes.products[0].stock, 21);

  // Transfer workflow: validation blocks same-hub or exceeding origin stock
  assert.equal(nextTransferNumber([]), '#TR-1001');
  const badSameHub = validateTransferInput({
    transferType: 'hub-to-hub',
    originHubId: 'uttara-hub',
    destinationHubId: 'uttara-hub',
    items: [{ productId: multiHubProd.id, quantity: 2 }],
    products: fullRes.products,
    hubs: DEFAULT_HUBS,
  });
  assert.equal(badSameHub.valid, false);

  const badExceed = validateTransferInput({
    transferType: 'hub-to-hub',
    originHubId: 'uttara-hub',
    destinationHubId: 'dhaka-central',
    items: [{ productId: multiHubProd.id, quantity: 99 }],
    products: fullRes.products,
    hubs: DEFAULT_HUBS,
  });
  assert.equal(badExceed.valid, false);

  const hubTransfer = {
    id: 'tr-1',
    transferNumber: '#TR-1001',
    transferType: 'hub-to-hub' as const,
    originHubId: 'uttara-hub',
    destinationHubId: 'dhaka-central',
    transferDate: '2026-12-12',
    status: 'Pending' as const,
    items: [
      {
        productId: multiHubProd.id,
        productName: multiHubProd.name,
        sku: resolveProductSku(multiHubProd),
        quantity: 4,
      },
    ],
    createdAt: '2026-12-12T11:00:00Z',
  };

  // Pending outbound transfer reserves units for Available calculation
  assert.deepEqual(computePendingOutboundUnitsByProduct([hubTransfer]), {
    [multiHubProd.id]: 4,
  });

  // Completing Hub-to-Hub moves 4 units from Jatrabari (11->7) to Dhaka Central (10->14), keeping total 21
  const completedHubTransfer = applyInventoryTransferCompletion({
    transfers: [hubTransfer],
    products: fullRes.products,
    hubs: DEFAULT_HUBS,
    transferId: 'tr-1',
  });
  assert.equal(completedHubTransfer.ok, true);
  assert.equal(completedHubTransfer.transfers[0].status, 'Completed');
  assert.equal(
    getHubUnitsForProduct(completedHubTransfer.products[0], 'uttara-hub', DEFAULT_HUBS),
    7
  );
  assert.equal(
    getHubUnitsForProduct(completedHubTransfer.products[0], 'dhaka-central', DEFAULT_HUBS),
    14
  );
  assert.equal(completedHubTransfer.products[0].stock, 21);

  // Return-to-Vendor transfer deducts from origin hub AND main inventory
  const returnTransfer = {
    id: 'tr-2',
    transferNumber: '#TR-1002',
    transferType: 'return-to-vendor' as const,
    originHubId: 'dhaka-central',
    vendorName: 'Padel Tech BD',
    transferDate: '2026-12-12',
    status: 'In Transit' as const,
    items: [
      {
        productId: multiHubProd.id,
        productName: multiHubProd.name,
        sku: resolveProductSku(multiHubProd),
        quantity: 3,
      },
    ],
    createdAt: '2026-12-12T12:00:00Z',
  };

  const completedReturn = applyInventoryTransferCompletion({
    transfers: [returnTransfer],
    products: completedHubTransfer.products,
    hubs: DEFAULT_HUBS,
    transferId: 'tr-2',
  });
  assert.equal(completedReturn.ok, true);
  assert.equal(completedReturn.transfers[0].status, 'Returned');
  assert.equal(
    getHubUnitsForProduct(completedReturn.products[0], 'dhaka-central', DEFAULT_HUBS),
    11
  );
  assert.equal(completedReturn.products[0].stock, 18);

  // mergeSiteContent & generateSiteDataFileContent persist purchaseOrders, inventoryTransfers, sku, and hubStock
  const merged = mergeSiteContent({
    shopPage: {
      ...DEFAULT_SITE_CONTENT.shopPage,
      products: completedReturn.products,
      purchaseOrders: fullRes.purchaseOrders,
      inventoryTransfers: [completedHubTransfer.transfers[0], completedReturn.transfers[0]],
    },
  });
  assert.equal(merged.shopPage.purchaseOrders?.length, 1);
  assert.equal(merged.shopPage.inventoryTransfers?.length, 2);
  assert.equal(merged.shopPage.products[0].stock, 18);

  const generated = generateSiteDataFileContent(merged);
  assert.ok(generated.includes('#PO-1001'));
  assert.ok(generated.includes('#TR-1001'));
  assert.ok(generated.includes('#TR-1002'));
  assert.ok(generated.includes('hubStock'));
});

import {
  DEFAULT_DRAFT_ORDERS,
  DEFAULT_SHIPPING_SETTINGS,
  type DraftOrderRecord,
  buildBulkLabelInfoForOrder,
  buildOrderPayloadFromDraft,
  buildOrderTabCounts,
  calculateDraftTotals,
  computeDraftKpis,
  computeOrdersKpiSummary,
  computeShippingLabelKpis,
  createDeterministicBarcodeBars,
  createDeterministicQrMatrix,
  deductHubStockForOrderItems,
  deriveShippingLabelsFromOrders,
  filterAndSortOrders,
  filterDraftOrders,
  filterShippingLabels,
  nextDraftNumber,
  nextLiveOrderId,
} from './ordersWorkflowLogic';

test('Orders sidebar navigation exposes exact 3 subtabs and maps them to orders group without altering Products', () => {
  const commerce = getModuleDefinition('commerce');
  const orderSubtabs = commerce.subtabs.filter((s) =>
    ['orders', 'drafts', 'shipping-labels'].includes(s.id)
  );
  assert.deepEqual(
    orderSubtabs.map((s) => s.label),
    ['All Orders', 'Drafts', 'Shipping labels']
  );

  const productSubtabs = commerce.subtabs.filter((s) =>
    ['catalog', 'hubs', 'purchase-orders', 'transfers'].includes(s.id)
  );
  assert.deepEqual(
    productSubtabs.map((s) => s.label),
    ['All Products', 'Inventory and Hubs', 'Purchase Order', 'Transfer Products']
  );

  assert.equal(resolveSidebarGroupForRoute('commerce', 'orders'), 'orders');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'drafts'), 'orders');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'shipping-labels'), 'orders');
});

test('Orders KPI computation, tab counts, channel filtering, and sorting work accurately in BDT', () => {
  const now = new Date('2026-12-13T10:00:00Z');
  const sampleOrders = [
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'PDL-1048',
      placedAt: '2026-12-13T08:00:00Z',
      updatedAt: '2026-12-13T08:00:00Z',
      channel: 'WhatsApp' as const,
      paymentStatus: 'Paid' as const,
      fulfillmentStatus: 'Unfulfilled' as const,
      total: 3200,
    },
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'PDL-1047',
      placedAt: '2026-12-12T08:00:00Z',
      updatedAt: '2026-12-12T08:00:00Z',
      channel: 'Facebook' as const,
      paymentStatus: 'Pending' as const,
      fulfillmentStatus: 'Fulfilled' as const,
      status: 'Delivered' as const,
      total: 1450,
    },
    {
      ...DEMO_SEED_ORDERS[0],
      orderId: 'PDL-1046',
      placedAt: '2026-12-10T08:00:00Z',
      updatedAt: '2026-12-10T08:00:00Z',
      channel: 'Online Store' as const,
      archived: true,
      total: 900,
    },
  ];

  const kpis = computeOrdersKpiSummary(sampleOrders, now);
  assert.equal(kpis.ordersTodayCount, 1);
  assert.equal(kpis.unfulfilledCount, 1);
  assert.equal(kpis.delivered7dCount, 1);

  const counts = buildOrderTabCounts(sampleOrders);
  assert.equal(counts.all, 3);
  assert.equal(counts.unfulfilled, 1);
  assert.equal(counts.unpaid, 1);
  assert.equal(counts.archived, 1);

  const whatsappOnly = filterAndSortOrders(sampleOrders, {
    channel: 'WhatsApp',
    sortBy: 'total-desc',
  });
  assert.equal(whatsappOnly.length, 1);
  assert.equal(whatsappOnly[0].orderId, 'PDL-1048');
});

test('Draft order totals, live conversion, and hub stock deduction synchronize cleanly', () => {
  assert.equal(DEFAULT_DRAFT_ORDERS.length, 0);

  const sampleDrafts: DraftOrderRecord[] = [
    {
      id: 'draft-108',
      draftNumber: '#D108',
      createdAt: '2026-12-13T09:10:00Z',
      updatedAt: '2026-12-13T09:10:00Z',
      customerName: 'Nadia Rahman',
      email: 'nadia@test.club',
      phone: '01711001122',
      address: 'House 18, Road 11, Banani',
      city: 'Dhaka',
      channel: 'WhatsApp',
      status: 'Invoice sent',
      items: [
        {
          id: 'item-1',
          productId: SHOP_PRODUCTS[0].id,
          name: SHOP_PRODUCTS[0].name,
          variant: SHOP_PRODUCTS[0].variants[0] ?? 'Standard',
          sku: 'GS-001',
          price: 1650,
          quantity: 2,
          image: SHOP_PRODUCTS[0].image,
        },
      ],
      subtotal: 3300,
      discountLabel: '',
      discountAmount: 0,
      shippingLabel: 'Pathao Express',
      shippingCost: 60,
      total: 3360,
      paymentDueLater: false,
      tags: ['whatsapp-order'],
      notes: '',
    },
    {
      id: 'draft-107',
      draftNumber: '#D107',
      createdAt: '2026-12-12T08:00:00Z',
      updatedAt: '2026-12-12T08:00:00Z',
      customerName: 'Corporate Cup Club',
      email: 'events@club.test',
      phone: '01711002233',
      address: 'Gulshan 2',
      city: 'Dhaka',
      channel: 'Phone Call',
      status: 'Open',
      items: [],
      subtotal: 1200,
      discountLabel: '',
      discountAmount: 0,
      shippingLabel: 'Inside Dhaka',
      shippingCost: 0,
      total: 1200,
      paymentDueLater: true,
      tags: [],
      notes: '',
    },
  ];

  assert.equal(nextDraftNumber(sampleDrafts), '#D109');
  assert.match(nextLiveOrderId(DEMO_SEED_ORDERS), /^GS-[A-Z0-9]{5}$/);

  const totals = calculateDraftTotals({
    items: [
      { price: 1650, quantity: 2 },
      { price: 450, quantity: 1 },
    ],
    discountAmount: 250,
    shippingCost: 80,
  });
  assert.equal(totals.subtotal, 3750);
  assert.equal(totals.total, 3580);

  const draftKpis = computeDraftKpis(sampleDrafts);
  assert.equal(draftKpis.openDraftsCount, 2);
  assert.equal(draftKpis.invoicesSentCount, 1);
  assert.equal(filterDraftOrders(sampleDrafts, { query: 'Nadia' }).length, 1);

  const payload = buildOrderPayloadFromDraft(sampleDrafts[0], {
    orderId: 'PDL-1099',
    markAsPaid: true,
    products: SHOP_PRODUCTS,
  });
  assert.equal(payload.orderId, 'PDL-1099');
  assert.equal(payload.paymentStatus, 'Paid');
  assert.equal(payload.channel, 'WhatsApp');

  // Deduct stock across hubs on order creation
  const seededProducts = [
    updateSingleHubStockForProduct(
      { ...SHOP_PRODUCTS[0], hubId: 'dhaka-central', stock: 10 },
      'uttara-hub',
      4,
      DEFAULT_HUBS
    ),
  ];
  const deducted = deductHubStockForOrderItems({
    products: seededProducts,
    items: [{ productId: SHOP_PRODUCTS[0].id, quantity: 12 }],
    hubs: DEFAULT_HUBS,
  });
  assert.equal(getHubUnitsForProduct(deducted[0], 'dhaka-central', DEFAULT_HUBS), 0);
  assert.equal(getHubUnitsForProduct(deducted[0], 'uttara-hub', DEFAULT_HUBS), 2);
  assert.equal(deducted[0].stock, 2);
});

test('Shipping labels derivation, bulk generation, filtering, and deterministic barcode/QR helpers work accurately', () => {
  const baseOrder = DEMO_SEED_ORDERS[0];
  const labelInfo = buildBulkLabelInfoForOrder(
    baseOrder,
    'Pathao Parcel',
    DEFAULT_SHIPPING_SETTINGS,
    0
  );
  assert.equal(labelInfo.labelId, '#LBL-1042');
  assert.equal(labelInfo.status, 'Ready to print');
  assert.equal(labelInfo.cost, DEFAULT_SHIPPING_SETTINGS.insideDhakaRate);

  const orderWithLabel = { ...baseOrder, labelInfo };
  const derived = deriveShippingLabelsFromOrders([orderWithLabel]);
  assert.equal(derived.length, 1);
  assert.equal(derived[0].service, 'Pathao Parcel');

  const labelKpis = computeShippingLabelKpis(derived);
  assert.equal(labelKpis.created30dCount, 1);
  assert.equal(labelKpis.readyToPrintCount, 1);

  assert.equal(
    filterShippingLabels(derived, { tab: 'ready-to-print', carrier: 'Pathao Parcel' }).length,
    1
  );
  assert.equal(filterShippingLabels(derived, { tab: 'voided' }).length, 0);

  const bars = createDeterministicBarcodeBars(labelInfo.trackingNumber);
  const qr = createDeterministicQrMatrix(labelInfo.trackingNumber, 15);
  assert.ok(bars.length > 20);
  assert.equal(qr.length, 15);
  assert.equal(qr[0].length, 15);
});

import {
  DEFAULT_MANAGER_PERMISSIONS,
  buildManualCustomerRecord,
  filterCustomerDirectory,
  formatCoOwnerSubtitle,
  mergeUnifiedCustomerDirectory,
  resolveEffectiveAreaPermission,
  resolveFirstAccessibleRouteForRole,
  resolvePermissionScopeForRoute,
  resolveVisibleManagerPreviewItems,
  validateManualCustomerInput,
} from './peopleRoleLogic';

test('peopleRoleLogic merges order-captured and manual customers cleanly, validates manual inputs, and filters directory', () => {
  const invalidNoContact = validateManualCustomerInput({
    firstName: 'Olivia',
    lastName: 'Bennett',
    email: '',
    phone: '',
  });
  assert.equal(invalidNoContact.valid, false);

  const validManual = validateManualCustomerInput({
    firstName: 'Maya',
    lastName: 'Chen',
    email: 'maya.chen@example.com',
    phone: '',
  });
  assert.equal(validManual.valid, true);

  const manualRecord = buildManualCustomerRecord({
    firstName: 'Maya',
    lastName: 'Chen',
    email: 'maya.chen@example.com',
    phone: '+8801711000222',
    address: 'Banani, Dhaka',
    note: 'Prefers carbon rackets',
    nowIso: '2026-12-10T10:00:00.000Z',
  });

  const directory = mergeUnifiedCustomerDirectory({
    orders: [DEMO_SEED_ORDERS[0]],
    registeredCustomers: [],
    manualCustomers: [manualRecord],
    notesByKey: {
      [`email:${DEMO_SEED_ORDERS[0].email.toLowerCase()}`]: 'VIP player',
    },
  });

  assert.equal(directory.length, 2);
  const fromOrder = directory.find((c) => c.source === 'From order');
  const fromManual = directory.find((c) => c.source === 'Manual');
  assert.ok(fromOrder);
  assert.ok(fromManual);
  assert.equal(fromOrder.orderCount, 1);
  assert.equal(fromOrder.note, 'VIP player');
  assert.equal(fromManual.fullName, 'Maya Chen');

  assert.equal(filterCustomerDirectory(directory, { sourceFilter: 'orders' }).length, 1);
  assert.equal(filterCustomerDirectory(directory, { sourceFilter: 'manual' }).length, 1);
  assert.equal(filterCustomerDirectory(directory, { query: 'maya' }).length, 1);
});

test('peopleRoleLogic updates Manager preview items dynamically and enforces owner-only locked areas', () => {
  const defaultPreview = resolveVisibleManagerPreviewItems(DEFAULT_MANAGER_PERMISSIONS);
  assert.deepEqual(
    defaultPreview.map((item) => [item.label, item.badgeLabel]),
    [
      ['Home', 'View only'],
      ['Orders', 'Edit'],
      ['Products', 'Edit'],
      ['Customer Info', 'View only'],
    ]
  );

  // Team & Roles and Settings & billing are ALWAYS owner-only even for Manager
  assert.equal(
    resolveEffectiveAreaPermission('manager', DEFAULT_MANAGER_PERMISSIONS, 'team-roles'),
    'hidden'
  );
  assert.equal(
    resolveEffectiveAreaPermission('manager', DEFAULT_MANAGER_PERMISSIONS, 'settings-billing'),
    'hidden'
  );
  assert.equal(
    resolveEffectiveAreaPermission('owner', DEFAULT_MANAGER_PERMISSIONS, 'team-roles'),
    'edit'
  );

  // Custom permission where Home & Orders are hidden -> fallback route lands on Products
  const customPerms = {
    ...DEFAULT_MANAGER_PERMISSIONS,
    home: 'hidden' as const,
    orders: 'hidden' as const,
  };
  const fallback = resolveFirstAccessibleRouteForRole('manager', customPerms);
  assert.deepEqual(fallback, { module: 'commerce', subtab: 'catalog' });

  assert.equal(
    formatCoOwnerSubtitle({ name: '', email: '', phone: '' }),
    'Name and email not provided'
  );
  assert.equal(
    formatCoOwnerSubtitle({ name: 'Iftekhar Alam', email: 'iftekhar@gallerysports.club', phone: '' }),
    'Iftekhar Alam · iftekhar@gallerysports.club'
  );
  assert.equal(resolveSidebarGroupForRoute('commerce', 'team-roles'), 'people');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'customers'), 'people');
});

import { ORDERS_DB } from './ordersDb';
import { CUSTOMERS_DB } from './customersDb';
import { mergePeopleContent } from './peopleRoleLogic';

test('Production defaults start clean without prototype 94 Taka order or prototype customer records', () => {
  assert.equal(ORDERS_DB.length, 0);
  assert.equal(CUSTOMERS_DB.length, 0);
  assert.equal(DEFAULT_DRAFT_ORDERS.length, 0);
});

test('peopleRoleLogic tracks registeredId and removedCustomerKeys for universal customer deletion', () => {
  const mergedConfig = mergePeopleContent({
    manualCustomers: [],
    customerNotesByKey: {},
    removedCustomerKeys: ['email:hidden@club.test', 'email:hidden@club.test', '  '],
  });
  assert.deepEqual(mergedConfig.removedCustomerKeys, ['email:hidden@club.test']);

  const regCustomer = {
    id: 'cust-reg-1',
    fullName: 'Registered Member',
    email: 'hidden@club.test',
    phone: '01711009988',
    city: 'Dhaka',
    createdAt: '2026-12-10T10:00:00.000Z',
  };

  const visibleDir = mergeUnifiedCustomerDirectory({
    orders: [
      {
        ...DEMO_SEED_ORDERS[0],
        orderId: 'GS-2001',
        customerName: 'Visible Buyer',
        email: 'visible@club.test',
      },
    ],
    registeredCustomers: [regCustomer],
  });
  assert.equal(visibleDir.length, 2);
  assert.equal(
    visibleDir.find((c) => c.email === 'hidden@club.test')?.registeredId,
    'cust-reg-1'
  );

  const filteredDir = mergeUnifiedCustomerDirectory({
    orders: [
      {
        ...DEMO_SEED_ORDERS[0],
        orderId: 'GS-2001',
        customerName: 'Visible Buyer',
        email: 'visible@club.test',
      },
    ],
    registeredCustomers: [regCustomer],
    removedCustomerKeys: ['email:hidden@club.test'],
  });
  assert.equal(filteredDir.length, 1);
  assert.equal(filteredDir[0].email, 'visible@club.test');
});

test('Order & customer deletion stores and authenticated Express routes remove records and reject unauthorized callers', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-delete-test-'));
  const prevPassword = process.env.CMS_ADMIN_PASSWORD;
  process.env.CMS_ADMIN_PASSWORD = 'DeleteTestAdminPass!2026';

  const app = express();
  registerApiRoutes(app, { dataDir: tempDir });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // Create 2 orders & 1 registered customer
    for (const oid of ['GS-DEL-1', 'GS-DEL-2']) {
      const res = await fetch(`${base}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: oid,
          customerName: `Buyer ${oid}`,
          email: `${oid.toLowerCase()}@club.test`,
          phone: '01755001122',
          address: 'Banani',
          city: 'Dhaka',
          paymentMethod: 'cod',
          items: DEMO_SEED_ORDERS[0].items,
          subtotal: 1200,
          shipping: 60,
          total: 1260,
        }),
      });
      assert.equal(res.status, 201);
    }

    const signupRes = await fetch(`${base}/api/customers/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Delete Target Customer',
        emailOrPhone: 'delete.target@club.test',
        password: 'StrongUserPass1',
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupJson = (await signupRes.json()) as { customer: { id: string } };
    const createdCustomerId = signupJson.customer.id;

    // Unauthenticated DELETE calls must fail with 401
    const unauthOrderDel = await fetch(`${base}/api/admin/orders/GS-DEL-1`, {
      method: 'DELETE',
    });
    assert.equal(unauthOrderDel.status, 401);

    const unauthBulkDel = await fetch(`${base}/api/admin/orders/bulk-delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderIds: ['GS-DEL-2'] }),
    });
    assert.equal(unauthBulkDel.status, 401);

    const unauthCustDel = await fetch(
      `${base}/api/admin/customers/${encodeURIComponent(createdCustomerId)}`,
      { method: 'DELETE' }
    );
    assert.equal(unauthCustDel.status, 401);

    // Authenticate as admin
    const loginRes = await fetch(`${base}/api/cms-auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'shoikotzaman@gmail.com',
        password: 'DeleteTestAdminPass!2026',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginJson = (await loginRes.json()) as { token: string };
    const authHeaders = {
      Authorization: `Bearer ${loginJson.token}`,
      'Content-Type': 'application/json',
    };

    // Single order delete
    const delOne = await fetch(`${base}/api/admin/orders/GS-DEL-1`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    assert.equal(delOne.status, 200);

    // Bulk order delete
    const delBulk = await fetch(`${base}/api/admin/orders/bulk-delete`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ orderIds: ['GS-DEL-2'] }),
    });
    assert.equal(delBulk.status, 200);
    const delBulkJson = (await delBulk.json()) as { deletedOrderIds: string[] };
    assert.deepEqual(delBulkJson.deletedOrderIds, ['GS-DEL-2']);

    // Verify orders list is now empty
    const listOrdersRes = await fetch(`${base}/api/admin/orders`, {
      headers: authHeaders,
    });
    const listOrdersJson = (await listOrdersRes.json()) as { orders: unknown[] };
    assert.equal(listOrdersJson.orders.length, 0);

    // Customer delete
    const delCust = await fetch(
      `${base}/api/admin/customers/${encodeURIComponent(createdCustomerId)}`,
      { method: 'DELETE', headers: authHeaders }
    );
    assert.equal(delCust.status, 200);

    const listCustRes = await fetch(`${base}/api/admin/customers`, {
      headers: authHeaders,
    });
    const listCustJson = (await listCustRes.json()) as { customers: unknown[] };
    assert.equal(listCustJson.customers.length, 0);
  } finally {
    if (prevPassword === undefined) {
      delete process.env.CMS_ADMIN_PASSWORD;
    } else {
      process.env.CMS_ADMIN_PASSWORD = prevPassword;
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

import {
  type PromotionsConfig,
  formatCountdownHms,
  mergePromotionsConfig,
  resolveActiveFlashCampaign,
  resolveBundleDetails,
  resolveCartSummaryWithPromotions,
  resolveEffectiveProductPricing,
  resolveScheduleStatus,
  validateAndApplyCoupon,
} from './promotionsLogic';
import { addBundleCartItem } from './shopData';

test('promotionsLogic resolves automatic discounts, flash campaign precedence, schedule expiry, and countdown formatting', () => {
  const nowMs = Date.parse('2026-12-14T12:00:00.000Z');
  const promotions: PromotionsConfig = {
    automaticDiscounts: [
      {
        id: 'disc-jersey',
        title: 'Jersey 15% Off',
        discountType: 'percentage',
        value: 15,
        targetType: 'category',
        targetCategory: 'jersey',
        startAt: '2026-12-10T00:00:00.000Z',
        endAt: '2026-12-20T23:59:59.000Z',
        enabled: true,
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
      {
        id: 'disc-fixed-expired',
        title: 'Expired Sale',
        discountType: 'fixed',
        value: 500,
        targetType: 'all',
        startAt: '2026-12-01T00:00:00.000Z',
        endAt: '2026-12-12T00:00:00.000Z',
        enabled: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    coupons: [],
    bundles: [],
    flashCampaigns: [
      {
        id: 'flash-winter',
        title: 'Winter Flash Sale',
        bannerText: 'Winter Flash Sale — Extra 20% OFF!',
        discountType: 'percentage',
        value: 20,
        startAt: '2026-12-14T10:00:00.000Z',
        endAt: '2026-12-14T14:30:15.000Z',
        enabled: true,
        createdAt: '2026-12-14T00:00:00.000Z',
        updatedAt: '2026-12-14T00:00:00.000Z',
      },
    ],
    freeShippingRule: {
      enabled: true,
      thresholdAmount: 2000,
      standardShippingFee: 80,
    },
  };

  assert.equal(resolveScheduleStatus(promotions.automaticDiscounts[0], nowMs), 'Active');
  assert.equal(resolveScheduleStatus(promotions.automaticDiscounts[1], nowMs), 'Expired');

  const jerseyProduct = {
    id: 'p1',
    category: 'jersey',
    price: 1000,
  };

  // Flash campaign (20% = 200 off -> 800) beats category 15% (150 off -> 850)
  const flashPricing = resolveEffectiveProductPricing(jerseyProduct, undefined, promotions, nowMs);
  assert.equal(flashPricing.hasDiscount, true);
  assert.equal(flashPricing.originalPrice, 1000);
  assert.equal(flashPricing.finalPrice, 800);
  assert.equal(flashPricing.discountBadgeLabel, '-20% OFF');
  assert.equal(flashPricing.source, 'flash');

  // After flash campaign expires, category discount 15% applies and active flash hides cleanly
  const afterFlashMs = Date.parse('2026-12-14T15:00:00.000Z');
  assert.equal(resolveActiveFlashCampaign(promotions, afterFlashMs), null);
  const autoPricing = resolveEffectiveProductPricing(jerseyProduct, undefined, promotions, afterFlashMs);
  assert.equal(autoPricing.finalPrice, 850);
  assert.equal(autoPricing.discountBadgeLabel, '-15% OFF');
  assert.equal(autoPricing.source, 'automatic');

  // Countdown formatting
  const activeFlash = resolveActiveFlashCampaign(promotions, nowMs)!;
  const hms = formatCountdownHms(Date.parse(activeFlash.endAt) - nowMs);
  assert.equal(hms.isExpired, false);
  assert.equal(hms.formatted, '02 : 30 : 15');
  assert.equal(formatCountdownHms(-100).isExpired, true);
});

test('promotionsLogic validates coupon limits, dynamic free shipping threshold, and bundle savings', () => {
  const nowMs = Date.parse('2026-12-14T12:00:00.000Z');
  const promotions = mergePromotionsConfig({
    coupons: [
      {
        id: 'cpn-1',
        code: 'save15',
        discountType: 'percentage',
        value: 15,
        minOrderAmount: 1000,
        totalUsageLimit: 10,
        perCustomerLimit: 1,
        expiryAt: '2026-12-30T23:59:59.000Z',
        enabled: true,
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
    ],
    bundles: [
      {
        id: 'bnd-court',
        title: 'Match Starter Combo',
        productIds: [SHOP_PRODUCTS[0].id, SHOP_PRODUCTS[1].id],
        bundlePrice: 80,
        enabled: true,
        createdAt: '2026-12-10T00:00:00.000Z',
        updatedAt: '2026-12-10T00:00:00.000Z',
      },
    ],
    freeShippingRule: {
      enabled: true,
      thresholdAmount: 1500,
      standardShippingFee: 80,
    },
  });

  // Min order check
  const tooLow = validateAndApplyCoupon('SAVE15', {
    subtotal: 800,
    promotions,
    nowMs,
  });
  assert.equal(tooLow.valid, false);

  // Valid coupon
  const validRes = validateAndApplyCoupon('save15', {
    subtotal: 1600,
    promotions,
    customerEmail: 'player@club.test',
    nowMs,
  });
  assert.equal(validRes.valid, true);
  assert.equal(validRes.normalizedCode, 'SAVE15');
  assert.equal(validRes.discountAmount, 240);

  // Per-customer usage limit enforced from prior order
  const priorOrder = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-PREV-1',
    email: 'player@club.test',
    couponCode: 'SAVE15',
  };
  const limitBlocked = validateAndApplyCoupon('SAVE15', {
    subtotal: 1600,
    promotions,
    customerEmail: 'player@club.test',
    existingOrders: [priorOrder],
    nowMs,
  });
  assert.equal(limitBlocked.valid, false);

  // Dynamic Free Shipping: 1600 subtotal - 240 coupon = 1360 (< 1500 threshold -> 80 shipping)
  const summaryWithShipping = resolveCartSummaryWithPromotions({
    items: [{ price: 1600, quantity: 1 }],
    promotions,
    appliedCouponCode: 'SAVE15',
    nowMs,
  });
  assert.equal(summaryWithShipping.couponDiscount, 240);
  assert.equal(summaryWithShipping.afterDiscountSubtotal, 1360);
  assert.equal(summaryWithShipping.shipping, 80);
  assert.equal(summaryWithShipping.freeShippingRemaining, 140);
  assert.equal(summaryWithShipping.isFreeShippingUnlocked, false);

  // Threshold met -> Free Delivery unlocked (৳0)
  const freeSummary = resolveCartSummaryWithPromotions({
    items: [{ price: 2000, quantity: 1 }],
    promotions,
    appliedCouponCode: 'SAVE15',
    nowMs,
  });
  assert.equal(freeSummary.afterDiscountSubtotal, 1700);
  assert.equal(freeSummary.shipping, 0);
  assert.equal(freeSummary.isFreeShippingUnlocked, true);

  // Bundle resolution & combo savings
  const bundleDetails = resolveBundleDetails(promotions.bundles[0], SHOP_PRODUCTS)!;
  assert.ok(bundleDetails);
  assert.equal(bundleDetails.products.length, 2);
  assert.equal(bundleDetails.regularPrice, SHOP_PRODUCTS[0].price + SHOP_PRODUCTS[1].price);
  assert.equal(bundleDetails.savingsAmount, bundleDetails.regularPrice - 80);
});

test('Combo bundle cart item deducts hub stock for every component product and CMS Promotions sidebar/permissions wire cleanly', () => {
  const hubProducts = SHOP_PRODUCTS.slice(0, 2).map((p) => ({
    ...p,
    stock: 10,
    hubId: 'dhaka-central',
    hubStock: { 'dhaka-central': 10 },
  }));

  const cart = addBundleCartItem([], {
    bundleId: 'combo-test',
    bundleTitle: 'Match Combo',
    bundlePrice: 80,
    regularPrice: 106,
    image: hubProducts[0].image,
    components: [
      { productId: hubProducts[0].id, name: hubProducts[0].name, variant: 'M', unitPrice: 58, quantity: 1 },
      { productId: hubProducts[1].id, name: hubProducts[1].name, variant: 'L', unitPrice: 48, quantity: 1 },
    ],
  });

  const deducted = deductHubStockForOrderItems({
    products: hubProducts,
    items: [{ ...cart[0], quantity: 2 }],
    hubs: DEFAULT_SITE_CONTENT.shopPage.hubs,
  });
  assert.equal(deducted[0].stock, 8);
  assert.equal(deducted[0].hubStock?.['dhaka-central'], 8);
  assert.equal(deducted[1].stock, 8);
  assert.equal(deducted[1].hubStock?.['dhaka-central'], 8);

  // Sidebar & Role permissions for Promotions
  assert.equal(resolveSidebarGroupForRoute('commerce', 'discounts'), 'promotions');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'coupons'), 'promotions');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'bundles'), 'promotions');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'flash-campaigns'), 'promotions');
  assert.equal(resolvePermissionScopeForRoute('commerce', 'flash-campaigns'), 'promotions');

  const mergedSite = mergeSiteContent({
    promotions: {
      coupons: [
        {
          id: 'c1',
          code: 'eid10',
          discountType: 'percentage',
          value: 10,
          minOrderAmount: 500,
          enabled: true,
          createdAt: '2026-12-10T00:00:00.000Z',
          updatedAt: '2026-12-10T00:00:00.000Z',
        },
      ],
    },
  });
  assert.equal(mergedSite.promotions?.coupons[0]?.code, 'EID10');
});

test('GET /api/orders/coupon-usage returns accurate usage counts without exposing customer PII', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-coupon-api-test-'));
  const app = express();
  registerApiRoutes(app, { dataDir: tempDir });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    const createOrderRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: 'GS-CPN-1',
        customerName: 'Samira Yasmin',
        email: 'samira@club.test',
        phone: '+8801711223344',
        address: 'Gulshan 2',
        city: 'Dhaka',
        paymentMethod: 'cod',
        items: DEMO_SEED_ORDERS[0].items,
        subtotal: 1500,
        shipping: 80,
        total: 1355,
        couponCode: 'SAVE15',
        couponDiscount: 225,
        discountAmount: 225,
        discountLabel: 'Code: SAVE15',
      }),
    });
    assert.equal(createOrderRes.status, 201);

    const usageRes = await fetch(
      `${base}/api/orders/coupon-usage?code=save15&email=samira@club.test`
    );
    assert.equal(usageRes.status, 200);
    const usageJson = (await usageRes.json()) as {
      code: string;
      totalUsed: number;
      customerUsed: number;
      email?: string;
    };
    assert.equal(usageJson.code, 'SAVE15');
    assert.equal(usageJson.totalUsed, 1);
    assert.equal(usageJson.customerUsed, 1);
    assert.equal(usageJson.email, undefined);

    const otherCustomerRes = await fetch(
      `${base}/api/orders/coupon-usage?code=SAVE15&email=other@club.test`
    );
    const otherJson = (await otherCustomerRes.json()) as {
      totalUsed: number;
      customerUsed: number;
    };
    assert.equal(otherJson.totalUsed, 1);
    assert.equal(otherJson.customerUsed, 0);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

import {
  formatRedxStatusLabel,
  isRedxExceptionStatus,
  mapRedxStatusToOrderStatus,
  normalizeRedxCourierStatus,
} from './orderStatusCore';
import {
  createRedxCourierClient,
  validateRedxBaseUrl,
} from '../server/redxClient';
import { createLogisticsConfigStore } from '../server/logisticsConfigStore';

test('RedX status mapping, sidebar logistics routes, and multi-carrier KPI/queue helpers work cleanly', () => {
  assert.equal(normalizeRedxCourierStatus('pickup-pending'), 'Pickup_Pending');
  assert.equal(normalizeRedxCourierStatus('delivery-in-progress'), 'Delivery_in_Progress');
  assert.equal(normalizeRedxCourierStatus('delivered'), 'Delivered');
  assert.equal(normalizeRedxCourierStatus('agent-returning'), 'Returning');

  assert.equal(formatRedxStatusLabel('Pickup_Pending'), 'Pickup Pending');
  assert.equal(formatRedxStatusLabel('Delivery_in_Progress'), 'Out for Delivery');
  assert.equal(isRedxExceptionStatus('Agent_Hold'), true);
  assert.equal(isRedxExceptionStatus('Delivered'), false);

  assert.equal(mapRedxStatusToOrderStatus('picked-up', 'Order Processing'), 'In Transit');
  assert.equal(mapRedxStatusToOrderStatus('delivery-in-progress', 'In Transit'), 'Out For Delivery');
  assert.equal(mapRedxStatusToOrderStatus('delivered', 'Out For Delivery'), 'Delivered');

  // Navigation & permissions
  assert.equal(resolveSidebarGroupForRoute('commerce', 'pathao-courier'), 'logistics');
  assert.equal(resolveSidebarGroupForRoute('commerce', 'redx-courier'), 'logistics');
  assert.equal(resolvePermissionScopeForRoute('commerce', 'pathao-courier'), 'logistics');
  assert.equal(resolvePermissionScopeForRoute('commerce', 'redx-courier'), 'logistics');
  assert.equal(DEFAULT_MANAGER_PERMISSIONS.logistics, 'hidden');

  // Multi-carrier queue and KPI summary treat RedX trackingId identically to Pathao consignmentId
  const redxOrder = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-RDX-1',
    status: 'Order Processing' as const,
    pathao: undefined,
    redx: {
      trackingId: '21A403T91234',
      merchantOrderId: 'GS-RDX-1',
      courierStatus: 'Pickup_Pending',
      courierStatusLabel: 'Pickup Pending',
      dispatchedAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
      events: [],
    },
  };
  assert.equal(filterOrdersByCommerceQueue([redxOrder], 'pending').length, 0);
  assert.equal(filterOrdersByCommerceQueue([redxOrder], 'dispatched').length, 1);
  const kpis = computeOverviewKpis([redxOrder], SHOP_PRODUCTS, DEFAULT_SITE_CONTENT.shopPage.hubs ?? []);
  assert.equal(kpis.pendingPathaoCount, 0);
});

test('RedX OpenAPI client validates SSRF allowlist, creates parcels, tracks status, and verifies webhooks', async () => {
  assert.equal(validateRedxBaseUrl('https://openapi.redx.com.bd/v1.0.0-beta').valid, true);
  assert.equal(validateRedxBaseUrl('https://sandbox.redx.com.bd/v1.0.0-beta').valid, true);
  assert.equal(validateRedxBaseUrl('http://openapi.redx.com.bd/v1.0.0-beta').valid, false);
  assert.equal(validateRedxBaseUrl('https://127.0.0.1/redx').valid, false);
  assert.equal(validateRedxBaseUrl('https://evil.example.com/v1').valid, false);

  const calls: { url: string; method: string; body?: string; token?: string }[] = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString();
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({
      url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? init.body : undefined,
      token: headers['API-ACCESS-TOKEN'],
    });
    if (url.endsWith('/pickup/stores')) {
      return new Response(
        JSON.stringify({
          pickup_stores: [{ id: 101, name: 'Merul Badda Hub', area_name: 'Badda' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.includes('/areas')) {
      return new Response(
        JSON.stringify({
          areas: [{ id: 42, name: 'Banani', post_code: 1213, division_name: 'Dhaka' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/parcel')) {
      return new Response(JSON.stringify({ tracking_id: 'RDX-2612-8899' }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.includes('/parcel/track/')) {
      return new Response(
        JSON.stringify({
          tracking: [
            {
              status: 'delivered',
              message_en: 'Parcel delivered to customer',
              time: '2026-12-15T12:00:00.000Z',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('{}', { status: 404 });
  };

  const unconfigured = createRedxCourierClient({ accessToken: '', webhookSecret: '' });
  const unconfWebhook = unconfigured.verifyAndParseWebhook({
    secretHeader: 'abc',
    rawBody: '{}',
    body: {},
  });
  assert.equal(unconfWebhook.ok, false);
  if (!unconfWebhook.ok) assert.equal(unconfWebhook.status, 503);

  const client = createRedxCourierClient(
    {
      baseUrl: 'https://sandbox.redx.com.bd/v1.0.0-beta',
      accessToken: 'redx-test-token',
      storeId: 101,
      webhookSecret: 'redx-hook-secret',
    },
    fakeFetch
  );

  const conn = await client.testConnection();
  assert.equal(conn.ok, true);
  assert.equal(conn.pickupStores?.[0]?.id, 101);
  assert.equal(calls[0]?.token, 'Bearer redx-test-token');

  const shipped = await client.createOrderShipment({
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-1099',
    city: 'Banani, Dhaka',
    paymentMethod: 'cod',
    total: 1450,
  });
  assert.equal(shipped.ok, true);
  if (shipped.ok) {
    assert.equal(shipped.trackingId, 'RDX-2612-8899');
    assert.equal(shipped.deliveryAreaId, 42);
  }

  const tracked = await client.trackParcel('RDX-2612-8899');
  assert.equal(tracked.ok, true);
  if (tracked.ok) {
    assert.equal(tracked.courierStatus, 'Delivered');
  }

  const badHook = client.verifyAndParseWebhook({
    secretHeader: 'wrong',
    rawBody: '{}',
    body: { tracking_id: 'RDX-2612-8899', status: 'delivered' },
  });
  assert.equal(badHook.ok, false);
  if (!badHook.ok) assert.equal(badHook.status, 401);

  const goodHook = client.verifyAndParseWebhook({
    secretHeader: 'redx-hook-secret',
    rawBody: '{}',
    body: {
      tracking_id: 'RDX-2612-8899',
      merchant_invoice_id: 'GS-1099',
      status: 'delivery-in-progress',
      message_en: 'Rider on the way',
    },
  });
  assert.equal(goodHook.ok, true);
  if (goodHook.ok) {
    assert.equal(goodHook.courierStatus, 'Delivery_in_Progress');
    assert.equal(goodHook.merchantOrderId, 'GS-1099');
  }
});

test('Logistics config store masks secrets, preserves existing credentials on blank saves, and wires RedX HTTP API', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-logistics-test-'));
  const store = createLogisticsConfigStore({
    storageFilePath: path.join(tempDir, 'logistics-secrets.json'),
    env: {
      PATHAO_CLIENT_ID: 'env-client-1234',
      PATHAO_CLIENT_SECRET: 'env-secret-9999',
      PATHAO_USERNAME: 'merchant@gallerysports.club',
      PATHAO_PASSWORD: 'env-password',
      PATHAO_STORE_ID: '7788',
    },
  });

  const initialPathao = store.getCarrierStatus('pathao');
  assert.equal(initialPathao.connected, true);
  assert.equal(initialPathao.storeId, '7788');
  assert.equal(initialPathao.clientIdPreview, 'env•••234');

  store.updateCarrierCredentials('redx', {
    environment: 'sandbox',
    accessToken: 'redx-secret-5566',
    webhookSecret: 'hook-8899',
    storeId: '305',
  });
  // Blank secret fields must NOT wipe saved token
  const afterBlank = store.updateCarrierCredentials('redx', {
    environment: 'production',
    accessToken: '',
    storeId: '306',
  });
  assert.equal(afterBlank.connected, true);
  assert.equal(afterBlank.environment, 'production');
  assert.equal(afterBlank.storeId, '306');
  assert.equal(afterBlank.accessTokenPreview, '••••5566');

  // HTTP API test
  const prevAdminPass = process.env.CMS_ADMIN_PASSWORD;
  const prevSecret = process.env.CMS_SESSION_SECRET;
  process.env.CMS_ADMIN_PASSWORD = 'test-admin-password-123';
  process.env.CMS_SESSION_SECRET = 'test-session-secret-xyz';

  const app = express();
  registerApiRoutes(app, { dataDir: tempDir });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // Unauthenticated status call rejected
    const unauth = await fetch(`${base}/api/admin/logistics/status`);
    assert.equal(unauth.status, 401);

    const loginRes = await fetch(`${base}/api/cms-auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'shoikotzaman@gmail.com',
        password: 'test-admin-password-123',
      }),
    });
    const loginData = (await loginRes.json()) as { token: string };
    assert.ok(loginData.token);

    // Admin status exposes masked status only — never raw secrets
    const statusRes = await fetch(`${base}/api/admin/logistics/status`, {
      headers: { Authorization: `Bearer ${loginData.token}` },
    });
    assert.equal(statusRes.status, 200);
    const statusText = await statusRes.text();
    assert.equal(statusText.includes('redx-secret-5566'), false);
    assert.equal(statusText.includes('hook-8899'), false);

    // Create an order and test RedX webhook live status update + public tracker exposure
    await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: 'GS-HOOK-REDX',
        customerName: 'Nadia Rahman',
        email: 'nadia@club.test',
        phone: '+8801711009988',
        address: 'Banani Road 12',
        city: 'Dhaka',
        paymentMethod: 'cod',
        items: DEMO_SEED_ORDERS[0].items,
        subtotal: 1200,
        shipping: 80,
        total: 1280,
      }),
    });

    const badWebhook = await fetch(`${base}/api/webhooks/redx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-redx-signature': 'bad-secret',
      },
      body: JSON.stringify({
        tracking_id: 'RDX-9901',
        merchant_invoice_id: 'GS-HOOK-REDX',
        status: 'delivered',
      }),
    });
    assert.equal(badWebhook.status, 401);

    const validWebhook = await fetch(`${base}/api/webhooks/redx`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-redx-signature': 'hook-8899',
      },
      body: JSON.stringify({
        tracking_id: 'RDX-9901',
        merchant_invoice_id: 'GS-HOOK-REDX',
        status: 'delivered',
        message_en: 'Delivered successfully',
      }),
    });
    assert.equal(validWebhook.status, 200);
    const hookJson = (await validWebhook.json()) as {
      matched: boolean;
      orderStatus: string;
      trackingId: string;
    };
    assert.equal(hookJson.matched, true);
    assert.equal(hookJson.orderStatus, 'Delivered');
    assert.equal(hookJson.trackingId, 'RDX-9901');

    const trackedPublic = await fetch(`${base}/api/orders/track?orderId=GS-HOOK-REDX`);
    assert.equal(trackedPublic.status, 200);
    const trackedJson = (await trackedPublic.json()) as {
      order: { redx?: { trackingId: string; courierStatus: string }; courierProvider?: string };
    };
    assert.equal(trackedJson.order.redx?.trackingId, 'RDX-9901');
    assert.equal(trackedJson.order.courierProvider, 'redx');
  } finally {
    if (prevAdminPass === undefined) delete process.env.CMS_ADMIN_PASSWORD;
    else process.env.CMS_ADMIN_PASSWORD = prevAdminPass;
    if (prevSecret === undefined) delete process.env.CMS_SESSION_SECRET;
    else process.env.CMS_SESSION_SECRET = prevSecret;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

import {
  DEFAULT_LOGISTICS_SETTINGS,
  computeCarrierLogisticsKpis,
  filterOrdersForCourierTable,
} from './orderStatusCore';
import {
  isStorefrontOrAssetCard,
} from './cmsDashboardLogic';

test('Logistics defaults preserve Pathao Store ID 119205, webhook URL, and carrier monitoring KPI/filter logic', () => {
  assert.equal(DEFAULT_LOGISTICS_SETTINGS.pathao.storeId, '119205');
  assert.equal(
    DEFAULT_LOGISTICS_SETTINGS.pathao.webhookUrl,
    'https://galerynew0.vercel.app/api/webhooks/pathao'
  );

  const pathaoDeliveredOrder = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-PTH-DEL',
    customerName: 'Amina Rahman',
    phone: '01711000001',
    city: 'Dhaka',
    total: 2500,
    paymentMethod: 'cod' as const,
    courierProvider: 'pathao' as const,
    status: 'Delivered' as const,
    pathao: {
      consignmentId: 'PTH-DEL-01',
      merchantOrderId: 'GS-PTH-DEL',
      courierStatus: 'Delivered',
      courierStatusLabel: 'Delivered',
      dispatchedAt: '2026-12-10T10:00:00.000Z',
      updatedAt: '2026-12-12T10:00:00.000Z',
      events: [],
    },
  };

  const pathaoTransitOrder = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-PTH-TRN',
    customerName: 'Nabil Hasan',
    phone: '01711000002',
    city: 'Chattogram',
    total: 1800,
    paymentMethod: 'cod' as const,
    courierProvider: 'pathao' as const,
    status: 'In Transit' as const,
    pathao: {
      consignmentId: 'PTH-TRN-02',
      merchantOrderId: 'GS-PTH-TRN',
      courierStatus: 'In_Transit',
      courierStatusLabel: 'In Transit',
      dispatchedAt: '2026-12-13T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
      events: [],
    },
  };

  const readyOrder = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-READY-1',
    customerName: 'Farhana Yasmin',
    phone: '01711000003',
    city: 'Sylhet',
    total: 1100,
    paymentMethod: 'cod' as const,
    status: 'Order Processing' as const,
    pathao: undefined,
    redx: undefined,
  };

  const returnedRedxOrder = {
    ...DEMO_SEED_ORDERS[0],
    orderId: 'GS-RDX-RET',
    customerName: 'Tariq Karim',
    phone: '01711000004',
    city: 'Khulna',
    total: 950,
    paymentMethod: 'cod' as const,
    courierProvider: 'redx' as const,
    status: 'In Transit' as const,
    pathao: undefined,
    redx: {
      trackingId: 'RDX-RET-04',
      merchantOrderId: 'GS-RDX-RET',
      courierStatus: 'Returned',
      courierStatusLabel: 'Returned',
      dispatchedAt: '2026-12-11T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
      events: [],
    },
  };

  const sampleOrders = [
    pathaoDeliveredOrder,
    pathaoTransitOrder,
    readyOrder,
    returnedRedxOrder,
  ];

  // Active Pathao KPI summary
  const pathaoKpi = computeCarrierLogisticsKpis(sampleOrders, 'pathao', true);
  assert.equal(pathaoKpi.totalParcels, 2);
  assert.equal(pathaoKpi.totalOrderValueTaka, 4300);
  assert.equal(pathaoKpi.inTransitCount, 1);
  assert.equal(pathaoKpi.pendingCodValueTaka, 1800);
  assert.equal(pathaoKpi.deliveredCount, 1);
  assert.equal(pathaoKpi.deliveredValueTaka, 2500);
  assert.equal(pathaoKpi.readyCount, 1);
  assert.equal(pathaoKpi.returnedCount, 0);

  // Pathao filters
  assert.equal(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'pathao',
      isActive: true,
      tab: 'all',
      query: '',
    }).length,
    3
  );
  assert.equal(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'pathao',
      isActive: true,
      tab: 'ready',
      query: '',
    }).length,
    1
  );
  assert.equal(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'pathao',
      isActive: true,
      tab: 'in-transit',
      query: '',
    }).length,
    1
  );
  assert.equal(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'pathao',
      isActive: true,
      tab: 'delivered',
      query: '',
    }).length,
    1
  );
  assert.equal(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'pathao',
      isActive: true,
      tab: 'all',
      query: 'Chattogram',
    }).length,
    1
  );

  // Inactive carrier zeros out KPI strip and returns empty parcel list
  const inactiveRedxKpi = computeCarrierLogisticsKpis(sampleOrders, 'redx', false);
  assert.equal(inactiveRedxKpi.totalParcels, 0);
  assert.equal(inactiveRedxKpi.totalOrderValueTaka, 0);
  assert.equal(inactiveRedxKpi.inTransitCount, 0);
  assert.equal(inactiveRedxKpi.pendingCodValueTaka, 0);
  assert.equal(inactiveRedxKpi.deliveredCount, 0);
  assert.equal(inactiveRedxKpi.deliveredValueTaka, 0);
  assert.deepEqual(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'redx',
      isActive: false,
      tab: 'all',
      query: '',
    }),
    []
  );

  // Returned filter when active
  const activeRedxKpi = computeCarrierLogisticsKpis(sampleOrders, 'redx', true);
  assert.equal(activeRedxKpi.returnedCount, 1);
  assert.equal(
    filterOrdersForCourierTable(sampleOrders, {
      carrier: 'redx',
      isActive: true,
      tab: 'returned',
      query: '',
    }).length,
    1
  );
});

test('Settings module routes default to store-settings and exclude product catalog cards', () => {
  const systemMod = getModuleDefinition('system');
  assert.equal(systemMod.label, 'Settings');
  assert.equal(systemMod.defaultSubtab, 'store-settings');

  assert.equal(isStorefrontOrAssetCard({ pageScope: 'shop' }), false);
  assert.equal(isStorefrontOrAssetCard({ pageScope: 'home' }), true);
  assert.equal(isStorefrontOrAssetCard({ pageScope: 'about' }), true);
  assert.equal(isStorefrontOrAssetCard({ pageScope: 'policies' }), true);
  assert.equal(isStorefrontOrAssetCard({ pageScope: 'global' }), true);
});

test('Courier disconnect endpoints clear RedX runtime secrets, enforce Bearer auth, and block inactive dispatch', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-disconnect-test-'));
  const prevAdminPass = process.env.CMS_ADMIN_PASSWORD;
  const prevSecret = process.env.CMS_SESSION_SECRET;
  process.env.CMS_ADMIN_PASSWORD = 'DisconnectTestPass!2026';
  process.env.CMS_SESSION_SECRET = 'disconnect-session-secret';

  const app = express();
  registerApiRoutes(app, { dataDir: tempDir });
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const port = (server.address() as AddressInfo).port;
    const base = `http://127.0.0.1:${port}`;

    // Unauthenticated disconnect rejected
    const unauthDisconnect = await fetch(`${base}/api/admin/logistics/redx/disconnect`, {
      method: 'POST',
    });
    assert.equal(unauthDisconnect.status, 401);

    const loginRes = await fetch(`${base}/api/cms-auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'shoikotzaman@gmail.com',
        password: 'DisconnectTestPass!2026',
      }),
    });
    assert.equal(loginRes.status, 200);
    const { token } = (await loginRes.json()) as { token: string };
    const authHeaders = {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    // Initial status: Pathao Active (default Store ID 119205), RedX Not Active
    const initialStatusRes = await fetch(`${base}/api/admin/logistics/status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(initialStatusRes.status, 200);
    const initialStatus = (await initialStatusRes.json()) as {
      pathao: { active: boolean; storeId: string };
      redx: { active: boolean; connected: boolean };
    };
    assert.equal(initialStatus.pathao.active, true);
    assert.equal(initialStatus.pathao.storeId, '119205');
    assert.equal(initialStatus.redx.active, false);

    // Connect RedX then disconnect RedX
    const saveRedxRes = await fetch(`${base}/api/admin/logistics/redx/credentials`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        environment: 'sandbox',
        accessToken: 'redx-live-token-8888',
        storeId: '501',
      }),
    });
    assert.equal(saveRedxRes.status, 200);
    const savedRedx = (await saveRedxRes.json()) as {
      carrierStatus: { active: boolean; connected: boolean; storeId: string };
    };
    assert.equal(savedRedx.carrierStatus.active, true);
    assert.equal(savedRedx.carrierStatus.storeId, '501');

    const discRedxRes = await fetch(`${base}/api/admin/logistics/redx/disconnect`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(discRedxRes.status, 200);
    const discRedx = (await discRedxRes.json()) as {
      carrierStatus: { active: boolean; connected: boolean; accessTokenPreview: string; storeId: string };
    };
    assert.equal(discRedx.carrierStatus.active, false);
    assert.equal(discRedx.carrierStatus.connected, false);
    assert.equal(discRedx.carrierStatus.accessTokenPreview, '');

    // Booking an order with inactive RedX returns 409 Conflict
    const orderCreateRes = await fetch(`${base}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: 'GS-GUARD-1',
        customerName: 'Rafiul Islam',
        email: 'rafiul@club.test',
        phone: '+8801711223344',
        address: 'House 5, Road 7, Dhanmondi',
        city: 'Dhaka',
        paymentMethod: 'cod',
        items: DEMO_SEED_ORDERS[0].items,
        subtotal: 1200,
        shipping: 80,
        total: 1280,
      }),
    });
    assert.equal(orderCreateRes.status, 201);

    const blockedDispatch = await fetch(`${base}/api/admin/orders/GS-GUARD-1/redx`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({}),
    });
    assert.equal(blockedDispatch.status, 409);

    // Invalid carrier name rejected cleanly
    const invalidCarrier = await fetch(`${base}/api/admin/logistics/unknown/disconnect`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(invalidCarrier.status, 400);
  } finally {
    if (prevAdminPass === undefined) delete process.env.CMS_ADMIN_PASSWORD;
    else process.env.CMS_ADMIN_PASSWORD = prevAdminPass;
    if (prevSecret === undefined) delete process.env.CMS_SESSION_SECRET;
    else process.env.CMS_SESSION_SECRET = prevSecret;
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Hero Cover Slider seeds Slide 1 from backgroundImage, enforces 5-slide cap, 10s default duration, reorder/toggle/delete, and siteData export', () => {
  // 1. Legacy single-image siteData auto-seeds Slide 1, 10s duration, autoPlay true
  const legacyMerged = mergeSiteContent({
    hero: {
      backgroundImage: 'https://cdn.example.com/hero-1.jpg',
    },
  });
  assert.equal(legacyMerged.hero.slideDurationSeconds, DEFAULT_HERO_SLIDE_DURATION_SECONDS);
  assert.equal(legacyMerged.hero.slideDurationSeconds, 10);
  assert.equal(legacyMerged.hero.autoPlaySlider, true);
  const initialSlides = resolveHeroSlides(legacyMerged.hero);
  assert.equal(initialSlides.length, 1);
  assert.equal(initialSlides[0].image, 'https://cdn.example.com/hero-1.jpg');
  assert.equal(initialSlides[0].active, true);

  // 2. Duration clamps cleanly between 3s and 60s
  assert.equal(clampHeroDurationSeconds(undefined), 10);
  assert.equal(clampHeroDurationSeconds(1), 3);
  assert.equal(clampHeroDurationSeconds(120), 60);
  assert.equal(clampHeroDurationSeconds(15), 15);

  // 3. Add up to 5 slides max and reject 6th addition
  let heroState = legacyMerged.hero;
  heroState = addHeroSlide(heroState, 'https://cdn.example.com/hero-2.jpg', 'Banner 2');
  heroState = addHeroSlide(heroState, 'https://cdn.example.com/hero-3.jpg', 'Banner 3');
  heroState = addHeroSlide(heroState, 'https://cdn.example.com/hero-4.jpg', 'Banner 4');
  heroState = addHeroSlide(heroState, 'https://cdn.example.com/hero-5.jpg', 'Banner 5');
  heroState = addHeroSlide(heroState, 'https://cdn.example.com/hero-6.jpg', 'Banner 6');
  assert.equal(heroState.backgroundSlides?.length, MAX_HERO_SLIDES);
  assert.equal(heroState.backgroundSlides?.length, 5);
  assert.equal(getActiveHeroSlides(heroState).length, 5);

  // 4. Reorder Move Up / Move Down and Toggle Active / Hidden
  const secondSlideId = heroState.backgroundSlides![1].id;
  heroState = moveHeroSlide(heroState, secondSlideId, 'up');
  assert.equal(heroState.backgroundSlides![0].id, secondSlideId);
  assert.equal(heroState.backgroundImage, 'https://cdn.example.com/hero-2.jpg');

  heroState = toggleHeroSlideActive(heroState, secondSlideId);
  assert.equal(heroState.backgroundSlides![0].active, false);
  // Active slides drops to 4 and backgroundImage updates to first active slide (hero-1)
  assert.equal(getActiveHeroSlides(heroState).length, 4);
  assert.equal(heroState.backgroundImage, 'https://cdn.example.com/hero-1.jpg');

  // 5. Update slide image & alt, then delete down to 1 minimum
  heroState = updateHeroSlide(heroState, 'hero-slide-1', { alt: 'Updated Hero Alt' });
  assert.equal(
    heroState.backgroundSlides?.find((s) => s.id === 'hero-slide-1')?.alt,
    'Updated Hero Alt'
  );
  for (const s of [...(heroState.backgroundSlides ?? [])]) {
    heroState = deleteHeroSlide(heroState, s.id);
  }
  assert.equal(heroState.backgroundSlides?.length, 1);

  // 6. Round-trip through generateSiteDataFileContent and mergeSiteContent
  const fullContent = mergeSiteContent({
    hero: {
      ...heroState,
      slideDurationSeconds: 12,
      autoPlaySlider: false,
      backgroundSlides: [
        { id: 's1', image: 'https://cdn.example.com/a.jpg', alt: 'A', active: true },
        { id: 's2', image: 'https://cdn.example.com/b.jpg', alt: 'B', active: true },
      ],
    },
  });
  const code = generateSiteDataFileContent(fullContent);
  assert.ok(code.includes('"slideDurationSeconds": 12'));
  assert.ok(code.includes('"autoPlaySlider": false'));
  assert.ok(code.includes('https://cdn.example.com/b.jpg'));
});

test('shouldShowTopOfferMarquee renders Top Offer Marquee Bar exclusively on the home route', () => {
  const baseTexts = ['100% Authentic Sports Gear', 'Fast Shipping Within 72 Hours'];
  assert.equal(
    shouldShowTopOfferMarquee({
      route: 'home',
      showAnnouncementBar: true,
      announcementTexts: baseTexts,
    }),
    true
  );

  // Hidden on all non-home routes
  for (const nonHomeRoute of [
    'about',
    'shop',
    'contact',
    'cms',
    'privacy-policy',
    'delivery-policy',
    'return-policy',
  ]) {
    assert.equal(
      shouldShowTopOfferMarquee({
        route: nonHomeRoute,
        showAnnouncementBar: true,
        announcementTexts: baseTexts,
      }),
      false
    );
  }

  // Respects admin toggle, empty copy, and active flash banner precedence on home
  assert.equal(
    shouldShowTopOfferMarquee({
      route: 'home',
      showAnnouncementBar: false,
      announcementTexts: baseTexts,
    }),
    false
  );
  assert.equal(
    shouldShowTopOfferMarquee({
      route: 'home',
      showAnnouncementBar: true,
      announcementTexts: ['   ', ''],
    }),
    false
  );
  assert.equal(
    shouldShowTopOfferMarquee({
      route: 'home',
      showAnnouncementBar: true,
      announcementTexts: baseTexts,
      showFlashBanner: true,
    }),
    false
  );
});

test('productReviewsLogic builds and parses shareable product URLs safely', () => {
  assert.equal(buildProductPath('gs-jersey-01'), '/shop/gs-jersey-01');
  assert.equal(buildProductPath('  '), '/shop');
  assert.equal(parseProductIdFromPath('/shop/gs-jersey-01'), 'gs-jersey-01');
  assert.equal(parseProductIdFromPath('/shop/gs%20jersey%20pro/'), 'gs jersey pro');
  assert.equal(parseProductIdFromPath('/shop'), null);
  assert.equal(parseProductIdFromPath('/track-order'), null);
});

test('shouldShowApparelSizeGuide detects apparel categories and letter sizes', () => {
  assert.equal(
    shouldShowApparelSizeGuide({
      name: 'Pro Matchday Jersey',
      category: 'Jerseys',
      variants: ['Red', 'Blue'],
    }),
    true
  );
  assert.equal(
    shouldShowApparelSizeGuide({
      name: 'Compression Training Tee',
      category: 'Training Gear',
      variants: ['M', 'L', 'XL'],
    }),
    true
  );
  assert.equal(
    shouldShowApparelSizeGuide({
      name: 'Carbon Badminton Racket',
      category: 'Rackets',
      variants: ['4U G5', '3U G4'],
    }),
    false
  );
});

test('product review validation, insertion, and summary computation work accurately', () => {
  assert.equal(
    validateProductReviewInput({ authorName: 'A', rating: 5, comment: 'Great jersey quality!' }).ok,
    false
  );
  assert.equal(
    validateProductReviewInput({ authorName: 'Tariq', rating: 5, comment: 'Short' }).ok,
    false
  );
  assert.equal(
    validateProductReviewInput({
      authorName: 'Tariq',
      rating: 5,
      comment: 'Breathable fabric and quick delivery!',
    }).ok,
    true
  );

  const empty = computeReviewSummary([]);
  assert.equal(empty.count, 0);
  assert.equal(empty.averageRating, 0);

  let store = addProductReviewRecord(
    {},
    {
      productId: 'p1',
      authorName: 'Tariq',
      rating: 5,
      comment: 'Excellent jersey fit and stitching.',
      sizeFit: 'True to size',
    },
    new Date('2026-12-21T10:00:00Z')
  );
  store = addProductReviewRecord(
    store,
    {
      productId: 'p1',
      authorName: 'Nadia',
      rating: 4,
      comment: 'Comfortable fabric for weekend matches.',
      sizeFit: 'Runs small',
    },
    new Date('2026-12-21T11:00:00Z')
  );

  const summary = computeReviewSummary(store.p1);
  assert.equal(summary.count, 2);
  assert.equal(summary.averageRating, 4.5);
  assert.equal(summary.breakdown[5], 1);
  assert.equal(summary.breakdown[4], 1);
});

test('SITE_DATA homepage sections contain zero leftover Padelon court-booking copy', () => {
  const sectionsToCheck = [
    SITE_DATA.impact,
    SITE_DATA.servicesHeader,
    SITE_DATA.services,
    SITE_DATA.howToJoinHeader,
    SITE_DATA.joinSteps,
    SITE_DATA.whyUs,
    SITE_DATA.testimonials,
    SITE_DATA.faqHeader,
    SITE_DATA.faqs,
    SITE_DATA.aboutPage.storyDescription,
    SITE_DATA.aboutPage.bookTourButtonLabel,
  ];
  const combined = JSON.stringify(sectionsToCheck).replace(/data:image\/[^"']+/g, '[img]');
  assert.equal(
    /padelon|court booking|book a court|padel court|racket rental|book your session/i.test(
      combined
    ),
    false
  );
});

test('Google OAuth state binding, single-use handoff tickets, and strict admin allowlist enforcement work securely', async () => {
  assert.equal(isGoogleOAuthConfigured({}), false);
  assert.equal(
    isGoogleOAuthConfigured({ GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'csec' }),
    true
  );

  // State binding rejects wrong nonce and prevents replay
  const { state, nonce } = createGoogleOAuthState('admin');
  assert.equal(consumeGoogleOAuthState(state, 'wrong-nonce').valid, false);

  const { state: s2, nonce: n2 } = createGoogleOAuthState('admin');
  const first = consumeGoogleOAuthState(s2, n2);
  assert.equal(first.valid, true);
  if (first.valid) assert.equal(first.portal, 'admin');
  assert.equal(consumeGoogleOAuthState(s2, n2).valid, false);

  // Handoff ticket is portal-scoped and single-use
  const ticket = createOAuthHandoff('customer', { token: 'tok-123' });
  assert.equal(consumeOAuthHandoff(ticket, 'admin'), null);
  assert.deepEqual(consumeOAuthHandoff(ticket, 'customer'), { token: 'tok-123' });
  assert.equal(consumeOAuthHandoff(ticket, 'customer'), null);

  // Admin OAuth strictly blocks unauthorized Google emails
  const auth = createCmsAuthService({});
  const denied = auth.issueOAuthSession({ email: 'stranger@gmail.com' });
  assert.equal(denied.ok, false);
  assert.equal(denied.status, 403);
  assert.equal(denied.error, ADMIN_ACCESS_DENIED_MESSAGE);

  const allowed = auth.issueOAuthSession({ email: 'shoikotzaman@gmail.com' });
  assert.equal(allowed.ok, true);
  assert.equal(allowed.email, 'shoikotzaman@gmail.com');
  assert.ok(allowed.token);

  // Customer Google upsert creates profile once and links existing accounts without duplication
  const store = createCustomerStore({}, { initialCustomers: [] });
  const firstCust = await store.upsertGoogleCustomer({
    email: 'buyer@example.com',
    fullName: 'Rafi Ahmed',
  });
  assert.equal(firstCust.ok, true);
  assert.equal(firstCust.status, 201);
  assert.equal(firstCust.customer?.email, 'buyer@example.com');
  assert.equal(firstCust.customer?.fullName, 'Rafi Ahmed');
  assert.equal(store.listPublicAdminCustomers().length, 1);

  const returningCust = await store.upsertGoogleCustomer({
    email: 'BUYER@EXAMPLE.COM',
    fullName: 'Rafi A.',
  });
  assert.equal(returningCust.ok, true);
  assert.equal(returningCust.status, 200);
  assert.equal(returningCust.customer?.id, firstCust.customer?.id);
  assert.equal(store.listPublicAdminCustomers().length, 1);
});

test('Express Google preview routes honor allowlist blocking and auto-register customers', async () => {
  const expressMod = await import('express');
  const os = await import('node:os');
  const pathMod = await import('node:path');
  const fsMod = await import('node:fs');
  const { registerApiRoutes } = await import('../server/apiRouter');

  const tmpDir = fsMod.mkdtempSync(pathMod.join(os.tmpdir(), 'gs-oauth-test-'));
  const prevCid = process.env.GOOGLE_CLIENT_ID;
  const prevSec = process.env.GOOGLE_CLIENT_SECRET;
  const prevPwd = process.env.CMS_ADMIN_PASSWORD;
  const prevNodeEnv = process.env.NODE_ENV;
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
  delete process.env.CMS_ADMIN_PASSWORD;
  process.env.NODE_ENV = 'test';

  const app = expressMod.default();
  registerApiRoutes(app, { dataDir: tmpDir });
  const server = app.listen(0);
  const addr = server.address() as { port: number };
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const statusRes = await fetch(`${base}/api/auth/google/status`);
    const statusBody = (await statusRes.json()) as {
      configured: boolean;
      provider?: string;
      previewAllowed: boolean;
    };
    assert.equal(statusBody.configured, true);
    assert.equal(statusBody.provider, 'firebase');
    assert.equal(statusBody.previewAllowed, false);

    // Firebase Google route rejects missing or forged ID tokens
    const missingTokRes = await fetch(`${base}/api/auth/firebase/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ portal: 'admin', idToken: '' }),
    });
    assert.equal(missingTokRes.status, 400);

    const forgedTokRes = await fetch(`${base}/api/auth/firebase/google`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ portal: 'customer', idToken: 'not.a.jwt' }),
    });
    assert.equal(forgedTokRes.status, 401);

    // Unauthorized email blocked from Studio Admin
    const denyRes = await fetch(`${base}/api/cms-auth/google-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'unauthorized@gmail.com' }),
    });
    assert.equal(denyRes.status, 403);
    const denyBody = (await denyRes.json()) as { error: string };
    assert.equal(denyBody.error, ADMIN_ACCESS_DENIED_MESSAGE);

    // Authorized allowlist email succeeds
    const allowRes = await fetch(`${base}/api/cms-auth/google-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'shoikotzaman@gmail.com' }),
    });
    assert.equal(allowRes.status, 200);
    const allowBody = (await allowRes.json()) as { token: string; email: string };
    assert.ok(allowBody.token);
    assert.equal(allowBody.email, 'shoikotzaman@gmail.com');

    // Customer preview creates real customer linked to /api/admin/customers
    const custRes = await fetch(`${base}/api/customers/google-preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'shopper@gmail.com', fullName: 'Nabila Karim' }),
    });
    assert.equal(custRes.status, 201);

    const listRes = await fetch(`${base}/api/admin/customers`, {
      headers: { Authorization: `Bearer ${allowBody.token}` },
    });
    assert.equal(listRes.status, 200);
    const listBody = (await listRes.json()) as { customers: Array<{ email: string }> };
    assert.ok(listBody.customers.some((c) => c.email === 'shopper@gmail.com'));
  } finally {
    server.close();
    fsMod.rmSync(tmpDir, { recursive: true, force: true });
    if (prevCid === undefined) delete process.env.GOOGLE_CLIENT_ID;
    else process.env.GOOGLE_CLIENT_ID = prevCid;
    if (prevSec === undefined) delete process.env.GOOGLE_CLIENT_SECRET;
    else process.env.GOOGLE_CLIENT_SECRET = prevSec;
    if (prevPwd === undefined) delete process.env.CMS_ADMIN_PASSWORD;
    else process.env.CMS_ADMIN_PASSWORD = prevPwd;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});

test('authShowcaseData supports editing, reordering, toggling, adding/deleting up to 5 slides, and siteData export for Customer & Admin login screens', () => {
  const base = mergeAuthShowcaseConfig(undefined);
  assert.equal(base.customer.slides.length, 3);
  assert.equal(base.admin.slides.length, 3);

  // Add up to MAX_AUTH_SLIDES cap
  let cust = addAuthSlide(base.customer, 'cust');
  cust = addAuthSlide(cust, 'cust');
  assert.equal(cust.slides.length, MAX_AUTH_SLIDES);
  const capped = addAuthSlide(cust, 'cust');
  assert.equal(capped.slides.length, MAX_AUTH_SLIDES);

  // Update text and image
  const targetId = cust.slides[0].id;
  cust = updateAuthSlide(cust, targetId, {
    headline: 'Custom Headline\nLine Two',
    description: 'Custom subtitle',
    image: 'https://cdn.example.com/login-1.jpg',
  });
  assert.equal(cust.slides[0].headline, 'Custom Headline\nLine Two');
  assert.equal(cust.slides[0].image, 'https://cdn.example.com/login-1.jpg');

  // Reorder down
  const moved = moveAuthSlide(cust, targetId, 'down');
  assert.equal(moved.slides[1].id, targetId);

  // Toggle hidden filters out from active slides (keeping at least 1 if all hidden)
  const hidden = toggleAuthSlideActive(moved, targetId);
  assert.equal(getActiveAuthSlides(hidden).some((s) => s.id === targetId), false);

  // Delete reduces count but refuses to drop below 1
  const deleted = deleteAuthSlide(hidden, targetId);
  assert.equal(deleted.slides.length, MAX_AUTH_SLIDES - 1);

  // Persists through mergeSiteContent & generateSiteDataFileContent
  const merged = mergeSiteContent({
    ...DEFAULT_SITE_CONTENT,
    authShowcase: {
      customer: { ...hidden, cardTitle: 'Shopper Sign In' },
      admin: {
        ...DEFAULT_AUTH_SHOWCASE_CONFIG.admin,
        cardTitle: 'Admin Studio Login',
      },
    },
  });
  assert.equal(merged.authShowcase?.customer.cardTitle, 'Shopper Sign In');
  assert.equal(merged.authShowcase?.admin.cardTitle, 'Admin Studio Login');

  const code = generateSiteDataFileContent(merged);
  assert.ok(code.includes('"Shopper Sign In"'));
  assert.ok(code.includes('"Admin Studio Login"'));
  assert.ok(code.includes('https://cdn.example.com/login-1.jpg'));
});

test('verifyFirebaseIdToken validates RS256 signatures, project claims, expiry, and email_verified', async () => {
  const { generateKeyPairSync, createSign } = await import('node:crypto');
  const { verifyFirebaseIdToken } = await import('../server/firebaseVerify.ts');

  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const signJwt = (header: Record<string, unknown>, payload: Record<string, unknown>) => {
    const h = Buffer.from(JSON.stringify(header)).toString('base64url');
    const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const s = createSign('RSA-SHA256');
    s.update(`${h}.${p}`, 'utf8');
    s.end();
    return `${h}.${p}.${s.sign(privateKey).toString('base64url')}`;
  };

  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);
  const certs = { 'test-kid-1': publicKey };
  const basePayload = {
    aud: 'gallery-sports',
    iss: 'https://securetoken.google.com/gallery-sports',
    sub: 'firebase-uid-123',
    iat: nowSec - 10,
    exp: nowSec + 3600,
    email: 'shoikotzaman@gmail.com',
    email_verified: true,
    name: 'Shoikot Zaman',
  };

  // Valid token passes
  const validTok = signJwt({ alg: 'RS256', kid: 'test-kid-1' }, basePayload);
  const okRes = await verifyFirebaseIdToken(validTok, { certsOverride: certs, nowMs });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.identity.email, 'shoikotzaman@gmail.com');
    assert.equal(okRes.identity.uid, 'firebase-uid-123');
    assert.equal(okRes.identity.name, 'Shoikot Zaman');
  }

  // Expired token rejected
  const expTok = signJwt({ alg: 'RS256', kid: 'test-kid-1' }, { ...basePayload, exp: nowSec - 5 });
  const expRes = await verifyFirebaseIdToken(expTok, { certsOverride: certs, nowMs });
  assert.equal(expRes.ok, false);

  // Wrong project rejected
  const wrongAud = signJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { ...basePayload, aud: 'other-project', iss: 'https://securetoken.google.com/other-project' }
  );
  const audRes = await verifyFirebaseIdToken(wrongAud, { certsOverride: certs, nowMs });
  assert.equal(audRes.ok, false);

  // Unverified email rejected
  const unverified = signJwt(
    { alg: 'RS256', kid: 'test-kid-1' },
    { ...basePayload, email_verified: false }
  );
  const unvRes = await verifyFirebaseIdToken(unverified, { certsOverride: certs, nowMs });
  assert.equal(unvRes.ok, false);
  if (!unvRes.ok) assert.equal(unvRes.status, 403);

  // Tampered payload rejected
  const parts = validTok.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({ ...basePayload, email: 'attacker@gmail.com' })
  ).toString('base64url');
  const tamperRes = await verifyFirebaseIdToken(`${parts[0]}.${tamperedPayload}.${parts[2]}`, {
    certsOverride: certs,
    nowMs,
  });
  assert.equal(tamperRes.ok, false);
});

test('shouldTriggerAdminShortcut triggers only on bare Shift+A outside editable elements', () => {
  const nonEditable = { tagName: 'DIV', isContentEditable: false };

  // Valid Shift + A (both cases)
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, target: nonEditable }),
    true
  );
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'a', shiftKey: true, target: nonEditable }),
    true
  );

  // Rejects missing shift, wrong key, repeat, or extra modifiers
  assert.equal(shouldTriggerAdminShortcut({ key: 'a', shiftKey: false, target: nonEditable }), false);
  assert.equal(shouldTriggerAdminShortcut({ key: 'B', shiftKey: true, target: nonEditable }), false);
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, repeat: true, target: nonEditable }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, ctrlKey: true, target: nonEditable }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, altKey: true, target: nonEditable }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, metaKey: true, target: nonEditable }),
    false
  );

  // Strictly ignores editable elements (input, textarea, select, contentEditable, nested inside contentEditable)
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, target: { tagName: 'INPUT' } }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, target: { tagName: 'TEXTAREA' } }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({ key: 'A', shiftKey: true, target: { tagName: 'SELECT' } }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({
      key: 'A',
      shiftKey: true,
      target: { tagName: 'DIV', isContentEditable: true },
    }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut({
      key: 'A',
      shiftKey: true,
      target: {
        tagName: 'SPAN',
        closest: (selector: string) =>
          selector.includes('contenteditable') ? { tagName: 'DIV' } : null,
      },
    }),
    false
  );
  assert.equal(
    shouldTriggerAdminShortcut(
      { key: 'A', shiftKey: true, target: nonEditable },
      { tagName: 'INPUT' }
    ),
    false
  );
});

test('Mixed-media Hero slides normalize image and video slides with poster and optional copy/CTA fields', () => {
  let heroState = mergeSiteContent({
    hero: {
      backgroundImage: 'https://cdn.example.com/poster-1.jpg',
    },
  }).hero;

  heroState = addHeroSlide(
    heroState,
    'https://cdn.example.com/match-highlight.mp4',
    'Match Highlight Reel',
    'video'
  );
  const videoSlideId = heroState.backgroundSlides![1].id;
  heroState = updateHeroSlide(heroState, videoSlideId, {
    poster: 'https://cdn.example.com/video-poster.jpg',
    headline: 'Watch Our Matchday Film',
    subtext: 'Gear tested by top players.',
    ctaText: 'Shop Film Gear',
    ctaLink: '/shop',
  });

  const active = getActiveHeroSlides(heroState);
  assert.equal(active.length, 2);

  const firstMedia = resolveHeroSlideMedia(active[0]);
  assert.equal(firstMedia.type, 'image');
  assert.equal(firstMedia.src, 'https://cdn.example.com/poster-1.jpg');

  const secondMedia = resolveHeroSlideMedia(active[1]);
  assert.equal(secondMedia.type, 'video');
  assert.equal(secondMedia.src, 'https://cdn.example.com/match-highlight.mp4');
  assert.equal(secondMedia.poster, 'https://cdn.example.com/video-poster.jpg');
  assert.equal(active[1].headline, 'Watch Our Matchday Film');
  assert.equal(active[1].ctaText, 'Shop Film Gear');
  assert.equal(active[1].ctaLink, '/shop');

  // Survives siteData export + merge round-trip
  const merged = mergeSiteContent({ hero: heroState });
  const roundTripped = getActiveHeroSlides(merged.hero);
  assert.equal(roundTripped[1].type, 'video');
  assert.equal(roundTripped[1].src, 'https://cdn.example.com/match-highlight.mp4');
  assert.equal(roundTripped[1].poster, 'https://cdn.example.com/video-poster.jpg');
  assert.equal(roundTripped[1].headline, 'Watch Our Matchday Film');
});

test('Checkout fixes: strict BD phone/email validation, stock caps, zone delivery charges, and COD default', () => {
  // 1. Strict Bangladesh 11-digit mobile starting with 01 & valid email
  assert.equal(isValidBangladeshMobile('01'), false);
  assert.equal(isValidBangladeshMobile('0171122334'), false);
  assert.equal(isValidBangladeshMobile('017112233445'), false);
  assert.equal(isValidBangladeshMobile('02711223344'), false);
  assert.equal(isValidBangladeshMobile('+8801711223344'), false);
  assert.equal(isValidBangladeshMobile('0171122334a'), false);
  assert.equal(isValidBangladeshMobile('01711223344'), true);
  assert.equal(isValidBangladeshMobile('01812-345678'), true);

  assert.equal(isValidCheckoutEmail('a'), false);
  assert.equal(isValidCheckoutEmail('a@'), false);
  assert.equal(isValidCheckoutEmail('a@b'), false);
  assert.equal(isValidCheckoutEmail('a@b.c'), false);
  assert.equal(isValidCheckoutEmail('player@gallerysports.bd'), true);

  assert.ok(validateCheckoutField('phone', '01'));
  assert.equal(validateCheckoutField('phone', '01711223344'), undefined);
  assert.ok(validateCheckoutField('email', 'a'));
  assert.equal(validateCheckoutField('email', 'player@gallerysports.bd'), undefined);

  // 2. Cart stock limit caps addCartItem and updateCartQuantity at available stock
  const limitedProduct = {
    ...SHOP_PRODUCTS[0],
    id: 'test-limited-stock',
    price: 500,
    stock: 10,
  };
  let cart = addCartItem([], limitedProduct, 'M', 7);
  assert.equal(cart[0].quantity, 7);
  cart = addCartItem(cart, limitedProduct, 'M', 6);
  assert.equal(cart[0].quantity, 10);
  const maxStock = resolveCartItemMaxStock(cart[0], [limitedProduct]);
  assert.equal(maxStock, 10);
  cart = updateCartQuantity(cart, cart[0].key, 1, maxStock);
  assert.equal(cart[0].quantity, 10);
  cart = updateCartQuantity(cart, cart[0].key, -1, maxStock);
  assert.equal(cart[0].quantity, 9);

  // Out-of-stock product cannot be added
  const oosProduct = { ...limitedProduct, id: 'test-oos', stock: 0 };
  assert.equal(addCartItem([], oosProduct, 'M', 1).length, 0);

  // 3. Delivery charge changes by district (Inside Dhaka vs Outside Dhaka)
  assert.equal(BANGLADESH_DISTRICTS.length, 64);
  const dhakaZone = resolveZoneShippingFee('Dhaka', DEFAULT_SHIPPING_SETTINGS);
  const chattogramZone = resolveZoneShippingFee('Chattogram', DEFAULT_SHIPPING_SETTINGS);
  assert.equal(dhakaZone.zoneLabel, 'Inside Dhaka');
  assert.equal(dhakaZone.fee, 80);
  assert.equal(chattogramZone.zoneLabel, 'Outside Dhaka');
  assert.equal(chattogramZone.fee, 150);

  const dhakaSummary = resolveCartSummaryWithPromotions({
    items: [{ price: 500, quantity: 1 }],
    shippingFeeOverride: dhakaZone.fee,
  });
  const chattogramSummary = resolveCartSummaryWithPromotions({
    items: [{ price: 500, quantity: 1 }],
    shippingFeeOverride: chattogramZone.fee,
  });
  assert.equal(dhakaSummary.shipping, 80);
  assert.equal(dhakaSummary.total, 580);
  assert.equal(chattogramSummary.shipping, 150);
  assert.equal(chattogramSummary.total, 650);

  // 4. Server sanitize defaults missing paymentMethod to COD
  const store = createOrderStore({ initialOrders: [] });
  const created = store.createOrder({
    orderId: 'GS-9991',
    customerName: 'Rafiq Islam',
    email: 'rafiq@example.com',
    phone: '01711223344',
    address: 'House 12, Agrabad',
    city: 'Chattogram',
    items: [{ productId: limitedProduct.id, name: limitedProduct.name, variant: 'M', price: 500, quantity: 1 }],
    subtotal: 500,
    shipping: 150,
    total: 650,
  });
  assert.ok(created);
  assert.equal(created.paymentMethod, 'cod');
});

test('Shop UX fixes: explicit clothing size selection, size guide L/XL/XXL only, and Outdoor Games category split', () => {
  // 1. Clothing products with L/XL/XXL require explicit size selection
  const speedoShirt = DEFAULT_SITE_CONTENT.shopPage.products.find(
    (p) => p.id === 'custom-product-1796923212530'
  );
  assert.ok(speedoShirt);
  assert.equal(requiresExplicitSizeSelection(speedoShirt), true);

  // Single-variant accessories do not force size selection; multi-size items (including Small/Medium/Large) do
  const tennisBall = DEFAULT_SITE_CONTENT.shopPage.products.find(
    (p) => p.id === 'custom-product-1796665007215'
  );
  assert.ok(tennisBall);
  assert.equal(requiresExplicitSizeSelection(tennisBall), false);
  assert.equal(
    requiresExplicitSizeSelection({
      name: 'UB Folding Magnetic Chess Board',
      category: 'outdoor',
      variants: ['Small', 'Medium', 'Large'],
    }),
    true
  );

  // 2. Size guides exclude unsold S and M rows and keep L, XL, XXL
  assert.deepEqual(
    APPAREL_SIZE_CHART.map((row) => row.size),
    ['L', 'XL', 'XXL']
  );
  assert.deepEqual(
    BOTTOMS_SIZE_CHART.map((row) => row.size),
    ['L', 'XL', 'XXL']
  );

  // 3. Indoor Games has no mention of football or tennis balls; Dunlop tennis ball is in Outdoor Games
  const indoorGames = DEFAULT_SITE_CONTENT.shopPage.categories.find(
    (c) => c.label === 'Indoor Games'
  );
  assert.ok(indoorGames);
  assert.equal(/football/i.test(indoorGames.description), false);
  assert.equal(/tennis\s+ball/i.test(indoorGames.description), false);

  const outdoorGames = DEFAULT_SITE_CONTENT.shopPage.categories.find(
    (c) => c.id === 'outdoor-games'
  );
  assert.ok(outdoorGames);
  assert.equal(outdoorGames.label, 'Outdoor Games');
  assert.equal(tennisBall.category, 'outdoor-games');
});

test('Search synonyms, global price sorting, dynamic price filters, and Taka formatting', () => {
  const catalog = DEFAULT_SITE_CONTENT.shopPage.products;

  // 1. Bangla/Banglish synonym map returns the same clothing products for jersey, jarsi, and জার্সি
  assert.ok(Array.isArray(SEARCH_SYNONYM_GROUPS.jersey));
  const jerseyIds = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'featured',
    query: 'jersey',
  })
    .map((p) => p.id)
    .sort();
  const jarsiIds = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'featured',
    query: 'jarsi',
  })
    .map((p) => p.id)
    .sort();
  const banglaIds = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'featured',
    query: 'জার্সি',
  })
    .map((p) => p.id)
    .sort();
  assert.ok(jerseyIds.length >= 3);
  assert.deepEqual(jarsiIds, jerseyIds);
  assert.deepEqual(banglaIds, jerseyIds);

  // Normal English search continues to match exact product names
  const dunlopMatches = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'featured',
    query: 'dunlop',
  });
  assert.ok(dunlopMatches.some((p) => /dunlop/i.test(p.name)));
  const unoMatches = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'featured',
    query: 'uno',
  });
  assert.ok(unoMatches.length >= 3);

  // 2. Price sort orders ALL products across categories in a single unified list
  const asc = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'price-asc',
    query: '',
  });
  const desc = queryProducts(catalog, {
    category: 'all',
    priceRange: 'all',
    sortBy: 'price-desc',
    query: '',
  });
  assert.equal(asc.length, catalog.length);
  assert.equal(desc.length, catalog.length);
  for (let i = 1; i < asc.length; i += 1) {
    assert.ok(asc[i].price >= asc[i - 1].price);
    assert.ok(desc[i].price <= desc[i - 1].price);
  }
  assert.equal(asc[0].price, 100);
  assert.equal(desc[0].price, 950);

  // 3. Dynamic price filters derive from real product prices and never include empty ranges
  const priceFilters = buildDynamicPriceFilters(catalog);
  assert.ok(priceFilters.length >= 3);
  assert.equal(priceFilters[0].id, 'all');
  for (const pf of priceFilters) {
    assert.equal(/Under ৳50/i.test(pf.label), false);
    const matching = queryProducts(catalog, {
      category: 'all',
      priceRange: pf,
      sortBy: 'featured',
      query: '',
    });
    assert.ok(matching.length >= 1, `Expected price filter "${pf.label}" to match at least 1 product`);
  }

  // 4. Taka formatting adds thousand separators cleanly without changing values
  assert.equal(formatTakaPrice(12650), '৳12,650');
  assert.equal(formatTakaPrice(450), '৳450');
  assert.equal(formatTakaPrice(0), '৳0');
  assert.equal(formatTakaPrice(12650.5), '৳12,650.50');
});










