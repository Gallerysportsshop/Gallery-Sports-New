import type { SiteContent } from './cmsData';
import type { StoredCustomerAccount } from './customersDb';

export interface GitHubSyncSettings {
  token: string;
  repo: string;
  branch: string;
  filePath: string;
  customersFilePath?: string;
  commitMessage: string;
}

export interface GitHubPublishResult {
  commitSha: string;
  commitUrl: string;
  fileUrl: string;
  action: 'updated' | 'created';
}

export const GITHUB_SETTINGS_STORAGE_KEY = 'padelon_github_sync_settings_v1';
export const DEFAULT_CUSTOMERS_FILE_PATH = 'src/data/customersDb.ts';
export const AUTO_PUBLISH_DEBOUNCE_MS = 15_000;

export function redactGitHubToken(message: string, token?: string): string {
  const safeToken = (token ?? '').trim();
  let cleaned = message.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]+\b/g, '[redacted]');
  cleaned = cleaned.replace(/\bgithub_pat_[A-Za-z0-9_]+\b/g, '[redacted]');
  if (safeToken && safeToken.length >= 6) {
    cleaned = cleaned.split(safeToken).join('[redacted]');
  }
  return cleaned;
}

export const DEFAULT_GITHUB_SETTINGS: GitHubSyncSettings = {
  token: '',
  repo: '',
  branch: 'main',
  filePath: 'src/data/siteData.ts',
  customersFilePath: DEFAULT_CUSTOMERS_FILE_PATH,
  commitMessage: 'Update live site content from Admin Portal',
};

export function generateSiteDataFileContent(content: SiteContent): string {
  return [
    "import type { SiteContent } from './cmsData';",
    '',
    '// Single source of truth for live site content.',
    '// Published automatically from the Admin Portal or pasted manually via Copy Updated Code.',
    `export const SITE_DATA: SiteContent = ${JSON.stringify(content, null, 2)};`,
    '',
  ].join('\n');
}

export function generateCustomersDbFileContent(accounts: StoredCustomerAccount[]): string {
  return [
    "import type { StoredCustomerAccount } from './customerPortalData';",
    'export type { StoredCustomerAccount };',
    '',
    '// Live customer accounts database (password hashes only — never plaintext passwords).',
    '// Synced automatically from the server (when GITHUB_TOKEN is set) or via Admin Portal GitHub Sync.',
    `export const CUSTOMERS_DB: StoredCustomerAccount[] = ${JSON.stringify(accounts, null, 2)};`,
    '',
  ].join('\n');
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

export function extractSafeErrorMessage(
  rawError: unknown,
  fallback = 'An unexpected error occurred.'
): string {
  if (typeof rawError === 'string' && rawError.trim()) {
    return rawError.trim();
  }
  if (rawError && typeof rawError === 'object') {
    const candidate = (rawError as { message?: unknown; error?: unknown }).message;
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
    const nested = (rawError as { error?: unknown }).error;
    if (typeof nested === 'string' && nested.trim()) {
      return nested.trim();
    }
  }
  return fallback;
}

export function encodeUtf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const chunks: string[] = [];
  const chunkSize = 0x1000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, bytes.length);
    let chunkStr = '';
    for (let j = i; j < end; j++) {
      chunkStr += String.fromCharCode(bytes[j]);
    }
    chunks.push(chunkStr);
  }
  return btoa(chunks.join(''));
}

export function sanitizeGitHubSettings(raw: Partial<GitHubSyncSettings>): GitHubSyncSettings {
  const safeRaw: Partial<GitHubSyncSettings> =
    raw && typeof raw === 'object' ? raw : {};
  const cleanedPath = asString(safeRaw.filePath, DEFAULT_GITHUB_SETTINGS.filePath)
    .trim()
    .replace(/^\/+/, '');
  const cleanedCustomersPath = asString(
    safeRaw.customersFilePath,
    DEFAULT_GITHUB_SETTINGS.customersFilePath ?? DEFAULT_CUSTOMERS_FILE_PATH
  )
    .trim()
    .replace(/^\/+/, '');
  return {
    token: asString(safeRaw.token).trim(),
    repo: asString(safeRaw.repo)
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/^\/+|\/+$/g, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, ''),
    branch: asString(safeRaw.branch, DEFAULT_GITHUB_SETTINGS.branch).trim() || 'main',
    filePath: cleanedPath || 'src/data/siteData.ts',
    customersFilePath: cleanedCustomersPath || DEFAULT_CUSTOMERS_FILE_PATH,
    commitMessage:
      asString(safeRaw.commitMessage, DEFAULT_GITHUB_SETTINGS.commitMessage).trim() ||
      DEFAULT_GITHUB_SETTINGS.commitMessage,
  };
}

