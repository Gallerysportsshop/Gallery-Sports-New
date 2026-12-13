import type { HubLocation, ShopProduct } from './shopData';
import { DEFAULT_HUBS, resolveProductStock } from './shopData';

export type PurchaseOrderStatus = 'Draft' | 'Ordered' | 'Partial' | 'Received';

export interface PurchaseOrderLineItem {
  productId: string;
  productName: string;
  sku: string;
  unitCost: number;
  orderedQty: number;
  receivedQty: number;
}

export interface PurchaseOrderRecord {
  id: string;
  poNumber: string;
  vendorName: string;
  vendorLocation?: string;
  destinationHubId: string;
  purchaseDate: string;
  expectedArrival: string;
  status: PurchaseOrderStatus;
  notes?: string;
  items: PurchaseOrderLineItem[];
  totalCost: number;
  createdAt: string;
  receivedAt?: string;
}

export type TransferType = 'hub-to-hub' | 'return-to-vendor';
export type TransferStatus = 'Pending' | 'In Transit' | 'Completed' | 'Returned';

export interface InventoryTransferLineItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
}

export interface InventoryTransferRecord {
  id: string;
  transferNumber: string;
  transferType: TransferType;
  originHubId: string;
  destinationHubId?: string;
  vendorName?: string;
  transferDate: string;
  status: TransferStatus;
  notes?: string;
  items: InventoryTransferLineItem[];
  createdAt: string;
  completedAt?: string;
}

export function resolveProductSku(
  product: Pick<ShopProduct, 'id' | 'sku'> & { name?: string }
): string {
  const explicit = product.sku?.trim();
  if (explicit) return explicit.toUpperCase();
  const cleanId = product.id
    .replace(/^(custom-product-|padelon-)/i, '')
    .replace(/[^a-z0-9]+/gi, '')
    .toUpperCase();
  const nameInitials = (product.name ?? '')
    .split(/[^a-z0-9]+/i)
    .filter(Boolean)
    .slice(0, 4)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
  if (nameInitials.length >= 2 && cleanId.length >= 4) {
    return `GS-${nameInitials}-${cleanId.slice(-4)}`;
  }
  const token = cleanId.length > 8 ? cleanId.slice(-8) : cleanId;
  return `GS-${token || 'ITEM'}`;
}

export function resolveDefaultPrimaryHubId(
  product: Pick<ShopProduct, 'hubId'>,
  hubs: readonly HubLocation[] = DEFAULT_HUBS
): string {
  if (product.hubId && hubs.some((h) => h.id === product.hubId)) {
    return product.hubId;
  }
  return product.hubId?.trim() || hubs[0]?.id || 'dhaka-central';
}

export function resolveEffectiveHubStockMap(
  product: Pick<ShopProduct, 'stock' | 'hubId' | 'hubStock'>,
  hubs: readonly HubLocation[] = DEFAULT_HUBS
): Record<string, number> {
  if (product.hubStock && Object.keys(product.hubStock).length > 0) {
    const cleaned: Record<string, number> = {};
    for (const [hubId, rawQty] of Object.entries(product.hubStock)) {
      if (!hubId) continue;
      const qty = Number(rawQty);
      cleaned[hubId] = Number.isFinite(qty) && qty >= 0 ? Math.floor(qty) : 0;
    }
    if (Object.keys(cleaned).length > 0) {
      return cleaned;
    }
  }

  const baseStock = resolveProductStock(product) ?? 10;
  const primaryHubId = resolveDefaultPrimaryHubId(product, hubs);
  return { [primaryHubId]: baseStock };
}

export function getHubUnitsForProduct(
  product: Pick<ShopProduct, 'stock' | 'hubId' | 'hubStock'>,
  hubId: string,
  hubs: readonly HubLocation[] = DEFAULT_HUBS
): number {
  const map = resolveEffectiveHubStockMap(product, hubs);
  return map[hubId] ?? 0;
}

export function getTotalUnitsForProduct(
  product: Pick<ShopProduct, 'stock' | 'hubId' | 'hubStock'>,
  hubs: readonly HubLocation[] = DEFAULT_HUBS
): number {
  if (product.hubStock && Object.keys(product.hubStock).length > 0) {
    const map = resolveEffectiveHubStockMap(product, hubs);
    return Object.values(map).reduce((sum, qty) => sum + qty, 0);
  }
  return resolveProductStock(product) ?? 10;
}

