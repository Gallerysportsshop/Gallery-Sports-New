import { ASSETS } from './padelonData';

export type ShopCategoryId = string;

export interface ShopCategoryMeta {
  id: ShopCategoryId;
  number: string;
  label: string;
  description: string;
}

export interface HubLocation {
  id: string;
  name: string;
  city: string;
  address?: string;
}

export const DEFAULT_HUBS: HubLocation[] = [
  {
    id: 'dhaka-central',
    name: 'Dhaka Central Hub',
    city: 'Dhaka',
    address: 'Banani & Gulshan Dispatch Center',
  },
  {
    id: 'uttara-hub',
    name: 'Uttara Hub',
    city: 'Dhaka',
    address: 'Sector 7 Fulfillment Point',
  },
  {
    id: 'dhanmondi-hub',
    name: 'Dhanmondi Hub',
    city: 'Dhaka',
    address: 'Satmasjid Road Pickup Hub',
  },
  {
    id: 'chattogram-hub',
    name: 'Chattogram Hub',
    city: 'Chattogram',
    address: 'GEC Circle Regional Hub',
  },
];

export interface ShopProduct {
  id: string;
  name: string;
  sku?: string;
  category: ShopCategoryId;
  edition: string;
  price: number;
  compareAtPrice?: number;
  discountPercent?: number;
  weight?: number;
  weightUnit?: 'g' | 'kg';
  dimensions?: string;
  variantDimensions?: Record<string, string>;
  seoTitle?: string;
  seoDescription?: string;
  variantPrices?: Record<string, number>;
  variantStock?: Record<string, number>;
  image: string;
  imageFit?: 'cover' | 'contain';
  objectPosition?: string;
  imageTransform?: string;
  variants: string[];
  description: string;
  specs: string[];
  stock?: number;
  featured?: boolean;
  hubId?: string;
  hubStock?: Record<string, number>;
}

export interface BundleCartComponent {
  productId: string;
  name: string;
  variant: string;
  unitPrice: number;
  quantity: number;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  category: ShopCategoryId;
  variant: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  image: string;
  quantity: number;
  bundleId?: string;
  bundleTitle?: string;
  bundleItems?: BundleCartComponent[];
}

export interface CheckoutFormValues {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  area?: string;
  zone?: string;
  city: string;
  cityId?: number;
  zoneId?: number;
  areaId?: number;
  notes?: string;
  paymentMethod: 'card' | 'cod';
}

export interface CheckoutFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  address?: string;
  area?: string;
  zone?: string;
  city?: string;
}

export interface OrderConfirmation {
  orderId: string;
  customerName: string;
  email: string;
  phone?: string;
  address: string;
  area?: string;
  zone?: string;
  city: string;
  pathaoCityId?: number;
  pathaoZoneId?: number;
  pathaoAreaId?: number;
  notes?: string;
  paymentMethod: 'card' | 'cod';
  items: CartItem[];
  subtotal: number;
  shipping: number;
  shippingSource?: 'pathao-api' | 'fallback';
  shippingWeightKg?: number;
  total: number;
  placedAt: string;
  couponCode?: string;
  couponDiscount?: number;
  discountAmount?: number;
  discountLabel?: string;
  clientRequestId?: string;
  redeemPoints?: number;
  loyaltyPointsEarned?: number;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscount?: number;
  loyaltyEarnStatus?: 'pending' | 'credited' | 'voided' | 'reversed';
  loyaltyRedeemStatus?: 'none' | 'reserved' | 'restored' | 'consumed';
  loyaltyBalanceAfterOrder?: number;
  channel?: 'Online Store' | 'WhatsApp' | 'Facebook' | 'Phone Call';
  paymentStatus?: 'Paid' | 'Pending' | 'Refunded';
  fulfillmentStatus?: 'Unfulfilled' | 'Fulfilled' | 'Partial' | 'Restocked';
  deliveryMethod?:
    | 'Pathao Express'
    | 'RedX Express'
    | 'Inside Dhaka'
    | 'Outside Dhaka'
    | 'Hub Pickup';
}

export const SHOP_ASSETS = {
  heroGear: '/src/assets/images/shop_hero_gear_1796310422718.jpg',
  jerseyMatch: '/src/assets/images/product_jersey_match_1796310424484.jpg',
  jerseyTraining: '/src/assets/images/product_jersey_training_1796310423800.jpg',
  accessoriesKit: '/src/assets/images/product_accessories_kit_1796310425106.jpg',
  indoorGames: '/src/assets/images/product_indoor_games_1796310425314.jpg',
  outdoorGames: '/src/assets/images/product_outdoor_games_1796310425790.jpg',
} as const;

export const SHOP_CATEGORIES: ShopCategoryMeta[] = [
  {
    id: 'jersey',
    number: '01',
    label: 'Jersey',
    description:
      'Featherweight match kits and breathable training jerseys tailored for full shoulder rotation.',
  },
  {
    id: 'accessories',
    number: '02',
    label: 'Sports Accessories',
    description:
      'Tour duffle bags, tackified carbon overgrips, insulated bottles, and court essentials.',
  },
  {
    id: 'indoor',
    number: '03',
    label: 'Indoor Games',
    description:
      'Tournament-grade table tennis paddles, ultralight badminton rackets, and indoor rally sets.',
  },
  {
    id: 'outdoor',
    number: '04',
    label: 'Outdoor Games',
    description:
      'Championship padel rackets, match footballs, pickleball sets, and sun-ready court gear.',
  },
];