export function validateGitHubSettings(raw: Partial<GitHubSyncSettings>): {
  isValid: boolean;
  error?: string;
  settings: GitHubSyncSettings;
} {
  const settings = sanitizeGitHubSettings(raw);

  if (!settings.token) {
    return {
      isValid: false,
      error: 'Enter your GitHub Personal Access Token (stored only in your admin browser).',
      settings,
    };
  }

  if (!/^[^/\s]+\/[^/\s]+$/.test(settings.repo)) {
    return {
      isValid: false,
      error: 'Enter a valid GitHub repository in owner/repo format (e.g., shoikotzaman-gss/gallery-sports).',
      settings,
    };
  }

  if (!settings.branch) {
    return {
      isValid: false,
      error: 'Target branch name is required (e.g., main).',
      settings,
    };
  }

  if (!settings.filePath) {
    return {
      isValid: false,
      error: 'Target file path is required (e.g., src/data/siteData.ts).',
      settings,
    };
  }

  return { isValid: true, settings };
}

export function loadGitHubSettings(): GitHubSyncSettings {
  if (typeof window === 'undefined') return DEFAULT_GITHUB_SETTINGS;
  try {
    const raw = window.localStorage.getItem(GITHUB_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_GITHUB_SETTINGS;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_GITHUB_SETTINGS;
    }
    const obj = parsed as Record<string, unknown>;
    return {
      token: typeof obj.token === 'string' ? obj.token : DEFAULT_GITHUB_SETTINGS.token,
      repo: typeof obj.repo === 'string' ? obj.repo : DEFAULT_GITHUB_SETTINGS.repo,
      branch:
        typeof obj.branch === 'string' && obj.branch.trim()
          ? obj.branch
          : DEFAULT_GITHUB_SETTINGS.branch,
      filePath:
        typeof obj.filePath === 'string' && obj.filePath.trim()
          ? obj.filePath
          : DEFAULT_GITHUB_SETTINGS.filePath,
      customersFilePath:
        typeof obj.customersFilePath === 'string' && obj.customersFilePath.trim()
          ? obj.customersFilePath
          : DEFAULT_GITHUB_SETTINGS.customersFilePath,
      commitMessage:
        typeof obj.commitMessage === 'string' && obj.commitMessage.trim()
          ? obj.commitMessage
          : DEFAULT_GITHUB_SETTINGS.commitMessage,
    };
  } catch {
    return DEFAULT_GITHUB_SETTINGS;
  }
}

export function saveGitHubSettings(settings: GitHubSyncSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GITHUB_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGitHubTokenInStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const current = loadGitHubSettings();
    saveGitHubSettings({ ...current, token: '' });
  } catch {
    // Ignore
  }
}