export function updateSingleHubStockForProduct(
  product: ShopProduct,
  hubId: string,
  nextUnits: number,
  hubs: readonly HubLocation[] = DEFAULT_HUBS
): ShopProduct {
  const cleanUnits = Number.isFinite(nextUnits) && nextUnits >= 0 ? Math.floor(nextUnits) : 0;
  const nextMap = {
    ...resolveEffectiveHubStockMap(product, hubs),
    [hubId]: cleanUnits,
  };
  const totalUnits = Object.values(nextMap).reduce((sum, qty) => sum + qty, 0);

  let nextPrimaryHubId = product.hubId;
  if (!nextPrimaryHubId || (nextMap[nextPrimaryHubId] ?? 0) === 0) {
    const firstNonZero = Object.entries(nextMap).find(([, qty]) => qty > 0)?.[0];
    if (firstNonZero) {
      nextPrimaryHubId = firstNonZero;
    } else if (cleanUnits > 0) {
      nextPrimaryHubId = hubId;
    }
  }

  return {
    ...product,
    hubId: nextPrimaryHubId,
    hubStock: nextMap,
    stock: totalUnits,
  };
}

export function updateTotalStockForProduct(
  product: ShopProduct,
  nextTotalUnits: number,
  hubs: readonly HubLocation[] = DEFAULT_HUBS
): ShopProduct {
  const targetTotal =
    Number.isFinite(nextTotalUnits) && nextTotalUnits >= 0 ? Math.floor(nextTotalUnits) : 0;
  const currentMap = { ...resolveEffectiveHubStockMap(product, hubs) };
  const currentTotal = Object.values(currentMap).reduce((sum, qty) => sum + qty, 0);
  const delta = targetTotal - currentTotal;
  const primaryHubId = resolveDefaultPrimaryHubId(product, hubs);

  if (delta >= 0) {
    currentMap[primaryHubId] = (currentMap[primaryHubId] ?? 0) + delta;
  } else {
    let remainingToDeduct = Math.abs(delta);
    const orderedHubIds = [
      primaryHubId,
      ...Object.keys(currentMap).filter((id) => id !== primaryHubId),
    ];
    for (const hId of orderedHubIds) {
      if (remainingToDeduct <= 0) break;
      const available = currentMap[hId] ?? 0;
      const take = Math.min(available, remainingToDeduct);
      currentMap[hId] = available - take;
      remainingToDeduct -= take;
    }
  }

  const finalTotal = Object.values(currentMap).reduce((sum, qty) => sum + qty, 0);
  return {
    ...product,
    hubId: primaryHubId,
    hubStock: currentMap,
    stock: finalTotal,
  };
}

export function computePendingOutboundUnitsByProduct(
  transfers: readonly InventoryTransferRecord[] = []
): Record<string, number> {
  const reserved: Record<string, number> = {};
  for (const transfer of transfers) {
    if (transfer.status !== 'Pending' && transfer.status !== 'In Transit') continue;
    for (const item of transfer.items) {
      reserved[item.productId] = (reserved[item.productId] ?? 0) + Math.max(0, item.quantity);
    }
  }
  return reserved;
}

