import fs from 'node:fs';
import path from 'node:path';
import type {
  LoyaltyAccountRecord,
  LoyaltyLedgerEntry,
} from '../data/loyaltyLogic.ts';
import {
  getSupabasePostgresConfig,
  isEphemeralTempDir,
} from './teamPersistence.ts';

export const SUPABASE_LOYALTY_ACCOUNTS_TABLE = 'gs_loyalty_accounts';
export const SUPABASE_LOYALTY_LEDGER_TABLE = 'gs_loyalty_ledger';

export class LoyaltyPersistenceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 503, code = 'LOYALTY_PERSISTENCE_ERROR') {
    super(message);
    this.name = 'LoyaltyPersistenceError';
    this.status = status;
    this.code = code;
  }
}

export interface LoyaltySnapshotData {
  accounts: LoyaltyAccountRecord[];
  ledger: LoyaltyLedgerEntry[];
}

export interface LoyaltyStorageAdapter {
  readonly kind: 'supabase-postgres' | 'local-file' | 'unconfigured';
  readonly durable: boolean;
  readonly locationLabel: string;
  readonly warningMessage?: string;
  loadAll(): Promise<LoyaltySnapshotData>;
  upsertAccount(account: LoyaltyAccountRecord): Promise<void>;
  compareAndSwapAccount(
    expectedVersion: number,
    nextAccount: LoyaltyAccountRecord
  ): Promise<boolean>;
  insertLedgerEntry(entry: LoyaltyLedgerEntry): Promise<'inserted' | 'duplicate'>;
  getLedgerByIdempotencyKey(idempotencyKey: string): Promise<LoyaltyLedgerEntry | null>;
  listLedgerForCustomer(customerKey: string): Promise<LoyaltyLedgerEntry[]>;
  listLedgerForOrder(orderId: string): Promise<LoyaltyLedgerEntry[]>;
  getAccountByKey(customerKey: string): Promise<LoyaltyAccountRecord | null>;
}

interface SupabaseAccountRow {
  customer_key: string;
  customer_id: string | null;
  email: string;
  phone: string;
  full_name: string;
  available_points: number;
  pending_points: number;
  linked_emails: string[] | null;
  linked_phones: string[] | null;
  version: number;
  created_at: string;
  updated_at: string;
}

interface SupabaseLedgerRow {
  id: string;
  customer_key: string;
  order_id: string | null;
  type: LoyaltyLedgerEntry['type'];
  points_delta: number;
  resulting_balance: number;
  status: LoyaltyLedgerEntry['status'];
  note: string;
  actor: string | null;
  idempotency_key: string;
  created_at: string;
}

