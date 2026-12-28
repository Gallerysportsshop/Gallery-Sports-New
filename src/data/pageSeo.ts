export type SeoRoute =
  | 'home'
  | 'about'
  | 'shop'
  | 'product-detail'
  | 'track-order'
  | 'review'
  | 'contact'
  | 'cms'
  | 'privacy-policy'
  | 'delivery-policy'
  | 'return-policy'
  | 'not-found';

export type CartDrawerSeoStep = 'closed' | 'cart' | 'checkout' | 'confirmed';

export interface PageSeoMeta {
  title: string;
  description: string;
}

export interface ProductAltInput {
  name: string;
  category?: string;
  edition?: string;
  variant?: string;
}

const DEFAULT_BRAND_NAME = 'Gallery Sports';

const CATEGORY_LABELS: Record<string, string> = {
  outdoor: 'Indoor Games',
  clothing: 'Clothing',
  'outdoor-games': 'Outdoor Games',
  rackets: 'Rackets',
  apparel: 'Apparel',
  bags: 'Bags',
  accessories: 'Accessories',
};

/**
 * Strips inline/block markdown tokens (e.g., **, __, `, leading #) so customer-facing
 * descriptions and meta tags never leak raw markdown formatting characters.
 */
export function stripMarkdownText(input: string): string {
  if (!input) return '';
  return input
    .replace(/\r\n/g, '\n')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/`/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(^|\s)\*([^\s*][^*]*?)\*(?=\s|[.,!?;:]|$)/g, '$1$2')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function truncateMetaDescription(text: string, maxLength = 158): string {
  const cleaned = stripMarkdownText(text).replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const safeSlice = lastSpace > 90 ? sliced.slice(0, lastSpace) : sliced;
  return `${safeSlice.replace(/[.,;:\-]+$/, '')}…`;
}

export function buildProductImageAlt(
  product: ProductAltInput,
  explicitCategoryLabel?: string
): string {
  const cleanName = product.name.trim() || 'Sports Product';
  const rawCategory = explicitCategoryLabel?.trim() || (product.category ? CATEGORY_LABELS[product.category] ?? product.category : '');
  const details: string[] = [];

  if (rawCategory) {
    details.push(rawCategory);
  }
  if (product.variant && product.variant.trim() && product.variant.trim().toLowerCase() !== 'standard') {
    details.push(`Option: ${product.variant.trim()}`);
  } else if (product.edition && product.edition.trim()) {
    details.push(product.edition.trim());
  }

  if (details.length > 0) {
    return `${cleanName} — ${details.join(', ')} at ${DEFAULT_BRAND_NAME}`;
  }
  return `${cleanName} at ${DEFAULT_BRAND_NAME}`;
}

export interface ResolvePageSeoInput {
  route: SeoRoute;
  brandName?: string;
  product?: {
    name: string;
    description?: string;
    seoTitle?: string;
    seoDescription?: string;
    category?: string;
    edition?: string;
  } | null;
  categoryLabel?: string | null;
  drawerStep?: CartDrawerSeoStep;
  policyTitle?: string | null;
  policyDescription?: string | null;
}

export function resolvePageSeo({
  route,
  brandName,
  product,
  categoryLabel,
  drawerStep = 'closed',
  policyTitle,
  policyDescription,
}: ResolvePageSeoInput): PageSeoMeta {
  const brand = (brandName?.trim() || DEFAULT_BRAND_NAME).replace(/®+$/, '');

  if (drawerStep === 'checkout') {
    return {
      title: `Checkout — ${brand}`,
      description: `Complete your ${brand} order with zone-based delivery inside or outside Dhaka and Cash on Delivery.`,
    };
  }

  if (drawerStep === 'cart') {
    return {
      title: `Your Cart — ${brand}`,
      description: `Review your selected items, sizes, quantities, and delivery totals in your ${brand} bag.`,
    };
  }

  if (drawerStep === 'confirmed') {
    return {
      title: `Order Confirmed — ${brand}`,
      description: `Your ${brand} order has been placed. Save your Order ID to track live delivery progress.`,
    };
  }

  switch (route) {
    case 'home':
      return {
        title: `${brand} — Sports Gear, Apparel & Pro Shop`,
        description: `Shop indoor games, outdoor sports gear, and performance athletic apparel at ${brand} with Cash on Delivery across Bangladesh.`,
      };
    case 'about':
      return {
        title: `About Us — ${brand}`,
        description: `Learn about ${brand}, our quality standards, community focus, and fast fulfillment across Dhaka and Bangladesh.`,
      };
    case 'shop':
      if (categoryLabel && categoryLabel.trim() && categoryLabel.trim().toLowerCase() !== 'all products') {
        const cleanCat = categoryLabel.trim();
        return {
          title: `${cleanCat} — Shop — ${brand}`,
          description: `Browse ${cleanCat.toLowerCase()} at ${brand}. Transparent Taka pricing, live stock status, and fast delivery across Bangladesh.`,
        };
      }
      return {
        title: `Shop Sports Gear — ${brand}`,
        description: `Explore indoor games, outdoor gear, and performance clothing at ${brand} with live stock, size options, and nationwide delivery.`,
      };
    case 'product-detail':
      if (product) {
        const customTitle = product.seoTitle?.trim();
        const customDesc = product.seoDescription?.trim();
        const cleanDesc = customDesc
          ? truncateMetaDescription(customDesc)
          : product.description
          ? truncateMetaDescription(product.description)
          : `Buy ${product.name} at ${brand} with transparent pricing and fast delivery across Bangladesh.`;
        return {
          title: customTitle || `${product.name} — ${brand}`,
          description: cleanDesc,
        };
      }
      return {
        title: `Product Not Found — ${brand}`,
        description: `This product is currently unavailable. Browse all sports gear and apparel at ${brand}.`,
      };
    case 'track-order':
      return {
        title: `Track Order — ${brand}`,
        description: `Enter your ${brand} Order ID (GS-XXXXX) to check live fulfillment and Pathao tracking updates. RedX coming soon.`,
      };
    case 'review':
      return {
        title: `Verified Buyer Review — ${brand}`,
        description: `Share your verified buyer feedback for your delivered ${brand} order.`,
      };
    case 'contact':
      return {
        title: `Contact Us — ${brand}`,
        description: `Get in touch with ${brand} by phone, WhatsApp, email, or message for product questions, bulk kits, and order support.`,
      };
    case 'privacy-policy':
      return {
        title: `${policyTitle?.trim() || 'Privacy Policy'} — ${brand}`,
        description: policyDescription
          ? truncateMetaDescription(policyDescription)
          : `Read how ${brand} collects, protects, and uses customer information when you place orders or contact us.`,
      };
    case 'delivery-policy':
      return {
        title: `${policyTitle?.trim() || 'Delivery Policy'} — ${brand}`,
        description: policyDescription
          ? truncateMetaDescription(policyDescription)
          : `View ${brand} delivery charges, timelines inside and outside Dhaka, and Cash on Delivery details.`,
      };
    case 'return-policy':
      return {
        title: `${policyTitle?.trim() || 'Return and Exchange Policy'} — ${brand}`,
        description: policyDescription
          ? truncateMetaDescription(policyDescription)
          : `Review ${brand} return, size exchange, and replacement policy for your sports gear and apparel orders.`,
      };
    case 'cms':
      return {
        title: `Admin Studio — ${brand}`,
        description: `Manage products, orders, promotions, and storefront content for ${brand}.`,
      };
    case 'not-found':
      return {
        title: `Page Not Found — ${brand}`,
        description: `The page you requested could not be found. Continue shopping sports gear and apparel at ${brand}.`,
      };
    default:
      return {
        title: `${brand} — Sports Gear & Pro Shop`,
        description: `Shop indoor games, outdoor sports gear, and athletic apparel at ${brand}.`,
      };
  }
}
