import { ChangeEvent, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowLeft,
  Bold,
  Check,
  Code,
  Globe,
  ImagePlus,
  Info,
  Italic,
  List,
  Loader2,
  Plus,
  Rocket,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import type { SiteContent } from '../data/cmsData';
import {
  DEFAULT_HUBS,
  ShopCategoryId,
  ShopProduct,
  isProductInStock,
  resolveProductPrice,
  resolveProductStock,
} from '../data/shopData';
import { resolveProductSku } from '../data/inventoryWorkflowLogic';

interface ShopifyProductEditorProps {
  product: ShopProduct;
  defaultProduct?: ShopProduct;
  content: SiteContent;
  brandName: string;
  isPublishing: boolean;
  onPatchProduct: (patch: Partial<ShopProduct>) => void;
  onDeleteProduct: () => void;
  onOpenCategories: () => void;
  onBack: () => void;
  onPublishLive: () => void;
}

const MAX_UPLOAD_DIMENSION = 1600;

async function compressUploadedProductImage(file: File): Promise<string> {
  if (file.type === 'image/svg+xml' || file.size <= 160 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > MAX_UPLOAD_DIMENSION || height > MAX_UPLOAD_DIMENSION) {
          const ratio = Math.min(MAX_UPLOAD_DIMENSION / width, MAX_UPLOAD_DIMENSION / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const targetMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(targetMime, 0.88);
        URL.revokeObjectURL(objectUrl);
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image'));
    };
    img.src = objectUrl;
  });
}