export async function publishTextFileToGitHub(
  params: {
    token: string;
    repo: string;
    branch: string;
    filePath: string;
    commitMessage: string;
    fileContent: string;
  },
  fetchImpl: typeof fetch = fetch
): Promise<GitHubPublishResult> {
  const { token, repo, branch, filePath, commitMessage, fileContent } = params;
  const encodedPath = filePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const contentsUrl = `https://api.github.com/repos/${repo}/contents/${encodedPath}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const attemptCommit = async (): Promise<
    | { ok: true; result: GitHubPublishResult }
    | { ok: false; status: number; error: string }
  > => {
    // 1. Fetch latest file SHA from GitHub REST API (or handle clean new-file creation on 404)
    let existingSha: string | undefined;
    const getRes = await fetchImpl(`${contentsUrl}?ref=${encodeURIComponent(branch)}`, {
      method: 'GET',
      headers,
    });

    if (getRes.ok) {
      const data = (await getRes.json()) as { sha?: string };
      existingSha = typeof data?.sha === 'string' ? data.sha : undefined;
    } else if (getRes.status !== 404) {
      const errPayload = (await getRes.json().catch(() => ({}))) as { message?: unknown };
      const msg = redactGitHubToken(extractSafeErrorMessage(errPayload?.message, ''), token);
      return {
        ok: false,
        status: getRes.status,
        error: msg
          ? `GitHub read failed (${getRes.status}): ${msg}`
          : `GitHub read failed with status ${getRes.status}.`,
      };
    }

    // 2. Commit updated file directly to the branch with SHA conflict guard
    const putBody: {
      message: string;
      content: string;
      branch: string;
      sha?: string;
    } = {
      message: commitMessage,
      content: encodeUtf8ToBase64(fileContent),
      branch,
    };
    if (existingSha) {
      putBody.sha = existingSha;
    }

    const putRes = await fetchImpl(contentsUrl, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(putBody),
    });

    if (!putRes.ok) {
      const errPayload = (await putRes.json().catch(() => ({}))) as { message?: unknown };
      const msg = redactGitHubToken(extractSafeErrorMessage(errPayload?.message, ''), token);
      return {
        ok: false,
        status: putRes.status,
        error: msg
          ? `GitHub commit failed (${putRes.status}): ${msg}`
          : `GitHub commit failed with status ${putRes.status}.`,
      };
    }

    const putData = (await putRes.json()) as {
      commit?: { sha?: unknown; html_url?: unknown };
      content?: { html_url?: unknown };
    };

    return {
      ok: true,
      result: {
        commitSha: typeof putData.commit?.sha === 'string' ? putData.commit.sha : '',
        commitUrl:
          typeof putData.commit?.html_url === 'string'
            ? putData.commit.html_url
            : `https://github.com/${repo}/commits/${encodeURIComponent(branch)}`,
        fileUrl:
          typeof putData.content?.html_url === 'string'
            ? putData.content.html_url
            : `https://github.com/${repo}/blob/${encodeURIComponent(branch)}/${filePath}`,
        action: existingSha ? 'updated' : 'created',
      },
    };
  };

  const firstAttempt = await attemptCommit();
  if (firstAttempt.ok) return firstAttempt.result;

  // Retry once on 409 SHA conflict after fetching the latest SHA from GitHub
  if (firstAttempt.status === 409) {
    const retryAttempt = await attemptCommit();
    if (retryAttempt.ok) return retryAttempt.result;
    throw new Error(retryAttempt.error);
  }

  throw new Error(firstAttempt.error);
}

export async function publishSiteDataToGitHub(
  rawSettings: GitHubSyncSettings,
  content: SiteContent,
  fetchImpl: typeof fetch = fetch
): Promise<GitHubPublishResult> {
  const validation = validateGitHubSettings(rawSettings);
  if (!validation.isValid) {
    throw new Error(validation.error || 'Invalid GitHub sync configuration.');
  }

  const { token, repo, branch, filePath, commitMessage } = validation.settings;
  return publishTextFileToGitHub(
    {
      token,
      repo,
      branch,
      filePath,
      commitMessage,
      fileContent: generateSiteDataFileContent(content),
    },
    fetchImpl
  );
}

export async function publishCustomersDbToGitHub(
  rawSettings: GitHubSyncSettings,
  accounts: StoredCustomerAccount[],
  fetchImpl: typeof fetch = fetch
): Promise<GitHubPublishResult> {
  const validation = validateGitHubSettings(rawSettings);
  if (!validation.isValid) {
    throw new Error(validation.error || 'Invalid GitHub sync configuration.');
  }

  const { token, repo, branch, customersFilePath } = validation.settings;
  const targetPath = customersFilePath || DEFAULT_CUSTOMERS_FILE_PATH;
  return publishTextFileToGitHub(
    {
      token,
      repo,
      branch,
      filePath: targetPath,
      commitMessage: `Sync customer database (${accounts.length} account${accounts.length === 1 ? '' : 's'})`,
      fileContent: generateCustomersDbFileContent(accounts),
    },
    fetchImpl
  );
}
