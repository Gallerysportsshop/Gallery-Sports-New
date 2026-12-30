import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  GitBranch,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  DEFAULT_CUSTOMERS_FILE_PATH,
  GitHubPublishResult,
  GitHubSyncSettings,
  extractSafeErrorMessage,
  generateCustomersDbFileContent,
  generateSiteDataFileContent,
  publishCustomersDbToGitHub,
  validateGitHubSettings,
} from '../data/githubSync';
import type { SiteContent } from '../data/cmsData';
import type { StoredCustomerAccount } from '../data/customersDb';

export interface PublishStatusState {
  kind: 'idle' | 'loading' | 'success' | 'error';
  message?: string;
  result?: GitHubPublishResult;
}

interface AdminCustomerRow {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  createdAt: string;
}

interface CmsGitHubSyncPanelProps {
  settings: GitHubSyncSettings;
  content: SiteContent;
  hasUnsavedChanges: boolean;
  publishStatus: PublishStatusState;
  copiedCode: boolean;
  adminToken?: string;
  onChangeSettings: (next: GitHubSyncSettings) => void;
  onClearToken: () => void;
  onPublishToGitHub: () => void;
  onCopyUpdatedCode: () => void;
}

export function CmsGitHubSyncPanel({
  settings,
  content,
  hasUnsavedChanges,
  publishStatus,
  copiedCode,
  adminToken,
  onChangeSettings,
  onClearToken,
  onPublishToGitHub,
  onCopyUpdatedCode,
}: CmsGitHubSyncPanelProps) {
  const [showToken, setShowToken] = useState(false);
  const [showCodePreview, setShowCodePreview] = useState(false);

  const [customers, setCustomers] = useState<AdminCustomerRow[]>([]);
  const [accountsForGitHub, setAccountsForGitHub] = useState<StoredCustomerAccount[]>([]);
  const [serverGitHubConfigured, setServerGitHubConfigured] = useState(false);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerLoadError, setCustomerLoadError] = useState<string | null>(null);
  const [customerSyncStatus, setCustomerSyncStatus] = useState<PublishStatusState>({
    kind: 'idle',
  });
  const [copiedCustomersCode, setCopiedCustomersCode] = useState(false);
  const [showCustomersCodePreview, setShowCustomersCodePreview] = useState(false);

  const generatedCode = useMemo(() => {
    if (!showCodePreview) return '';
    try {
      return generateSiteDataFileContent(content);
    } catch {
      return '// Unable to render code preview in memory.';
    }
  }, [showCodePreview, content]);

  const generatedCustomersCode = useMemo(() => {
    if (!showCustomersCodePreview) return '';
    try {
      return generateCustomersDbFileContent(accountsForGitHub);
    } catch {
      return '// Unable to render customer DB preview.';
    }
  }, [showCustomersCodePreview, accountsForGitHub]);

  const updateField = <K extends keyof GitHubSyncSettings>(
    key: K,
    value: GitHubSyncSettings[K]
  ) => {
    onChangeSettings({
      ...settings,
      [key]: value,
    });
  };

  const fetchAdminCustomers = useCallback(async (): Promise<StoredCustomerAccount[] | null> => {
    if (!adminToken) return null;
    setLoadingCustomers(true);
    setCustomerLoadError(null);
    try {
      const res = await fetch('/api/admin/customers', {
        headers: {
          Authorization: `Bearer ${adminToken}`,
        },
      });
      const data = (await res.json().catch(() => ({}))) as {
        customers?: AdminCustomerRow[];
        accountsForGitHub?: StoredCustomerAccount[];
        serverGitHubConfigured?: boolean;
        serverGitHubRepo?: string;
        serverGitHubBranch?: string;
        error?: unknown;
      };
      if (!res.ok) {
        setCustomerLoadError(
          extractSafeErrorMessage(data?.error, 'Unable to load customer database.')
        );
        return null;
      }
      const nextCustomers = Array.isArray(data.customers) ? data.customers : [];
      const nextAccounts = Array.isArray(data.accountsForGitHub) ? data.accountsForGitHub : [];
      setCustomers(nextCustomers);
      setAccountsForGitHub(nextAccounts);
      setServerGitHubConfigured(Boolean(data.serverGitHubConfigured));

      const serverRepo =
        typeof data.serverGitHubRepo === 'string' ? data.serverGitHubRepo.trim() : '';
      const serverBranch =
        typeof data.serverGitHubBranch === 'string' ? data.serverGitHubBranch.trim() : '';
      if (serverRepo && !settings.repo.trim()) {
        onChangeSettings({
          ...settings,
          repo: serverRepo,
          branch: settings.branch.trim() || serverBranch || 'main',
        });
      }

      return nextAccounts;
    } catch {
      setCustomerLoadError('Network error while loading registered customers.');
      return null;
    } finally {
      setLoadingCustomers(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void fetchAdminCustomers();
  }, [fetchAdminCustomers]);

  const handleSyncCustomersToGitHub = async () => {
    const validation = validateGitHubSettings(settings);
    if (!validation.isValid) {
      setCustomerSyncStatus({
        kind: 'error',
        message:
          validation.error ||
          'Enter your GitHub Personal Access Token, repository, and branch above first.',
      });
      return;
    }

    setCustomerSyncStatus({
      kind: 'loading',
      message: `Fetching latest registered customers and committing ${validation.settings.customersFilePath || DEFAULT_CUSTOMERS_FILE_PATH}...`,
    });

    const latestAccounts = (await fetchAdminCustomers()) ?? accountsForGitHub;

    try {
      const result = await publishCustomersDbToGitHub(validation.settings, latestAccounts);
      setCustomerSyncStatus({
        kind: 'success',
        message: `Synced ${latestAccounts.length} customer account${latestAccounts.length === 1 ? '' : 's'} to ${validation.settings.repo}@${validation.settings.branch}.`,
        result,
      });
    } catch (error) {
      setCustomerSyncStatus({
        kind: 'error',
        message: extractSafeErrorMessage(
          error,
          'Unable to sync customer database to GitHub.'
        ),
      });
    }
  };

  const handleCopyCustomersCode = async () => {
    const codeText = generateCustomersDbFileContent(accountsForGitHub);
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(codeText);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = codeText;
        textarea.setAttribute('readonly', 'true');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setCopiedCustomersCode(true);
      setTimeout(() => setCopiedCustomersCode(false), 2600);
    } else {
      setShowCustomersCodePreview(true);
    }
  };

  return (
    <div className="max-w-[960px] space-y-5">
      {/* Architecture Overview Banner */}
      <div className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#008060]" />
            <h2 className="text-[15px] font-semibold text-[#1A1A1A]">
              Live Codebase Single Source of Truth
            </h2>
          </div>
          <p className="text-[13px] text-[#4A4A4A] leading-[1.5]">
            Visitors always load directly from{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#F5F5F5] border border-[#E3E3E3] text-[#1A1A1A] text-[12px]">
              src/data/siteData.ts
            </code>{' '}
            with zero stale browser overrides. Publish via GitHub Sync below to trigger an
            automatic Vercel deploy across all devices.
          </p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-[12px] font-medium whitespace-nowrap self-start sm:self-center ${
            hasUnsavedChanges
              ? 'bg-amber-100 text-amber-800 border border-amber-200'
              : 'bg-[#E3F5EE] text-[#008060] border border-[#B7E1D2]'
          }`}
        >
          {hasUnsavedChanges ? 'Unpublished edits ready' : 'In sync with live code'}
        </span>
      </div>

      {/* Direct GitHub Sync Settings Card */}
      <section
        aria-label="Direct GitHub Sync Settings"
        className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAECEF] pb-4">
          <div>
            <h3 className="text-[16px] font-semibold text-[#111827] flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#111827]" />
              <span>Direct GitHub Sync (Auto-Publish)</span>
            </h3>
            <p className="mt-1 text-[13px] text-[#6B7280]">
              Content, product, and settings edits automatically batch and commit updated{' '}
              <code className="text-[12px] text-[#111827]">
                {settings.filePath || 'src/data/siteData.ts'}
              </code>{' '}
              15 seconds after your last edit using the latest file SHA.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* GitHub Personal Access Token */}
          <div className="md:col-span-2">
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="github-pat-input"
                className="text-[12.5px] font-medium text-[#111827] flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#4B5563]" />
                <span>GitHub Personal Access Token</span>
              </label>
              {settings.token && (
                <button
                  type="button"
                  onClick={onClearToken}
                  className="inline-flex items-center gap-1 text-[11.5px] text-red-600 hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear Saved Token</span>
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="github-pat-input"
                type={showToken ? 'text' : 'password'}
                value={settings.token}
                onChange={(e) => updateField('token', e.target.value)}
                placeholder="ghp_... or github_pat_..."
                autoComplete="off"
                spellCheck={false}
                className={`w-full h-10 pl-3.5 pr-10 rounded-lg border bg-white text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15 ${
                  publishStatus.kind === 'error' && !settings.token.trim()
                    ? 'border-red-400 ring-2 ring-red-100'
                    : 'border-[#EAECEF]'
                }`}
              />
              <button
                type="button"
                aria-label={showToken ? 'Hide GitHub token' : 'Show GitHub token'}
                onClick={() => setShowToken((prev) => !prev)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md hover:bg-black/5 flex items-center justify-center text-[#6B7280] cursor-pointer"
              >
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="mt-1.5 text-[11.5px] text-[#6B7280]">
              Saved securely in this admin browser only (
              <code className="text-[11px]">localStorage</code>). Requires repository{' '}
              <code className="text-[11px]">Contents: Read &amp; Write</code> permission.
            </p>
          </div>

          {/* GitHub Repository Name */}
          <div>
            <label
              htmlFor="github-repo-input"
              className="block text-[12.5px] font-medium text-[#111827] mb-1.5"
            >
              GitHub Repository (owner/repo)
            </label>
            <input
              id="github-repo-input"
              type="text"
              value={settings.repo}
              onChange={(e) => updateField('repo', e.target.value)}
              placeholder="shoikotzaman-gss/gallery-sports"
              spellCheck={false}
              className={`w-full h-10 px-3.5 rounded-lg border bg-white text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15 ${
                publishStatus.kind === 'error' && !settings.repo.trim()
                  ? 'border-red-400 ring-2 ring-red-100'
                  : 'border-[#EAECEF]'
              }`}
            />
          </div>

          {/* Branch */}
          <div>
            <label
              htmlFor="github-branch-input"
              className="block text-[12.5px] font-medium text-[#111827] mb-1.5"
            >
              Target Branch
            </label>
            <input
              id="github-branch-input"
              type="text"
              value={settings.branch}
              onChange={(e) => updateField('branch', e.target.value)}
              placeholder="main"
              spellCheck={false}
              className="w-full h-10 px-3.5 rounded-lg border border-[#EAECEF] bg-white text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15"
            />
          </div>

          {/* Target Data File Path */}
          <div>
            <label
              htmlFor="github-filepath-input"
              className="block text-[12.5px] font-medium text-[#111827] mb-1.5"
            >
              Target Site Data File Path
            </label>
            <input
              id="github-filepath-input"
              type="text"
              value={settings.filePath}
              onChange={(e) => updateField('filePath', e.target.value)}
              placeholder="src/data/siteData.ts"
              spellCheck={false}
              className="w-full h-10 px-3.5 rounded-lg border border-[#EAECEF] bg-white text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15"
            />
          </div>

          {/* Target Customer Database File Path */}
          <div>
            <label
              htmlFor="github-customers-filepath-input"
              className="block text-[12.5px] font-medium text-[#111827] mb-1.5"
            >
              Customer Database File Path
            </label>
            <input
              id="github-customers-filepath-input"
              type="text"
              value={settings.customersFilePath ?? DEFAULT_CUSTOMERS_FILE_PATH}
              onChange={(e) => updateField('customersFilePath', e.target.value)}
              placeholder={DEFAULT_CUSTOMERS_FILE_PATH}
              spellCheck={false}
              className="w-full h-10 px-3.5 rounded-lg border border-[#EAECEF] bg-white text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15"
            />
          </div>

          {/* Commit Message */}
          <div className="md:col-span-2">
            <label
              htmlFor="github-commit-message-input"
              className="block text-[12.5px] font-medium text-[#111827] mb-1.5"
            >
              Commit Message
            </label>
            <input
              id="github-commit-message-input"
              type="text"
              value={settings.commitMessage}
              onChange={(e) => updateField('commitMessage', e.target.value)}
              placeholder="Update live site content from Admin Portal"
              className="w-full h-10 px-3.5 rounded-lg border border-[#EAECEF] bg-white text-[13.5px] text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111827]/15"
            />
          </div>
        </div>

        {/* Status Message Box */}
        {publishStatus.kind !== 'idle' && (
          <div
            role="status"
            aria-live="polite"
            data-testid="github-publish-status"
            className={`rounded-xl p-4 border text-[13px] flex items-start gap-3 ${
              publishStatus.kind === 'loading'
                ? 'bg-blue-50 border-blue-200 text-blue-900'
                : publishStatus.kind === 'success'
                ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {publishStatus.kind === 'loading' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5 text-blue-700" />
            ) : publishStatus.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#10B981]" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            )}

            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-medium leading-[1.4]">
                {extractSafeErrorMessage(publishStatus.message, 'Update status available.')}
              </p>
              {publishStatus.kind === 'success' && publishStatus.result && (
                <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#047857] pt-0.5">
                  {typeof publishStatus.result.commitSha === 'string' &&
                    publishStatus.result.commitSha.length > 0 && (
                      <span className="font-mono bg-[#D1FAE5] px-2 py-0.5 rounded">
                        SHA: {publishStatus.result.commitSha.slice(0, 7)}
                      </span>
                    )}
                  <a
                    href={publishStatus.result.commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline hover:no-underline font-medium"
                  >
                    <span>View Commit on GitHub</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Primary Action Row */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-[#6B7280]">
            Settings save automatically to this browser as you type.
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onCopyUpdatedCode}
              data-testid="panel-copy-code-btn"
              className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-[#EAECEF] bg-white hover:bg-[#F9FAFB] text-[13px] font-medium text-[#111827] transition-colors cursor-pointer"
            >
              {copiedCode ? (
                <>
                  <Check className="w-4 h-4 text-[#10B981]" />
                  <span>Copied Code!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Updated Code</span>
                </>
              )}
            </button>

            {publishStatus.kind === 'error' ? (
              <button
                type="button"
                onClick={onPublishToGitHub}
                data-testid="panel-auto-publish-retry-btn"
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[13px] font-semibold transition-colors cursor-pointer"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Failed — Retry</span>
              </button>
            ) : publishStatus.kind === 'loading' || hasUnsavedChanges ? (
              <span
                data-testid="panel-auto-publish-status"
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-[8px] border border-[#E3E3E3] bg-[#F5F5F5] text-[#303030] text-[13px] font-medium"
              >
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Saving...</span>
              </span>
            ) : (
              <span
                data-testid="panel-auto-publish-status"
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] border border-emerald-200 bg-emerald-50 text-[#008060] text-[13px] font-medium"
              >
                <span>Published ✓</span>
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Customer Database Sync Card */}
      <section
        aria-label="Customer Database Sync"
        data-testid="customer-db-sync-section"
        className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.06] pb-4">
          <div>
            <h3 className="text-[15.5px] font-medium text-[#111111] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#111111]" />
              <span>
                Customer Database Sync ({settings.customersFilePath || DEFAULT_CUSTOMERS_FILE_PATH})
              </span>
            </h3>
            <p className="mt-1 text-[13px] text-[#6B7280]">
              Stores registered customer accounts securely (salted scrypt hashes only) and syncs
              them to your GitHub repository automatically on signup or on demand below.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium border ${
                serverGitHubConfigured
                  ? 'bg-green-50 text-green-700 border-green-200'
                  : 'bg-[#F3F4F6] text-[#374151] border-black/[0.08]'
              }`}
            >
              {serverGitHubConfigured ? 'Server Auto-Sync Active' : 'Manual / Admin Token Sync'}
            </span>
            <button
              type="button"
              onClick={() => void fetchAdminCustomers()}
              disabled={loadingCustomers}
              aria-label="Refresh customer database"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-black/[0.1] bg-[#FAFAFB] hover:bg-[#F3F4F6] text-[12px] font-medium text-[#374151] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingCustomers ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#FAFAFB] border border-black/[0.07] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-[#111111]" />
            <span className="text-[13.5px] font-medium text-[#111111]">
              {customers.length} Registered Customer{customers.length === 1 ? '' : 's'}
            </span>
          </div>
          <span className="text-[12px] text-[#6B7280]">
            Real customer sign-ups &amp; profile saves appear here immediately.
          </span>
        </div>

        {customerLoadError && (
          <div className="rounded-xl p-3 bg-red-50 border border-red-200 text-red-900 text-[12.5px] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
            <span>{customerLoadError}</span>
          </div>
        )}

        {customers.length > 0 ? (
          <div className="rounded-xl border border-black/[0.08] overflow-hidden divide-y divide-black/[0.06]">
            {customers.map((cust, idx) => {
              const safeName =
                typeof cust?.fullName === 'string' && cust.fullName.trim()
                  ? cust.fullName
                  : 'Registered Customer';
              const contactLine = [cust?.email, cust?.phone]
                .filter((val): val is string => typeof val === 'string' && val.trim().length > 0)
                .join(' · ');
              const safeCity = typeof cust?.city === 'string' ? cust.city.trim() : '';
              const safeDate =
                typeof cust?.createdAt === 'string' ? cust.createdAt.slice(0, 10) : '';
              return (
                <div
                  key={cust?.id || `cust-row-${idx}`}
                  className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#111111]">{safeName}</span>
                    <span className="text-[#6B7280] ml-2">
                      {contactLine || 'No contact set'}
                    </span>
                  </div>
                  <div className="text-[#6B7280] text-[12px] shrink-0">
                    {safeCity ? `${safeCity} · ` : ''}
                    {safeDate}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-[12.5px] text-[#6B7280] py-1">
            No registered customers yet. Once customers create accounts in the Customer Portal,
            their records will appear here and sync to GitHub.
          </p>
        )}

        {customerSyncStatus.kind !== 'idle' && (
          <div
            role="status"
            aria-live="polite"
            data-testid="customer-sync-status"
            className={`rounded-xl p-3.5 border text-[12.5px] flex items-start gap-2.5 ${
              customerSyncStatus.kind === 'loading'
                ? 'bg-blue-50 border-blue-200 text-blue-900'
                : customerSyncStatus.kind === 'success'
                ? 'bg-green-50 border-green-200 text-green-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {customerSyncStatus.kind === 'loading' ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5 text-blue-700" />
            ) : customerSyncStatus.kind === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-green-700" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-medium">{customerSyncStatus.message}</p>
              {customerSyncStatus.kind === 'success' && customerSyncStatus.result && (
                <a
                  href={customerSyncStatus.result.commitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12px] underline font-medium text-green-800"
                >
                  <span>View Customer DB Commit on GitHub</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setShowCustomersCodePreview((prev) => !prev)}
            className="h-9 px-3 rounded-lg border border-black/[0.1] bg-[#FAFAFB] hover:bg-[#F3F4F6] text-[12.5px] font-medium text-[#374151] cursor-pointer"
          >
            {showCustomersCodePreview ? 'Hide Customers Code' : 'Inspect Customers Code'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="copy-customers-db-btn"
              onClick={handleCopyCustomersCode}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-black/[0.12] bg-white hover:bg-[#FAFAFB] text-[12.5px] font-medium text-[#111111] cursor-pointer"
            >
              {copiedCustomersCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                  <span>Copied Customer DB!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Customer DB Code</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="sync-customers-github-btn"
              disabled={customerSyncStatus.kind === 'loading'}
              onClick={handleSyncCustomersToGitHub}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#111111] hover:bg-[#01233E] disabled:opacity-60 text-white text-[12.5px] font-medium cursor-pointer"
            >
              {customerSyncStatus.kind === 'loading' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing Customers...</span>
                </>
              ) : (
                <>
                  <GitBranch className="w-3.5 h-3.5 text-[#FFFE54]" />
                  <span>Sync Customer DB to GitHub</span>
                </>
              )}
            </button>
          </div>
        </div>

        {showCustomersCodePreview && (
          <pre
            data-testid="generated-customersdb-preview"
            className="max-h-[300px] overflow-auto rounded-xl bg-[#0F172A] text-[#E2E8F0] p-4 text-[12px] leading-[1.55] font-mono border border-black/15"
          >
            {generatedCustomersCode}
          </pre>
        )}
      </section>

      {/* Manual Code Backup Card */}
      <section
        aria-label="Manual Code Backup"
        className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 sm:p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-medium text-[#111111] flex items-center gap-2">
              <Code2 className="w-4 h-4 text-[#111111]" />
              <span>
                Manual Backup: Complete Updated {settings.filePath || 'src/data/siteData.ts'}
              </span>
            </h3>
            <p className="mt-1 text-[12.5px] text-[#6B7280]">
              Copy the complete generated TypeScript data file with 1 click and paste it directly
              into <code className="text-[11.5px] text-[#111111]">src/data/siteData.ts</code>{' '}
              anytime.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCodePreview((prev) => !prev)}
              className="h-9 px-3 rounded-lg border border-black/[0.1] bg-[#FAFAFB] hover:bg-[#F3F4F6] text-[12.5px] font-medium text-[#374151] cursor-pointer"
            >
              {showCodePreview ? 'Hide Code Preview' : 'Inspect Generated Code'}
            </button>
            <button
              type="button"
              onClick={onCopyUpdatedCode}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#111111] hover:bg-[#01233E] text-white text-[12.5px] font-medium cursor-pointer"
            >
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-[#FFFE54]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedCode ? 'Copied!' : 'Copy Updated Code'}</span>
            </button>
          </div>
        </div>

        {showCodePreview && (
          <pre
            data-testid="generated-sitedata-preview"
            className="max-h-[360px] overflow-auto rounded-xl bg-[#0F172A] text-[#E2E8F0] p-4 text-[12px] leading-[1.55] font-mono border border-black/15"
          >
            {generatedCode}
          </pre>
        )}
      </section>
    </div>
  );
}
