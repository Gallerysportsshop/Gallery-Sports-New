export type PolicySlug = 'privacy-policy' | 'delivery-policy' | 'return-policy';

export interface PolicyAttachment {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  fileSizeLabel?: string;
  url: string;
}

export interface PolicyPageItem {
  id: PolicySlug;
  navLabel: string;
  eyebrow: string;
  title: string;
  lastUpdated: string;
  summary: string;
  articleContent: string;
  attachments: PolicyAttachment[];
}

export type PolicyArticleBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] };

export const DEFAULT_POLICIES: PolicyPageItem[] = [
  {
    id: 'privacy-policy',
    navLabel: 'Privacy Policy',
    eyebrow: 'PAGE',
    title: 'Privacy Policy',
    lastUpdated: '10 December 2026',
    summary:
      'This Privacy Policy describes how Gallery Sports® collects, uses, and protects your personal information when you browse, place an order, or contact our team.',
    articleContent: `## Interpretation and Definitions

### Interpretation
The words with initial capital letters have meanings defined under the following conditions. These definitions apply whether they appear in singular or in plural.

### Definitions
- Company refers to Gallery Sports®, operating in Dhaka and delivering across Bangladesh.
- Website refers to the official Gallery Sports® storefront and customer portal.
- Personal Data means any information that relates to an identified or identifiable customer, including name, delivery address, phone number, and email address.

## Information We Collect
When you order sportswear, rackets, footwear, or custom team kits from Gallery Sports®, we collect only the details necessary to process and deliver your order accurately:
- Full name, delivery address, and city for courier dispatch.
- Active phone number for cash-on-delivery verification, rider coordination, and WhatsApp order status updates.
- Email address for order confirmations, customer account access, and support replies.

## How We Use Your Data
- Processing and fulfilling Cash on Delivery and prepaid gear orders nationwide.
- Sending order confirmation and dispatch notifications via WhatsApp Business or email.
- Responding directly to customer inquiries submitted through our Contact Us page.
- Saving your shipping details securely when you choose to create a Customer Portal account.

## Data Security & Retention
We never sell or rent customer details to third parties. Password credentials in the Customer Portal are stored using cryptographic scrypt hashes, and order records are accessible only to authorized Gallery Sports® team members.

## Contact Us About Privacy
If you would like to update, export, or remove your saved customer profile details, write to us at gallerysportsshop@gmail.com or reach out via our Contact Us page.`,
    attachments: [
      {
        id: 'att-privacy-pdf',
        title: 'Gallery Sports® Official Privacy Policy Document',
        fileName: 'gallery-sports-privacy-policy.pdf',
        fileType: 'PDF',
        fileSizeLabel: 'Official Document',
        url: '/assets/docs/gallery-sports-privacy-policy.pdf',
      },
    ],
  },
  {
    id: 'delivery-policy',
    navLabel: 'Delivery Policy',
    eyebrow: 'PAGE',
    title: 'Delivery Policy',
    lastUpdated: '10 December 2026',
    summary:
      'Learn how Gallery Sports® dispatches authentic sports gear, jerseys, and custom team kits across Dhaka and all 64 districts of Bangladesh.',
    articleContent: `## Dispatch & Processing Time
All in-stock orders placed before 4:00 PM BST are packed at our assigned fulfillment hub and handed over to our delivery partners the same business day.

## Delivery Charges
- Inside Dhaka: ৳80
- Outside Dhaka (All other districts): ৳150

## Estimated Delivery Windows
- Inside Dhaka Metro: 24 to 48 hours from order confirmation.
- Outside Dhaka (All over Bangladesh): 48 to 72 hours via nationwide express courier.
- Custom Team Kits & Bulk Club Orders: Delivery timeline is confirmed with your team captain on WhatsApp Business after artwork and sizing sign-off.

## Cash on Delivery & Inspection
- Cash on Delivery (COD) is available nationwide across Bangladesh.
- Customers may inspect the outer package seal and verify size/item matching before completing payment with the rider.
- Free nationwide shipping applies automatically on orders qualifying above our current cart threshold.

## Order Tracking & Notifications
Once an admin confirms your order from our hub, an Order Received confirmation is dispatched with your unique Order ID so you can track live fulfillment stages directly inside the Customer Portal.`,
    attachments: [
      {
        id: 'att-delivery-pdf',
        title: 'Nationwide Delivery & Courier Schedule Guide',
        fileName: 'gallery-sports-delivery-policy.pdf',
        fileType: 'PDF',
        fileSizeLabel: 'Official Document',
        url: '/assets/docs/gallery-sports-delivery-policy.pdf',
      },
    ],
  },
  {
    id: 'return-policy',
    navLabel: 'Return and Exchange Policy',
    eyebrow: 'PAGE',
    title: 'Return and Exchange Policy',
    lastUpdated: '10 December 2026',
    summary:
      'Every product from Gallery Sports® is inspected before dispatch. Here is how straightforward size exchanges and verified returns work.',
    articleContent: `## 7-Day Exchange Eligibility
You may request a size exchange or product replacement within 7 days of receiving your order, provided that:
- The item is unused, unwashed, and free of sweat, chalk, or court marks.
- Original hangtags, authenticity labels, and factory packaging remain intact.
- You provide your Order ID or phone number used during checkout.

## Instant Return at Doorstep
If you receive a damaged item, manufacturing defect, or incorrect size compared to your invoice, you can return the item immediately to the delivery rider at no extra delivery charge.

## Non-Returnable Items
- Customized jerseys with personalized player names, squad numbers, or custom club crests (unless damaged or printed incorrectly).
- Used grip tape, opened ball cans, and intimate base layers for hygiene reasons.

## How to Request an Exchange or Refund
- Contact us on our Contact Us page or message our official WhatsApp Business desk (+880 1753-557125) with your Order ID and a quick photo.
- Approved replacements are dispatched from the nearest Gallery Sports® hub within 24–48 hours, and verified refunds are settled via bKash, Nagad, or original payment channel within 3–5 business days.`,
    attachments: [
      {
        id: 'att-return-pdf',
        title: 'Return, Size Exchange & Refund Claim Form',
        fileName: 'gallery-sports-return-exchange-policy.pdf',
        fileType: 'PDF',
        fileSizeLabel: 'Official Document',
        url: '/assets/docs/gallery-sports-return-exchange-policy.pdf',
      },
    ],
  },
];