export const SHOP_PRODUCTS: ShopProduct[] = [
  // 01. Jersey
  {
    id: 'padelon-navy-match-jersey',
    name: 'Padelon® Match Pro Jersey',
    category: 'jersey',
    edition: 'Tournament Cut',
    price: 58,
    image: SHOP_ASSETS.jerseyMatch,
    variants: ['S', 'M', 'L', 'XL'],
    description:
      'Signature deep navy technical match jersey with electric lime collar trim and moisture-wicking micro-mesh back panel.',
    specs: ['135gsm laser-perforated knit', '4-way mechanical stretch', 'Anti-chafe flatlock seams'],
  },
  {
    id: 'padelon-cobalt-training-kit',
    name: 'AeroFlow Training Jersey',
    category: 'jersey',
    edition: 'Court Series',
    price: 48,
    image: SHOP_ASSETS.jerseyTraining,
    variants: ['S', 'M', 'L', 'XL'],
    description:
      'Crisp white and royal blue paneled training top engineered for rapid sweat evaporation during high-intensity drills.',
    specs: ['Quick-dry breathable weave', 'Raglan shoulder articulation', 'UPF 40+ sun protection'],
  },
  {
    id: 'padelon-apex-club-tee',
    name: 'Club Horizon Warmup Tee',
    category: 'jersey',
    edition: 'Limited Run',
    price: 64,
    image: SHOP_ASSETS.heroGear,
    objectPosition: '82% 46%',
    imageTransform: 'scale(1.65)',
    variants: ['S', 'M', 'L', 'XL'],
    description:
      'Contrast navy and neon lime club jersey worn by Padelon academy coaches across regional league fixtures.',
    specs: ['Dual-zone ventilation', 'Recycled performance poly', 'Tailored athletic drape'],
  },

  // 02. Sports Accessories
  {
    id: 'padelon-carbon-grip-pack',
    name: 'Carbon Tack Overgrip Trio',
    category: 'accessories',
    edition: 'Pro Accessory',
    price: 18,
    variantPrices: {
      '3-Pack': 18,
      '6-Pack': 32,
    },
    image: SHOP_ASSETS.accessoriesKit,
    objectPosition: '60% 64%',
    imageTransform: 'scale(2.1)',
    variants: ['3-Pack', '6-Pack'],
    description:
      'Micro-textured cushioned carbon overgrips that lock racket feel in humid or fast-paced match conditions.',
    specs: ['0.6mm shock absorption layer', 'Sweat-resistant PU coat', 'Includes finishing tape'],
  },
  {
    id: 'padelon-thermal-flask-kit',
    name: 'Court Hydration & Band Kit',
    category: 'accessories',
    edition: 'Everyday Gear',
    price: 36,
    variantPrices: {
      '750ml Set': 36,
      '1L Set': 44,
    },
    image: SHOP_ASSETS.accessoriesKit,
    objectPosition: '20% 52%',
    imageTransform: 'scale(1.85)',
    variants: ['750ml Set', '1L Set'],
    description:
      'Matte navy vacuum-insulated stainless flask paired with high-absorption charcoal knit wristbands and perforated cap.',
    specs: ['24h cold retention', 'Double-wall 18/8 steel', 'Breathable micro-rib bands'],
  },
  {
    id: 'padelon-tour-duffle-bag',
    name: 'Club Heritage Court Duffle',
    category: 'accessories',
    edition: 'Travel Grade',
    price: 125,
    variantPrices: {
      '38L': 125,
      '48L': 149,
    },
    image: SHOP_ASSETS.heroGear,
    objectPosition: '14% 58%',
    imageTransform: 'scale(1.55)',
    variants: ['38L', '48L'],
    description:
      'Structured water-repellent travel bag with dedicated padded racket sleeve, ventilated shoe pocket, and leather trim.',
    specs: ['Thermal-lined racket bay', 'Separate vented shoe tunnel', 'Padded detachable strap'],
  },

  // 03. Indoor Games
  {
    id: 'padelon-carbon-tt-set',
    name: 'Velocity 7-Ply Table Tennis Duo',
    category: 'indoor',
    edition: 'Indoor Pro',
    price: 74,
    image: SHOP_ASSETS.indoorGames,
    objectPosition: '22% 58%',
    imageTransform: 'scale(1.75)',
    variants: ['Flared Grip', 'Straight Grip'],
    description:
      'Two 7-ply carbon-reinforced paddles with high-spin competition rubbers and six seamless 3-star indoor match balls.',
    specs: ['Dual carbon-fiber core', '2.0mm ITTF-profile sponge', '6x ABS 40+ 3-star balls'],
  },
  {
    id: 'padelon-aero-badminton-racket',
    name: 'FeatherLite Nano Badminton Set',
    category: 'indoor',
    edition: 'Indoor Court',
    price: 92,
    image: SHOP_ASSETS.indoorGames,
    objectPosition: '82% 52%',
    imageTransform: 'scale(1.65)',
    variants: ['4U (82g)', '3U (86g)'],
    description:
      'Ultralight high-modulus graphite frame pre-strung at 24 lbs with a tube of tournament natural feather shuttlecocks.',
    specs: ['High-tension isometric head', 'Aerodynamic shaft whip', 'Includes 6 feather shuttles'],
  },
  {
    id: 'padelon-indoor-academy-pack',
    name: 'All-Weather Indoor Practice Balls',
    category: 'indoor',
    edition: 'Clinic Pack',
    price: 29,
    variantPrices: {
      '3-Ball Tube': 29,
      '12-Ball Case': 96,
    },
    image: ASSETS.racketCourt,
    objectPosition: '50% 62%',
    variants: ['3-Ball Tube', '12-Ball Case'],
    description:
      'Precision-pressurized indoor court balls engineered for consistent bounce velocity on panoramic glass courts.',
    specs: ['High-density woven felt', 'Uniform pressure core', 'Resealable travel tube'],
  },

  // 04. Outdoor Games
  {
    id: 'padelon-apex-carbon-racket',
    name: 'Apex 12K Carbon Padel Racket',
    category: 'outdoor',
    edition: 'Flagship Frame',
    price: 185,
    image: SHOP_ASSETS.heroGear,
    objectPosition: '49% 42%',
    imageTransform: 'scale(1.55)',
    variants: ['360g Control', '375g Power'],
    description:
      'Teardrop 12K braided carbon padel racket balancing crisp volley responsiveness with explosive overhead smash power.',
    specs: ['12K aerospace carbon face', 'Multi-EVA hybrid core', '3D sand-grit spin finish'],
  },
  {
    id: 'padelon-tempest-match-football',
    name: 'Tempest Pro Match Football',
    category: 'outdoor',
    edition: 'Size 5 Official',
    price: 44,
    image: SHOP_ASSETS.outdoorGames,
    objectPosition: '38% 28%',
    imageTransform: 'scale(1.75)',
    variants: ['Size 5', 'Size 4'],
    description:
      'Hand-stitched PU outdoor match football offering true flight stability across natural grass and artificial turf.',
    specs: ['32-panel aero geometry', 'Butyl air-lock bladder', 'Water-sealed outer shell'],
  },
  {
    id: 'padelon-orbit-pickleball-duo',
    name: 'Orbit Composite Pickleball Set',
    category: 'outdoor',
    edition: 'Outdoor Social',
    price: 88,
    image: SHOP_ASSETS.outdoorGames,
    objectPosition: '82% 54%',
    imageTransform: 'scale(1.7)',
    variants: ['2 Paddles + 4 Balls'],
    description:
      'Dual honeycomb composite pickleball paddles with cushioned octagon grips and high-visibility perforated outdoor balls.',
    specs: ['Polymer honeycomb core', 'Raw carbon spin texture', 'Edge-guard bumper shield'],
  },
];