function rowToAccount(row: SupabaseAccountRow): LoyaltyAccountRecord {
  return {
    customerKey: row.customer_key,
    ...(row.customer_id ? { customerId: row.customer_id } : {}),
    email: row.email || '',
    phone: row.phone || '',
    fullName: row.full_name || '',
    availablePoints: Math.max(0, Math.floor(Number(row.available_points) || 0)),
    pendingPoints: Math.max(0, Math.floor(Number(row.pending_points) || 0)),
    linkedEmails: Array.isArray(row.linked_emails) ? row.linked_emails : [],
    linkedPhones: Array.isArray(row.linked_phones) ? row.linked_phones : [],
    version: Math.max(1, Math.floor(Number(row.version) || 1)),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function accountToRow(account: LoyaltyAccountRecord): SupabaseAccountRow {
  return {
    customer_key: account.customerKey,
    customer_id: account.customerId || null,
    email: account.email || '',
    phone: account.phone || '',
    full_name: account.fullName || '',
    available_points: Math.max(0, Math.floor(account.availablePoints)),
    pending_points: Math.max(0, Math.floor(account.pendingPoints)),
    linked_emails: Array.from(new Set(account.linkedEmails)),
    linked_phones: Array.from(new Set(account.linkedPhones)),
    version: Math.max(1, Math.floor(account.version)),
    created_at: account.createdAt,
    updated_at: account.updatedAt,
  };
}

function rowToLedger(row: SupabaseLedgerRow): LoyaltyLedgerEntry {
  return {
    id: row.id,
    customerKey: row.customer_key,
    ...(row.order_id ? { orderId: row.order_id } : {}),
    type: row.type,
    pointsDelta: Math.trunc(Number(row.points_delta) || 0),
    resultingBalance: Math.max(0, Math.floor(Number(row.resulting_balance) || 0)),
    status: row.status,
    note: row.note || '',
    ...(row.actor ? { actor: row.actor } : {}),
    idempotencyKey: row.idempotency_key,
    createdAt: row.created_at || new Date().toISOString(),
  };
}

function ledgerToRow(entry: LoyaltyLedgerEntry): SupabaseLedgerRow {
  return {
    id: entry.id,
    customer_key: entry.customerKey,
    order_id: entry.orderId || null,
    type: entry.type,
    points_delta: Math.trunc(entry.pointsDelta),
    resulting_balance: Math.max(0, Math.floor(entry.resultingBalance)),
    status: entry.status,
    note: entry.note,
    actor: entry.actor || null,
    idempotency_key: entry.idempotencyKey,
    created_at: entry.createdAt,
  };
}

export function createSupabaseLoyaltyAdapter(
  url: string,
  serviceRoleKey: string,
  fetchImpl: typeof fetch = fetch,
  accountsTable = SUPABASE_LOYALTY_ACCOUNTS_TABLE,
  ledgerTable = SUPABASE_LOYALTY_LEDGER_TABLE
): LoyaltyStorageAdapter {
  const safeBase = url.trim().replace(/\/+$/, '');
  const accountsEndpoint = `${safeBase}/rest/v1/${accountsTable}`;
  const ledgerEndpoint = `${safeBase}/rest/v1/${ledgerTable}`;
  const baseHeaders: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  const fetchJson = async <T,>(queryUrl: string, label: string): Promise<T> => {
    let res: Response;
    try {
      res = await fetchImpl(queryUrl, {
        method: 'GET',
        headers: {
          ...baseHeaders,
          Accept: 'application/json',
        },
        cache: 'no-store',
      });
    } catch (err) {
      throw new LoyaltyPersistenceError(
        `Unable to reach Supabase loyalty store (${label}): ${
          err instanceof Error ? err.message : 'network error'
        }.`,
        503,
        'LOYALTY_SUPABASE_UNREACHABLE'
      );
    }
    if (!res.ok) {
      const code = res.status === 404 ? 'LOYALTY_TABLE_MISSING' : 'LOYALTY_READ_FAILED';
      throw new LoyaltyPersistenceError(
        `Supabase loyalty read failed (${label}, HTTP ${res.status}). Confirm "${accountsTable}" and "${ledgerTable}" tables exist.`,
        503,
        code
      );
    }
    return (await res.json()) as T;
  };

  return {
    kind: 'supabase-postgres',
    durable: true,
    locationLabel: 'Supabase Postgres (durable loyalty ledger · server-only)',
    async loadAll(): Promise<LoyaltySnapshotData> {
      const [accountRows, ledgerRows] = await Promise.all([
        fetchJson<SupabaseAccountRow[]>(
          `${accountsEndpoint}?select=*&order=updated_at.desc&limit=5000`,
          'accounts'
        ),
        fetchJson<SupabaseLedgerRow[]>(
          `${ledgerEndpoint}?select=*&order=created_at.desc&limit=10000`,
          'ledger'
        ),
      ]);
      return {
        accounts: Array.isArray(accountRows) ? accountRows.map(rowToAccount) : [],
        ledger: Array.isArray(ledgerRows) ? ledgerRows.map(rowToLedger) : [],
      };
    },
    async getAccountByKey(customerKey: string): Promise<LoyaltyAccountRecord | null> {
      const rows = await fetchJson<SupabaseAccountRow[]>(
        `${accountsEndpoint}?select=*&customer_key=eq.${encodeURIComponent(customerKey)}&limit=1`,
        'account'
      );
      if (!Array.isArray(rows) || rows.length === 0) return null;
      return rowToAccount(rows[0]);
    },
    async upsertAccount(account: LoyaltyAccountRecord): Promise<void> {
      const res = await fetchImpl(`${accountsEndpoint}?on_conflict=customer_key`, {
        method: 'POST',
        headers: {
          ...baseHeaders,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(accountToRow(account)),
      });
      if (!res.ok) {
        throw new LoyaltyPersistenceError(
          `Supabase loyalty account save failed (HTTP ${res.status}).`,
          503,
          'LOYALTY_WRITE_FAILED'
        );
      }
    },
    async compareAndSwapAccount(
      expectedVersion: number,
      nextAccount: LoyaltyAccountRecord
    ): Promise<boolean> {
      const queryUrl = `${accountsEndpoint}?customer_key=eq.${encodeURIComponent(
        nextAccount.customerKey
      )}&version=eq.${expectedVersion}`;
      const res = await fetchImpl(queryUrl, {
        method: 'PATCH',
        headers: {
          ...baseHeaders,
          Prefer: 'return=representation',
        },
        body: JSON.stringify(accountToRow(nextAccount)),
      });
      if (!res.ok) {
        throw new LoyaltyPersistenceError(
          `Supabase loyalty balance update failed (HTTP ${res.status}).`,
          503,
          'LOYALTY_CAS_FAILED'
        );
      }
      const updatedRows = (await res.json()) as unknown;
      return Array.isArray(updatedRows) && updatedRows.length > 0;
    },
    async insertLedgerEntry(entry: LoyaltyLedgerEntry): Promise<'inserted' | 'duplicate'> {
      const res = await fetchImpl(ledgerEndpoint, {
        method: 'POST',
        headers: {
          ...baseHeaders,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify(ledgerToRow(entry)),
      });
      if (res.status === 409) {
        return 'duplicate';
      }
      if (!res.ok) {
        const bodyText = await res.text().catch(() => '');
        if (bodyText.includes('23505') || bodyText.toLowerCase().includes('duplicate')) {
          return 'duplicate';
        }
        throw new LoyaltyPersistenceError(
          `Supabase loyalty ledger insert failed (HTTP ${res.status}).`,
          503,
          'LOYALTY_LEDGER_WRITE_FAILED'
        );
      }
      return 'inserted';
    },
    async getLedgerByIdempotencyKey(
      idempotencyKey: string
    ): Promise<LoyaltyLedgerEntry | null> {
      const rows = await fetchJson<SupabaseLedgerRow[]>(
        `${ledgerEndpoint}?select=*&idempotency_key=eq.${encodeURIComponent(
          idempotencyKey
        )}&limit=1`,
        'ledger-idempotency'
      );
      if (!Array.isArray(rows) || rows.length === 0) return null;
      return rowToLedger(rows[0]);
    },
    async listLedgerForCustomer(customerKey: string): Promise<LoyaltyLedgerEntry[]> {
      const rows = await fetchJson<SupabaseLedgerRow[]>(
        `${ledgerEndpoint}?select=*&customer_key=eq.${encodeURIComponent(
          customerKey
        )}&order=created_at.desc&limit=500`,
        'ledger-customer'
      );
      return Array.isArray(rows) ? rows.map(rowToLedger) : [];
    },
    async listLedgerForOrder(orderId: string): Promise<LoyaltyLedgerEntry[]> {
      const rows = await fetchJson<SupabaseLedgerRow[]>(
        `${ledgerEndpoint}?select=*&order_id=eq.${encodeURIComponent(
          orderId
        )}&order=created_at.desc&limit=100`,
        'ledger-order'
      );
      return Array.isArray(rows) ? rows.map(rowToLedger) : [];
    },
  };
}

export function createLocalFileLoyaltyAdapter(baseDir: string): LoyaltyStorageAdapter {
  const safeDir = path.resolve(baseDir);
  const filePath = path.resolve(safeDir, 'loyalty-store.json');
  if (!filePath.startsWith(safeDir + path.sep)) {
    throw new LoyaltyPersistenceError('Invalid loyalty storage path.', 400);
  }

  const readFileData = (): LoyaltySnapshotData => {
    if (!fs.existsSync(filePath)) {
      return { accounts: [], ledger: [] };
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<LoyaltySnapshotData>;
      return {
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        ledger: Array.isArray(parsed.ledger) ? parsed.ledger : [],
      };
    } catch {
      return { accounts: [], ledger: [] };
    }
  };

  const writeFileData = (data: LoyaltySnapshotData): void => {
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmpPath, filePath);
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure
      }
      throw new LoyaltyPersistenceError(
        `Failed to save local loyalty store: ${
          err instanceof Error ? err.message : 'write error'
        }.`,
        500,
        'LOYALTY_FILE_WRITE_FAILED'
      );
    }
  };

  return {
    kind: 'local-file',
    durable: true,
    locationLabel: `Local server disk (${filePath})`,
    async loadAll() {
      return readFileData();
    },
    async getAccountByKey(customerKey) {
      const data = readFileData();
      return data.accounts.find((a) => a.customerKey === customerKey) ?? null;
    },
    async upsertAccount(account) {
      const data = readFileData();
      const idx = data.accounts.findIndex((a) => a.customerKey === account.customerKey);
      if (idx >= 0) {
        data.accounts[idx] = account;
      } else {
        data.accounts.push(account);
      }
      writeFileData(data);
    },
    async compareAndSwapAccount(expectedVersion, nextAccount) {
      const data = readFileData();
      const idx = data.accounts.findIndex((a) => a.customerKey === nextAccount.customerKey);
      if (idx < 0 || data.accounts[idx].version !== expectedVersion) {
        return false;
      }
      data.accounts[idx] = nextAccount;
      writeFileData(data);
      return true;
    },
    async insertLedgerEntry(entry) {
      const data = readFileData();
      if (data.ledger.some((e) => e.idempotencyKey === entry.idempotencyKey)) {
        return 'duplicate';
      }
      data.ledger.unshift(entry);
      writeFileData(data);
      return 'inserted';
    },
    async getLedgerByIdempotencyKey(idempotencyKey) {
      const data = readFileData();
      return data.ledger.find((e) => e.idempotencyKey === idempotencyKey) ?? null;
    },
    async listLedgerForCustomer(customerKey) {
      const data = readFileData();
      return data.ledger
        .filter((e) => e.customerKey === customerKey)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
    async listLedgerForOrder(orderId) {
      const data = readFileData();
      return data.ledger
        .filter((e) => e.orderId === orderId)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    },
  };
}

export function createUnconfiguredLoyaltyAdapter(
  warningMessage: string
): LoyaltyStorageAdapter {
  return {
    kind: 'unconfigured',
    durable: false,
    locationLabel: 'Not configured (Supabase loyalty tables or env vars missing)',
    warningMessage,
    async loadAll() {
      return { accounts: [], ledger: [] };
    },
    async getAccountByKey() {
      return null;
    },
    async upsertAccount() {
      throw new LoyaltyPersistenceError(warningMessage, 503, 'LOYALTY_NOT_CONFIGURED');
    },
    async compareAndSwapAccount() {
      throw new LoyaltyPersistenceError(warningMessage, 503, 'LOYALTY_NOT_CONFIGURED');
    },
    async insertLedgerEntry() {
      throw new LoyaltyPersistenceError(warningMessage, 503, 'LOYALTY_NOT_CONFIGURED');
    },
    async getLedgerByIdempotencyKey() {
      return null;
    },
    async listLedgerForCustomer() {
      return [];
    },
    async listLedgerForOrder() {
      return [];
    },
  };
}

export function resolveLoyaltyStorage(options: {
  dataDir?: string;
  requireDurable?: boolean;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): LoyaltyStorageAdapter {
  const env = options.env ?? process.env;
  const supabase = getSupabasePostgresConfig(env);
  if (supabase) {
    return createSupabaseLoyaltyAdapter(
      supabase.url,
      supabase.serviceRoleKey,
      options.fetchImpl
    );
  }

  const isVercel = Boolean(env.VERCEL || env.VERCEL_ENV);
  const rejectTmp =
    Boolean(options.requireDurable) || isVercel || isEphemeralTempDir(options.dataDir);
  if (rejectTmp || !options.dataDir) {
    return createUnconfiguredLoyaltyAdapter(
      'Durable loyalty storage is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY and run the loyalty SQL setup in Supabase.'
    );
  }

  return createLocalFileLoyaltyAdapter(options.dataDir);
}
