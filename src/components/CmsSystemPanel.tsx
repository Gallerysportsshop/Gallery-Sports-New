import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Activity,
  Check,
  Copy,
  Download,
  Lock,
  RotateCcw,
  ShieldCheck,
  Upload,
  Webhook,
} from 'lucide-react';
import type { SiteContent } from '../data/cmsData';
import type { SystemSubtab } from '../data/cmsDashboardLogic';
import type { GitHubSyncSettings } from '../data/githubSync';
import { CmsGitHubSyncPanel, PublishStatusState } from './CmsGitHubSyncPanel';
import { SELVO_EASE } from './CmsMotionPrimitives';

interface CmsSystemPanelProps {
  subtab: SystemSubtab;
  settings: GitHubSyncSettings;
  content: SiteContent;
  hasUnsavedChanges: boolean;
  publishStatus: PublishStatusState;
  copiedCode: boolean;
  adminEmail?: string;
  adminToken?: string;
  onChangeSubtab?: (next: SystemSubtab) => void;
  onChangeSettings: (next: GitHubSyncSettings) => void;
  onClearToken: () => void;
  onPublishToGitHub: () => void;
  onCopyUpdatedCode: () => void;
  onExportJson: () => void;
  onTriggerImportJson: () => void;
  onResetContent: () => void;
  onLockPortal?: () => void;
}