export type PriceRangeFilter = 'all' | 'under-50' | '50-100' | 'over-100' | (string & {});
export type SortOption = 'featured' | 'price-asc' | 'price-desc';

export interface DynamicPriceFilter {
  id: string;
  label: string;
  min?: number;
  max?: number;
  count: number;
}

export const FREE_SHIPPING_THRESHOLD = 80;
export const STANDARD_SHIPPING_FEE = 8;

/**
 * Format a Taka amount with English thousand separators (e.g. 12650 -> "৳12,650").
 * Preserves non-zero decimal amounts (e.g. 12650.5 -> "৳12,650.50") without changing values.
 */
export function formatTakaPrice(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safe - Math.round(safe)) > 0.004;
  return `৳${safe.toLocaleString('en-US', hasDecimals
    ? { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { maximumFractionDigits: 0 }
  )}`;
}

/**
 * Central Bangla / Banglish / English search synonym map.
 * To add more synonyms later, add a word to an existing array or add a new group below.
 * Matching is case-insensitive and applies across product name, category, edition, and description.
 */
export const SEARCH_SYNONYM_GROUPS: Record<string, readonly string[]> = {
  jersey: [
    'jersey',
    'jarsi',
    'jersy',
    'jarsey',
    'জার্সি',
    'জারসি',
    'shirt',
    't-shirt',
    'tshirt',
    'tee',
    'compression',
    'clothing',
    'apparel',
  ],
  shorts: ['shorts', 'short', 'half pant', 'শর্টস', 'হাফ প্যান্ট'],
  leggings: ['leggings', 'legging', 'tights', 'লেগিংস', 'টাইটস'],
  tableTennis: [
    'table tennis',
    'ping pong',
    'tt',
    'bat',
    'paddle',
    'racket',
    'টেবিল টেনিস',
    'ব্যাট',
    'পিং পং',
  ],
  tennisBall: ['tennis ball', 'tennis', 'ball', 'bol', 'টেনিস বল', 'টেনিস', 'বল'],
  uno: ['uno', 'card', 'cards', 'card game', 'ইউনো', 'তাস', 'কার্ড গেম'],
  chess: ['chess', 'board game', 'দাবা'],
  indoor: ['indoor', 'ইনডোর'],
  outdoor: ['outdoor', 'আউটডোর'],
};

/**
 * Expands a raw search query into normalized match terms using SEARCH_SYNONYM_GROUPS.
 * Preserves exact substring matching for normal English queries.
 */
export function expandSearchTerms(rawQuery: string): string[] {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  if (!normalizedQuery) return [];

  const expanded = new Set<string>([normalizedQuery]);
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);

  for (const group of Object.values(SEARCH_SYNONYM_GROUPS)) {
    const normalizedGroup = group.map((term) => term.toLowerCase());
    const matchesGroup = normalizedGroup.some((term) => {
      if (normalizedQuery === term) return true;
      if (queryTokens.includes(term)) return true;
      // Match multi-word or Bangla/Banglish phrase substrings cleanly
      if (term.length >= 3 && normalizedQuery.includes(term)) return true;
      return false;
    });
    if (matchesGroup) {
      for (const term of normalizedGroup) {
        expanded.add(term);
      }
    }
  }

  return Array.from(expanded);
}