export function nextPurchaseOrderNumber(
  existing: readonly Pick<PurchaseOrderRecord, 'poNumber'>[] = []
): string {
  let maxNum = 1000;
  for (const po of existing) {
    const match = po.poNumber.match(/(\d+)/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `#PO-${maxNum + 1}`;
}

export function nextTransferNumber(
  existing: readonly Pick<InventoryTransferRecord, 'transferNumber'>[] = []
): string {
  let maxNum = 1000;
  for (const tr of existing) {
    const match = tr.transferNumber.match(/(\d+)/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return `#TR-${maxNum + 1}`;
}

export function computePurchaseOrderTotal(
  items: readonly Pick<PurchaseOrderLineItem, 'unitCost' | 'orderedQty'>[]
): number {
  return Math.round(
    items.reduce((sum, item) => {
      const cost = Number.isFinite(item.unitCost) && item.unitCost >= 0 ? item.unitCost : 0;
      const qty = Number.isFinite(item.orderedQty) && item.orderedQty >= 0 ? item.orderedQty : 0;
      return sum + cost * qty;
    }, 0)
  );
}

export function validatePurchaseOrderInput(input: {
  vendorName: string;
  destinationHubId: string;
  purchaseDate: string;
  expectedArrival: string;
  items: readonly Pick<PurchaseOrderLineItem, 'productId' | 'unitCost' | 'orderedQty'>[];
}): { valid: boolean; error?: string } {
  if (!input.vendorName.trim()) {
    return { valid: false, error: 'Please enter a vendor or supplier name.' };
  }
  if (!input.destinationHubId.trim()) {
    return { valid: false, error: 'Please select a destination hub.' };
  }
  if (!input.purchaseDate.trim()) {
    return { valid: false, error: 'Please select a purchase date.' };
  }
  if (!input.expectedArrival.trim()) {
    return { valid: false, error: 'Please select an expected arrival date.' };
  }
  if (input.items.length === 0) {
    return { valid: false, error: 'Add at least one product line item to the purchase order.' };
  }
  for (const item of input.items) {
    if (!item.productId.trim()) {
      return { valid: false, error: 'Every line item must select a product.' };
    }
    if (!Number.isFinite(item.orderedQty) || item.orderedQty < 1) {
      return { valid: false, error: 'Ordered quantity must be at least 1 unit.' };
    }
    if (!Number.isFinite(item.unitCost) || item.unitCost < 0) {
      return { valid: false, error: 'Unit cost price cannot be negative.' };
    }
  }
  return { valid: true };
}

export function applyPurchaseOrderReceive(params: {
  purchaseOrders: readonly PurchaseOrderRecord[];
  products: readonly ShopProduct[];
  hubs?: readonly HubLocation[];
  poId: string;
  receivedQtyByProductId?: Record<string, number>;
  nowIso?: string;
}): {
  ok: boolean;
  error?: string;
  purchaseOrders: PurchaseOrderRecord[];
  products: ShopProduct[];
  receivedUnitsTotal: number;
} {
  const hubs = params.hubs && params.hubs.length > 0 ? params.hubs : DEFAULT_HUBS;
  const targetPo = params.purchaseOrders.find((po) => po.id === params.poId);
  if (!targetPo) {
    return {
      ok: false,
      error: 'Purchase order not found.',
      purchaseOrders: [...params.purchaseOrders],
      products: [...params.products],
      receivedUnitsTotal: 0,
    };
  }
  if (targetPo.status === 'Received') {
    return {
      ok: false,
      error: 'All inventory on this purchase order has already been received.',
      purchaseOrders: [...params.purchaseOrders],
      products: [...params.products],
      receivedUnitsTotal: 0,
    };
  }

  const deltaByProductId: Record<string, number> = {};
  let receivedUnitsTotal = 0;

  const updatedItems: PurchaseOrderLineItem[] = targetPo.items.map((item) => {
    const remaining = Math.max(0, item.orderedQty - item.receivedQty);
    if (remaining === 0) return item;
    const requested =
      params.receivedQtyByProductId && item.productId in params.receivedQtyByProductId
        ? Math.floor(params.receivedQtyByProductId[item.productId] ?? 0)
        : remaining;
    const appliedDelta = Math.max(0, Math.min(remaining, Number.isFinite(requested) ? requested : 0));
    if (appliedDelta > 0) {
      deltaByProductId[item.productId] = (deltaByProductId[item.productId] ?? 0) + appliedDelta;
      receivedUnitsTotal += appliedDelta;
    }
    return {
      ...item,
      receivedQty: item.receivedQty + appliedDelta,
    };
  });

  if (receivedUnitsTotal === 0) {
    return {
      ok: false,
      error: 'Enter at least 1 unit to receive.',
      purchaseOrders: [...params.purchaseOrders],
      products: [...params.products],
      receivedUnitsTotal: 0,
    };
  }

  const allReceived = updatedItems.every((item) => item.receivedQty >= item.orderedQty);
  const nextStatus: PurchaseOrderStatus = allReceived ? 'Received' : 'Partial';
  const nowTimestamp = params.nowIso ?? new Date().toISOString();

  const updatedPo: PurchaseOrderRecord = {
    ...targetPo,
    items: updatedItems,
    status: nextStatus,
    receivedAt: nowTimestamp,
  };

  const nextProducts = params.products.map((product) => {
    const addQty = deltaByProductId[product.id] ?? 0;
    if (addQty <= 0) return product;
    const currentHubQty = getHubUnitsForProduct(product, targetPo.destinationHubId, hubs);
    return updateSingleHubStockForProduct(
      product,
      targetPo.destinationHubId,
      currentHubQty + addQty,
      hubs
    );
  });

  return {
    ok: true,
    purchaseOrders: params.purchaseOrders.map((po) => (po.id === targetPo.id ? updatedPo : po)),
    products: nextProducts,
    receivedUnitsTotal,
  };
}

export function validateTransferInput(params: {
  transferType: TransferType;
  originHubId: string;
  destinationHubId?: string;
  vendorName?: string;
  items: readonly Pick<InventoryTransferLineItem, 'productId' | 'quantity'>[];
  products: readonly ShopProduct[];
  hubs?: readonly HubLocation[];
}): { valid: boolean; error?: string } {
  const hubs = params.hubs && params.hubs.length > 0 ? params.hubs : DEFAULT_HUBS;

  if (!params.originHubId.trim()) {
    return { valid: false, error: 'Please select an origin hub.' };
  }
  if (params.transferType === 'hub-to-hub') {
    if (!params.destinationHubId?.trim()) {
      return { valid: false, error: 'Please select a destination hub.' };
    }
    if (params.destinationHubId === params.originHubId) {
      return { valid: false, error: 'Origin and destination hubs must be different.' };
    }
  } else {
    if (!params.vendorName?.trim()) {
      return { valid: false, error: 'Please enter the vendor name for this return.' };
    }
  }
  if (params.items.length === 0) {
    return { valid: false, error: 'Add at least one product to transfer.' };
  }

  const productById = new Map(params.products.map((p) => [p.id, p]));
  const aggregatedByProduct: Record<string, number> = {};

  for (const item of params.items) {
    if (!item.productId.trim()) {
      return { valid: false, error: 'Every transfer line must select a product.' };
    }
    if (!Number.isFinite(item.quantity) || item.quantity < 1) {
      return { valid: false, error: 'Transfer quantity must be at least 1 unit.' };
    }
    aggregatedByProduct[item.productId] =
      (aggregatedByProduct[item.productId] ?? 0) + Math.floor(item.quantity);
  }

  for (const [productId, requestedQty] of Object.entries(aggregatedByProduct)) {
    const product = productById.get(productId);
    if (!product) {
      return { valid: false, error: 'One of the selected products no longer exists.' };
    }
    const available = getHubUnitsForProduct(product, params.originHubId, hubs);
    if (requestedQty > available) {
      return {
        valid: false,
        error: `${product.name} only has ${available} unit(s) available in the selected origin hub.`,
      };
    }
  }

  return { valid: true };
}

export function applyInventoryTransferCompletion(params: {
  transfers: readonly InventoryTransferRecord[];
  products: readonly ShopProduct[];
  hubs?: readonly HubLocation[];
  transferId: string;
  nowIso?: string;
}): {
  ok: boolean;
  error?: string;
  transfers: InventoryTransferRecord[];
  products: ShopProduct[];
} {
  const hubs = params.hubs && params.hubs.length > 0 ? params.hubs : DEFAULT_HUBS;
  const target = params.transfers.find((tr) => tr.id === params.transferId);
  if (!target) {
    return {
      ok: false,
      error: 'Transfer record not found.',
      transfers: [...params.transfers],
      products: [...params.products],
    };
  }
  if (target.status === 'Completed' || target.status === 'Returned') {
    return {
      ok: false,
      error: 'This transfer has already been completed.',
      transfers: [...params.transfers],
      products: [...params.products],
    };
  }

  const validation = validateTransferInput({
    transferType: target.transferType,
    originHubId: target.originHubId,
    destinationHubId: target.destinationHubId,
    vendorName: target.vendorName,
    items: target.items,
    products: params.products,
    hubs,
  });

  if (!validation.valid) {
    return {
      ok: false,
      error: validation.error,
      transfers: [...params.transfers],
      products: [...params.products],
    };
  }

  const moveByProduct: Record<string, number> = {};
  for (const item of target.items) {
    moveByProduct[item.productId] = (moveByProduct[item.productId] ?? 0) + Math.floor(item.quantity);
  }

  const nextProducts = params.products.map((product) => {
    const moveQty = moveByProduct[product.id] ?? 0;
    if (moveQty <= 0) return product;
    const originQty = getHubUnitsForProduct(product, target.originHubId, hubs);
    let updated = updateSingleHubStockForProduct(
      product,
      target.originHubId,
      Math.max(0, originQty - moveQty),
      hubs
    );

    if (target.transferType === 'hub-to-hub' && target.destinationHubId) {
      const destQty = getHubUnitsForProduct(updated, target.destinationHubId, hubs);
      updated = updateSingleHubStockForProduct(
        updated,
        target.destinationHubId,
        destQty + moveQty,
        hubs
      );
    }
    return updated;
  });

  const completedStatus: TransferStatus =
    target.transferType === 'return-to-vendor' ? 'Returned' : 'Completed';
  const nowTimestamp = params.nowIso ?? new Date().toISOString();

  const updatedTransfer: InventoryTransferRecord = {
    ...target,
    status: completedStatus,
    completedAt: nowTimestamp,
  };

  return {
    ok: true,
    transfers: params.transfers.map((tr) => (tr.id === target.id ? updatedTransfer : tr)),
    products: nextProducts,
  };
}
