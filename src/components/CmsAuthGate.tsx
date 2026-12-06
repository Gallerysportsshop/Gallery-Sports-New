import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import type { AuthMode } from '../server/cmsAuth';

export interface CmsAuthSession {
  token: string;
  email: string;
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
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [verifyingSession, setVerifyingSession] = useState<boolean>(Boolean(session));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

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
              ? 'CMS authentication endpoint is not active on this host yet. Redeploy with /api routes or start the Node server.'
              : 'Unable to verify CMS lock status.'
          );
        }
        const data = (await res.json()) as { configured?: boolean; mode?: AuthMode };
        if (data.mode !== 'env' && data.mode !== 'claimed' && data.mode !== 'setup') {
          throw new Error('Unexpected response from CMS authentication server.');
        }
        setAuthMode(data.mode);
        return;
      } catch (err) {
        if (attempt < maxAttempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
        setStatusError(
          err instanceof Error ? err.message : 'Unable to reach CMS authentication server.'
        );
      }
    }
  };

  useEffect(() => {
    let active = true;

    const verifyExisting = async () => {
      if (!session) {
        setVerifyingSession(false);
        await loadStatus();
        return;
      }

      try {
        const res = await fetch('/api/cms-auth/session', {
          headers: {
            Authorization: `Bearer ${session.token}`,
          },
          cache: 'no-store',
        });
        if (!active) return;
        if (!res.ok) {
          onSessionChange(null);
          await loadStatus();
        }
      } catch {
        if (!active) return;
        await loadStatus();
      } finally {
        if (active) setVerifyingSession(false);
      }
    };

    verifyExisting();
    return () => {
      active = false;
    };
  }, [session?.token]);

  if (session && !verifyingSession) {
    return <>{children(session)}</>;
  }

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim() || !password) {
      setFormError('Please enter your authorized email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cms-auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        token?: string;
        email?: string;
        expiresAt?: number;
        error?: string;
      };

      if (!res.ok || !payload.token || !payload.email) {
        if (res.status === 409) {
          await loadStatus();
        }
        setFormError(payload.error || 'Access denied. Invalid email or password.');
        return;
      }

      setPassword('');
      onSessionChange({
        token: payload.token,
        email: payload.email,
        expiresAt: payload.expiresAt ?? Date.now() + 8 * 60 * 60 * 1000,
      });
    } catch {
      setFormError('Network error while signing in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim() || !password || !confirmPassword) {
      setFormError('Please fill in your email and password fields.');
      return;
    }

    if (password.length < 8) {
      setFormError('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cms-auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          password,
          confirmPassword,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        token?: string;
        email?: string;
        expiresAt?: number;
        error?: string;
      };

      if (!res.ok || !payload.token || !payload.email) {
        if (res.status === 409) {
          await loadStatus();
        }
        setFormError(payload.error || 'Unable to lock CMS portal. Check your email.');
        return;
      }

      setPassword('');
      setConfirmPassword('');
      onSessionChange({
        token: payload.token,
        email: payload.email,
        expiresAt: payload.expiresAt ?? Date.now() + 8 * 60 * 60 * 1000,
      });
    } catch {
      setFormError('Network error while setting up CMS lock. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const isSetupMode = authMode === 'setup';

  return (
    <div
      data-testid="cms-auth-gate"
      className="min-h-screen bg-[#F7F7F8] text-[#111111] flex flex-col justify-center items-center px-4 py-10"
    >
      <div className="w-full max-w-[440px]">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#4B5563] hover:text-[#111111] mb-5 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Website</span>
        </button>

        <div className="rounded-2xl bg-white border border-black/[0.08] shadow-[0_16px_48px_-16px_rgba(10,10,10,0.1)] p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-11 h-11 rounded-xl bg-[#0A0A0A] text-[#FFFE54] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-medium tracking-[-0.02em] text-[#111111]">
                {isSetupMode ? 'Lock CMS Portal' : 'CMS Portal Locked'}
              </h1>
              <p className="text-[12.5px] text-[#6B7280]">
                {isSetupMode
                  ? 'First-run admin password setup'
                  : 'Authorized administrator access only'}
              </p>
            </div>
          </div>

          {verifyingSession || (authMode === null && !statusError) ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-[#4B5563]">
              <Loader2 className="w-6 h-6 animate-spin text-[#111111]" />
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
                className="w-full h-10 rounded-xl bg-[#111111] text-white text-[13.5px] font-medium hover:bg-[#01233E] transition-colors cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : isSetupMode ? (
            <form onSubmit={handleClaimSubmit} noValidate className="space-y-4">
              <div className="rounded-xl bg-[#FFFEE8] border border-[#FFFE54] p-3.5 text-[12.5px] text-[#0A0A0A]/85 leading-[1.45] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0A0A0A]" />
                <span>
                  Set your admin password once to lock the CMS portal. Only the authorized owner email can claim access.
                </span>
              </div>

              <div>
                <label
                  htmlFor="cms-claim-email"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Authorized Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cms-claim-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter authorized email"
                    autoComplete="username"
                    required
                    className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-black/[0.12] bg-white text-[13.5px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-claim-password"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Create Admin Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cms-claim-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    required
                    className="w-full h-10 pl-9 pr-10 rounded-xl border border-black/[0.12] bg-white text-[13.5px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md hover:bg-black/5 flex items-center justify-center text-[#6B7280] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-claim-confirm-password"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="cms-claim-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  required
                  className="w-full h-10 px-3.5 rounded-xl border border-black/[0.12] bg-white text-[13.5px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  data-testid="cms-auth-error"
                  className="rounded-xl bg-red-50 border border-red-200 p-3 text-[12.5px] text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="cms-claim-submit"
                className="w-full h-11 rounded-xl bg-[#FFFE54] hover:bg-[#FFFF7A] disabled:opacity-60 text-[#0A0A0A] text-[14px] font-semibold border border-black/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Locking Portal...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Set Password &amp; Unlock CMS</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="cms-login-email"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cms-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter authorized email"
                    autoComplete="username"
                    required
                    className="w-full h-10 pl-9 pr-3.5 rounded-xl border border-black/[0.12] bg-white text-[13.5px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cms-login-password"
                  className="block text-[12.5px] font-medium text-[#111111] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cms-login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    autoComplete="current-password"
                    required
                    className="w-full h-10 pl-9 pr-10 rounded-xl border border-black/[0.12] bg-white text-[13.5px] text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md hover:bg-black/5 flex items-center justify-center text-[#6B7280] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  data-testid="cms-auth-error"
                  className="rounded-xl bg-red-50 border border-red-200 p-3 text-[12.5px] text-red-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="cms-login-submit"
                className="w-full h-11 rounded-xl bg-[#FFFE54] hover:bg-[#FFFF7A] disabled:opacity-60 text-[#0A0A0A] text-[14px] font-semibold border border-black/10 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Unlock CMS Portal</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