export function CmsSystemPanel({
  subtab,
  settings,
  content,
  hasUnsavedChanges,
  publishStatus,
  copiedCode,
  adminEmail,
  adminToken,
  onChangeSubtab,
  onChangeSettings,
  onClearToken,
  onPublishToGitHub,
  onCopyUpdatedCode,
  onExportJson,
  onTriggerImportJson,
  onResetContent,
  onLockPortal,
}: CmsSystemPanelProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [pathaoConfigured, setPathaoConfigured] = useState<boolean | null>(null);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [confirmRevert, setConfirmRevert] = useState(false);

  const webhookUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/api/webhooks/pathao`
      : '/api/webhooks/pathao';

  const checkIntegrations = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        pathaoConfigured?: boolean;
      };
      setPathaoConfigured(Boolean(data.pathaoConfigured));
    } catch {
      // Leave null if unreachable
    }
  }, [adminToken]);

  useEffect(() => {
    void checkIntegrations();
  }, [checkIntegrations]);

  const handleCopyWebhookUrl = async () => {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhookUrl(true);
      setTimeout(() => setCopiedWebhookUrl(false), 2400);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const cardMotion = (idx: number) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.28, delay: idx * 0.035, ease: SELVO_EASE },
        };

  const renderSettingsHeader = () => (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
          Settings
        </h1>
        <p className="text-[12.5px] text-[#616161]">
          Publish live storefront changes to GitHub, manage Pathao webhooks, and export backups.
        </p>
      </div>
      {onChangeSubtab && (
        <div
          role="tablist"
          aria-label="Settings sections"
          className="inline-flex items-center p-0.5 rounded-[8px] bg-white border border-[#D4D4D4]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'github-webhook'}
            data-testid="cms-subtab-github-webhook"
            onClick={() => onChangeSubtab('github-webhook')}
            className={`px-3 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
              subtab === 'github-webhook'
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
            }`}
          >
            GitHub &amp; Webhooks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'backup-security'}
            data-testid="cms-subtab-backup-security"
            onClick={() => onChangeSubtab('backup-security')}
            className={`px-3 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer ${
              subtab === 'backup-security'
                ? 'bg-[#1A1A1A] text-white'
                : 'text-[#4A4A4A] hover:text-[#1A1A1A]'
            }`}
          >
            Backup &amp; Security
          </button>
        </div>
      )}
    </div>
  );

  if (subtab === 'backup-security') {
    return (
      <div
        key="system-backup-security"
        data-testid="cms-system-backup-panel"
        className="max-w-[960px] mx-auto space-y-5"
      >
        {renderSettingsHeader()}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <motion.section
            {...cardMotion(0)}
            className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] flex items-center justify-center">
                  <Download className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-[14.5px] font-semibold text-[#111827]">
                    Export Storefront Backup
                  </h3>
                  <p className="text-[12px] text-[#6B7280]">
                    Download a full JSON snapshot of all site copy, products &amp; policies
                  </p>
                </div>
              </div>
            </div>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="system-export-json-btn"
                onClick={onExportJson}
                className="h-9 px-4 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Backup (.json)</span>
              </button>
              <button
                type="button"
                onClick={onCopyUpdatedCode}
                className="h-9 px-3.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-[#F9FAFB] text-[#111827] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy siteData.ts</span>
                  </>
                )}
              </button>
            </div>
          </motion.section>

          <motion.section
            {...cardMotion(1)}
            className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#F1F1F1] border border-[#E3E3E3] text-[#1A1A1A] flex items-center justify-center">
                <Upload className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                  Restore from JSON Backup
                </h3>
                <p className="text-[12px] text-[#616161]">
                  Import a previously exported CMS JSON snapshot cleanly
                </p>
              </div>
            </div>
            <div className="pt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="system-import-json-btn"
                onClick={onTriggerImportJson}
                className="h-9 px-4 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import JSON</span>
              </button>

              {confirmRevert ? (
                <div className="inline-flex items-center gap-1.5 rounded-[8px] bg-red-50 border border-red-200 px-2.5 py-1">
                  <span className="text-[11.5px] text-red-700 font-medium">Revert edits?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onResetContent();
                      setConfirmRevert(false);
                    }}
                    className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-medium cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRevert(false)}
                    className="px-2 py-0.5 rounded bg-white text-[#374151] text-[11px] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRevert(true)}
                  className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-[#4A4A4A] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Revert Changes</span>
                </button>
              )}
            </div>
          </motion.section>
        </div>

        {/* Security & Session Card */}
        <motion.section
          {...cardMotion(2)}
          className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-[15px] font-semibold text-[#1A1A1A]">
                Admin Session &amp; Portal Lock
              </h3>
              <p className="mt-0.5 text-[12.5px] text-[#616161]">
                Signed in as{' '}
                <strong className="font-medium text-[#1A1A1A]">
                  {adminEmail || 'Authorized Admin'}
                </strong>
                . Lock the studio immediately when stepping away from a shared terminal.
              </p>
            </div>
          </div>

          {onLockPortal && (
            <button
              type="button"
              data-testid="system-lock-cms-btn"
              onClick={onLockPortal}
              className="h-9 px-4 rounded-[8px] border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Lock CMS Portal</span>
            </button>
          )}
        </motion.section>
      </div>
    );
  }

  return (
    <div
      key="system-github-webhook"
      data-testid="cms-system-sync-panel"
      className="max-w-[960px] mx-auto space-y-5"
    >
      {renderSettingsHeader()}

      {/* Pathao Webhook Live Status Indicator Card */}
      <motion.section
        {...cardMotion(0)}
        aria-label="Pathao Webhook Integration Status"
        className="rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#E3F5EE] border border-[#B7E1D2] text-[#008060] flex items-center justify-center shrink-0">
              <Webhook className="w-4 h-4" />
            </span>
            <h3 className="text-[15px] font-semibold text-[#1A1A1A]">
              Pathao Courier Two-Way Webhook
            </h3>
            <span
              data-testid="system-pathao-webhook-status"
              className={`px-2.5 py-0.5 rounded-md text-[11.5px] font-medium border ${
                pathaoConfigured
                  ? 'bg-[#E3F5EE] text-[#008060] border-[#B7E1D2]'
                  : 'bg-[#F5F5F5] text-[#4A4A4A] border-[#E3E3E3]'
              }`}
            >
              {pathaoConfigured ? 'Live API + Webhook Active' : 'Webhook Handshake Ready (HTTP 202)'}
            </span>
          </div>
          <p className="text-[12.5px] text-[#616161] leading-[1.5]">
            Responds to Pathao <code className="text-[#1A1A1A] font-mono text-[11.5px]">webhook_integration</code> verification with HTTP 202 and syncs{' '}
            <code className="text-[#1A1A1A] font-mono text-[11.5px]">Order_Created</code>,{' '}
            <code className="text-[#1A1A1A] font-mono text-[11.5px]">Picked</code>,{' '}
            <code className="text-[#1A1A1A] font-mono text-[11.5px]">In_Transit</code>, and{' '}
            <code className="text-[#1A1A1A] font-mono text-[11.5px]">Delivered</code> events automatically.
          </p>
          <p className="text-[12px] text-[#4A4A4A] flex items-center gap-1.5 truncate">
            <Activity className="w-3.5 h-3.5 text-[#008060] shrink-0" />
            <code className="font-mono text-[11.5px] text-[#1A1A1A] truncate">{webhookUrl}</code>
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyWebhookUrl}
          className="h-9 px-3.5 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 self-start sm:self-center"
        >
          {copiedWebhookUrl ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#008060]" />
              <span>Copied URL</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Webhook URL</span>
            </>
          )}
        </button>
      </motion.section>

      <motion.div {...cardMotion(1)}>
        <CmsGitHubSyncPanel
          settings={settings}
          content={content}
          hasUnsavedChanges={hasUnsavedChanges}
          publishStatus={publishStatus}
          copiedCode={copiedCode}
          adminToken={adminToken}
          onChangeSettings={onChangeSettings}
          onClearToken={onClearToken}
          onPublishToGitHub={onPublishToGitHub}
          onCopyUpdatedCode={onCopyUpdatedCode}
        />
      </motion.div>
    </div>
  );
}