export function sanitizeDocumentUrl(rawUrl: string): string {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('data:application/pdf') ||
    lower.startsWith('data:application/msword') ||
    lower.startsWith('data:application/vnd.') ||
    lower.startsWith('data:application/octet-stream') ||
    lower.startsWith('data:text/') ||
    lower.startsWith('data:image/')
  ) {
    return trimmed;
  }
  return '';
}

export function parsePolicyArticleBlocks(articleContent: string): PolicyArticleBlock[] {
  const safeText = typeof articleContent === 'string' ? articleContent : '';
  const lines = safeText.replace(/\r\n/g, '\n').split('\n');
  const blocks: PolicyArticleBlock[] = [];
  let paragraphLines: string[] = [];
  let listItems: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const text = paragraphLines.join(' ').trim();
    if (text) {
      blocks.push({ type: 'p', text });
    }
    paragraphLines = [];
  };

  const flushList = () => {
    if (listItems.length === 0) return;
    blocks.push({ type: 'ul', items: [...listItems] });
    listItems = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }

    if (trimmed.startsWith('### ')) {
      flushParagraph();
      flushList();
      const text = trimmed.slice(4).trim();
      if (text) blocks.push({ type: 'h3', text });
      continue;
    }

    if (trimmed.startsWith('## ')) {
      flushParagraph();
      flushList();
      const text = trimmed.slice(3).trim();
      if (text) blocks.push({ type: 'h2', text });
      continue;
    }

    if (trimmed.startsWith('# ')) {
      flushParagraph();
      flushList();
      const text = trimmed.slice(2).trim();
      if (text) blocks.push({ type: 'h2', text });
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      flushParagraph();
      const item = trimmed.replace(/^[-*•]\s+/, '').trim();
      if (item) listItems.push(item);
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  flushParagraph();
  flushList();
  return blocks;
}

export function normalizePoliciesList(
  raw: unknown,
  fallback: PolicyPageItem[] = DEFAULT_POLICIES
): PolicyPageItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return fallback;
  }

  return fallback.map((defaultItem) => {
    const found = raw.find(
      (candidate): candidate is Partial<PolicyPageItem> =>
        Boolean(candidate && typeof candidate === 'object' && (candidate as { id?: unknown }).id === defaultItem.id)
    );
    if (!found) return defaultItem;

    const cleanAttachments: PolicyAttachment[] = Array.isArray(found.attachments)
      ? found.attachments
          .filter(
            (att): att is PolicyAttachment =>
              Boolean(
                att &&
                  typeof att === 'object' &&
                  typeof att.id === 'string' &&
                  typeof att.url === 'string'
              )
          )
          .map((att) => ({
            id: att.id,
            title: typeof att.title === 'string' && att.title.trim() ? att.title.trim() : 'Attached Document',
            fileName: typeof att.fileName === 'string' ? att.fileName.trim() : 'document.pdf',
            fileType: typeof att.fileType === 'string' && att.fileType.trim() ? att.fileType.trim() : 'PDF',
            fileSizeLabel: typeof att.fileSizeLabel === 'string' ? att.fileSizeLabel.trim() : undefined,
            url: att.url,
          }))
      : defaultItem.attachments;

    return {
      id: defaultItem.id,
      navLabel:
        typeof found.navLabel === 'string' && found.navLabel.trim()
          ? found.navLabel.trim()
          : defaultItem.navLabel,
      eyebrow:
        typeof found.eyebrow === 'string' && found.eyebrow.trim()
          ? found.eyebrow.trim()
          : defaultItem.eyebrow,
      title:
        typeof found.title === 'string' && found.title.trim()
          ? found.title.trim()
          : defaultItem.title,
      lastUpdated:
        typeof found.lastUpdated === 'string' && found.lastUpdated.trim()
          ? found.lastUpdated.trim()
          : defaultItem.lastUpdated,
      summary:
        typeof found.summary === 'string'
          ? found.summary
          : defaultItem.summary,
      articleContent:
        typeof found.articleContent === 'string'
          ? found.articleContent
          : defaultItem.articleContent,
      attachments: cleanAttachments,
    };
  });
}

export function upsertPolicyInContent(
  policies: PolicyPageItem[],
  nextPolicy: PolicyPageItem
): PolicyPageItem[] {
  const existingIdx = policies.findIndex((p) => p.id === nextPolicy.id);
  if (existingIdx === -1) {
    return [...policies, nextPolicy];
  }
  return policies.map((p, idx) => (idx === existingIdx ? nextPolicy : p));
}
