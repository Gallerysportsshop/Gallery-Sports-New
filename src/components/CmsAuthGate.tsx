import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, ShieldCheck } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCms } from '../context/CmsContext';
import { mergeAuthShowcaseConfig } from '../data/authShowcaseData';
import type { ManagerPermissionMap } from '../data/peopleRoleLogic';
import { useAdminPwa } from '../hooks/useAdminPwa';
import { useGoogleSignIn } from '../hooks/useGoogleSignIn';
import type { AuthMode, SessionRole } from '../server/cmsAuth';
import {
  ContinueWithGoogleButton,
  GooglePreviewAccountPicker,
  ShopifyAuthDivider,
  ShopifyPasswordInput,
} from './ShopifyAuthUI';
import { SplitAuthShowcase } from './SplitAuthShowcase';

export interface CmsAuthSession {
  token: string;
  email: string;
  expiresAt: number;
  role?: SessionRole;
  name?: string;
  mustChangePassword?: boolean;
  permissions?: ManagerPermissionMap;
}

interface ActionTokenInfo {
  type: 'invite' | 'reset';
  token: string;
  email: string;
  name: string;
  role: SessionRole;
  roleLabel: string;
  expiresAt: number;
}

interface CmsAuthGateProps {
  session: CmsAuthSession | null;
  onSessionChange: (session: CmsAuthSession | null) => void;
  onBackToSite: () => void;
  children: (session: CmsAuthSession) => React.ReactNode;
}

