import crypto from 'node:crypto';
import {
  type AdminLoyaltyDirectoryEntry,
  type LoyaltyAccountRecord,
  type LoyaltyBalanceSummary,
  type LoyaltyEarnStatus,
  type LoyaltyLedgerEntry,
  type LoyaltyRedeemStatus,
  calculateLoyaltyEarnPoints,
  calculatePointsTakaValue,
  normalizeLoyaltyEmail,
  normalizeLoyaltyPhone,
  phonesMatchForLoyalty,
  resolveLoyaltyCustomerKey,
} from '../data/loyaltyLogic.ts';
import {
  type CustomerOrderRecord,
  normalizeOrderId,
} from '../data/orderStatusCore.ts';
import {
  LoyaltyPersistenceError,
  type LoyaltyStorageAdapter,
  resolveLoyaltyStorage,
} from './loyaltyPersistence.ts';

export interface LoyaltyIdentityInput {
  customerKey?: string;
  customerId?: string;
  email?: string;
  phone?: string;
  fullName?: string;
  fallbackId?: string;
}

export interface LoyaltyOrderSettlementResult {
  applied: boolean;
  storageReady: boolean;
  storageWarning?: string;
  customerKey?: string;
  loyaltyPointsEarned: number;
  loyaltyPointsRedeemed: number;
  loyaltyDiscount: number;
  loyaltyEarnStatus: LoyaltyEarnStatus;
  loyaltyRedeemStatus: LoyaltyRedeemStatus;
  loyaltyBalanceAfterOrder: number;
  error?: string;
}

export interface LoyaltyStatusTransitionResult {
  applied: boolean;
  storageReady: boolean;
  storageWarning?: string;
  customerKey?: string;
  earnStatus?: LoyaltyEarnStatus;
  redeemStatus?: LoyaltyRedeemStatus;
  balanceAfter?: number;
  pendingAfter?: number;
}

export interface LoyaltyStoreOptions {
  adapter?: LoyaltyStorageAdapter;
  dataDir?: string;
  requireDurable?: boolean;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}

function mergeUnique(existing: readonly string[], next: string): string[] {
  const clean = next.trim();
  if (!clean) return [...existing];
  if (existing.includes(clean)) return [...existing];
  return [...existing, clean];
}

