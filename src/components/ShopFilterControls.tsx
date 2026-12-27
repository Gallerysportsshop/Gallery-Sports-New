import { type ReactNode, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  type ShopCategoryId,
  formatTakaPrice,
} from '../data/shopData';
import {
  type CatalogPriceBounds,
  type CollectionFilterOption,
  type ShopFilterState,
  type SizeFilterOption,
  isPriceFilterActive,
} from '../data/shopFilterLogic';

interface ShopFilterControlsProps {
  idPrefix: string;
  collections: readonly CollectionFilterOption[];
  sizeOptions: readonly SizeFilterOption[];
  bounds: CatalogPriceBounds;
  state: ShopFilterState;
  showClearButton?: boolean;
  onToggleCategory: (categoryId: ShopCategoryId | 'all') => void;
  onToggleInStockOnly: (checked: boolean) => void;
  onToggleSize: (size: string) => void;
  onPriceChange: (nextMin: number, nextMax: number) => void;
  onClearAll: () => void;
}

type FilterGroupKey = 'collection' | 'availability' | 'size' | 'price';

function FilterCheckbox({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`w-[15px] h-[15px] rounded-[2px] border bg-white flex items-center justify-center shrink-0 transition-colors ${
        checked ? 'border-[#1A1A1A] text-[#1A1A1A]' : 'border-[#767676] text-transparent'
      }`}
    >
      <Check className="w-[11px] h-[11px]" strokeWidth={2.75} />
    </span>
  );
}

