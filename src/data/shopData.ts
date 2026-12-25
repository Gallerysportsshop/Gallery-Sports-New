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
  variantPrices?: Record<string, number>;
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
  city: string;
  paymentMethod: 'card' | 'cod';
}

export interface CheckoutFormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
}

export interface OrderConfirmation {
  orderId: string;
  customerName: string;
  email: string;
  phone?: string;
  address: string;
  city: string;
  paymentMethod: 'card' | 'cod';
  items: CartItem[];
  subtotal: number;
  shipping: number;
  total: number;
  placedAt: string;
  couponCode?: string;
  couponDiscount?: number;
  discountAmount?: number;
  discountLabel?: string;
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

export type PriceRangeFilter = 'all' | 'under-50' | '50-100' | 'over-100';
export type SortOption = 'featured' | 'price-asc' | 'price-desc';

export const FREE_SHIPPING_THRESHOLD = 80;
export const STANDARD_SHIPPING_FEE = 8;

export function filterProducts(
  products: ShopProduct[],
  category: ShopCategoryId | 'all',
  query: string
): ShopProduct[] {
  const normalizedQuery = query.trim().toLowerCase();
  return products.filter((item) => {
    const matchesCategory = category === 'all' || item.category === category;
    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;
    return (
      item.name.toLowerCase().includes(normalizedQuery) ||
      item.edition.toLowerCase().includes(normalizedQuery) ||
      item.description.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function queryProducts(
  products: ShopProduct[],
  options: {
    category: ShopCategoryId | 'all';
    priceRange: PriceRangeFilter;
    sortBy: SortOption;
    query: string;
  }
): ShopProduct[] {
  const baseFiltered = filterProducts(products, options.category, options.query).filter((item) => {
    if (options.priceRange === 'under-50') return item.price < 50;
    if (options.priceRange === '50-100') return item.price >= 50 && item.price <= 100;
    if (options.priceRange === 'over-100') return item.price > 100;
    return true;
  });

  if (options.sortBy === 'price-asc') {
    return [...baseFiltered].sort((a, b) => a.price - b.price);
  }
  if (options.sortBy === 'price-desc') {
    return [...baseFiltered].sort((a, b) => b.price - a.price);
  }
  return baseFiltered;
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

export function resolveProductStock(product: Pick<ShopProduct, 'stock'>): number | null {
  if (typeof product.stock === 'number' && Number.isFinite(product.stock)) {
    return Math.max(0, Math.floor(product.stock));
  }
  return null;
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
  item: Pick<CartItem, 'productId' | 'bundleItems'>,
  products: readonly ShopProduct[]
): number | null {
  if (item.bundleItems && item.bundleItems.length > 0) {
    let minBundles: number | null = null;
    for (const comp of item.bundleItems) {
      const matched = products.find((p) => p.id === comp.productId);
      if (!matched) continue;
      const compStock = resolveProductStock(matched);
      if (compStock === null) continue;
      const requiredPerBundle = Math.max(1, Math.floor(comp.quantity || 1));
      const possible = Math.floor(compStock / requiredPerBundle);
      minBundles = minBundles === null ? possible : Math.min(minBundles, possible);
    }
    return minBundles;
  }

  const matched = products.find((p) => p.id === item.productId);
  if (!matched) return null;
  return resolveProductStock(matched);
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
  const maxStock = resolveProductStock(product);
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
  return /^01\d{9}$/.test(digits);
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
        ? 'Enter a valid 11-digit Bangladesh mobile number starting with 01 (e.g. 01711223344).'
        : undefined;
    case 'address':
      return !value.trim() || value.trim().length < 5
        ? 'Please enter your street delivery address.'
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

  const cityErr = validateCheckoutField('city', values.city);
  if (cityErr) errors.city = cityErr;

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}
