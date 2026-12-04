import type { SiteContent } from './cmsData';

export interface GitHubSyncSettings {
  token: string;
  repo: string;
  branch: string;
  filePath: string;
  commitMessage: string;
}

export interface GitHubPublishResult {
  commitSha: string;
  commitUrl: string;
  fileUrl: string;
  action: 'updated' | 'created';
}

export const GITHUB_SETTINGS_STORAGE_KEY = 'padelon_github_sync_settings_v1';

export const DEFAULT_GITHUB_SETTINGS: GitHubSyncSettings = {
  token: '',
  repo: '',
  branch: 'main',
  filePath: 'src/data/siteData.ts',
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

export function encodeUtf8ToBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function sanitizeGitHubSettings(raw: Partial<GitHubSyncSettings>): GitHubSyncSettings {
  const cleanedPath = (raw.filePath ?? DEFAULT_GITHUB_SETTINGS.filePath)
    .trim()
    .replace(/^\/+/, '');
  return {
    token: (raw.token ?? '').trim(),
    repo: (raw.repo ?? '')
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/^\/+|\/+$/g, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, ''),
    branch: (raw.branch ?? DEFAULT_GITHUB_SETTINGS.branch).trim() || 'main',
    filePath: cleanedPath || 'src/data/siteData.ts',
    commitMessage:
      (raw.commitMessage ?? DEFAULT_GITHUB_SETTINGS.commitMessage).trim() ||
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
    const parsed = JSON.parse(raw) as Partial<GitHubSyncSettings>;
    return {
      ...DEFAULT_GITHUB_SETTINGS,
      ...parsed,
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

  // 1. Fetch latest file SHA from GitHub REST API (or handle clean new-file creation on 404)
  let existingSha: string | undefined;
  const getRes = await fetchImpl(`${contentsUrl}?ref=${encodeURIComponent(branch)}`, {
    method: 'GET',
    headers,
  });

  if (getRes.ok) {
    const data = (await getRes.json()) as { sha?: string };
    existingSha = data.sha;
  } else if (getRes.status !== 404) {
    const errPayload = (await getRes.json().catch(() => ({}))) as { message?: string };
    throw new Error(
      errPayload.message
        ? `GitHub read failed (${getRes.status}): ${errPayload.message}`
        : `GitHub read failed with status ${getRes.status}.`
    );
  }

  // 2. Commit updated TypeScript file directly to the branch
  const tsSource = generateSiteDataFileContent(content);
  const putBody: {
    message: string;
    content: string;
    branch: string;
    sha?: string;
  } = {
    message: commitMessage,
    content: encodeUtf8ToBase64(tsSource),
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
    const errPayload = (await putRes.json().catch(() => ({}))) as { message?: string };
    throw new Error(
      errPayload.message
        ? `GitHub commit failed (${putRes.status}): ${errPayload.message}`
        : `GitHub commit failed with status ${putRes.status}.`
    );
  }

  const putData = (await putRes.json()) as {
    commit?: { sha?: string; html_url?: string };
    content?: { html_url?: string };
  };

  return {
    commitSha: putData.commit?.sha ?? '',
    commitUrl:
      putData.commit?.html_url ??
      `https://github.com/${repo}/commits/${encodeURIComponent(branch)}`,
    fileUrl:
      putData.content?.html_url ??
      `https://github.com/${repo}/blob/${encodeURIComponent(branch)}/${filePath}`,
    action: existingSha ? 'updated' : 'created',
  };
}