function CollapsibleFilterPanel({
  isOpen,
  id,
  ariaLabel,
  reducedMotion,
  className = '',
  children,
}: {
  isOpen: boolean;
  id: string;
  ariaLabel: string;
  reducedMotion: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key={id}
          initial={reducedMotion ? false : { height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={reducedMotion ? undefined : { height: 0, opacity: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : {
                  height: { duration: 0.26, ease: [0.16, 1, 0.3, 1] },
                  opacity: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
                }
          }
          className="overflow-hidden -mx-2 px-2"
        >
          <div id={id} role="group" aria-label={ariaLabel} className={className}>
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ShopFilterControls({
  idPrefix,
  collections,
  sizeOptions,
  bounds,
  state,
  showClearButton = true,
  onToggleCategory,
  onToggleInStockOnly,
  onToggleSize,
  onPriceChange,
  onClearAll,
}: ShopFilterControlsProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [expanded, setExpanded] = useState<Record<FilterGroupKey, boolean>>({
    collection: true,
    availability: true,
    size: true,
    price: true,
  });

  const toggleGroup = (key: FilterGroupKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const priceSpan = Math.max(1, bounds.max - bounds.min);
  const clampedMin = Math.min(state.priceMax, Math.max(bounds.min, state.priceMin));
  const clampedMax = Math.max(clampedMin, Math.min(bounds.max, state.priceMax));
  const leftPercent = ((clampedMin - bounds.min) / priceSpan) * 100;
  const rightPercent = ((clampedMax - bounds.min) / priceSpan) * 100;

  const sliderStep = priceSpan <= 500 ? 10 : priceSpan <= 3000 ? 10 : 50;

  const hasAnyActiveFilter =
    state.categories.length > 0 ||
    state.inStockOnly ||
    state.sizes.length > 0 ||
    isPriceFilterActive(state, bounds) ||
    state.searchQuery.trim().length > 0;

  const renderGroupHeader = (key: FilterGroupKey, label: string) => {
    const isOpen = expanded[key];
    return (
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={`${idPrefix}-group-${key}`}
        data-testid={`${idPrefix}-toggle-${key}`}
        onClick={() => toggleGroup(key)}
        className="w-full py-4 flex items-center justify-between text-left text-[15.5px] font-bold leading-snug tracking-[-0.01em] text-[#0A0A0A] hover:opacity-75 transition-opacity cursor-pointer"
      >
        <span>{label}</span>
        {isOpen ? (
          <Minus className="w-4 h-4 text-[#0A0A0A] shrink-0" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Plus className="w-4 h-4 text-[#0A0A0A] shrink-0" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    );
  };

  return (
    <div className="divide-y divide-black/12">
      {/* 1. Collection */}
      <div>
        {renderGroupHeader('collection', 'Collection')}
        <CollapsibleFilterPanel
          isOpen={expanded.collection}
          id={`${idPrefix}-group-collection`}
          ariaLabel="Collection"
          reducedMotion={prefersReducedMotion}
          className="pb-4 space-y-2.5"
        >
          {collections.map((opt) => {
            const isSelected =
              opt.id === 'all'
                ? state.categories.length === 0
                : state.categories.includes(opt.id);
            return (
              <button
                key={opt.id}
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                data-testid={`${idPrefix}-collection-${opt.id}`}
                onClick={() => onToggleCategory(opt.id)}
                className="w-full flex items-center gap-2.5 text-left text-[14px] font-normal text-[#333333] hover:text-[#0A0A0A] transition-colors cursor-pointer"
              >
                <FilterCheckbox checked={isSelected} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </CollapsibleFilterPanel>
      </div>

      {/* 2. Availability */}
      <div>
        {renderGroupHeader('availability', 'Availability')}
        <CollapsibleFilterPanel
          isOpen={expanded.availability}
          id={`${idPrefix}-group-availability`}
          ariaLabel="Availability"
          reducedMotion={prefersReducedMotion}
          className="pb-4"
        >
          <button
            type="button"
            role="checkbox"
            aria-checked={state.inStockOnly}
            data-testid={`${idPrefix}-in-stock-only`}
            onClick={() => onToggleInStockOnly(!state.inStockOnly)}
            className="w-full flex items-center gap-2.5 text-left text-[14px] font-normal text-[#333333] hover:text-[#0A0A0A] transition-colors cursor-pointer"
          >
            <FilterCheckbox checked={state.inStockOnly} />
            <span>In stock only</span>
          </button>
        </CollapsibleFilterPanel>
      </div>

      {/* 3. Size */}
      <div>
        {renderGroupHeader('size', 'Size')}
        <CollapsibleFilterPanel
          isOpen={expanded.size}
          id={`${idPrefix}-group-size`}
          ariaLabel="Size"
          reducedMotion={prefersReducedMotion}
          className="pb-4 space-y-2.5"
        >
          {sizeOptions.map((opt) => {
            const isSelected = state.sizes.includes(opt.size);
            return (
              <button
                key={opt.size}
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                data-testid={`${idPrefix}-size-${opt.size}`}
                onClick={() => onToggleSize(opt.size)}
                className="w-full flex items-center gap-2.5 text-left text-[14px] font-normal text-[#333333] hover:text-[#0A0A0A] transition-colors cursor-pointer"
              >
                <FilterCheckbox checked={isSelected} />
                <span>{opt.size}</span>
              </button>
            );
          })}
        </CollapsibleFilterPanel>
      </div>

      {/* 4. Price Range */}
      <div>
        {renderGroupHeader('price', 'Price Range')}
        <CollapsibleFilterPanel
          isOpen={expanded.price}
          id={`${idPrefix}-group-price`}
          ariaLabel="Price Range"
          reducedMotion={prefersReducedMotion}
          className="pb-5 space-y-3"
        >
          {/* Current Min / Max amounts above slider */}
          <div className="flex items-center justify-between text-[14px] font-normal text-[#1A1A1A] tabular-nums">
            <span data-testid={`${idPrefix}-price-label-min`}>{formatTakaPrice(clampedMin)}</span>
            <span data-testid={`${idPrefix}-price-label-max`}>{formatTakaPrice(clampedMax)}</span>
          </div>

          {/* Thin dark dual-handle slider with hollow white-centered thumbs */}
          <div className="relative h-5 flex items-center select-none">
            <div className="w-full h-[2px] bg-[#CCCCCC] relative">
              <div
                className="absolute top-0 bottom-0 bg-[#1A1A1A]"
                style={{
                  left: `${Math.max(0, Math.min(100, leftPercent))}%`,
                  right: `${Math.max(0, Math.min(100, 100 - rightPercent))}%`,
                }}
              />
            </div>

            <input
              type="range"
              aria-label="Minimum price"
              data-testid={`${idPrefix}-price-slider-min`}
              min={bounds.min}
              max={bounds.max}
              step={sliderStep}
              value={clampedMin}
              onChange={(e) => {
                const next = Math.min(Number(e.target.value), clampedMax);
                onPriceChange(next, clampedMax);
              }}
              className={`dual-range-input ${
                clampedMin >= bounds.min + priceSpan * 0.8 ? 'z-20' : 'z-10'
              }`}
            />
            <input
              type="range"
              aria-label="Maximum price"
              data-testid={`${idPrefix}-price-slider-max`}
              min={bounds.min}
              max={bounds.max}
              step={sliderStep}
              value={clampedMax}
              onChange={(e) => {
                const next = Math.max(Number(e.target.value), clampedMin);
                onPriceChange(clampedMin, next);
              }}
              className="dual-range-input z-[15]"
            />
          </div>

          {/* Helper text below slider */}
          <p
            data-testid={`${idPrefix}-price-helper`}
            className="text-[12.5px] leading-snug text-[#595959] tabular-nums"
          >
            Drag to set your budget between {formatTakaPrice(bounds.min)} and{' '}
            {formatTakaPrice(bounds.max)}
          </p>
        </CollapsibleFilterPanel>
      </div>

      {/* Simple Clear all text link below filters */}
      {showClearButton && (
        <div className="pt-4">
          <button
            type="button"
            data-testid={`${idPrefix}-clear-all`}
            onClick={onClearAll}
            disabled={!hasAnyActiveFilter}
            className="text-[13.5px] font-normal text-[#333333] underline underline-offset-4 hover:text-[#0A0A0A] disabled:text-[#6B6B6B] disabled:no-underline disabled:cursor-default transition-colors cursor-pointer"
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}