function roundToNiceStep(value: number, step: number): number {
  if (step <= 0) return Math.round(value);
  return Math.round(value / step) * step;
}

function choosePriceStep(span: number): number {
  if (span <= 300) return 50;
  if (span <= 1200) return 100;
  if (span <= 3000) return 250;
  if (span <= 8000) return 500;
  if (span <= 20000) return 1000;
  if (span <= 50000) return 2500;
  return 5000;
}

/**
 * Checks whether a product price falls inside a dynamic or legacy price range filter.
 */
export function matchesPriceRange(
  price: number,
  priceRange: PriceRangeFilter | Pick<DynamicPriceFilter, 'id' | 'min' | 'max'>,
  availableFilters?: readonly DynamicPriceFilter[]
): boolean {
  if (!priceRange || priceRange === 'all') return true;

  if (typeof priceRange === 'object') {
    if (typeof priceRange.min === 'number' && price < priceRange.min) return false;
    if (typeof priceRange.max === 'number' && price > priceRange.max) return false;
    return true;
  }

  // Legacy static IDs (kept for backward compatibility)
  if (priceRange === 'under-50') return price < 50;
  if (priceRange === '50-100') return price >= 50 && price <= 100;
  if (priceRange === 'over-100') return price > 100;

  if (availableFilters) {
    const found = availableFilters.find((f) => f.id === priceRange);
    if (found) {
      return matchesPriceRange(price, found);
    }
  }

  // Fallback parser for dynamic range IDs: "range-lt-300", "range-300-600", "range-gt-600"
  const ltMatch = priceRange.match(/^range-lt-(\d+)$/);
  if (ltMatch) return price < Number(ltMatch[1]);
  const gtMatch = priceRange.match(/^range-gt-(\d+)$/);
  if (gtMatch) return price > Number(gtMatch[1]);
  const midMatch = priceRange.match(/^range-(\d+)-(\d+)$/);
  if (midMatch) {
    const min = Number(midMatch[1]);
    const max = Number(midMatch[2]);
    return price >= min && price <= max;
  }

  return true;
}

/**
 * Generates realistic, non-empty price filter options from the actual min/max product prices.
 * Every returned bracket is guaranteed to match at least one product.
 */
export function buildDynamicPriceFilters(
  products: readonly (Pick<ShopProduct, 'price' | 'variantPrices'> & { variants?: readonly string[] })[]
): DynamicPriceFilter[] {
  const prices = products
    .map((p) => Number(resolveDefaultProductPrice(p)))
    .filter((p) => Number.isFinite(p) && p >= 0)
    .sort((a, b) => a - b);

  const allOption: DynamicPriceFilter = {
    id: 'all',
    label: 'Any price',
    count: products.length,
  };

  if (prices.length === 0) return [allOption];

  const minPrice = prices[0];
  const maxPrice = prices[prices.length - 1];
  if (minPrice === maxPrice) return [allOption];

  const span = maxPrice - minPrice;
  const step = choosePriceStep(span);

  // Split into 3 clean rounded brackets based on real catalog prices
  let b1 = roundToNiceStep(minPrice + span / 3, step);
  let b2 = roundToNiceStep(minPrice + (span * 2) / 3, step);

  if (b1 <= minPrice) b1 = minPrice + step;
  if (b2 <= b1) b2 = b1 + step;
  if (b2 >= maxPrice) b2 = Math.max(b1 + step, roundToNiceStep(maxPrice - span / 4, step));

  // If rounding collapses boundaries too tightly, fall back to a clean 2-way split
  const rawBuckets: Array<{ id: string; label: string; min?: number; max?: number }> =
    b1 < b2 && b1 > minPrice && b2 < maxPrice
      ? [
          {
            id: `range-lt-${b1}`,
            label: `Under ${formatTakaPrice(b1)}`,
            max: b1 - 0.0001,
          },
          {
            id: `range-${b1}-${b2}`,
            label: `${formatTakaPrice(b1)} – ${formatTakaPrice(b2)}`,
            min: b1,
            max: b2,
          },
          {
            id: `range-gt-${b2}`,
            label: `Over ${formatTakaPrice(b2)}`,
            min: b2 + 0.0001,
          },
        ]
      : (() => {
          const mid = roundToNiceStep((minPrice + maxPrice) / 2, step);
          const pivot = mid > minPrice && mid <= maxPrice ? mid : Math.ceil((minPrice + maxPrice) / 2);
          return [
            {
              id: `range-lt-${pivot}`,
              label: `Under ${formatTakaPrice(pivot)}`,
              max: pivot - 0.0001,
            },
            {
              id: `range-${pivot}-${Math.ceil(maxPrice)}`,
              label: `${formatTakaPrice(pivot)} & above`,
              min: pivot,
            },
          ];
        })();

  const nonEmptyBuckets: DynamicPriceFilter[] = rawBuckets
    .map((bucket) => ({
      ...bucket,
      count: prices.filter((p) => matchesPriceRange(p, bucket)).length,
    }))
    .filter((bucket) => bucket.count > 0);

  // Only show price brackets when they actually subdivide the catalog (>1 option)
  if (nonEmptyBuckets.length <= 1) {
    return [allOption];
  }

  return [allOption, ...nonEmptyBuckets];
}