export function createLoyaltyStore(options: LoyaltyStoreOptions = {}) {
  const adapter =
    options.adapter ??
    resolveLoyaltyStorage({
      dataDir: options.dataDir,
      requireDurable: options.requireDurable,
      env: options.env,
      fetchImpl: options.fetchImpl,
    });

  let storageReady = adapter.durable;
  let storageWarning: string | undefined = adapter.warningMessage;
  let accountsCache: LoyaltyAccountRecord[] = [];
  let loaded = false;

  // Serialize mutations within the same server process to eliminate intra-process race conditions;
  // cross-instance safety is enforced via DB compare-and-swap + unique idempotency keys.
  let mutationChain: Promise<unknown> = Promise.resolve();
  const withLock = <T,>(fn: () => Promise<T>): Promise<T> => {
    const next = mutationChain.then(fn, fn);
    mutationChain = next.catch(() => {});
    return next;
  };

  const refreshAccounts = async (): Promise<boolean> => {
    if (!adapter.durable) {
      storageReady = false;
      storageWarning = adapter.warningMessage;
      return false;
    }
    try {
      const snapshot = await adapter.loadAll();
      accountsCache = snapshot.accounts;
      storageReady = true;
      storageWarning = undefined;
      loaded = true;
      return true;
    } catch (err) {
      storageReady = false;
      storageWarning =
        err instanceof LoyaltyPersistenceError
          ? err.message
          : 'Unable to load durable loyalty storage.';
      return false;
    }
  };

  const ensureReady = async (): Promise<boolean> => {
    if (!adapter.durable) {
      storageReady = false;
      storageWarning = adapter.warningMessage;
      return false;
    }
    if (loaded && adapter.kind === 'local-file') {
      return refreshAccounts();
    }
    return refreshAccounts();
  };

  const findAccountByIdentity = (
    accounts: readonly LoyaltyAccountRecord[],
    identity: LoyaltyIdentityInput
  ): LoyaltyAccountRecord | null => {
    if (identity.customerKey) {
      const exact = accounts.find((a) => a.customerKey === identity.customerKey);
      if (exact) return exact;
    }

    const email = normalizeLoyaltyEmail(identity.email);
    const phone = normalizeLoyaltyPhone(identity.phone);
    const custId = (identity.customerId ?? '').trim();

    if (custId) {
      const byCustId = accounts.find((a) => a.customerId && a.customerId === custId);
      if (byCustId) return byCustId;
    }
    if (email) {
      const byEmail = accounts.find(
        (a) =>
          normalizeLoyaltyEmail(a.email) === email ||
          a.linkedEmails.some((e) => normalizeLoyaltyEmail(e) === email)
      );
      if (byEmail) return byEmail;
    }
    if (phone) {
      const byPhone = accounts.find(
        (a) =>
          phonesMatchForLoyalty(a.phone, phone) ||
          a.linkedPhones.some((p) => phonesMatchForLoyalty(p, phone))
      );
      if (byPhone) return byPhone;
    }
    return null;
  };

  const findOrCreateAccount = async (
    identity: LoyaltyIdentityInput
  ): Promise<LoyaltyAccountRecord> => {
    const ok = await refreshAccounts();
    if (!ok) {
      throw new LoyaltyPersistenceError(
        storageWarning || 'Loyalty storage is unavailable.'
      );
    }

    const email = normalizeLoyaltyEmail(identity.email);
    const phone = normalizeLoyaltyPhone(identity.phone);
    const custId = (identity.customerId ?? '').trim();
    const fullName = (identity.fullName ?? '').trim().slice(0, 120);
    const nowIso = new Date().toISOString();

    const existing = findAccountByIdentity(accountsCache, identity);
    if (existing) {
      const nextEmail = existing.email || email;
      const nextPhone = existing.phone || phone;
      const nextCustId = existing.customerId || custId || undefined;
      const nextName = existing.fullName || fullName;
      const nextLinkedEmails = mergeUnique(existing.linkedEmails, email);
      const nextLinkedPhones = mergeUnique(existing.linkedPhones, phone);
      const changed =
        nextEmail !== existing.email ||
        nextPhone !== existing.phone ||
        nextCustId !== existing.customerId ||
        nextName !== existing.fullName ||
        nextLinkedEmails.length !== existing.linkedEmails.length ||
        nextLinkedPhones.length !== existing.linkedPhones.length;

      if (changed) {
        const enriched: LoyaltyAccountRecord = {
          ...existing,
          email: nextEmail,
          phone: nextPhone,
          ...(nextCustId ? { customerId: nextCustId } : {}),
          fullName: nextName,
          linkedEmails: nextLinkedEmails,
          linkedPhones: nextLinkedPhones,
          updatedAt: nowIso,
          version: existing.version + 1,
        };
        const swapped = await adapter.compareAndSwapAccount(existing.version, enriched);
        if (swapped) {
          accountsCache = accountsCache.map((a) =>
            a.customerKey === enriched.customerKey ? enriched : a
          );
          return enriched;
        }
        const fresh = await adapter.getAccountByKey(existing.customerKey);
        if (fresh) return fresh;
      }
      return existing;
    }

    const customerKey =
      identity.customerKey?.trim() ||
      resolveLoyaltyCustomerKey({
        email,
        phone,
        customerId: custId,
        fallbackId: identity.fallbackId,
      });

    const created: LoyaltyAccountRecord = {
      customerKey,
      ...(custId ? { customerId: custId } : {}),
      email,
      phone,
      fullName,
      availablePoints: 0,
      pendingPoints: 0,
      linkedEmails: email ? [email] : [],
      linkedPhones: phone ? [phone] : [],
      version: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await adapter.upsertAccount(created);
    const saved = (await adapter.getAccountByKey(customerKey)) ?? created;
    accountsCache = [saved, ...accountsCache.filter((a) => a.customerKey !== customerKey)];
    return saved;
  };

  const applyAccountDeltaWithCas = async (
    customerKey: string,
    deltaAvailable: number,
    deltaPending: number
  ): Promise<LoyaltyAccountRecord> => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const current = await adapter.getAccountByKey(customerKey);
      if (!current) {
        throw new LoyaltyPersistenceError('Loyalty account not found.', 404, 'LOYALTY_NOT_FOUND');
      }
      const nextAvailable = current.availablePoints + deltaAvailable;
      if (nextAvailable < 0) {
        throw new LoyaltyPersistenceError(
          `Insufficient loyalty points. Available balance is ${current.availablePoints} points.`,
          400,
          'LOYALTY_INSUFFICIENT_BALANCE'
        );
      }
      const nextPending = Math.max(0, current.pendingPoints + deltaPending);
      const nextAccount: LoyaltyAccountRecord = {
        ...current,
        availablePoints: nextAvailable,
        pendingPoints: nextPending,
        version: current.version + 1,
        updatedAt: new Date().toISOString(),
      };
      const ok = await adapter.compareAndSwapAccount(current.version, nextAccount);
      if (ok) {
        accountsCache = accountsCache.map((a) =>
          a.customerKey === customerKey ? nextAccount : a
        );
        return nextAccount;
      }
    }
    throw new LoyaltyPersistenceError(
      'Loyalty balance changed concurrently. Please try again.',
      409,
      'LOYALTY_CONFLICT'
    );
  };

  const getCustomerSummary = async (
    identity: LoyaltyIdentityInput
  ): Promise<LoyaltyBalanceSummary> => {
    const ready = await ensureReady();
    if (!ready) {
      return {
        customerKey: resolveLoyaltyCustomerKey(identity),
        availablePoints: 0,
        pendingPoints: 0,
        takaValue: 0,
        history: [],
        storageReady: false,
        storageMode: adapter.kind,
        storageWarning,
      };
    }

    const account = findAccountByIdentity(accountsCache, identity);
    if (!account) {
      return {
        customerKey:
          identity.customerKey?.trim() || resolveLoyaltyCustomerKey(identity),
        availablePoints: 0,
        pendingPoints: 0,
        takaValue: 0,
        history: [],
        storageReady: true,
        storageMode: adapter.kind,
      };
    }

    let history: LoyaltyLedgerEntry[] = [];
    try {
      history = await adapter.listLedgerForCustomer(account.customerKey);
    } catch (err) {
      return {
        customerKey: account.customerKey,
        availablePoints: account.availablePoints,
        pendingPoints: account.pendingPoints,
        takaValue: calculatePointsTakaValue(account.availablePoints),
        history: [],
        storageReady: false,
        storageMode: adapter.kind,
        storageWarning:
          err instanceof LoyaltyPersistenceError
            ? err.message
            : 'Unable to load loyalty history.',
      };
    }

    return {
      customerKey: account.customerKey,
      availablePoints: account.availablePoints,
      pendingPoints: account.pendingPoints,
      takaValue: calculatePointsTakaValue(account.availablePoints),
      history,
      storageReady: true,
      storageMode: adapter.kind,
    };
  };

  const listAdminDirectoryBalances = async (): Promise<{
    balances: AdminLoyaltyDirectoryEntry[];
    storageReady: boolean;
    storageMode: 'supabase-postgres' | 'local-file' | 'unconfigured';
    storageWarning?: string;
  }> => {
    const ready = await ensureReady();
    if (!ready) {
      return {
        balances: [],
        storageReady: false,
        storageMode: adapter.kind,
        storageWarning,
      };
    }
    return {
      balances: accountsCache.map((a) => ({
        customerKey: a.customerKey,
        ...(a.customerId ? { customerId: a.customerId } : {}),
        email: a.email,
        phone: a.phone,
        availablePoints: a.availablePoints,
        pendingPoints: a.pendingPoints,
        takaValue: calculatePointsTakaValue(a.availablePoints),
      })),
      storageReady: true,
      storageMode: adapter.kind,
    };
  };

  /**
   * Computes server-authoritative loyalty values and reserves redeemed points + logs pending earn
   * atomically/idempotently when an order is created.
   */
  const recordOrderCreated = async (params: {
    orderId: string;
    identity: LoyaltyIdentityInput;
    netSubtotalBeforeLoyalty: number;
    requestedRedeemPoints: number;
    allowRedemption: boolean;
  }): Promise<LoyaltyOrderSettlementResult> => {
    return withLock(async () => {
      const cleanOrderId = normalizeOrderId(params.orderId);
      const safeSubtotalBeforeLoyalty = Math.max(0, Number(params.netSubtotalBeforeLoyalty) || 0);
      const safeRequested =
        params.allowRedemption && Number.isFinite(params.requestedRedeemPoints)
          ? Math.max(0, Math.floor(params.requestedRedeemPoints))
          : 0;

      const ready = await ensureReady();
      if (!ready) {
        const fallbackEarn = calculateLoyaltyEarnPoints(safeSubtotalBeforeLoyalty);
        return {
          applied: false,
          storageReady: false,
          storageWarning,
          loyaltyPointsEarned: fallbackEarn,
          loyaltyPointsRedeemed: 0,
          loyaltyDiscount: 0,
          loyaltyEarnStatus: 'pending',
          loyaltyRedeemStatus: 'none',
          loyaltyBalanceAfterOrder: 0,
        };
      }

      try {
        const account = await findOrCreateAccount(params.identity);
        const nowIso = new Date().toISOString();

        // Enforce server-side bounds on redemption
        const actualRedeem = Math.min(
          safeRequested,
          Math.floor(safeSubtotalBeforeLoyalty),
          account.availablePoints
        );
        if (safeRequested > 0 && actualRedeem < safeRequested) {
          return {
            applied: false,
            storageReady: true,
            loyaltyPointsEarned: 0,
            loyaltyPointsRedeemed: 0,
            loyaltyDiscount: 0,
            loyaltyEarnStatus: 'pending',
            loyaltyRedeemStatus: 'none',
            loyaltyBalanceAfterOrder: account.availablePoints,
            error: `Cannot redeem ${safeRequested} points. Maximum redeemable for this order is ${Math.min(
              Math.floor(safeSubtotalBeforeLoyalty),
              account.availablePoints
            )} points.`,
          };
        }

        const netProductPaid = Math.max(0, safeSubtotalBeforeLoyalty - actualRedeem);
        const earnedPoints = calculateLoyaltyEarnPoints(netProductPaid);

        let updatedAccount = account;

        // 1. Reserve redeemed points immediately so they cannot be spent twice
        if (actualRedeem > 0) {
          const redeemKey = `order:${cleanOrderId}:redeem_reserve`;
          const existingRedeem = await adapter.getLedgerByIdempotencyKey(redeemKey);
          if (!existingRedeem) {
            updatedAccount = await applyAccountDeltaWithCas(
              updatedAccount.customerKey,
              -actualRedeem,
              0
            );
            const entry: LoyaltyLedgerEntry = {
              id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
              customerKey: updatedAccount.customerKey,
              orderId: cleanOrderId,
              type: 'redeem_reserve',
              pointsDelta: -actualRedeem,
              resultingBalance: updatedAccount.availablePoints,
              status: 'completed',
              note: `Redeemed ${actualRedeem} points (৳${actualRedeem} discount) on order #${cleanOrderId}.`,
              idempotencyKey: redeemKey,
              createdAt: nowIso,
            };
            const inserted = await adapter.insertLedgerEntry(entry);
            if (inserted === 'duplicate') {
              // Roll back if concurrent duplicate won
              updatedAccount = await applyAccountDeltaWithCas(
                updatedAccount.customerKey,
                actualRedeem,
                0
              );
            }
          }
        }

        // 2. Log pending earned points (credited only once Delivered)
        if (earnedPoints > 0) {
          const earnKey = `order:${cleanOrderId}:earn_pending`;
          const existingEarn = await adapter.getLedgerByIdempotencyKey(earnKey);
          if (!existingEarn) {
            const entry: LoyaltyLedgerEntry = {
              id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
              customerKey: updatedAccount.customerKey,
              orderId: cleanOrderId,
              type: 'earn_pending',
              pointsDelta: earnedPoints,
              resultingBalance: updatedAccount.availablePoints,
              status: 'pending',
              note: `Pending +${earnedPoints} points for order #${cleanOrderId} (credited on delivery).`,
              idempotencyKey: earnKey,
              createdAt: nowIso,
            };
            const inserted = await adapter.insertLedgerEntry(entry);
            if (inserted === 'inserted') {
              updatedAccount = await applyAccountDeltaWithCas(
                updatedAccount.customerKey,
                0,
                earnedPoints
              );
            }
          }
        }

        return {
          applied: true,
          storageReady: true,
          customerKey: updatedAccount.customerKey,
          loyaltyPointsEarned: earnedPoints,
          loyaltyPointsRedeemed: actualRedeem,
          loyaltyDiscount: actualRedeem,
          loyaltyEarnStatus: 'pending',
          loyaltyRedeemStatus: actualRedeem > 0 ? 'reserved' : 'none',
          loyaltyBalanceAfterOrder: updatedAccount.availablePoints,
        };
      } catch (err) {
        if (err instanceof LoyaltyPersistenceError) {
          storageWarning = err.message;
        }
        return {
          applied: false,
          storageReady: false,
          storageWarning,
          loyaltyPointsEarned: calculateLoyaltyEarnPoints(safeSubtotalBeforeLoyalty),
          loyaltyPointsRedeemed: 0,
          loyaltyDiscount: 0,
          loyaltyEarnStatus: 'pending',
          loyaltyRedeemStatus: 'none',
          loyaltyBalanceAfterOrder: 0,
        };
      }
    });
  };

  /**
   * Idempotently credits pending earned points when an order reaches Delivered.
   * Calling multiple times or retrying a webhook will never double-credit.
   */
  const settleOrderDelivered = async (
    order: CustomerOrderRecord,
    actor = 'System'
  ): Promise<LoyaltyStatusTransitionResult> => {
    return withLock(async () => {
      const cleanOrderId = normalizeOrderId(order.orderId);
      const ready = await ensureReady();
      if (!ready) {
        return { applied: false, storageReady: false, storageWarning };
      }

      try {
        const creditKey = `order:${cleanOrderId}:earn_credited`;
        const alreadyCredited = await adapter.getLedgerByIdempotencyKey(creditKey);
        const voidKey = `order:${cleanOrderId}:earn_void`;
        const alreadyVoided = await adapter.getLedgerByIdempotencyKey(voidKey);

        const account = await findOrCreateAccount({
          customerKey: order.loyaltyCustomerKey,
          email: order.email,
          phone: order.phone,
          fullName: order.customerName,
          fallbackId: cleanOrderId,
        });

        if (alreadyCredited) {
          return {
            applied: false,
            storageReady: true,
            customerKey: account.customerKey,
            earnStatus: 'credited',
            redeemStatus:
              (order.loyaltyPointsRedeemed ?? 0) > 0 ? 'consumed' : 'none',
            balanceAfter: account.availablePoints,
            pendingAfter: account.pendingPoints,
          };
        }
        if (alreadyVoided) {
          return {
            applied: false,
            storageReady: true,
            customerKey: account.customerKey,
            earnStatus: 'voided',
            redeemStatus: order.loyaltyRedeemStatus ?? 'none',
            balanceAfter: account.availablePoints,
            pendingAfter: account.pendingPoints,
          };
        }

        const pendingKey = `order:${cleanOrderId}:earn_pending`;
        const pendingEntry = await adapter.getLedgerByIdempotencyKey(pendingKey);
        const discountAfterCoupon = Math.max(
          0,
          Number(order.couponDiscount ?? order.discountAmount) || 0
        );
        const loyaltyDisc = Math.max(0, Number(order.loyaltyDiscount) || 0);
        const fallbackEarn = calculateLoyaltyEarnPoints(
          Math.max(0, (Number(order.subtotal) || 0) - discountAfterCoupon - loyaltyDisc)
        );
        const earnPoints = Math.max(
          0,
          Math.floor(
            order.loyaltyPointsEarned !== undefined
              ? order.loyaltyPointsEarned
              : pendingEntry?.pointsDelta ?? fallbackEarn
          )
        );

        let updatedAccount = account;
        if (earnPoints > 0) {
          const pendingToRelease = pendingEntry ? Math.min(account.pendingPoints, earnPoints) : 0;
          const nowIso = new Date().toISOString();
          const entry: LoyaltyLedgerEntry = {
            id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
            customerKey: account.customerKey,
            orderId: cleanOrderId,
            type: 'earn_credited',
            pointsDelta: earnPoints,
            resultingBalance: account.availablePoints + earnPoints,
            status: 'completed',
            note: `Credited +${earnPoints} points after order #${cleanOrderId} was delivered.`,
            actor,
            idempotencyKey: creditKey,
            createdAt: nowIso,
          };
          const inserted = await adapter.insertLedgerEntry(entry);
          if (inserted === 'inserted') {
            updatedAccount = await applyAccountDeltaWithCas(
              account.customerKey,
              earnPoints,
              -pendingToRelease
            );
          } else {
            updatedAccount = (await adapter.getAccountByKey(account.customerKey)) ?? account;
          }
        }

        return {
          applied: true,
          storageReady: true,
          customerKey: updatedAccount.customerKey,
          earnStatus: 'credited',
          redeemStatus:
            (order.loyaltyPointsRedeemed ?? 0) > 0 ? 'consumed' : 'none',
          balanceAfter: updatedAccount.availablePoints,
          pendingAfter: updatedAccount.pendingPoints,
        };
      } catch (err) {
        if (err instanceof LoyaltyPersistenceError) storageWarning = err.message;
        return { applied: false, storageReady: false, storageWarning };
      }
    });
  };

  /**
   * Idempotently voids pending earned points or reverses already-credited earned points
   * when an order is cancelled, returned, or refunded.
   * Restores reserved redeemed points only if cancelled/returned before delivery.
   */
  const settleOrderCancelledOrReturned = async (
    order: CustomerOrderRecord,
    options: {
      wasDelivered: boolean;
      reason?: string;
      actor?: string;
    }
  ): Promise<LoyaltyStatusTransitionResult> => {
    return withLock(async () => {
      const cleanOrderId = normalizeOrderId(order.orderId);
      const ready = await ensureReady();
      if (!ready) {
        return { applied: false, storageReady: false, storageWarning };
      }

      try {
        const nowIso = new Date().toISOString();
        const reasonText =
          options.reason?.trim() || 'Order cancelled / returned';
        const actor = options.actor?.trim() || 'System';

        const account = await findOrCreateAccount({
          customerKey: order.loyaltyCustomerKey,
          email: order.email,
          phone: order.phone,
          fullName: order.customerName,
          fallbackId: cleanOrderId,
        });

        let updatedAccount = account;
        let nextEarnStatus: LoyaltyEarnStatus = order.loyaltyEarnStatus ?? 'pending';
        let nextRedeemStatus: LoyaltyRedeemStatus = order.loyaltyRedeemStatus ?? 'none';

        const pendingKey = `order:${cleanOrderId}:earn_pending`;
        const creditedKey = `order:${cleanOrderId}:earn_credited`;
        const voidKey = `order:${cleanOrderId}:earn_void`;
        const reverseKey = `order:${cleanOrderId}:earn_reverse`;
        const redeemReserveKey = `order:${cleanOrderId}:redeem_reserve`;
        const redeemRestoreKey = `order:${cleanOrderId}:redeem_restore`;

        const [pendingEntry, creditedEntry, existingVoid, existingReverse, redeemReserve, existingRestore] =
          await Promise.all([
            adapter.getLedgerByIdempotencyKey(pendingKey),
            adapter.getLedgerByIdempotencyKey(creditedKey),
            adapter.getLedgerByIdempotencyKey(voidKey),
            adapter.getLedgerByIdempotencyKey(reverseKey),
            adapter.getLedgerByIdempotencyKey(redeemReserveKey),
            adapter.getLedgerByIdempotencyKey(redeemRestoreKey),
          ]);

        // 1. Handle earned points
        if (creditedEntry && !existingReverse) {
          const toReverse = Math.min(updatedAccount.availablePoints, Math.abs(creditedEntry.pointsDelta));
          const shortfall = Math.abs(creditedEntry.pointsDelta) - toReverse;
          const entry: LoyaltyLedgerEntry = {
            id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
            customerKey: updatedAccount.customerKey,
            orderId: cleanOrderId,
            type: 'earn_reverse',
            pointsDelta: -toReverse,
            resultingBalance: Math.max(0, updatedAccount.availablePoints - toReverse),
            status: 'reversed',
            note:
              shortfall > 0
                ? `${reasonText}: reversed ${toReverse} of ${creditedEntry.pointsDelta} points (${shortfall} already spent; balance floored at 0).`
                : `${reasonText}: reversed ${toReverse} earned points from order #${cleanOrderId}.`,
            actor,
            idempotencyKey: reverseKey,
            createdAt: nowIso,
          };
          const inserted = await adapter.insertLedgerEntry(entry);
          if (inserted === 'inserted' && toReverse > 0) {
            updatedAccount = await applyAccountDeltaWithCas(
              updatedAccount.customerKey,
              -toReverse,
              0
            );
          }
          nextEarnStatus = 'reversed';
        } else if (existingReverse) {
          nextEarnStatus = 'reversed';
        } else if (pendingEntry && !existingVoid) {
          const pendingToRemove = Math.min(
            updatedAccount.pendingPoints,
            Math.max(0, Math.floor(pendingEntry.pointsDelta))
          );
          const entry: LoyaltyLedgerEntry = {
            id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
            customerKey: updatedAccount.customerKey,
            orderId: cleanOrderId,
            type: 'earn_void',
            pointsDelta: 0,
            resultingBalance: updatedAccount.availablePoints,
            status: 'voided',
            note: `${reasonText}: removed ${pendingEntry.pointsDelta} pending points for order #${cleanOrderId}.`,
            actor,
            idempotencyKey: voidKey,
            createdAt: nowIso,
          };
          const inserted = await adapter.insertLedgerEntry(entry);
          if (inserted === 'inserted' && pendingToRemove > 0) {
            updatedAccount = await applyAccountDeltaWithCas(
              updatedAccount.customerKey,
              0,
              -pendingToRemove
            );
          }
          nextEarnStatus = 'voided';
        } else if (existingVoid) {
          nextEarnStatus = 'voided';
        }

        // 2. Restore redeemed points ONLY if cancelled/returned BEFORE delivery
        if (!options.wasDelivered && redeemReserve && !existingRestore) {
          const restoreAmount = Math.abs(redeemReserve.pointsDelta);
          const entry: LoyaltyLedgerEntry = {
            id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
            customerKey: updatedAccount.customerKey,
            orderId: cleanOrderId,
            type: 'redeem_restore',
            pointsDelta: restoreAmount,
            resultingBalance: updatedAccount.availablePoints + restoreAmount,
            status: 'restored',
            note: `${reasonText}: restored ${restoreAmount} redeemed points from order #${cleanOrderId}.`,
            actor,
            idempotencyKey: redeemRestoreKey,
            createdAt: nowIso,
          };
          const inserted = await adapter.insertLedgerEntry(entry);
          if (inserted === 'inserted' && restoreAmount > 0) {
            updatedAccount = await applyAccountDeltaWithCas(
              updatedAccount.customerKey,
              restoreAmount,
              0
            );
          }
          nextRedeemStatus = 'restored';
        } else if (existingRestore) {
          nextRedeemStatus = 'restored';
        }

        return {
          applied: true,
          storageReady: true,
          customerKey: updatedAccount.customerKey,
          earnStatus: nextEarnStatus,
          redeemStatus: nextRedeemStatus,
          balanceAfter: updatedAccount.availablePoints,
          pendingAfter: updatedAccount.pendingPoints,
        };
      } catch (err) {
        if (err instanceof LoyaltyPersistenceError) storageWarning = err.message;
        return { applied: false, storageReady: false, storageWarning };
      }
    });
  };

  /**
   * Owner/admin manual point adjustment with mandatory reason and non-negative balance guard.
   */
  const adjustPointsManually = async (params: {
    identity: LoyaltyIdentityInput;
    delta: number;
    reason: string;
    actor: string;
  }): Promise<{
    ok: boolean;
    status: number;
    error?: string;
    summary?: LoyaltyBalanceSummary;
  }> => {
    return withLock(async () => {
      const ready = await ensureReady();
      if (!ready) {
        return {
          ok: false,
          status: 503,
          error:
            storageWarning ||
            'Durable loyalty storage is not configured. Run the Supabase SQL setup first.',
        };
      }

      const delta = Math.trunc(Number(params.delta));
      if (!Number.isFinite(delta) || delta === 0) {
        return { ok: false, status: 400, error: 'Enter a non-zero whole number of points.' };
      }
      if (Math.abs(delta) > 1_000_000) {
        return {
          ok: false,
          status: 400,
          error: 'Single adjustment cannot exceed 1,000,000 points.',
        };
      }

      const cleanReason = (params.reason ?? '').trim().slice(0, 240);
      if (cleanReason.length < 3) {
        return {
          ok: false,
          status: 400,
          error: 'A reason (at least 3 characters) is required for manual point adjustments.',
        };
      }

      try {
        const account = await findOrCreateAccount(params.identity);
        if (account.availablePoints + delta < 0) {
          return {
            ok: false,
            status: 400,
            error: `Adjustment would result in a negative balance. Current available balance is ${account.availablePoints} points.`,
          };
        }

        const updatedAccount = await applyAccountDeltaWithCas(
          account.customerKey,
          delta,
          0
        );
        const nowIso = new Date().toISOString();
        const entry: LoyaltyLedgerEntry = {
          id: `lyl_${crypto.randomUUID().slice(0, 12)}`,
          customerKey: updatedAccount.customerKey,
          type: 'manual_adjust',
          pointsDelta: delta,
          resultingBalance: updatedAccount.availablePoints,
          status: 'completed',
          note: cleanReason,
          actor: params.actor.trim().slice(0, 120) || 'Admin',
          idempotencyKey: `manual:${crypto.randomUUID()}`,
          createdAt: nowIso,
        };
        await adapter.insertLedgerEntry(entry);

        const history = await adapter.listLedgerForCustomer(updatedAccount.customerKey);
        return {
          ok: true,
          status: 200,
          summary: {
            customerKey: updatedAccount.customerKey,
            availablePoints: updatedAccount.availablePoints,
            pendingPoints: updatedAccount.pendingPoints,
            takaValue: calculatePointsTakaValue(updatedAccount.availablePoints),
            history,
            storageReady: true,
            storageMode: adapter.kind,
          },
        };
      } catch (err) {
        if (err instanceof LoyaltyPersistenceError) {
          return { ok: false, status: err.status, error: err.message };
        }
        return {
          ok: false,
          status: 500,
          error: 'Failed to save manual loyalty adjustment.',
        };
      }
    });
  };

  return {
    adapter,
    ensureReady,
    getStorageInfo: () => ({
      ready: storageReady,
      durable: adapter.durable,
      mode: adapter.kind,
      locationLabel: adapter.locationLabel,
      warning: storageWarning,
    }),
    getCustomerSummary,
    listAdminDirectoryBalances,
    recordOrderCreated,
    settleOrderDelivered,
    settleOrderCancelledOrReturned,
    adjustPointsManually,
  };
}