export function ShopifyProductEditor({
  product,
  defaultProduct,
  content,
  brandName,
  isPublishing,
  onPatchProduct,
  onDeleteProduct,
  onOpenCategories,
  onBack,
  onPublishLive,
}: ShopifyProductEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const descRef = useRef<HTMLTextAreaElement | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const hubs =
    content.shopPage.hubs && content.shopPage.hubs.length > 0
      ? content.shopPage.hubs
      : DEFAULT_HUBS;

  const hasKnownCategory = content.shopPage.categories.some(
    (c) => c.id === product.category
  );
  const inStock = isProductInStock(product);
  const currentStock = resolveProductStock(product) ?? 10;

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploadingImage(true);
    try {
      const dataUrl = await compressUploadedProductImage(file);
      onPatchProduct({
        image: dataUrl,
        objectPosition: 'center center',
        imageTransform: undefined,
      });
    } catch {
      setUploadError('Could not process that image file. Try a smaller JPG/PNG or paste URL.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const applyDescriptionSnippet = (before: string, after = '') => {
    const el = descRef.current;
    if (!el) {
      onPatchProduct({ description: `${product.description}${before}${after}` });
      return;
    }
    const start = el.selectionStart ?? product.description.length;
    const end = el.selectionEnd ?? product.description.length;
    const selected = product.description.slice(start, end);
    const nextValue =
      product.description.slice(0, start) +
      before +
      selected +
      after +
      product.description.slice(end);
    onPatchProduct({ description: nextValue });
  };

  const handleVariantLabelChange = (idx: number, nextLabel: string) => {
    const oldLabel = product.variants[idx];
    const nextVariants = product.variants.map((v, i) => (i === idx ? nextLabel : v));
    const nextVariantPrices: Record<string, number> = { ...(product.variantPrices ?? {}) };
    if (oldLabel && nextLabel && oldLabel !== nextLabel) {
      const oldPrice = resolveProductPrice(product, oldLabel);
      delete nextVariantPrices[oldLabel];
      nextVariantPrices[nextLabel] = oldPrice;
    }
    onPatchProduct({
      variants: nextVariants,
      variantPrices: nextVariantPrices,
    });
  };

  const handleVariantPriceChange = (idx: number, nextPriceVal: number) => {
    const variantLabel = product.variants[idx];
    if (!variantLabel) return;
    const safePrice = Number.isFinite(nextPriceVal) && nextPriceVal >= 0 ? nextPriceVal : 0;
    const nextVariantPrices: Record<string, number> = {
      ...(product.variantPrices ?? {}),
      [variantLabel]: safePrice,
    };
    onPatchProduct({
      variantPrices: nextVariantPrices,
      ...(idx === 0 ? { price: safePrice } : {}),
    });
  };

  const handleAddVariantOption = () => {
    let candidate = `Option ${product.variants.length + 1}`;
    let n = product.variants.length + 1;
    while (product.variants.includes(candidate)) {
      n += 1;
      candidate = `Option ${n}`;
    }
    const nextVariantPrices: Record<string, number> = {
      ...(product.variantPrices ?? {}),
      [candidate]: product.price,
    };
    onPatchProduct({
      variants: [...product.variants, candidate],
      variantPrices: nextVariantPrices,
    });
  };

  const handleRemoveVariantOption = (idx: number) => {
    if (product.variants.length <= 1) return;
    const removedLabel = product.variants[idx];
    const nextVariants = product.variants.filter((_, i) => i !== idx);
    const nextVariantPrices: Record<string, number> = { ...(product.variantPrices ?? {}) };
    if (removedLabel) {
      delete nextVariantPrices[removedLabel];
    }
    onPatchProduct({
      variants: nextVariants,
      variantPrices: nextVariantPrices,
    });
  };

  const handleSpecChange = (idx: number, nextVal: string) => {
    const nextSpecs = product.specs.map((s, i) => (i === idx ? nextVal : s));
    onPatchProduct({ specs: nextSpecs });
  };

  const handleAddSpec = () => {
    onPatchProduct({ specs: [...product.specs, 'New product feature'] });
  };

  const handleRemoveSpec = (idx: number) => {
    onPatchProduct({ specs: product.specs.filter((_, i) => i !== idx) });
  };

  const categoryLabel =
    content.shopPage.categories.find((c) => c.id === product.category)?.label ??
    product.category;

  return (
    <div
      data-testid="shopify-product-editor"
      className="max-w-[1040px] mx-auto space-y-5 pb-10"
    >
      {/* Top Action Header Bar (Matches Shopify ← Add product) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            data-testid="shopify-product-back-btn"
            onClick={onBack}
            aria-label="Back to products"
            className="w-8 h-8 rounded-[8px] hover:bg-[#E3E3E3] text-[#303030] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A] truncate">
              {product.name.trim() || 'Add product'}
            </h1>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${
              inStock
                ? 'bg-[#CDFEE1] text-[#0C5132]'
                : 'bg-[#FDE2E1] text-[#8E1F0B]'
            }`}
          >
            {inStock ? 'Active' : 'Out of stock'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {confirmDelete ? (
            <div className="inline-flex items-center gap-1.5 rounded-[8px] border border-red-200 bg-red-50 px-2.5 py-1">
              <span className="text-[12px] font-medium text-red-700">Delete product?</span>
              <button
                type="button"
                data-testid="confirm-delete-product-btn"
                onClick={onDeleteProduct}
                className="px-2 py-0.5 rounded bg-red-600 text-white text-[11.5px] font-medium cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-2 py-0.5 rounded bg-white text-[#303030] text-[11.5px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#303030] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          )}

          <button
            type="button"
            onClick={onBack}
            className="h-8 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#303030] text-[12.5px] font-medium cursor-pointer"
          >
            Done
          </button>

          <button
            type="button"
            disabled={isPublishing}
            onClick={onPublishLive}
            className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-60 text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {isPublishing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Rocket className="w-3.5 h-3.5" />
            )}
            <span>Save &amp; Publish</span>
          </button>
        </div>
      </div>

      {/* Exact Shopify 2-Column Workspace Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN (Main Details: Title, Description, Media, Pricing, Inventory, Variants, SEO) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Card 1: Title & Description */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <div>
              <label
                htmlFor={`shopify-title-${product.id}`}
                className="block text-[13px] font-medium text-[#303030] mb-1.5"
              >
                Title
              </label>
              <input
                id={`shopify-title-${product.id}`}
                data-testid="shopify-product-title-input"
                type="text"
                value={product.name}
                placeholder="Short sleeve match jersey"
                onChange={(e) => onPatchProduct({ name: e.target.value })}
                className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3] focus:border-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor={`shopify-desc-${product.id}`}
                className="block text-[13px] font-medium text-[#303030] mb-1.5"
              >
                Description
              </label>
              <div className="rounded-[8px] border border-[#8A8A8A]/60 overflow-hidden focus-within:ring-2 focus-within:ring-[#005BD3] focus-within:border-[#005BD3]">
                {/* Shopify Rich-Text Style Toolbar */}
                <div className="bg-[#F7F7F7] border-b border-[#E3E3E3] px-2.5 py-1.5 flex flex-wrap items-center gap-1 text-[#303030]">
                  <span className="px-2 py-1 rounded text-[12px] font-medium text-[#4A4A4A] bg-white border border-[#E3E3E3] mr-1">
                    Paragraph
                  </span>
                  <button
                    type="button"
                    title="Bold"
                    onClick={() => applyDescriptionSnippet('**', '**')}
                    className="w-7 h-7 rounded hover:bg-[#E5E5E5] flex items-center justify-center cursor-pointer"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Italic"
                    onClick={() => applyDescriptionSnippet('*', '*')}
                    className="w-7 h-7 rounded hover:bg-[#E5E5E5] flex items-center justify-center cursor-pointer"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Underline"
                    onClick={() => applyDescriptionSnippet('_', '_')}
                    className="w-7 h-7 rounded hover:bg-[#E5E5E5] flex items-center justify-center cursor-pointer"
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-px h-4 bg-[#DCDCDC] mx-1" aria-hidden="true" />
                  <button
                    type="button"
                    title="Insert bullet line"
                    onClick={() => applyDescriptionSnippet('\n• ')}
                    className="w-7 h-7 rounded hover:bg-[#E5E5E5] flex items-center justify-center cursor-pointer"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Align paragraph"
                    onClick={() => applyDescriptionSnippet('\n')}
                    className="w-7 h-7 rounded hover:bg-[#E5E5E5] flex items-center justify-center cursor-pointer"
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Add line break"
                    onClick={() => applyDescriptionSnippet(' — ')}
                    className="w-7 h-7 rounded hover:bg-[#E5E5E5] flex items-center justify-center ml-auto cursor-pointer"
                  >
                    <Code className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  ref={descRef}
                  id={`shopify-desc-${product.id}`}
                  data-testid="shopify-product-desc-input"
                  rows={4}
                  value={product.description}
                  onChange={(e) => onPatchProduct({ description: e.target.value })}
                  placeholder="Describe fabric weight, court performance, and sizing notes..."
                  className="w-full px-3 py-2.5 bg-white text-[13px] leading-[1.55] text-[#303030] placeholder:text-[#8A8A8A] focus:outline-none resize-y"
                />
              </div>
            </div>
          </section>

          {/* Card 2: Media */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-[#303030]">Media</h2>
              {defaultProduct?.image && product.image !== defaultProduct.image && (
                <button
                  type="button"
                  onClick={() =>
                    onPatchProduct({
                      image: defaultProduct.image,
                      objectPosition: defaultProduct.objectPosition,
                      imageTransform: defaultProduct.imageTransform,
                    })
                  }
                  className="text-[12px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                >
                  Reset default photo
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelected}
              className="sr-only"
            />

            <div className="rounded-[10px] border border-dashed border-[#C9CCCF] bg-[#FAFAFA] p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="w-24 h-28 rounded-[8px] border border-[#E3E3E3] bg-white overflow-hidden shrink-0 flex items-center justify-center">
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full ${
                      product.imageFit === 'contain' ? 'object-contain p-1' : 'object-cover'
                    }`}
                  />
                ) : (
                  <ImagePlus className="w-6 h-6 text-[#8A8A8A]" />
                )}
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F5F5F5] text-[12.5px] font-medium text-[#303030] shadow-[0_1px_1px_rgba(0,0,0,0.04)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingImage ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : (
                      <span>Upload new</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowUrlInput((v) => !v)}
                    className="h-8 px-2.5 rounded-[8px] hover:bg-[#EBEBEB] text-[12.5px] font-medium text-[#303030] cursor-pointer"
                  >
                    {showUrlInput ? 'Hide URL' : 'Select existing / URL'}
                  </button>
                </div>
                <p className="text-[11.5px] text-[#616161]">
                  Accepts JPG, PNG, WebP or SVG · Recommended 800 × 1000 px (4:5)
                </p>
                {uploadError && <p className="text-[11.5px] text-red-600">{uploadError}</p>}
              </div>
            </div>

            {showUrlInput && (
              <div>
                <label
                  htmlFor={`shopify-img-url-${product.id}`}
                  className="block text-[12px] font-medium text-[#4A4A4A] mb-1"
                >
                  Image URL or Asset Path
                </label>
                <input
                  id={`shopify-img-url-${product.id}`}
                  type="text"
                  value={product.image}
                  onChange={(e) =>
                    onPatchProduct({
                      image: e.target.value,
                      objectPosition: 'center center',
                      imageTransform: undefined,
                    })
                  }
                  placeholder="/src/assets/images/... or https://..."
                  className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[12.5px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
            )}
          </section>

          {/* Card 3: Pricing */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <h2 className="text-[13.5px] font-semibold text-[#303030]">Pricing</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor={`shopify-price-${product.id}`}
                  className="block text-[12.5px] font-medium text-[#303030] mb-1"
                >
                  Price
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#616161] pointer-events-none">
                    ৳
                  </span>
                  <input
                    id={`shopify-price-${product.id}`}
                    data-testid="shopify-product-price-input"
                    type="number"
                    min={0}
                    step={1}
                    value={product.price}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      onPatchProduct({
                        price: Number.isFinite(next) && next >= 0 ? next : 0,
                      });
                    }}
                    className="w-full h-9 pl-7 pr-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor={`shopify-compare-at-${product.id}`}
                  className="block text-[12.5px] font-medium text-[#303030] mb-1"
                >
                  Compare-at price <span className="font-normal text-[#616161]">(optional)</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-[#616161] pointer-events-none">
                    ৳
                  </span>
                  <input
                    id={`shopify-compare-at-${product.id}`}
                    data-testid="shopify-product-compare-at-input"
                    type="number"
                    min={0}
                    step={1}
                    value={
                      typeof product.compareAtPrice === 'number' && product.compareAtPrice > 0
                        ? product.compareAtPrice
                        : ''
                    }
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) {
                        onPatchProduct({ compareAtPrice: undefined });
                        return;
                      }
                      const next = Number(raw);
                      onPatchProduct({
                        compareAtPrice:
                          Number.isFinite(next) && next > 0 ? Math.round(next) : undefined,
                      });
                    }}
                    placeholder="Original price"
                    className="w-full h-9 pl-7 pr-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] placeholder:text-[#8A8A8A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[#616161]">
                  Shown crossed out when higher than Price.
                </p>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor={`shopify-edition-${product.id}`}
                  className="block text-[12.5px] font-medium text-[#303030] mb-1"
                >
                  Edition badge
                </label>
                <input
                  id={`shopify-edition-${product.id}`}
                  type="text"
                  value={product.edition}
                  onChange={(e) => onPatchProduct({ edition: e.target.value })}
                  placeholder="Tournament Cut"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#F0F0F0] text-[12px]">
              <div>
                <span className="block text-[#616161] mb-0.5">Currency</span>
                <span className="font-medium text-[#303030]">BDT (৳)</span>
              </div>
              <div>
                <span className="block text-[#616161] mb-0.5">Options count</span>
                <span className="font-medium text-[#303030] tabular-nums">
                  {product.variants.length}
                </span>
              </div>
              <div>
                <span className="block text-[#616161] mb-0.5">Inventory value</span>
                <span className="font-medium text-[#303030] tabular-nums">
                  ৳{(product.price * currentStock).toLocaleString('en-US')}
                </span>
              </div>
            </div>
          </section>

          {/* Card 4: Inventory */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-[#303030]">Inventory</h2>
              <span
                data-testid="cms-product-stock-preview"
                className={`text-[12px] font-medium ${
                  inStock ? 'text-[#0C5132]' : 'text-[#8E1F0B]'
                }`}
              >
                {inStock ? `In Stock (${currentStock} units)` : 'Stock Out (0 units)'}
              </span>
            </div>

            <div className="border-t border-[#F0F0F0] pt-3 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`product-sku-${product.id}`}
                    className="block text-[12px] font-medium text-[#303030] mb-1"
                  >
                    SKU (Stock Keeping Unit)
                  </label>
                  <input
                    id={`product-sku-${product.id}`}
                    data-testid="cms-product-sku-input"
                    type="text"
                    value={product.sku ?? resolveProductSku(product)}
                    onChange={(e) => onPatchProduct({ sku: e.target.value })}
                    placeholder={resolveProductSku(product)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] font-mono text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`product-stock-${product.id}`}
                    className="block text-[12px] font-medium text-[#303030] mb-1"
                  >
                    Total Quantity ({hubs.find((h) => h.id === product.hubId)?.name ?? 'All Hubs'})
                  </label>
                  <input
                    id={`product-stock-${product.id}`}
                    data-testid="cms-product-stock-input"
                    aria-label="Stock units"
                    type="number"
                    min={0}
                    step={1}
                    value={currentStock}
                    onChange={(e) => {
                      const rawVal = Number(e.target.value);
                      const cleanUnits =
                        Number.isFinite(rawVal) && rawVal >= 0 ? Math.floor(rawVal) : 0;
                      onPatchProduct({ stock: cleanUnits });
                    }}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                  />
                </div>
              </div>
              <div className="pt-2 border-t border-[#F0F0F0] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor={`product-weight-${product.id}`}
                    className="block text-[12px] font-medium text-[#303030] mb-1"
                  >
                    Weight <span className="font-normal text-[#616161]">(optional, for shipping)</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id={`product-weight-${product.id}`}
                      data-testid="cms-product-weight-input"
                      type="number"
                      min={0}
                      step="any"
                      value={
                        typeof product.weight === 'number' && product.weight > 0
                          ? product.weight
                          : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (!raw) {
                          onPatchProduct({ weight: undefined });
                          return;
                        }
                        const parsed = Number(raw);
                        if (Number.isFinite(parsed) && parsed > 0) {
                          onPatchProduct({
                            weight: parsed,
                            weightUnit: product.weightUnit ?? 'g',
                          });
                        } else {
                          onPatchProduct({ weight: undefined });
                        }
                      }}
                      placeholder="e.g. 250"
                      className="flex-1 min-w-0 h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] placeholder:text-[#8A8A8A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                    />
                    <select
                      aria-label="Weight unit"
                      data-testid="cms-product-weight-unit"
                      value={product.weightUnit ?? 'g'}
                      onChange={(e) =>
                        onPatchProduct({
                          weightUnit: e.target.value === 'kg' ? 'kg' : 'g',
                        })
                      }
                      className="h-9 px-2.5 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                    >
                      <option value="g">g</option>
                      <option value="kg">kg</option>
                    </select>
                  </div>
                </div>
                <p className="self-end pb-1 text-[11.5px] text-[#616161]">
                  Used for future courier parcel weight calculations. Leave blank if not measured yet.
                </p>
              </div>
              <p className="text-[11.5px] text-[#616161]">
                Set quantity to 0 to mark the item as Stock Out on the public shop storefront.
              </p>
            </div>
          </section>

          {/* Card 5: Variants */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-[#303030]">Variants</h2>
              <button
                type="button"
                data-testid="add-variant-option-btn"
                onClick={handleAddVariantOption}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add options like size or pack</span>
              </button>
            </div>

            <div className="space-y-2 pt-1">
              {product.variants.map((variant, idx) => {
                const optionPrice = resolveProductPrice(product, variant);
                return (
                  <div
                    key={idx}
                    data-testid={`cms-variant-row-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      aria-label={`Option ${idx + 1} label`}
                      placeholder="Size / Pack (e.g. M, 6-Pack)"
                      value={variant}
                      onChange={(e) => handleVariantLabelChange(idx, e.target.value)}
                      className="flex-1 min-w-0 h-9 rounded-[8px] border border-[#8A8A8A]/60 bg-white px-3 text-[13px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                    />
                    <div className="relative w-28 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[12.5px] text-[#616161] pointer-events-none">
                        ৳
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        aria-label={`Option ${idx + 1} price`}
                        value={optionPrice}
                        onChange={(e) => handleVariantPriceChange(idx, Number(e.target.value))}
                        className="w-full h-9 rounded-[8px] border border-[#8A8A8A]/60 bg-white pl-6 pr-2.5 text-[13px] text-[#303030] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                      />
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove option ${idx + 1}`}
                      disabled={product.variants.length <= 1}
                      onClick={() => handleRemoveVariantOption(idx)}
                      className="w-9 h-9 rounded-[8px] border border-[#E3E3E3] bg-white hover:bg-red-50 text-[#616161] hover:text-red-600 disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Card 6: Product Specs & Search Engine Listing */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-[#303030]">
                Product Features (Checkmark Specs)
              </h2>
              <button
                type="button"
                data-testid="add-product-feature-btn"
                onClick={handleAddSpec}
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Feature</span>
              </button>
            </div>

            {product.specs.length === 0 ? (
              <p className="text-[12.5px] text-[#616161]">
                No features added yet. Add bullet points to highlight specs on the product modal.
              </p>
            ) : (
              <div className="space-y-2">
                {product.specs.map((spec, idx) => (
                  <div
                    key={idx}
                    data-testid={`cms-spec-row-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <Check className="w-3.5 h-3.5 text-[#008060] shrink-0" />
                    <input
                      type="text"
                      aria-label={`Product feature ${idx + 1}`}
                      placeholder="e.g. 135gsm laser-perforated knit"
                      value={spec}
                      onChange={(e) => handleSpecChange(idx, e.target.value)}
                      className="flex-1 min-w-0 h-8 rounded-[8px] border border-[#8A8A8A]/60 bg-white px-2.5 text-[12.5px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                    />
                    <button
                      type="button"
                      aria-label={`Remove feature ${idx + 1}`}
                      onClick={() => handleRemoveSpec(idx)}
                      className="w-8 h-8 rounded-[8px] border border-[#E3E3E3] bg-white hover:bg-red-50 text-[#616161] hover:text-red-600 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#F0F0F0] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-[#303030]">
                  Search engine listing preview
                </span>
                <span className="text-[11.5px] text-[#616161] inline-flex items-center gap-1">
                  <Globe className="w-3 h-3" />
                  Live shop card
                </span>
              </div>
              <div className="rounded-[8px] bg-[#FAFAFA] border border-[#E3E3E3] p-3 space-y-0.5">
                <p className="text-[11.5px] text-[#4A4A4A] truncate">
                  {brandName} › Shop › {categoryLabel} › {product.id}
                </p>
                <p className="text-[14.5px] font-medium text-[#1A0DAB] truncate">
                  {product.seoTitle?.trim() || `${product.name || 'Untitled Product'} — ${brandName}`}
                </p>
                <p className="text-[12px] text-[#4A4A4A] line-clamp-2">
                  {product.seoDescription?.trim() ||
                    product.description ||
                    'Add a title and description to see how this product appears in the storefront.'}
                </p>
              </div>
              <div className="space-y-2.5 pt-1">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor={`shopify-seo-title-${product.id}`}
                      className="text-[12px] font-medium text-[#303030]"
                    >
                      SEO title <span className="font-normal text-[#616161]">(optional)</span>
                    </label>
                    <span className="text-[11px] text-[#616161] tabular-nums">
                      {(product.seoTitle ?? '').length} / 70
                    </span>
                  </div>
                  <input
                    id={`shopify-seo-title-${product.id}`}
                    data-testid="cms-product-seo-title-input"
                    type="text"
                    value={product.seoTitle ?? ''}
                    onChange={(e) =>
                      onPatchProduct({
                        seoTitle: e.target.value.length > 0 ? e.target.value : undefined,
                      })
                    }
                    placeholder={`${product.name || 'Product'} — ${brandName}`}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor={`shopify-seo-desc-${product.id}`}
                      className="text-[12px] font-medium text-[#303030]"
                    >
                      SEO meta description <span className="font-normal text-[#616161]">(optional)</span>
                    </label>
                    <span className="text-[11px] text-[#616161] tabular-nums">
                      {(product.seoDescription ?? '').length} / 160
                    </span>
                  </div>
                  <textarea
                    id={`shopify-seo-desc-${product.id}`}
                    data-testid="cms-product-seo-description-input"
                    rows={2}
                    value={product.seoDescription ?? ''}
                    onChange={(e) =>
                      onPatchProduct({
                        seoDescription: e.target.value.length > 0 ? e.target.value : undefined,
                      })
                    }
                    placeholder="Optional search engine summary for this product page..."
                    className="w-full px-3 py-2 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[12.5px] leading-[1.45] text-[#303030] placeholder:text-[#8A8A8A] focus:outline-none focus:ring-2 focus:ring-[#005BD3] resize-y"
                  />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR COLUMN (Status, Publishing, Product organization, Theme template) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Status Card */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <h2 className="text-[13.5px] font-semibold text-[#303030]">Status</h2>
            <select
              aria-label="Product status"
              value={inStock ? 'active' : 'out'}
              onChange={(e) => {
                if (e.target.value === 'active') {
                  onPatchProduct({ stock: currentStock > 0 ? currentStock : 10 });
                } else {
                  onPatchProduct({ stock: 0 });
                }
              }}
              className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
            >
              <option value="active">Active (In Stock)</option>
              <option value="out">Draft / Stock Out (0 units)</option>
            </select>
          </section>

          {/* Publishing / Sales Channels Card */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
            <h2 className="text-[13.5px] font-semibold text-[#303030]">Publishing</h2>
            <div className="space-y-2">
              <p className="text-[12px] font-medium text-[#616161]">Sales channels</p>
              <div className="flex items-center gap-2 text-[12.5px] text-[#303030]">
                <span className="w-4 h-4 rounded bg-[#1A1A1A] text-white flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" />
                </span>
                <span>Online Store (Shop Catalog)</span>
              </div>
              <label className="flex items-start gap-2 text-[12.5px] text-[#303030] cursor-pointer select-none">
                <input
                  type="checkbox"
                  data-testid="cms-product-featured-checkbox"
                  checked={Boolean(product.featured)}
                  onChange={(e) => onPatchProduct({ featured: e.target.checked })}
                  className="mt-0.5 h-4 w-4 rounded border-[#8A8A8A] accent-[#1A1A1A] cursor-pointer shrink-0"
                />
                <span>
                  Featured Slider (Landing Page)
                  <span className="block text-[11px] text-[#616161]">
                    Showcases this product in the home auto-slider.
                  </span>
                </span>
              </label>
            </div>
            <div className="pt-2 border-t border-[#F0F0F0] space-y-1">
              <p className="text-[12px] font-medium text-[#616161]">Markets</p>
              <p className="text-[12.5px] text-[#303030]">
                Bangladesh Nationwide · Pathao COD
              </p>
            </div>
          </section>

          {/* Product Organization Card */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-[#303030] inline-flex items-center gap-1.5">
                <span>Product organization</span>
                <Info className="w-3.5 h-3.5 text-[#8A8A8A]" />
              </h2>
              <button
                type="button"
                onClick={onOpenCategories}
                className="text-[11.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
              >
                Categories
              </button>
            </div>

            <div>
              <label
                htmlFor={`product-cat-${product.id}`}
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Category
              </label>
              <select
                id={`product-cat-${product.id}`}
                data-testid="cms-product-category-select"
                value={product.category}
                onChange={(e) =>
                  onPatchProduct({ category: e.target.value as ShopCategoryId })
                }
                className="w-full h-9 px-2.5 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              >
                {!hasKnownCategory && (
                  <option value={product.category}>{product.category}</option>
                )}
                {content.shopPage.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.number}. {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={`shopify-org-type-${product.id}`}
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Product type / Edition
              </label>
              <input
                id={`shopify-org-type-${product.id}`}
                type="text"
                value={product.edition}
                onChange={(e) => onPatchProduct({ edition: e.target.value })}
                className="w-full h-9 px-3 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>

            <div>
              <label
                htmlFor={`product-hub-${product.id}`}
                className="block text-[12px] font-medium text-[#303030] mb-1"
              >
                Storage Hub Location
              </label>
              <select
                id={`product-hub-${product.id}`}
                data-testid="cms-product-hub-select"
                value={product.hubId ?? ''}
                onChange={(e) =>
                  onPatchProduct({ hubId: e.target.value ? e.target.value : undefined })
                }
                className="w-full h-9 px-2.5 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              >
                <option value="">Unassigned Hub</option>
                {hubs.map((hub) => (
                  <option key={hub.id} value={hub.id}>
                    {hub.name} ({hub.city})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-[12px] font-medium text-[#303030] mb-1">Vendor</span>
              <div className="h-9 px-3 rounded-[8px] border border-[#E3E3E3] bg-[#FAFAFA] flex items-center text-[13px] text-[#616161]">
                {brandName}
              </div>
            </div>
          </section>

          {/* Theme Template Card (Image Framing) */}
          <section className="rounded-[12px] border border-[#E3E3E3] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-2.5">
            <h2 className="text-[13.5px] font-semibold text-[#303030]">Theme template</h2>
            <select
              aria-label="Image framing template"
              value={product.imageFit ?? 'cover'}
              onChange={(e) =>
                onPatchProduct({ imageFit: e.target.value === 'contain' ? 'contain' : 'cover' })
              }
              className="w-full h-9 px-2.5 rounded-[8px] border border-[#8A8A8A]/60 bg-white text-[13px] text-[#303030] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
            >
              <option value="cover">Default product card (Fill 4:5)</option>
              <option value="contain">Fit full photo (No crop)</option>
            </select>
          </section>
        </div>
      </div>
    </div>
  );
}