export function filterProducts(
  products: ShopProduct[],
  category: ShopCategoryId | 'all',
  query: string
): ShopProduct[] {
  const expandedTerms = expandSearchTerms(query);
  return products.filter((item) => {
    const matchesCategory = category === 'all' || item.category === category;
    if (!matchesCategory) return false;
    if (expandedTerms.length === 0) return true;
    const searchableText = `${item.name} ${item.edition} ${item.description} ${item.category}`.toLowerCase();
    return expandedTerms.some((term) => searchableText.includes(term));
  });
}

export function queryProducts(
  products: ShopProduct[],
  options: {
    category: ShopCategoryId | 'all';
    priceRange: PriceRangeFilter | DynamicPriceFilter;
    sortBy: SortOption;
    query: string;
  }
): ShopProduct[] {
  const baseFiltered = filterProducts(products, options.category, options.query).filter((item) =>
    matchesPriceRange(resolveDefaultProductPrice(item), options.priceRange)
  );

  if (options.sortBy === 'price-asc') {
    return [...baseFiltered].sort(
      (a, b) => resolveDefaultProductPrice(a) - resolveDefaultProductPrice(b)
    );
  }
  if (options.sortBy === 'price-desc') {
    return [...baseFiltered].sort(
      (a, b) => resolveDefaultProductPrice(b) - resolveDefaultProductPrice(a)
    );
  }
  return baseFiltered;
}

export const SIZE_VARIANT_ORDER: readonly string[] = [
  'xxs',
  'xs',
  's',
  'm',
  'l',
  'xl',
  'xxl',
  'xxxl',
  '2xl',
  '3xl',
  '4xl',
  'small',
  'medium',
  'large',
];

export function getSmallestVariant(variants: readonly string[]): string | undefined {
  if (variants.length === 0) return undefined;
  let best = variants[0];
  let bestRank = SIZE_VARIANT_ORDER.indexOf(best.trim().toLowerCase());
  for (let i = 1; i < variants.length; i += 1) {
    const candidate = variants[i];
    const rank = SIZE_VARIANT_ORDER.indexOf(candidate.trim().toLowerCase());
    if (rank !== -1 && (bestRank === -1 || rank < bestRank)) {
      best = candidate;
      bestRank = rank;
    }
  }
  return best;
}

export function resolveProductPrice(
  product: Pick<ShopProduct, 'price' | 'variantPrices'>,
  variant?: string
): number {
  if (variant && product.variantPrices && Object.prototype.hasOwnProperty.call(product.variantPrices, variant)) {
    const customPrice = product.variantPrices[variant];
    if (typeof customPrice === 'number' && Number.isFinite(customPrice) && customPrice >= 0) {
      return customPrice;
    }
  }
  return product.price;
}

/**
 * Returns the canonical display/sort/filter price for a product:
 * always the smallest selectable size's price when variants exist.
 */
export function resolveDefaultProductPrice(
  product: Pick<ShopProduct, 'price' | 'variantPrices'> & { variants?: readonly string[] }
): number {
  const smallest = product.variants ? getSmallestVariant(product.variants) : undefined;
  return resolveProductPrice(product, smallest);
}

export const DEFAULT_WHATSAPP_ORDER_NUMBER = '+880 1753-557125';

export function buildWhatsAppTeamKitsUrl(
  phoneNumber = DEFAULT_WHATSAPP_ORDER_NUMBER,
  message = 'Hello Gallery Sports, I would like to inquire about Custom Team Kits.'
): string {
  const digits = phoneNumber.replace(/[^0-9]/g, '');
  const cleanDigits = digits || '8801753557125';
  const textParam = message.trim() ? `?text=${encodeURIComponent(message.trim())}` : '';
  return `https://wa.me/${cleanDigits}${textParam}`;
}

export const DEFAULT_ADMIN_PRODUCT_STOCK = 10;

export function resolveProductStock(product: Pick<ShopProduct, 'stock'>): number | null {
  if (typeof product.stock === 'number' && Number.isFinite(product.stock)) {
    return Math.max(0, Math.floor(product.stock));
  }
  return null;
}

/**
 * Resolves available stock for a specific variant/size.
 * Uses per-size `variantStock` when populated; otherwise falls back to the product's total `stock`,
 * and finally to the existing admin default total (10) so storefront stock count and cart cap are never unlimited.
 */
export function resolveVariantStock(
  product: Pick<ShopProduct, 'stock' | 'variantStock'>,
  variant?: string
): number {
  const stockMap = product.variantStock;
  if (variant && stockMap && typeof stockMap === 'object') {
    const trimmed = variant.trim();
    const direct =
      stockMap[variant] ??
      stockMap[trimmed] ??
      Object.entries(stockMap).find(
        ([k]) => k.trim().toLowerCase() === trimmed.toLowerCase()
      )?.[1];
    if (typeof direct === 'number' && Number.isFinite(direct) && direct >= 0) {
      return Math.floor(direct);
    }
  }
  return resolveProductStock(product) ?? DEFAULT_ADMIN_PRODUCT_STOCK;
}

export interface ProductVariantStockEntry {
  size: string;
  stock: number;
}

