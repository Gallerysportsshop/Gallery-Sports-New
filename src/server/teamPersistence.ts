import fs from 'node:fs';
import path from 'node:path';

export const SUPABASE_AUTH_TABLE = 'gs_auth_state';

export class AuthPersistenceError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status = 503, code = 'AUTH_PERSISTENCE_ERROR') {
    super(message);
    this.name = 'AuthPersistenceError';
    this.status = status;
    this.code = code;
  }
}

export interface AuthStorageAdapter {
  readonly kind: 'supabase-postgres' | 'local-file' | 'memory-ephemeral';
  readonly durable: boolean;
  read<T>(key: string): Promise<T | null>;
  write<T>(key: string, value: T): Promise<void>;
  ping?(): Promise<void>;
  readSync?<T>(key: string): T | null;
  writeSync?<T>(key: string, value: T): void;
}

export interface ResolvedAuthStorageConfig {
  mode: 'supabase-postgres' | 'local-file' | 'unconfigured-durable';
  durable: boolean;
  locationLabel: string;
  adapter: AuthStorageAdapter;
}

function normalizeRestBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return '';
  }
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    return '';
  }
  return parsed.toString().replace(/\/+$/, '');
}

export function getSupabasePostgresConfig(
  env: Record<string, string | undefined> = process.env
): { url: string; serviceRoleKey: string } | null {
  const rawUrl = (env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!rawUrl || !serviceRoleKey) return null;
  const url = normalizeRestBaseUrl(rawUrl);
  if (!url) return null;
  return { url, serviceRoleKey };
}

export function isEphemeralTempDir(dirPath: string | undefined): boolean {
  if (!dirPath) return false;
  const resolved = path.resolve(dirPath);
  return resolved === '/tmp' || resolved.startsWith('/tmp/');
}

export function createSupabasePostgresAdapter(
  url: string,
  serviceRoleKey: string,
  fetchImpl: typeof fetch = fetch,
  tableName = SUPABASE_AUTH_TABLE
): AuthStorageAdapter {
  const safeUrl = normalizeRestBaseUrl(url);
  if (!safeUrl) {
    throw new AuthPersistenceError(
      'Invalid SUPABASE_URL. Must use https:// (or localhost http:// for local tests).',
      500,
      'SUPABASE_INVALID_URL'
    );
  }
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) {
    throw new AuthPersistenceError(
      'Invalid Supabase auth table name.',
      500,
      'SUPABASE_INVALID_TABLE'
    );
  }

  const endpoint = `${safeUrl}/rest/v1/${tableName}`;
  const baseHeaders: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  return {
    kind: 'supabase-postgres',
    durable: true,
    async read<T>(key: string): Promise<T | null> {
      const queryUrl = `${endpoint}?select=payload&key=eq.${encodeURIComponent(key)}&limit=1`;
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
        throw new AuthPersistenceError(
          `Unable to reach Supabase Postgres auth store: ${
            err instanceof Error ? err.message : 'network error'
          }.`,
          503,
          'SUPABASE_UNREACHABLE'
        );
      }
      if (!res.ok) {
        throw new AuthPersistenceError(
          `Supabase Postgres auth read failed (HTTP ${res.status}). Verify table "${tableName}" exists and SUPABASE_SERVICE_ROLE_KEY is valid.`,
          503,
          'SUPABASE_READ_FAILED'
        );
      }
      let rows: unknown;
      try {
        rows = await res.json();
      } catch {
        throw new AuthPersistenceError(
          'Supabase Postgres returned invalid JSON while reading auth state.',
          500,
          'SUPABASE_READ_CORRUPT'
        );
      }
      if (!Array.isArray(rows) || rows.length === 0) {
        return null;
      }
      const firstRow = rows[0] as { payload?: unknown } | null;
      if (!firstRow || firstRow.payload === null || firstRow.payload === undefined) {
        return null;
      }
      return firstRow.payload as T;
    },
    async write<T>(key: string, value: T): Promise<void> {
      const upsertUrl = `${endpoint}?on_conflict=key`;
      let res: Response;
      try {
        res = await fetchImpl(upsertUrl, {
          method: 'POST',
          headers: {
            ...baseHeaders,
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify({
            key,
            payload: value,
          }),
        });
      } catch (err) {
        throw new AuthPersistenceError(
          `Unable to save auth state to Supabase Postgres: ${
            err instanceof Error ? err.message : 'network error'
          }.`,
          503,
          'SUPABASE_WRITE_UNREACHABLE'
        );
      }
      if (!res.ok) {
        throw new AuthPersistenceError(
          `Supabase Postgres auth write failed (HTTP ${res.status}). Verify table "${tableName}" exists and SUPABASE_SERVICE_ROLE_KEY is valid.`,
          503,
          'SUPABASE_WRITE_FAILED'
        );
      }
    },
    async ping(): Promise<void> {
      const pingUrl = `${endpoint}?select=key&limit=1`;
      let res: Response;
      try {
        res = await fetchImpl(pingUrl, {
          method: 'GET',
          headers: {
            ...baseHeaders,
            Accept: 'application/json',
          },
          cache: 'no-store',
        });
      } catch (err) {
        throw new AuthPersistenceError(
          `Supabase Postgres ping failed: ${
            err instanceof Error ? err.message : 'network error'
          }.`,
          503,
          'SUPABASE_PING_UNREACHABLE'
        );
      }
      if (!res.ok) {
        throw new AuthPersistenceError(
          `Supabase Postgres ping failed (HTTP ${res.status}).`,
          503,
          'SUPABASE_PING_FAILED'
        );
      }
    },
  };
}