export function CmsAuthGate({
  session,
  onSessionChange,
  onBackToSite,
  children,
}: CmsAuthGateProps) {
  useAdminPwa();
  const { content } = useCms();
  const adminShowcase = mergeAuthShowcaseConfig(content.authShowcase).admin;
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [verifyingSession, setVerifyingSession] = useState<boolean>(Boolean(session));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState(0);

  const [actionTokenState, setActionTokenState] = useState<{
    loading: boolean;
    info: ActionTokenInfo | null;
    error: string | null;
    type: 'invite' | 'reset' | null;
  }>({ loading: false, info: null, error: null, type: null });

  const parseSessionPayload = useCallback(
    (payload: Record<string, unknown>): CmsAuthSession | null => {
      if (typeof payload.token !== 'string' || typeof payload.email !== 'string') {
        return null;
      }
      const role: SessionRole =
        payload.role === 'manager' || payload.role === 'viewer' || payload.role === 'owner'
          ? payload.role
          : 'owner';
      return {
        token: payload.token,
        email: payload.email,
        expiresAt:
          typeof payload.expiresAt === 'number'
            ? payload.expiresAt
            : Date.now() + 8 * 60 * 60 * 1000,
        role,
        name: typeof payload.name === 'string' ? payload.name : undefined,
        mustChangePassword: Boolean(payload.mustChangePassword),
        permissions:
          payload.permissions && typeof payload.permissions === 'object'
            ? (payload.permissions as ManagerPermissionMap)
            : undefined,
      };
    },
    []
  );

  const clearActionQueryParam = useCallback(() => {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('invite') || url.searchParams.has('reset')) {
        url.searchParams.delete('invite');
        url.searchParams.delete('reset');
        const nextSearch = url.searchParams.toString();
        window.history.replaceState(null, '', `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
      }
    } catch {
      // Ignore history API issues
    }
  }, []);

  const showError = useCallback((message: string) => {
    setFormError(message);
    setErrorKey((k) => k + 1);
  }, []);

  const handleGoogleSuccess = useCallback(
    (payload: Record<string, unknown>) => {
      const nextSession = parseSessionPayload(payload);
      if (!nextSession) {
        showError('Access denied: This Google account is not authorized for Gallery Sports® Studio.');
        return;
      }
      setFormError(null);
      setPassword('');
      onSessionChange(nextSession);
    },
    [onSessionChange, parseSessionPayload, showError]
  );

  const handleGoogleError = useCallback(
    (message: string) => {
      showError(message);
    },
    [showError]
  );

  const googleAuth = useGoogleSignIn({
    portal: 'admin',
    onSuccess: handleGoogleSuccess,
    onError: handleGoogleError,
  });

  const loadStatus = async () => {
    setStatusError(null);
    const maxAttempts = 2;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const res = await fetch('/api/cms-auth/status', {
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error(
            res.status === 404 || !contentType.includes('application/json')
              ? 'Studio authentication endpoint is not active on this host yet.'
              : 'Unable to verify Studio authentication status.'
          );
        }
        const data = (await res.json()) as { configured?: boolean; mode?: AuthMode };
        if (data.mode !== 'env' && data.mode !== 'claimed' && data.mode !== 'setup') {
          throw new Error('Unexpected response from authentication server.');
        }
        setAuthMode(data.mode);
        return;
      } catch (err) {
        if (attempt < maxAttempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
        setStatusError(
          err instanceof Error ? err.message : 'Unable to reach authentication server.'
        );
      }
    }
  };

  useEffect(() => {
    let active = true;

    const inspectUrlToken = async (): Promise<boolean> => {
      const params = new URLSearchParams(window.location.search);
      const inviteToken = params.get('invite')?.trim() || '';
      const resetToken = params.get('reset')?.trim() || '';
      const tokenType = inviteToken ? 'invite' : resetToken ? 'reset' : null;
      const rawToken = inviteToken || resetToken;
      if (!tokenType || !rawToken) return false;

      setActionTokenState({ loading: true, info: null, error: null, type: tokenType });
      setVerifyingSession(false);
      try {
        const res = await fetch(
          `/api/cms-auth/token-info?type=${encodeURIComponent(tokenType)}&token=${encodeURIComponent(rawToken)}`,
          { cache: 'no-store' }
        );
        const data = (await res.json().catch(() => ({}))) as Partial<ActionTokenInfo> & {
          error?: string;
        };
        if (!active) return true;
        if (!res.ok || !data.email || !data.role || !data.roleLabel) {
          setActionTokenState({
            loading: false,
            info: null,
            error:
              data.error ||
              (tokenType === 'invite'
                ? 'This invitation link is invalid, expired, or already used.'
                : 'This password reset link is invalid, expired, or already used.'),
            type: tokenType,
          });
          return true;
        }
        setEmail(data.email);
        setActionTokenState({
          loading: false,
          info: {
            type: tokenType,
            token: rawToken,
            email: data.email,
            name: typeof data.name === 'string' ? data.name : '',
            role: data.role,
            roleLabel: data.roleLabel,
            expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 3600000,
          },
          error: null,
          type: tokenType,
        });
      } catch {
        if (!active) return true;
        setActionTokenState({
          loading: false,
          info: null,
          error: 'Unable to validate this link right now. Please try again.',
          type: tokenType,
        });
      }
      return true;
    };

    const verifyExisting = async () => {
      const hasUrlToken = await inspectUrlToken();
      if (hasUrlToken) return;

      try {
        const res = await fetch('/api/cms-auth/session', {
          credentials: 'include',
          headers: session?.token
            ? {
                Authorization: `Bearer ${session.token}`,
              }
            : undefined,
          cache: 'no-store',
        });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
          const parsed = parseSessionPayload(data);
          if (parsed && data.authenticated === true) {
            if (
              !session ||
              session.token !== parsed.token ||
              session.role !== parsed.role ||
              session.mustChangePassword !== parsed.mustChangePassword ||
              session.email !== parsed.email
            ) {
              onSessionChange(parsed);
            }
            return;
          }
          if (!session) {
            await loadStatus();
          }
          return;
        }
        if (session) {
          onSessionChange(null);
        }
        await loadStatus();
      } catch {
        if (!active) return;
        await loadStatus();
      } finally {
        if (active) setVerifyingSession(false);
      }
    };

    void verifyExisting();
    return () => {
      active = false;
    };
  }, [session?.token]);

  const handleActionTokenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!actionTokenState.info) return;
    setFormError(null);

    if (password.length < 8) {
      showError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      showError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        actionTokenState.info.type === 'invite'
          ? '/api/cms-auth/accept-invite'
          : '/api/cms-auth/reset-password';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: actionTokenState.info.token,
          email: actionTokenState.info.email,
          password,
          confirmPassword,
          rememberMe,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const nextSession = parseSessionPayload(payload);
      if (!res.ok || !nextSession) {
        showError(
          typeof payload.error === 'string'
            ? payload.error
            : 'Unable to save your password. This link may have expired.'
        );
        return;
      }
      setPassword('');
      setConfirmPassword('');
      clearActionQueryParam();
      setActionTokenState({ loading: false, info: null, error: null, type: null });
      onSessionChange(nextSession);
    } catch {
      showError('Network error while saving your password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForcedPasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    if (!session) return;
    setFormError(null);
    if (password.length < 8) {
      showError('New password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      showError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/cms-auth/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          newPassword: password,
          confirmPassword,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const nextSession = parseSessionPayload(payload);
      if (!res.ok || !nextSession) {
        showError(
          typeof payload.error === 'string'
            ? payload.error
            : 'Unable to update your password. Please try again.'
        );
        return;
      }
      setPassword('');
      setConfirmPassword('');
      onSessionChange(nextSession);
    } catch {
      showError('Network error while updating password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (actionTokenState.type !== null && !session) {
    const isInvite = actionTokenState.type === 'invite';
    return (
      <SplitAuthShowcase
        portal="admin"
        onBackToWebsite={onBackToSite}
        testId="cms-action-token-gate"
      >
        <div className="mb-7">
          <h1 className="font-sans text-[28px] sm:text-[30px] font-bold tracking-[-0.03em] leading-[1.15] text-[#0A0A0A]">
            {isInvite ? 'Set your password' : 'Reset your password'}
          </h1>
          <p className="mt-2 text-[14px] leading-[1.45] text-[#6B7280]">
            {actionTokenState.info
              ? isInvite
                ? `Complete your ${actionTokenState.info.roleLabel} invitation for Gallery Sports® Studio.`
                : 'Choose a new password for your Gallery Sports® Studio account.'
              : 'Validating your secure single-use link.'}
          </p>
        </div>

        {actionTokenState.loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
            <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" />
            <p className="text-[13px]">Checking link validity...</p>
          </div>
        ) : actionTokenState.error || !actionTokenState.info ? (
          <div className="space-y-4">
            <div
              role="alert"
              data-testid="cms-token-error"
              className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-[13px] text-red-800 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{actionTokenState.error || 'This link is no longer valid.'}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearActionQueryParam();
                setActionTokenState({ loading: false, info: null, error: null, type: null });
                void loadStatus();
              }}
              className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[14px] font-medium transition-colors cursor-pointer"
            >
              Go to Login
            </button>
          </div>
        ) : (
          <form onSubmit={handleActionTokenSubmit} noValidate className="space-y-4">
            <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3 text-[12px] text-[#4B5563] leading-[1.45] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0A0A0A]" />
              <span>
                This single-use link is locked to{' '}
                <strong className="text-[#111111]">{actionTokenState.info.email}</strong> (
                {actionTokenState.info.roleLabel}).
              </span>
            </div>

            <div>
              <label
                htmlFor="cms-token-email"
                className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
              >
                Gmail address
              </label>
              <input
                id="cms-token-email"
                type="email"
                value={actionTokenState.info.email}
                readOnly
                className="w-full h-12 px-4 rounded-[10px] border border-[#E5E7EB] bg-[#F3F4F6] text-[14px] text-[#374151] cursor-not-allowed"
              />
            </div>

            <ShopifyPasswordInput
              id="cms-token-password"
              label={isInvite ? 'Create password' : 'New password'}
              value={password}
              onChange={setPassword}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
            />

            <ShopifyPasswordInput
              id="cms-token-confirm"
              label="Confirm password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              placeholder="Re-enter password"
              autoComplete="new-password"
            />

            <AnimatePresence mode="wait">
              {formError && (
                <motion.div
                  key={`token-err-${errorKey}`}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.32 }}
                  role="alert"
                  data-testid="cms-auth-error"
                  className="rounded-xl bg-red-50 border border-red-200 p-3 text-[12.5px] text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{formError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              type="submit"
              disabled={submitting}
              data-testid="cms-token-submit"
              whileHover={submitting ? undefined : { scale: 1.01 }}
              whileTap={submitting ? undefined : { scale: 0.985 }}
              className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[14.5px] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{isInvite ? 'Set Password & Sign In' : 'Update Password & Sign In'}</span>
              )}
            </motion.button>
          </form>
        )}
      </SplitAuthShowcase>
    );
  }

  if (session && !verifyingSession && session.mustChangePassword) {
    return (
      <SplitAuthShowcase
        portal="admin"
        onBackToWebsite={onBackToSite}
        testId="cms-force-password-change"
      >
        <div className="mb-7">
          <h1 className="font-sans text-[28px] sm:text-[30px] font-bold tracking-[-0.03em] leading-[1.15] text-[#0A0A0A]">
            Change temporary password
          </h1>
          <p className="mt-2 text-[14px] leading-[1.45] text-[#6B7280]">
            Choose a new personal password for <strong className="text-[#111111]">{session.email}</strong> before entering the admin portal.
          </p>
        </div>
        <form onSubmit={handleForcedPasswordChange} noValidate className="space-y-4">
          <ShopifyPasswordInput
            id="cms-force-new-password"
            label="New password"
            value={password}
            onChange={setPassword}
            placeholder="Minimum 8 characters"
            autoComplete="new-password"
          />
          <ShopifyPasswordInput
            id="cms-force-confirm-password"
            label="Confirm new password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Re-enter new password"
            autoComplete="new-password"
          />
          <AnimatePresence mode="wait">
            {formError && (
              <motion.div
                key={`force-err-${errorKey}`}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.32 }}
                role="alert"
                data-testid="cms-auth-error"
                className="rounded-xl bg-red-50 border border-red-200 p-3 text-[12.5px] text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{formError}</span>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.button
            type="submit"
            disabled={submitting}
            data-testid="cms-force-password-submit"
            className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[14.5px] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <span>Save New Password &amp; Continue</span>
            )}
          </motion.button>
        </form>
      </SplitAuthShowcase>
    );
  }

  if (session && !verifyingSession) {
    return <>{children(session)}</>;
  }

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setShowForgotHint(false);

    if (!email.trim() || !password) {
      showError('Please enter your authorized email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cms-auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, rememberMe }),
      });

      const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const nextSession = parseSessionPayload(payload);

      if (!res.ok || !nextSession) {
        if (res.status === 409) {
          await loadStatus();
        }
        showError(
          typeof payload.error === 'string'
            ? payload.error
            : 'Access denied. Invalid email or password.'
        );
        return;
      }

      setPassword('');
      onSessionChange(nextSession);
    } catch {
      showError('Network error while signing in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim() || !password || !confirmPassword) {
      showError('Please fill in your email and password fields.');
      return;
    }

    if (password.length < 8) {
      showError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      showError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cms-auth/claim', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          confirmPassword,
          rememberMe,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      const nextSession = parseSessionPayload(payload);

      if (!res.ok || !nextSession) {
        if (res.status === 409) {
          await loadStatus();
        }
        showError(
          typeof payload.error === 'string'
            ? payload.error
            : 'Unable to lock Studio portal. Check your email.'
        );
        return;
      }

      setPassword('');
      setConfirmPassword('');
      onSessionChange(nextSession);
    } catch {
      showError('Network error while setting up Studio access. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const isSetupMode = authMode === 'setup';

  return (
    <SplitAuthShowcase
      portal="admin"
      onBackToWebsite={onBackToSite}
      testId="cms-auth-gate"
    >
      <div className="mb-7">
        <h1 className="font-sans text-[30px] sm:text-[32px] font-bold tracking-[-0.03em] leading-[1.15] text-[#0A0A0A]">
          {isSetupMode ? 'Setup Studio' : adminShowcase.cardTitle}
        </h1>
        <p className="mt-2 text-[14px] leading-[1.45] text-[#6B7280]">
          {isSetupMode
            ? 'First-run owner password setup for Gallery Sports® Studio.'
            : adminShowcase.cardSubtitle}
        </p>
      </div>

      {verifyingSession || (authMode === null && !statusError) ? (
        <div className="py-12 flex flex-col items-center justify-center gap-3 text-[#6B7280]">
          <Loader2 className="w-5 h-5 animate-spin text-[#0A0A0A]" />
          <p className="text-[13px]">Checking portal security status...</p>
        </div>
      ) : statusError ? (
        <div className="space-y-4">
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-[13px] text-red-800 flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
            <span>{statusError}</span>
          </div>
          <button
            type="button"
            onClick={loadStatus}
            className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] text-white text-[14px] font-medium transition-colors cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      ) : (
        <>
          {isSetupMode ? (
            <form onSubmit={handleClaimSubmit} noValidate className="space-y-4">
              <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-3 text-[12px] text-[#4B5563] leading-[1.45] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0A0A0A]" />
                <span>
                  Set your admin password once to lock Studio. Only allowlisted owner emails can claim access.
                </span>
              </div>

              <div>
                <label
                  htmlFor="cms-claim-email"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="cms-claim-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Input your authorized email"
                  autoComplete="username"
                  required
                  className="w-full h-12 px-4 rounded-[10px] border border-[#E5E7EB] bg-white text-[14px] text-[#111111] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8 transition-all"
                />
              </div>

              <ShopifyPasswordInput
                id="cms-claim-password"
                label="Create Password"
                value={password}
                onChange={setPassword}
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
              />

              <ShopifyPasswordInput
                id="cms-claim-confirm-password"
                label="Confirm Password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                placeholder="Re-enter password"
                autoComplete="new-password"
              />

              <AnimatePresence mode="wait">
                {formError && (
                  <motion.div
                    key={`claim-err-${errorKey}`}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.32 }}
                    role="alert"
                    data-testid="cms-auth-error"
                    className="rounded-xl bg-red-50 border border-red-200 p-3 text-[12.5px] text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{formError}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={submitting || googleAuth.connecting}
                data-testid="cms-claim-submit"
                whileHover={submitting || googleAuth.connecting ? undefined : { scale: 1.01 }}
                whileTap={submitting || googleAuth.connecting ? undefined : { scale: 0.985 }}
                className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[14.5px] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Setting up...</span>
                  </>
                ) : (
                  <span>Set Password &amp; Login</span>
                )}
              </motion.button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="cms-login-email"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Email
                </label>
                <input
                  id="cms-login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Input your email"
                  autoComplete="username"
                  required
                  className="w-full h-12 px-4 rounded-[10px] border border-[#E5E7EB] bg-white text-[14px] text-[#111111] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#111111] focus:ring-2 focus:ring-[#111111]/8 transition-all"
                />
              </div>

              <ShopifyPasswordInput
                id="cms-login-password"
                label="Password"
                value={password}
                onChange={setPassword}
                placeholder="Input your password"
                autoComplete="current-password"
              />

              <div className="flex items-center justify-between gap-2 pt-0.5 text-[12.5px]">
                <label className="inline-flex items-center gap-2 text-[#6B7280] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#D1D5DB] text-[#0A0A0A] accent-[#0A0A0A] cursor-pointer"
                  />
                  <span>Remember Me</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowForgotHint((v) => !v)}
                  className="text-[#6B7280] hover:text-[#111111] transition-colors cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              <AnimatePresence>
                {showForgotHint && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="text-[12px] text-[#4B5563] bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3 py-2 leading-[1.45] overflow-hidden"
                  >
                    Team members: ask the Store Owner to send a password reset link from <span className="font-medium text-[#111111]">Team &amp; Roles</span>. Store Owner: update <span className="font-medium text-[#111111]">CMS_ADMIN_PASSWORD</span> in Settings → Secrets or sign in with an allowlisted Google account.
                  </motion.p>
                )}
              </AnimatePresence>

              <AnimatePresence mode="wait">
                {formError && (
                  <motion.div
                    key={`login-err-${errorKey}`}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.32 }}
                    role="alert"
                    data-testid="cms-auth-error"
                    className="rounded-xl bg-red-50 border border-red-200 p-3 text-[12.5px] text-red-800 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{formError}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.button
                type="submit"
                disabled={submitting || googleAuth.connecting}
                data-testid="cms-login-submit"
                whileHover={submitting || googleAuth.connecting ? undefined : { scale: 1.01 }}
                whileTap={submitting || googleAuth.connecting ? undefined : { scale: 0.985 }}
                className="w-full h-12 rounded-full bg-[#0A0A0A] hover:bg-[#01233E] disabled:opacity-60 text-white text-[14.5px] font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </motion.button>
            </form>
          )}

          <ShopifyAuthDivider label="Or continue with:" />

          <ContinueWithGoogleButton
            loading={googleAuth.connecting}
            disabled={submitting}
            testId="cms-google-signin-btn"
            onClick={() => {
              setFormError(null);
              void googleAuth.startGoogleSignIn();
            }}
          />

          <AnimatePresence>
            {googleAuth.showPreviewPicker && (
              <GooglePreviewAccountPicker
                portal="admin"
                loading={googleAuth.connecting}
                onCancel={() => googleAuth.setShowPreviewPicker(false)}
                onSelectAccount={(selectedEmail) => {
                  setFormError(null);
                  void googleAuth.submitPreviewGoogleAccount(selectedEmail);
                }}
              />
            )}
          </AnimatePresence>

          <p className="mt-6 text-[12px] text-[#6B7280] text-center">
            Invite-only access · Authorized allowlist emails only
          </p>
        </>
      )}
    </SplitAuthShowcase>
  );
}