export function resolveProductVariantStockEntries(
  product: Pick<ShopProduct, 'variants' | 'variantStock'>
): ProductVariantStockEntry[] {
  const stockMap = product.variantStock;
  if (!stockMap || typeof stockMap !== 'object') return [];
  const entries: ProductVariantStockEntry[] = [];
  const seen = new Set<string>();
  const variants = Array.isArray(product.variants) ? product.variants : [];
  for (const rawVariant of variants) {
    const label = rawVariant.trim();
    if (!label || seen.has(label)) continue;
    seen.add(label);
    const rawQty = stockMap[rawVariant] ?? stockMap[label];
    if (typeof rawQty === 'number' && Number.isFinite(rawQty) && rawQty >= 0) {
      entries.push({ size: label, stock: Math.floor(rawQty) });
    }
  }
  return entries;
}

export function formatProductVariantStockSummary(
  product: Pick<ShopProduct, 'variants' | 'variantStock'>
): string {
  const entries = resolveProductVariantStockEntries(product);
  if (entries.length === 0) return '';
  return entries.map((entry) => `${entry.size}: ${entry.stock}`).join(', ');
}

export function isProductInStock(product: Pick<ShopProduct, 'stock'>): boolean {
  const stock = resolveProductStock(product);
  return stock === null ? true : stock > 0;
}

export function getFeaturedProducts(products: ShopProduct[]): ShopProduct[] {
  return products.filter((item) => Boolean(item.featured));
}

export function sanitizeMediaUrl(
  rawUrl: string | undefined,
  allowVideoData = true
): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('vbscript:')) {
    return '';
  }
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    trimmed.startsWith('/') ||
    lower.startsWith('data:image/') ||
    (allowVideoData && lower.startsWith('data:video/'))
  ) {
    return trimmed;
  }
  return '';
}

export function resolveProductHub(
  product: Pick<ShopProduct, 'hubId'>,
  hubs: HubLocation[] = DEFAULT_HUBS
): HubLocation | null {
  const targetId = product.hubId?.trim();
  if (!targetId) return null;
  return hubs.find((h) => h.id === targetId) ?? null;
}

export interface HubInventorySummary {
  hubId: string;
  hubName: string;
  city: string;
  address?: string;
  isUnassigned: boolean;
  products: ShopProduct[];
  productCount: number;
  totalUnits: number;
  outOfStockCount: number;
  lowStockCount: number;
}

export function summarizeProductsByHub(
  products: ShopProduct[],
  hubs: HubLocation[] = DEFAULT_HUBS
): HubInventorySummary[] {
  const knownIds = new Set(hubs.map((h) => h.id));

  const hasExplicitHubStock = (product: ShopProduct): boolean =>
    Boolean(product.hubStock && Object.keys(product.hubStock).length > 0);

  const getProductUnitsInKnownHub = (product: ShopProduct, hubId: string): number => {
    if (hasExplicitHubStock(product)) {
      const val = product.hubStock?.[hubId];
      return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    }
    if (product.hubId === hubId) {
      return resolveProductStock(product) ?? 10;
    }
    return 0;
  };

  const summaries: HubInventorySummary[] = hubs.map((hub) => {
    const hubProducts = products.filter((p) => {
      if (hasExplicitHubStock(p)) {
        const qty = getProductUnitsInKnownHub(p, hub.id);
        return qty > 0 || p.hubId === hub.id;
      }
      return p.hubId === hub.id;
    });

    const totalUnits = hubProducts.reduce(
      (sum, p) => sum + getProductUnitsInKnownHub(p, hub.id),
      0
    );
    const outOfStockCount = hubProducts.filter(
      (p) => getProductUnitsInKnownHub(p, hub.id) <= 0
    ).length;
    const lowStockCount = hubProducts.filter((p) => {
      const units = getProductUnitsInKnownHub(p, hub.id);
      return units > 0 && units <= 3;
    }).length;

    return {
      hubId: hub.id,
      hubName: hub.name,
      city: hub.city,
      address: hub.address,
      isUnassigned: false,
      products: hubProducts,
      productCount: hubProducts.length,
      totalUnits,
      outOfStockCount,
      lowStockCount,
    };
  });

  const unassignedProducts = products.filter((p) => {
    if (hasExplicitHubStock(p)) {
      const unassignedEntries = Object.entries(p.hubStock ?? {}).filter(
        ([hId, qty]) => !knownIds.has(hId) && Number(qty) > 0
      );
      if (unassignedEntries.length > 0) return true;
      const knownTotal = hubs.reduce((sum, h) => sum + getProductUnitsInKnownHub(p, h.id), 0);
      return knownTotal === 0 && (!p.hubId || !knownIds.has(p.hubId));
    }
    return !p.hubId || !knownIds.has(p.hubId);
  });

  if (unassignedProducts.length > 0) {
    const getUnassignedUnits = (p: ShopProduct): number => {
      if (hasExplicitHubStock(p)) {
        return Object.entries(p.hubStock ?? {}).reduce((sum, [hId, qty]) => {
          if (knownIds.has(hId)) return sum;
          const clean = Number.isFinite(Number(qty)) && Number(qty) > 0 ? Math.floor(Number(qty)) : 0;
          return sum + clean;
        }, 0);
      }
      return resolveProductStock(p) ?? 10;
    };

    const totalUnits = unassignedProducts.reduce((sum, p) => sum + getUnassignedUnits(p), 0);
    const outOfStockCount = unassignedProducts.filter((p) => getUnassignedUnits(p) <= 0).length;
    const lowStockCount = unassignedProducts.filter((p) => {
      const units = getUnassignedUnits(p);
      return units > 0 && units <= 3;
    }).length;

    summaries.push({
      hubId: 'unassigned',
      hubName: 'Unassigned Hub',
      city: 'General Inventory',
      isUnassigned: true,
      products: unassignedProducts,
      productCount: unassignedProducts.length,
      totalUnits,
      outOfStockCount,
      lowStockCount,
    });
  }

  return summaries;
}