export function createLocalFileAdapter(baseDir: string): AuthStorageAdapter {
  const safeBaseDir = path.resolve(baseDir);

  const resolveKeyPath = (key: string): string => {
    const safeFileName = `${key.replace(/[^a-zA-Z0-9._-]+/g, '_')}.json`;
    const target = path.resolve(safeBaseDir, safeFileName);
    if (!target.startsWith(safeBaseDir + path.sep)) {
      throw new AuthPersistenceError('Invalid auth storage path.', 400, 'AUTH_INVALID_PATH');
    }
    return target;
  };

  const readSync = <T,>(key: string): T | null => {
    const filePath = resolveKeyPath(key);
    if (!fs.existsSync(filePath)) return null;
    try {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw) as T;
    } catch (err) {
      throw new AuthPersistenceError(
        `Failed to read auth store file: ${err instanceof Error ? err.message : 'read error'}.`,
        500,
        'AUTH_FILE_READ_FAILED'
      );
    }
  };

  const writeSync = <T,>(key: string, value: T): void => {
    const filePath = resolveKeyPath(key);
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    try {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(tmpPath, JSON.stringify(value, null, 2), 'utf8');
      fs.renameSync(tmpPath, filePath);
    } catch (err) {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure
      }
      throw new AuthPersistenceError(
        `Failed to save auth state to disk: ${err instanceof Error ? err.message : 'write error'}.`,
        500,
        'AUTH_FILE_WRITE_FAILED'
      );
    }
  };

  return {
    kind: 'local-file',
    durable: true,
    readSync,
    writeSync,
    async read<T>(key: string): Promise<T | null> {
      return readSync<T>(key);
    },
    async write<T>(key: string, value: T): Promise<void> {
      writeSync<T>(key, value);
    },
  };
}

export function createUnconfiguredDurableAdapter(): AuthStorageAdapter {
  const message =
    'Supabase Postgres auth storage is not configured for this serverless deployment. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel environment variables so team passwords survive redeploys. Ephemeral /tmp storage is disabled for auth data.';
  return {
    kind: 'memory-ephemeral',
    durable: false,
    readSync: () => null,
    writeSync: () => {
      throw new AuthPersistenceError(message, 503, 'AUTH_DURABLE_STORE_NOT_CONFIGURED');
    },
    async read<T>(): Promise<T | null> {
      return null;
    },
    async write<T>(): Promise<void> {
      throw new AuthPersistenceError(message, 503, 'AUTH_DURABLE_STORE_NOT_CONFIGURED');
    },
  };
}

export function resolveAuthStorage(options: {
  dataDir?: string;
  requireDurable?: boolean;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
}): ResolvedAuthStorageConfig {
  const env = options.env ?? process.env;
  const supabase = getSupabasePostgresConfig(env);
  if (supabase) {
    return {
      mode: 'supabase-postgres',
      durable: true,
      locationLabel: 'Supabase Postgres (durable shared store · server-only)',
      adapter: createSupabasePostgresAdapter(
        supabase.url,
        supabase.serviceRoleKey,
        options.fetchImpl
      ),
    };
  }

  const isVercel = Boolean(env.VERCEL || env.VERCEL_ENV);
  const mustRejectTmp =
    Boolean(options.requireDurable) || isVercel || isEphemeralTempDir(options.dataDir);

  if (mustRejectTmp || !options.dataDir) {
    return {
      mode: 'unconfigured-durable',
      durable: false,
      locationLabel: 'Not configured (Supabase env vars missing; /tmp disabled for auth)',
      adapter: createUnconfiguredDurableAdapter(),
    };
  }

  const safeDir = path.resolve(options.dataDir);
  return {
    mode: 'local-file',
    durable: true,
    locationLabel: `Local server disk (${safeDir})`,
    adapter: createLocalFileAdapter(safeDir),
  };
}

export function createKeyedFileAliasAdapter(
  baseAdapter: AuthStorageAdapter,
  keyMap: Record<string, string>
): AuthStorageAdapter {
  const mapKey = (key: string) => keyMap[key] ?? key;
  return {
    kind: baseAdapter.kind,
    durable: baseAdapter.durable,
    ping: baseAdapter.ping ? () => baseAdapter.ping!() : undefined,
    readSync: baseAdapter.readSync
      ? <T,>(key: string) => baseAdapter.readSync!<T>(mapKey(key))
      : undefined,
    writeSync: baseAdapter.writeSync
      ? <T,>(key: string, value: T) => baseAdapter.writeSync!<T>(mapKey(key), value)
      : undefined,
    read: <T,>(key: string) => baseAdapter.read<T>(mapKey(key)),
    write: <T,>(key: string, value: T) => baseAdapter.write<T>(mapKey(key), value),
  };
}

export function hasFile(filePath: string): boolean {
  try {
    return fs.existsSync(filePath);
  } catch {
    return false;
  }
}