export function makeCartKey(productId: string, variant: string): string {
  return `${productId}__${variant}`;
}

export function resolveCartItemMaxStock(
  item: Pick<CartItem, 'productId' | 'bundleItems'> & { variant?: string },
  products: readonly ShopProduct[]
): number {
  if (item.bundleItems && item.bundleItems.length > 0) {
    let minBundles: number | null = null;
    for (const comp of item.bundleItems) {
      const matched = products.find((p) => p.id === comp.productId);
      if (!matched) continue;
      const compStock = resolveVariantStock(matched, comp.variant);
      const requiredPerBundle = Math.max(1, Math.floor(comp.quantity || 1));
      const possible = Math.floor(compStock / requiredPerBundle);
      minBundles = minBundles === null ? possible : Math.min(minBundles, possible);
    }
    return minBundles ?? DEFAULT_ADMIN_PRODUCT_STOCK;
  }

  const matched = products.find((p) => p.id === item.productId);
  if (!matched) return DEFAULT_ADMIN_PRODUCT_STOCK;
  return resolveVariantStock(matched, item.variant);
}

export function addCartItem(
  cart: CartItem[],
  product: ShopProduct,
  variant: string,
  quantity = 1,
  pricingOverride?: {
    price: number;
    originalPrice?: number;
    discountBadge?: string;
  }
): CartItem[] {
  const maxStock = resolveVariantStock(product, variant);
  if (maxStock === 0) return cart;

  const qtyToAdd = Math.max(1, Math.floor(quantity));
  const resolvedPrice =
    pricingOverride && typeof pricingOverride.price === 'number' && Number.isFinite(pricingOverride.price)
      ? Math.max(0, Math.round(pricingOverride.price))
      : resolveProductPrice(product, variant);
  const originalPrice =
    pricingOverride?.originalPrice && pricingOverride.originalPrice > resolvedPrice
      ? Math.round(pricingOverride.originalPrice)
      : undefined;
  const discountBadge =
    originalPrice && pricingOverride?.discountBadge?.trim()
      ? pricingOverride.discountBadge.trim()
      : undefined;

  const key = makeCartKey(product.id, variant);
  const existing = cart.find((item) => item.key === key);
  if (existing) {
    const nextQty =
      maxStock !== null ? Math.min(maxStock, existing.quantity + qtyToAdd) : existing.quantity + qtyToAdd;
    return cart.map((item) =>
      item.key === key
        ? {
            ...item,
            price: resolvedPrice,
            ...(originalPrice ? { originalPrice } : { originalPrice: undefined }),
            ...(discountBadge ? { discountBadge } : { discountBadge: undefined }),
            quantity: nextQty,
          }
        : item
    );
  }
  const initialQty = maxStock !== null ? Math.min(maxStock, qtyToAdd) : qtyToAdd;
  return [
    ...cart,
    {
      key,
      productId: product.id,
      name: product.name,
      category: product.category,
      variant,
      price: resolvedPrice,
      ...(originalPrice ? { originalPrice } : {}),
      ...(discountBadge ? { discountBadge } : {}),
      image: product.image,
      quantity: initialQty,
    },
  ];
}

export function addBundleCartItem(
  cart: CartItem[],
  params: {
    bundleId: string;
    bundleTitle: string;
    bundlePrice: number;
    regularPrice: number;
    image: string;
    components: BundleCartComponent[];
  }
): CartItem[] {
  const variantSummary = params.components
    .map((c) => `${c.name} (${c.variant})`)
    .join(' + ');
  const key = `bundle:${params.bundleId}__${params.components
    .map((c) => `${c.productId}:${c.variant}`)
    .join('|')}`;
  const price = Math.max(0, Math.round(params.bundlePrice));
  const regular = Math.max(price, Math.round(params.regularPrice));
  const savings = Math.max(0, regular - price);
  const discountBadge = savings > 0 ? `Combo · Save ৳${savings}` : 'Combo Deal';

  const existing = cart.find((item) => item.key === key);
  if (existing) {
    return cart.map((item) =>
      item.key === key
        ? {
            ...item,
            price,
            originalPrice: regular > price ? regular : undefined,
            discountBadge,
            quantity: item.quantity + 1,
          }
        : item
    );
  }

  return [
    ...cart,
    {
      key,
      productId: `bundle:${params.bundleId}`,
      name: params.bundleTitle,
      category: 'bundle',
      variant: variantSummary,
      price,
      ...(regular > price ? { originalPrice: regular } : {}),
      discountBadge,
      image: params.image,
      quantity: 1,
      bundleId: params.bundleId,
      bundleTitle: params.bundleTitle,
      bundleItems: params.components,
    },
  ];
}

export function updateCartQuantity(
  cart: CartItem[],
  cartKey: string,
  delta: number,
  maxStock?: number | null
): CartItem[] {
  const stockCap =
    typeof maxStock === 'number' && Number.isFinite(maxStock)
      ? Math.max(0, Math.floor(maxStock))
      : null;
  return cart
    .map((item) => {
      if (item.key !== cartKey) return item;
      const nextQty = item.quantity + delta;
      const cappedQty =
        delta > 0 && stockCap !== null ? Math.min(stockCap, nextQty) : nextQty;
      return { ...item, quantity: cappedQty };
    })
    .filter((item) => item.quantity > 0);
}

export function removeCartItem(cart: CartItem[], cartKey: string): CartItem[] {
  return cart.filter((item) => item.key !== cartKey);
}

export const DEFAULT_ITEM_WEIGHT_KG = 0.5;
export const MIN_PARCEL_WEIGHT_KG = 0.5;
export const MAX_PARCEL_WEIGHT_KG = 10;

function resolveProductUnitWeightKg(product: ShopProduct | undefined): number {
  const raw = Number(product?.weight);
  if (!Number.isFinite(raw) || raw <= 0) {
    return DEFAULT_ITEM_WEIGHT_KG;
  }
  const unitKg = product?.weightUnit === 'g' ? raw / 1000 : raw;
  return unitKg > 0 ? unitKg : DEFAULT_ITEM_WEIGHT_KG;
}

export function calculateCartWeightKg(
  items: readonly CartItem[],
  products?: readonly ShopProduct[]
): number {
  if (!Array.isArray(items) || items.length === 0) {
    return DEFAULT_ITEM_WEIGHT_KG;
  }
  const productById = new Map<string, ShopProduct>();
  if (Array.isArray(products)) {
    for (const product of products) {
      productById.set(product.id, product);
    }
  }

  let totalKg = 0;
  for (const item of items) {
    const qty = Math.max(1, Math.floor(Number(item.quantity) || 1));
    if (Array.isArray(item.bundleItems) && item.bundleItems.length > 0) {
      for (const comp of item.bundleItems) {
        const compQty = Math.max(1, Math.floor(Number(comp.quantity) || 1));
        totalKg += resolveProductUnitWeightKg(productById.get(comp.productId)) * compQty * qty;
      }
    } else {
      totalKg += resolveProductUnitWeightKg(productById.get(item.productId)) * qty;
    }
  }

  const clamped = Math.min(MAX_PARCEL_WEIGHT_KG, Math.max(MIN_PARCEL_WEIGHT_KG, totalKg));
  return Math.round(clamped * 100) / 100;
}

export function calculateCartTotals(cart: CartItem[]): {
  itemCount: number;
  subtotal: number;
  shipping: number;
  total: number;
  freeShippingRemaining: number;
} {
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shipping =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const total = subtotal + shipping;
  const freeShippingRemaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  return {
    itemCount,
    subtotal,
    shipping,
    total,
    freeShippingRemaining,
  };
}

export function isValidCheckoutEmail(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed);
}

export function isValidBangladeshMobile(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  // Reject letters, '+', or unexpected punctuation; allow only digits with optional spaces/hyphens
  if (!/^[\d\s-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/[\s-]+/g, '');
  return /^01[3-9]\d{8}$/.test(digits);
}

export function validateCheckoutField(
  field: keyof CheckoutFormValues,
  value: string
): string | undefined {
  switch (field) {
    case 'fullName':
      return !value.trim() || value.trim().length < 2
        ? 'Please enter your full name.'
        : undefined;
    case 'email':
      return !isValidCheckoutEmail(value)
        ? 'Please enter a valid email address (e.g. you@example.com).'
        : undefined;
    case 'phone':
      return !isValidBangladeshMobile(value)
        ? 'Enter a valid 11-digit Bangladesh mobile number (e.g. 01711223344).'
        : undefined;
    case 'address':
      return !value.trim() || value.trim().length < 5
        ? 'Please enter your full street delivery address.'
        : undefined;
    case 'area':
      return !value.trim() || value.trim().length < 2
        ? 'Please enter your zone, thana, or area.'
        : undefined;
    case 'zone':
      return !value.trim() || value.trim().length < 2
        ? 'Please select your delivery zone.'
        : undefined;
    case 'city':
      return !value.trim() || value.trim().length < 2
        ? 'Please select your delivery district.'
        : undefined;
    default:
      return undefined;
  }
}

export function validateCheckoutForm(values: CheckoutFormValues): {
  isValid: boolean;
  errors: CheckoutFormErrors;
} {
  const errors: CheckoutFormErrors = {};

  const fullNameErr = validateCheckoutField('fullName', values.fullName);
  if (fullNameErr) errors.fullName = fullNameErr;

  const emailErr = validateCheckoutField('email', values.email);
  if (emailErr) errors.email = emailErr;

  const phoneErr = validateCheckoutField('phone', values.phone);
  if (phoneErr) errors.phone = phoneErr;

  const addressErr = validateCheckoutField('address', values.address);
  if (addressErr) errors.address = addressErr;

  if (values.zone !== undefined) {
    const zoneErr = validateCheckoutField('zone', values.zone);
    if (zoneErr) errors.zone = zoneErr;
  }

  if (values.area !== undefined) {
    const areaErr = validateCheckoutField('area', values.area);
    if (areaErr) errors.area = areaErr;
  }

  const cityErr = validateCheckoutField('city', values.city);
  if (cityErr) errors.city = cityErr;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
