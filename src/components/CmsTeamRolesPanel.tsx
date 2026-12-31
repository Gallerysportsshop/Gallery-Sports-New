import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  type AdminRoleType,
  type CoOwnerProfile,
  LOCKED_OWNER_ONLY_AREAS,
  type ManagerPermissionMap,
  PERMISSION_AREA_ROWS,
  type PermissionAreaId,
  type PermissionLevel,
  resolveVisibleManagerPreviewItems,
} from '../data/peopleRoleLogic';
import type {
  PrimaryOwnerSummary,
  PublicTeamMember,
  TeamMemberRole,
} from '../server/teamStore';

const FALLBACK_PRIMARY_OWNERS: readonly PrimaryOwnerSummary[] = [
  {
    id: 'owner_shoikotzaman_gmail_com',
    name: 'Whaheduzzaman Shoikot',
    email: 'shoikotzaman@gmail.com',
    role: 'owner',
    roleLabel: 'Admin',
    ownerLabel: 'Primary owner',
    accessLabel: 'Full access',
    status: 'active',
    statusLabel: 'Active',
    lastActiveLabel: 'Owner account',
    passwordSet: true,
    canSendInvite: false,
  },
  {
    id: 'owner_iftekharalamifti2213_gmail_com',
    name: 'Md. Iftekhar Alam',
    email: 'iftekharalamifti2213@gmail.com',
    role: 'owner',
    roleLabel: 'Admin',
    ownerLabel: 'Primary owner',
    accessLabel: 'Full access',
    status: 'password_not_set',
    statusLabel: 'Invitation pending · Password not set',
    lastActiveLabel: 'Not signed in',
    passwordSet: false,
    canSendInvite: true,
  },
];

function getOwnerStatusBadgeClasses(status: PrimaryOwnerSummary['status']): {
  bg: string;
  text: string;
  dot: string;
} {
  if (status === 'active') {
    return {
      bg: 'bg-[#D9FBE8]',
      text: 'text-[#0E6245]',
      dot: 'bg-[#0E6245]',
    };
  }
  if (status === 'invited') {
    return {
      bg: 'bg-[#E8F2FF]',
      text: 'text-[#005BD3]',
      dot: 'bg-[#005BD3]',
    };
  }
  return {
    bg: 'bg-[#FFF3CD]',
    text: 'text-[#8A5300]',
    dot: 'bg-[#B7791F]',
  };
}

function formatInviteSentTime(iso?: string): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface CmsTeamRolesPanelProps {
  coOwner?: CoOwnerProfile;
  savedPermissions: ManagerPermissionMap;
  activeRole: AdminRoleType;
  adminToken?: string;
  onSaveCoOwner?: (next: CoOwnerProfile) => void;
  onSavePermissions: (next: ManagerPermissionMap) => void;
  onSwitchRole: (role: AdminRoleType) => void;
}

interface ActionBanner {
  kind: 'success' | 'warning' | 'error';
  message: string;
  actionUrl?: string;
  tempPasswordOnce?: string;
  targetEmail?: string;
}

function formatLastActive(iso?: string): string {
  if (!iso) return 'Never';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function generateStrongTempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const bytes = new Uint8Array(14);
  window.crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

function getStatusBadgeMeta(status: PublicTeamMember['displayStatus']): {
  label: string;
  bg: string;
  text: string;
  dot: string;
} {
  switch (status) {
    case 'active':
      return {
        label: 'Active',
        bg: 'bg-[#D9FBE8]',
        text: 'text-[#0E6245]',
        dot: 'bg-[#0E6245]',
      };
    case 'invited':
      return {
        label: 'Invited',
        bg: 'bg-[#E8F2FF]',
        text: 'text-[#005BD3]',
        dot: 'bg-[#005BD3]',
      };
    case 'expired':
      return {
        label: 'Invite expired',
        bg: 'bg-[#FFF3CD]',
        text: 'text-[#8A5300]',
        dot: 'bg-[#B7791F]',
      };
    case 'password_reset_required':
      return {
        label: 'Password change due',
        bg: 'bg-[#FFF3CD]',
        text: 'text-[#8A5300]',
        dot: 'bg-[#B7791F]',
      };
    case 'disabled':
    default:
      return {
        label: 'Disabled',
        bg: 'bg-[#FEE2E2]',
        text: 'text-[#991B1B]',
        dot: 'bg-[#DC2626]',
      };
  }
}

export function CmsTeamRolesPanel({
  savedPermissions,
  activeRole,
  adminToken,
  onSavePermissions,
  onSwitchRole,
}: CmsTeamRolesPanelProps) {
  const [draftPermissions, setDraftPermissions] = useState<ManagerPermissionMap>(
    savedPermissions
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [savingPermissions, setSavingPermissions] = useState(false);

  // Real server-backed team member state
  const [primaryOwners, setPrimaryOwners] = useState<PrimaryOwnerSummary[]>([
    ...FALLBACK_PRIMARY_OWNERS,
  ]);
  const [teamMembers, setTeamMembers] = useState<PublicTeamMember[]>([]);
  const [mailConfigured, setMailConfigured] = useState<boolean | null>(null);
  const [durableAuthConfigured, setDurableAuthConfigured] = useState<boolean | null>(null);
  const [authStorageLocation, setAuthStorageLocation] = useState<string | null>(null);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);

  // Invite form state
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMemberRole>('manager');
  const [inviting, setInviting] = useState(false);

  // Row actions state
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [busyOwnerEmail, setBusyOwnerEmail] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [banner, setBanner] = useState<ActionBanner | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Password reset modal state
  const [resetTarget, setResetTarget] = useState<PublicTeamMember | null>(null);
  const [resetMode, setResetMode] = useState<'link' | 'temp'>('link');
  const [tempPassword, setTempPassword] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const authHeaders = useMemo<Record<string, string>>(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (adminToken) {
      headers.Authorization = `Bearer ${adminToken}`;
    }
    return headers;
  }, [adminToken]);

  const loadTeam = useCallback(async () => {
    setLoadingTeam(true);
    setTeamError(null);
    try {
      const res = await fetch('/api/admin/team', {
        credentials: 'include',
        headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        primaryOwners?: PrimaryOwnerSummary[];
        members?: PublicTeamMember[];
        mailConfigured?: boolean;
        durableAuthConfigured?: boolean;
        authStorageLocation?: string;
        permissions?: ManagerPermissionMap;
        error?: string;
      };
      if (!res.ok) {
        setTeamError(data.error || 'Unable to load team members.');
        return;
      }
      if (Array.isArray(data.primaryOwners) && data.primaryOwners.length > 0) {
        setPrimaryOwners(data.primaryOwners);
      }
      setTeamMembers(Array.isArray(data.members) ? data.members : []);
      setMailConfigured(typeof data.mailConfigured === 'boolean' ? data.mailConfigured : null);
      setDurableAuthConfigured(
        typeof data.durableAuthConfigured === 'boolean' ? data.durableAuthConfigured : null
      );
      setAuthStorageLocation(
        typeof data.authStorageLocation === 'string' ? data.authStorageLocation : null
      );
      if (data.permissions && typeof data.permissions === 'object') {
        setDraftPermissions(data.permissions);
      }
    } catch {
      setTeamError('Network error while loading team members.');
    } finally {
      setLoadingTeam(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  useEffect(() => {
    setDraftPermissions(savedPermissions);
  }, [savedPermissions]);

  const hasUnsavedPermissionChanges = useMemo(() => {
    return PERMISSION_AREA_ROWS.some(
      (row) => draftPermissions[row.id] !== savedPermissions[row.id]
    );
  }, [draftPermissions, savedPermissions]);

  const previewItems = useMemo(
    () => resolveVisibleManagerPreviewItems(draftPermissions),
    [draftPermissions]
  );

  const visibleInvitedMembers = useMemo(() => {
    const ownerEmailSet = new Set(primaryOwners.map((owner) => owner.email.toLowerCase()));
    return teamMembers.filter((member) => !ownerEmailSet.has(member.email.toLowerCase()));
  }, [primaryOwners, teamMembers]);

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handlePermissionChange = (areaId: PermissionAreaId, level: PermissionLevel) => {
    setSavedNotice(false);
    setDraftPermissions((prev) => ({
      ...prev,
      [areaId]: level,
    }));
  };

  const handleSavePermissions = async () => {
    setSavingPermissions(true);
    setTeamError(null);
    try {
      const res = await fetch('/api/admin/team/permissions', {
        method: 'PUT',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({ permissions: draftPermissions }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        permissions?: ManagerPermissionMap;
        error?: string;
      };
      if (!res.ok) {
        setTeamError(data.error || 'Could not save permissions on server.');
        return;
      }
      const next = data.permissions ?? draftPermissions;
      onSavePermissions(next);
      setDraftPermissions(next);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch {
      setTeamError('Network error while saving permissions.');
    } finally {
      setSavingPermissions(false);
    }
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setTeamError(null);
    if (!inviteEmail.trim()) {
      setTeamError('Enter the team member Gmail address.');
      return;
    }
    setInviting(true);
    try {
      const res = await fetch('/api/admin/team/invite', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({
          email: inviteEmail.trim(),
          name: inviteName.trim(),
          role: inviteRole,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        member?: PublicTeamMember;
        emailSent?: boolean;
        mailConfigured?: boolean;
        actionUrl?: string;
        mailError?: string;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setBanner({
          kind: 'error',
          message: data.error || 'Could not create invitation.',
        });
        return;
      }
      setTeamMembers((prev) => [data.member!, ...prev.filter((m) => m.id !== data.member!.id)]);
      if (typeof data.mailConfigured === 'boolean') {
        setMailConfigured(data.mailConfigured);
      }
      setInviteEmail('');
      setInviteName('');
      setShowInviteForm(false);
      if (data.emailSent) {
        setBanner({
          kind: 'success',
          message: `Invitation email sent to ${data.member.email}. They can click the link to set their own password.`,
          targetEmail: data.member.email,
        });
      } else {
        setBanner({
          kind: 'warning',
          message: data.mailConfigured
            ? `Invite created for ${data.member.email}, but email failed (${data.mailError || 'check SMTP/Resend'}). Share this single-use link privately:`
            : `Invite created for ${data.member.email}. Email delivery is not configured yet (set GMAIL_APP_PASSWORD or RESEND_API_KEY in Secrets). Share this single-use link privately:`,
          actionUrl: data.actionUrl,
          targetEmail: data.member.email,
        });
      }
    } catch {
      setBanner({
        kind: 'error',
        message: 'Network error while sending invitation.',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleResendInvite = async (member: PublicTeamMember) => {
    setBusyMemberId(member.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/team/${encodeURIComponent(member.id)}/resend-invite`, {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
      });
      const data = (await res.json().catch(() => ({}))) as {
        member?: PublicTeamMember;
        emailSent?: boolean;
        mailConfigured?: boolean;
        actionUrl?: string;
        mailError?: string;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setBanner({ kind: 'error', message: data.error || 'Could not resend invitation.' });
        return;
      }
      setTeamMembers((prev) => prev.map((m) => (m.id === data.member!.id ? data.member! : m)));
      if (data.emailSent) {
        setBanner({
          kind: 'success',
          message: `Fresh invitation link sent to ${data.member.email}. Previous link is now invalid.`,
          targetEmail: data.member.email,
        });
      } else {
        setBanner({
          kind: 'warning',
          message: `Fresh invitation link created for ${data.member.email} (previous link invalidated). ${
            data.mailConfigured ? data.mailError || 'Email failed.' : 'Email is not configured yet.'
          } Copy this single-use link once:`,
          actionUrl: data.actionUrl,
          targetEmail: data.member.email,
        });
      }
    } catch {
      setBanner({ kind: 'error', message: 'Network error while resending invitation.' });
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleSendPrimaryOwnerInvite = async (
    owner: PrimaryOwnerSummary,
    allowReset = false
  ) => {
    setBusyOwnerEmail(owner.email);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/team/primary-owner/invite', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({ email: owner.email, allowReset }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        owner?: PrimaryOwnerSummary;
        primaryOwners?: PrimaryOwnerSummary[];
        isResend?: boolean;
        isReset?: boolean;
        emailSent?: boolean;
        mailConfigured?: boolean;
        actionUrl?: string;
        mailError?: string;
        error?: string;
      };
      if (!res.ok) {
        setBanner({
          kind: 'error',
          message: data.error || 'Could not send primary owner invitation.',
        });
        return;
      }
      if (Array.isArray(data.primaryOwners) && data.primaryOwners.length > 0) {
        setPrimaryOwners(data.primaryOwners);
      } else if (data.owner) {
        setPrimaryOwners((prev) =>
          prev.map((entry) => (entry.email === data.owner!.email ? data.owner! : entry))
        );
      }
      if (typeof data.mailConfigured === 'boolean') {
        setMailConfigured(data.mailConfigured);
      }
      if (data.emailSent) {
        setBanner({
          kind: 'success',
          message: data.isReset
            ? `Password reset link sent to ${owner.email} (expires in 48h, single-use). Their current password stays active until they set a new one.`
            : data.isResend
            ? `Fresh Admin invitation email sent to ${owner.email} (previous link invalidated). They can set their own password with full access.`
            : `Admin invitation email sent to ${owner.email}. They can set their own password with full access.`,
          targetEmail: owner.email,
        });
      } else {
        setBanner({
          kind: 'warning',
          message: `${
            data.isReset
              ? 'Password reset link created'
              : data.isResend
              ? 'Fresh Admin invite link created'
              : 'Admin invite link created'
          } for ${owner.email} (Primary owner · full access). ${
            data.mailConfigured
              ? data.mailError || 'Email failed.'
              : 'Email delivery is not configured yet (set GMAIL_APP_PASSWORD or RESEND_API_KEY in Secrets).'
          } Share this single-use link privately:`,
          actionUrl: data.actionUrl,
          targetEmail: owner.email,
        });
      }
    } catch {
      setBanner({
        kind: 'error',
        message: 'Network error while sending primary owner invitation.',
      });
    } finally {
      setBusyOwnerEmail(null);
    }
  };

  const handleRoleChange = async (member: PublicTeamMember, nextRole: TeamMemberRole) => {
    setBusyMemberId(member.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/team/${encodeURIComponent(member.id)}/role`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        member?: PublicTeamMember;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setBanner({ kind: 'error', message: data.error || 'Failed to update role.' });
        return;
      }
      setTeamMembers((prev) => prev.map((m) => (m.id === data.member!.id ? data.member! : m)));
      setBanner({
        kind: 'success',
        message: `${data.member.email} updated to ${data.member.roleLabel}.`,
      });
    } catch {
      setBanner({ kind: 'error', message: 'Network error while updating role.' });
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleToggleDisabled = async (member: PublicTeamMember) => {
    const nextDisabled = member.status !== 'disabled';
    setBusyMemberId(member.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/team/${encodeURIComponent(member.id)}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: authHeaders,
        body: JSON.stringify({ disabled: nextDisabled }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        member?: PublicTeamMember;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setBanner({ kind: 'error', message: data.error || 'Failed to update member status.' });
        return;
      }
      setTeamMembers((prev) => prev.map((m) => (m.id === data.member!.id ? data.member! : m)));
      setBanner({
        kind: 'success',
        message: nextDisabled
          ? `Access disabled for ${data.member.email}. Active sessions were revoked immediately.`
          : `Access re-enabled for ${data.member.email}.`,
      });
    } catch {
      setBanner({ kind: 'error', message: 'Network error while updating access status.' });
    } finally {
      setBusyMemberId(null);
    }
  };

  const handleRemoveMember = async (member: PublicTeamMember) => {
    setBusyMemberId(member.id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/team/${encodeURIComponent(member.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders,
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setBanner({ kind: 'error', message: data.error || 'Failed to remove team member.' });
        return;
      }
      setTeamMembers((prev) => prev.filter((m) => m.id !== member.id));
      setConfirmRemoveId(null);
      setBanner({
        kind: 'success',
        message: `${member.email} has been removed and can no longer sign in.`,
      });
    } catch {
      setBanner({ kind: 'error', message: 'Network error while removing member.' });
    } finally {
      setBusyMemberId(null);
    }
  };

  const handlePasswordResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (resetMode === 'temp' && tempPassword.length < 8) {
      setBanner({ kind: 'error', message: 'Temporary password must be at least 8 characters.' });
      return;
    }
    setResetSubmitting(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/admin/team/${encodeURIComponent(resetTarget.id)}/reset-password`,
        {
          method: 'POST',
          credentials: 'include',
          headers: authHeaders,
          body: JSON.stringify(
            resetMode === 'temp' ? { mode: 'temp', tempPassword } : { mode: 'link' }
          ),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        member?: PublicTeamMember;
        emailSent?: boolean;
        mailConfigured?: boolean;
        actionUrl?: string;
        mailError?: string;
        error?: string;
      };
      if (!res.ok || !data.member) {
        setBanner({ kind: 'error', message: data.error || 'Failed to reset password.' });
        return;
      }
      setTeamMembers((prev) => prev.map((m) => (m.id === data.member!.id ? data.member! : m)));
      const savedTemp = resetMode === 'temp' ? tempPassword : undefined;
      const targetEmail = data.member.email;
      setResetTarget(null);
      setTempPassword('');

      if (resetMode === 'temp') {
        setBanner({
          kind: 'warning',
          message: `Temporary password set for ${targetEmail}. Their previous sessions were signed out, and they must choose a new password on next login. Shown once below — it is never saved or emailed in plain text:`,
          tempPasswordOnce: savedTemp,
          targetEmail,
        });
      } else if (data.emailSent) {
        setBanner({
          kind: 'success',
          message: `Secure password reset link sent to ${targetEmail} (expires in 1 hour, single-use).`,
          targetEmail,
        });
      } else {
        setBanner({
          kind: 'warning',
          message: `Single-use password reset link created for ${targetEmail} (expires in 1 hour). ${
            data.mailConfigured ? data.mailError || 'Email delivery failed.' : 'Email is not configured yet.'
          } Copy it once below:`,
          actionUrl: data.actionUrl,
          targetEmail,
        });
      }
    } catch {
      setBanner({ kind: 'error', message: 'Network error while resetting password.' });
    } finally {
      setResetSubmitting(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="cms-team-roles-panel">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#1A1A1A]">
            Team &amp; Roles
          </h1>
          <p className="mt-0.5 text-[12.5px] text-[#616161]">
            Manage the store team, send email invitations, and choose what each role can see or edit.
          </p>
        </div>

        <button
          type="button"
          data-testid="team-preview-as-manager-btn"
          onClick={() =>
            onSwitchRole(activeRole === 'manager' ? 'owner' : 'manager')
          }
          className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[12.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <UserCheck className="w-3.5 h-3.5 text-[#008060]" />
          <span>
            {activeRole === 'manager' ? 'Switch back to Admin' : 'Preview as Manager'}
          </span>
        </button>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role={banner.kind === 'error' ? 'alert' : 'status'}
          data-testid="team-action-banner"
          className={`rounded-[12px] border px-4 py-3 text-[12.5px] flex items-start justify-between gap-3 ${
            banner.kind === 'success'
              ? 'border-[#B7E1D2] bg-[#F2FBF7] text-[#0E6245]'
              : banner.kind === 'warning'
              ? 'border-[#F3D79A] bg-[#FFFBEB] text-[#7A4B00]'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex items-start gap-2">
              {banner.kind === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-snug">{banner.message}</span>
            </div>

            {banner.actionUrl && (
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <code className="px-2.5 py-1 rounded-[6px] bg-white border border-black/10 text-[11.5px] text-[#1A1A1A] break-all max-w-full">
                  {banner.actionUrl}
                </code>
                <button
                  type="button"
                  data-testid="copy-action-url-btn"
                  onClick={() => void copyText(banner.actionUrl!, 'url')}
                  className="h-7 px-2.5 rounded-[6px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === 'url' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'url' ? 'Copied' : 'Copy link'}</span>
                </button>
              </div>
            )}

            {banner.tempPasswordOnce && (
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <code className="px-2.5 py-1 rounded-[6px] bg-white border border-black/10 text-[12px] font-semibold text-[#1A1A1A] select-all">
                  {banner.tempPasswordOnce}
                </code>
                <button
                  type="button"
                  data-testid="copy-temp-password-btn"
                  onClick={() => void copyText(banner.tempPasswordOnce!, 'temp')}
                  className="h-7 px-2.5 rounded-[6px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedKey === 'temp' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'temp' ? 'Copied' : 'Copy password'}</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            aria-label="Dismiss notice"
            onClick={() => setBanner(null)}
            className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Durable storage warning when serverless /tmp is disabled and no shared DB env is configured */}
      {durableAuthConfigured === false && (
        <div
          role="alert"
          data-testid="auth-storage-warning-banner"
          className="rounded-[12px] border border-[#F3D79A] bg-[#FFFBEB] px-4 py-3 text-[12.5px] text-[#7A4B00] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Supabase Postgres auth storage is not configured</p>
            <p className="leading-snug">
              Temporary <code>/tmp</code> auth storage is disabled so passwords and invites cannot be silently wiped on redeploy.
              Add <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> to Vercel environment variables to enable invites and password resets.
              {authStorageLocation ? ` (${authStorageLocation})` : ''}
            </p>
          </div>
        </div>
      )}

      {/* Top Card: Store team */}
      <section
        aria-label="Store team"
        className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
      >
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
              Store team
            </h2>
            <p className="mt-0.5 text-[12px] text-[#616161]">
              Primary owners (Admin) have full access. Invited members set their own password and see only their assigned role.
            </p>
          </div>

          <button
            type="button"
            data-testid="open-invite-member-btn"
            onClick={() => {
              setShowInviteForm((v) => !v);
              setTeamError(null);
            }}
            className="h-8 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            {showInviteForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Invite member</span>
              </>
            )}
          </button>
        </div>

        {/* Invite Member Inline Form */}
        {showInviteForm && (
          <form
            onSubmit={handleInviteSubmit}
            data-testid="team-invite-form"
            className="px-5 py-4 border-t border-[#EAEAEA] bg-[#FAFAFA] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label
                  htmlFor="invite-member-email"
                  className="block text-[11.5px] font-medium text-[#303030] mb-1"
                >
                  Gmail address
                </label>
                <input
                  id="invite-member-email"
                  type="email"
                  required
                  data-testid="invite-email-input"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="member@gmail.com"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
              <div className="sm:col-span-3">
                <label
                  htmlFor="invite-member-name"
                  className="block text-[11.5px] font-medium text-[#303030] mb-1"
                >
                  Name (optional)
                </label>
                <input
                  id="invite-member-name"
                  type="text"
                  data-testid="invite-name-input"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g. Store Manager"
                  className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="invite-member-role"
                  className="block text-[11.5px] font-medium text-[#303030] mb-1"
                >
                  Role
                </label>
                <select
                  id="invite-member-role"
                  data-testid="invite-role-select"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as TeamMemberRole)}
                  className="w-full h-9 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                >
                  <option value="manager">Manager</option>
                  <option value="viewer">Read-only Manager</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={inviting}
                  data-testid="send-invite-btn"
                  className="w-full h-9 px-3 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-60 text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {inviting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5" />
                  )}
                  <span>{inviting ? 'Sending...' : 'Send invite'}</span>
                </button>
              </div>
            </div>
            <p className="text-[11.5px] text-[#616161]">
              {mailConfigured === false
                ? 'Email SMTP/Resend is not configured in server Secrets yet. Submitting creates a private single-use link (expires in 48h) that you can copy once.'
                : 'A single-use invitation link (expires in 48h) will be sent to their Gmail address so they can set their own password.'}
            </p>
          </form>
        )}

        {teamError && (
          <div
            role="alert"
            className="mx-5 mb-3 rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-800 flex items-center gap-2"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{teamError}</span>
          </div>
        )}

        {/* Mobile Store team cards (< 640px) */}
        <div className="sm:hidden border-t border-[#EAEAEA] divide-y divide-[#EAEAEA]">
          {primaryOwners.map((owner) => {
            const ownerBadge = getOwnerStatusBadgeClasses(owner.status);
            const hasBeenSent = Boolean(owner.lastInviteSentAt || owner.status === 'invited' || owner.status === 'expired');
            const sentLabel = formatInviteSentTime(owner.lastInviteSentAt);
            const isBusy = busyOwnerEmail === owner.email;
            return (
              <div
                key={owner.id}
                data-testid={`primary-owner-card-${owner.email}`}
                className="px-4 py-3.5 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#1A1A1A]">
                      {owner.name}
                    </p>
                    <p className="text-[12px] text-[#616161] mt-0.5 break-all">
                      {owner.email}
                    </p>
                    <p className="text-[11.5px] text-[#4A4A4A] mt-1">
                      {owner.ownerLabel} · {owner.roleLabel} · {owner.accessLabel}
                    </p>
                    {!owner.passwordSet && sentLabel && (
                      <p className="text-[11px] text-[#616161] mt-0.5">
                        Last sent: {sentLabel}
                      </p>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${ownerBadge.bg} ${ownerBadge.text}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${ownerBadge.dot}`}
                      aria-hidden="true"
                    />
                    <span>{owner.statusLabel}</span>
                  </span>
                </div>
                {(owner.canSendInvite || owner.canSendResetLink) && (
                  <div className="flex items-center gap-2">
                    {owner.canSendInvite ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        data-testid={`primary-owner-invite-btn-mobile-${owner.email}`}
                        onClick={() => void handleSendPrimaryOwnerInvite(owner, false)}
                        className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : hasBeenSent ? (
                          <RefreshCw className="w-3 h-3" />
                        ) : (
                          <Mail className="w-3 h-3" />
                        )}
                        <span>
                          {isBusy
                            ? 'Sending...'
                            : hasBeenSent
                            ? 'Resend invitation'
                            : 'Send invitation'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        data-testid={`primary-owner-reset-btn-mobile-${owner.email}`}
                        onClick={() => void handleSendPrimaryOwnerInvite(owner, true)}
                        className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <KeyRound className="w-3 h-3" />
                        )}
                        <span>{isBusy ? 'Sending...' : 'Reset link'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {visibleInvitedMembers.map((member) => {
            const badge = getStatusBadgeMeta(member.displayStatus);
            const isBusy = busyMemberId === member.id;
            return (
              <div key={member.id} className="px-4 py-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-[#1A1A1A] truncate">
                      {member.name || member.email.split('@')[0]}
                    </p>
                    <p className="text-[12px] text-[#616161] break-all">{member.email}</p>
                    <p className="text-[11px] text-[#616161] mt-1">
                      Last active: {formatLastActive(member.lastActiveAt)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${badge.bg} ${badge.text}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
                    <span>{badge.label}</span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    aria-label={`Role for ${member.email}`}
                    value={member.role}
                    disabled={isBusy}
                    onChange={(e) => void handleRoleChange(member, e.target.value as TeamMemberRole)}
                    className="h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-[11.5px] text-[#1A1A1A]"
                  >
                    <option value="manager">Manager</option>
                    <option value="viewer">Read-only Manager</option>
                  </select>
                  {(member.status === 'invited' || member.displayStatus === 'expired') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleResendInvite(member)}
                      className="h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-[11px] font-medium text-[#1A1A1A] cursor-pointer"
                    >
                      Resend
                    </button>
                  )}
                  {member.status === 'active' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setResetTarget(member);
                        setResetMode('link');
                        setTempPassword('');
                      }}
                      className="h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-[11px] font-medium text-[#1A1A1A] cursor-pointer"
                    >
                      Reset password
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleDisabled(member)}
                    className="h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-[11px] font-medium text-[#1A1A1A] cursor-pointer"
                  >
                    {member.status === 'disabled' ? 'Enable' : 'Disable'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleRemoveMember(member)}
                    className="h-7 px-2 rounded-[6px] border border-red-200 bg-white text-[11px] font-medium text-red-700 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Store team table (>= 640px) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F7F7] border-y border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                <th className="py-2.5 px-5 font-medium">Team member</th>
                <th className="py-2.5 px-4 font-medium">Admin role</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Last active</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEAEA]">
              {/* Primary Owners (Protected Admin Access) */}
              {primaryOwners.map((owner) => {
                const ownerBadge = getOwnerStatusBadgeClasses(owner.status);
                const hasBeenSent = Boolean(
                  owner.lastInviteSentAt || owner.status === 'invited' || owner.status === 'expired'
                );
                const sentLabel = formatInviteSentTime(owner.lastInviteSentAt);
                const isBusy = busyOwnerEmail === owner.email;
                return (
                  <tr
                    key={owner.id}
                    data-testid={`primary-owner-row-${owner.email}`}
                  >
                    <td className="py-3.5 px-5">
                      <p className="text-[13.5px] font-semibold text-[#1A1A1A]">
                        {owner.name}
                      </p>
                      <p className="text-[12px] text-[#616161] mt-0.5">
                        {owner.ownerLabel} · {owner.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-medium text-[#1A1A1A]">
                        {owner.roleLabel}
                      </p>
                      <p className="text-[11.5px] text-[#616161] mt-0.5">
                        {owner.accessLabel}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        data-testid={`primary-owner-status-${owner.email}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${ownerBadge.bg} ${ownerBadge.text}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${ownerBadge.dot}`}
                          aria-hidden="true"
                        />
                        <span>{owner.statusLabel}</span>
                      </span>
                      {!owner.passwordSet && sentLabel && (
                        <p className="text-[11px] text-[#616161] mt-1">
                          Last sent: {sentLabel}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-[#616161] whitespace-nowrap text-[12px]">
                      {owner.lastActiveLabel}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap text-[12px] text-[#8A8A8A]">
                      {owner.canSendInvite ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          data-testid={`primary-owner-invite-btn-${owner.email}`}
                          onClick={() => void handleSendPrimaryOwnerInvite(owner, false)}
                          className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : hasBeenSent ? (
                            <RefreshCw className="w-3 h-3" />
                          ) : (
                            <Mail className="w-3 h-3" />
                          )}
                          <span>
                            {isBusy
                              ? 'Sending...'
                              : hasBeenSent
                              ? 'Resend invitation'
                              : 'Send invitation'}
                          </span>
                        </button>
                      ) : owner.canSendResetLink ? (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-[11.5px] text-[#8A8A8A]">Protected</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            data-testid={`primary-owner-reset-btn-${owner.email}`}
                            onClick={() => void handleSendPrimaryOwnerInvite(owner, true)}
                            className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <KeyRound className="w-3 h-3" />
                            )}
                            <span>{isBusy ? 'Sending...' : 'Reset link'}</span>
                          </button>
                        </div>
                      ) : (
                        'Protected'
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* Loading indicator */}
              {loadingTeam && visibleInvitedMembers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 px-5 text-[12.5px] text-[#616161]">
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Loading invited team members...
                    </span>
                  </td>
                </tr>
              )}

              {/* Server-backed Invited & Active Team Members */}
              {visibleInvitedMembers.map((member) => {
                const badge = getStatusBadgeMeta(member.displayStatus);
                const isBusy = busyMemberId === member.id;
                const isConfirmingRemove = confirmRemoveId === member.id;

                return (
                  <tr key={member.id} data-testid={`team-member-row-${member.email}`}>
                    <td className="py-3.5 px-5">
                      <p className="text-[13.5px] font-semibold text-[#1A1A1A]">
                        {member.name || member.email.split('@')[0]}
                      </p>
                      <p className="text-[12px] text-[#616161] mt-0.5">
                        {member.email}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        aria-label={`Role for ${member.email}`}
                        data-testid={`team-role-select-${member.email}`}
                        value={member.role}
                        disabled={isBusy}
                        onChange={(e) =>
                          void handleRoleChange(member, e.target.value as TeamMemberRole)
                        }
                        className="h-8 px-2.5 rounded-[7px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                      >
                        <option value="manager">Manager</option>
                        <option value="viewer">Read-only Manager</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        data-testid={`team-status-badge-${member.email}`}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-medium ${badge.bg} ${badge.text}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}
                          aria-hidden="true"
                        />
                        <span>{badge.label}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#4A4A4A] whitespace-nowrap text-[12px]">
                      {formatLastActive(member.lastActiveAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {(member.status === 'invited' || member.displayStatus === 'expired') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            data-testid={`team-resend-btn-${member.email}`}
                            onClick={() => void handleResendInvite(member)}
                            title="Resend invitation"
                            className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Resend</span>
                          </button>
                        )}
                        {member.status === 'active' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            data-testid={`team-reset-btn-${member.email}`}
                            onClick={() => {
                              setResetTarget(member);
                              setResetMode('link');
                              setTempPassword('');
                            }}
                            title="Reset password"
                            className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          data-testid={`team-toggle-btn-${member.email}`}
                          onClick={() => void handleToggleDisabled(member)}
                          className="h-7 px-2.5 rounded-[6px] border border-[#D4D4D4] bg-white hover:bg-[#F7F7F7] text-[11.5px] font-medium text-[#1A1A1A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Ban className="w-3 h-3" />
                          <span>{member.status === 'disabled' ? 'Enable' : 'Disable'}</span>
                        </button>
                        {isConfirmingRemove ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              data-testid={`team-confirm-remove-btn-${member.email}`}
                              onClick={() => void handleRemoveMember(member)}
                              className="h-7 px-2 rounded-[6px] bg-red-600 hover:bg-red-700 text-white text-[11.5px] font-medium cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="h-7 px-2 rounded-[6px] border border-[#D4D4D4] bg-white text-[11.5px] text-[#4A4A4A] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            data-testid={`team-remove-btn-${member.email}`}
                            onClick={() => setConfirmRemoveId(member.id)}
                            title="Remove member"
                            className="h-7 w-7 rounded-[6px] border border-red-200 bg-white hover:bg-red-50 text-red-700 inline-flex items-center justify-center cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

            </tbody>
          </table>
        </div>
      </section>

      {/* Password Reset Dialog */}
      {resetTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reset team member password"
          className="cms-modal-backdrop fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handlePasswordResetSubmit}
            data-testid="team-reset-modal"
            className="cms-modal-panel w-full max-w-[440px] rounded-[14px] border border-[#E3E3E3] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.25)] overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#EAEAEA] flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-semibold text-[#1A1A1A]">
                  Reset password
                </h3>
                <p className="text-[12px] text-[#616161] mt-0.5">{resetTarget.email}</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-[7px] hover:bg-[#F5F5F5] text-[#616161] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-4 space-y-3">
              <label className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[#E3E3E3] cursor-pointer hover:bg-[#FAFAFA]">
                <input
                  type="radio"
                  name="reset-mode"
                  checked={resetMode === 'link'}
                  onChange={() => setResetMode('link')}
                  className="mt-1 accent-[#1A1A1A]"
                />
                <span>
                  <span className="block text-[13px] font-medium text-[#1A1A1A]">
                    Send secure reset link to Gmail
                  </span>
                  <span className="block text-[11.5px] text-[#616161] mt-0.5">
                    Single-use link expires in 1 hour and only works for {resetTarget.email}.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-[10px] border border-[#E3E3E3] cursor-pointer hover:bg-[#FAFAFA]">
                <input
                  type="radio"
                  name="reset-mode"
                  checked={resetMode === 'temp'}
                  onChange={() => setResetMode('temp')}
                  className="mt-1 accent-[#1A1A1A]"
                />
                <span>
                  <span className="block text-[13px] font-medium text-[#1A1A1A]">
                    Set temporary password
                  </span>
                  <span className="block text-[11.5px] text-[#616161] mt-0.5">
                    Stored only as a secure hash. Signs out active sessions and forces a password change on next login.
                  </span>
                </span>
              </label>

              {resetMode === 'temp' && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="reset-temp-password"
                      className="text-[11.5px] font-medium text-[#303030]"
                    >
                      Temporary password (min 8 characters)
                    </label>
                    <button
                      type="button"
                      onClick={() => setTempPassword(generateStrongTempPassword())}
                      className="text-[11.5px] font-medium text-[#005BD3] hover:underline cursor-pointer"
                    >
                      Generate
                    </button>
                  </div>
                  <input
                    id="reset-temp-password"
                    type="text"
                    required
                    minLength={8}
                    data-testid="reset-temp-password-input"
                    value={tempPassword}
                    onChange={(e) => setTempPassword(e.target.value)}
                    placeholder="Enter or generate temporary password"
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[13px] text-[#1A1A1A] font-mono focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
                  />
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#FAFAFA] border-t border-[#EAEAEA] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="h-8 px-3 rounded-[8px] border border-[#D4D4D4] bg-white text-[12px] font-medium text-[#1A1A1A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetSubmitting}
                data-testid="confirm-reset-password-btn"
                className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-60 text-white text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {resetSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {resetMode === 'temp' ? 'Set temporary password' : 'Send reset link'}
                </span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bottom Split Section: Left 65% Manager Permissions + Right 35% Manager Login Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Card: Manager permissions */}
        <section
          aria-label="Manager permissions"
          className="xl:col-span-8 rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
        >
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
                Manager permissions
              </h2>
              <p className="mt-0.5 text-[12px] text-[#616161]">
                Only Admin can change and save this role. Enforced on both the menu and server APIs.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {savedNotice && (
                <span
                  role="status"
                  data-testid="permissions-saved-badge"
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[#008060]"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </span>
              )}
              <button
                type="button"
                disabled={savingPermissions}
                data-testid="save-permissions-btn"
                onClick={() => void handleSavePermissions()}
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] disabled:opacity-60 text-white text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                {savingPermissions ? 'Saving...' : 'Save permissions'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[12.5px] sm:text-[13px]">
              <thead>
                <tr className="bg-[#F7F7F7] border-y border-[#EAEAEA] text-[11.5px] sm:text-[12px] font-medium text-[#616161]">
                  <th className="py-2.5 px-3.5 sm:px-5 font-medium">Admin area</th>
                  <th className="py-2.5 px-1.5 sm:px-4 font-medium text-center w-[58px] sm:w-[96px]">
                    Hidden
                  </th>
                  <th className="py-2.5 px-1.5 sm:px-4 font-medium text-center w-[66px] sm:w-[96px]">
                    View only
                  </th>
                  <th className="py-2.5 px-1.5 sm:px-4 font-medium text-center w-[52px] sm:w-[96px]">
                    Edit
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEAEA]">
                {PERMISSION_AREA_ROWS.map((row) => {
                  const current = draftPermissions[row.id] ?? 'hidden';
                  return (
                    <tr
                      key={row.id}
                      data-testid={`perm-row-${row.id}`}
                      className="hover:bg-[#FAFAFA] transition-colors"
                    >
                      <td className="py-3 px-3.5 sm:px-5 font-medium text-[#1A1A1A]">
                        {row.label}
                      </td>
                      <td className="py-3 px-1.5 sm:px-4 text-center">
                        <label className="inline-flex items-center justify-center p-1 cursor-pointer">
                          <input
                            type="radio"
                            name={`perm-${row.id}`}
                            aria-label={`${row.label} Hidden`}
                            data-testid={`perm-${row.id}-hidden`}
                            checked={current === 'hidden'}
                            onChange={() => handlePermissionChange(row.id, 'hidden')}
                            className="w-4 h-4 accent-[#1A1A1A] cursor-pointer"
                          />
                        </label>
                      </td>
                      <td className="py-3 px-1.5 sm:px-4 text-center">
                        <label className="inline-flex items-center justify-center p-1 cursor-pointer">
                          <input
                            type="radio"
                            name={`perm-${row.id}`}
                            aria-label={`${row.label} View only`}
                            data-testid={`perm-${row.id}-view`}
                            checked={current === 'view'}
                            onChange={() => handlePermissionChange(row.id, 'view')}
                            className="w-4 h-4 accent-[#1A1A1A] cursor-pointer"
                          />
                        </label>
                      </td>
                      <td className="py-3 px-1.5 sm:px-4 text-center">
                        {row.allowEdit ? (
                          <label className="inline-flex items-center justify-center p-1 cursor-pointer">
                            <input
                              type="radio"
                              name={`perm-${row.id}`}
                              aria-label={`${row.label} Edit`}
                              data-testid={`perm-${row.id}-edit`}
                              checked={current === 'edit'}
                              onChange={() => handlePermissionChange(row.id, 'edit')}
                              className="w-4 h-4 accent-[#1A1A1A] cursor-pointer"
                            />
                          </label>
                        ) : (
                          <span className="text-[#8A8A8A]" aria-label="Edit unavailable">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {LOCKED_OWNER_ONLY_AREAS.map((locked) => (
                  <tr
                    key={locked.id}
                    data-testid={`perm-locked-${locked.id}`}
                    className="bg-[#FCFCFC]"
                  >
                    <td className="py-3 px-3.5 sm:px-5 font-medium text-[#1A1A1A]">
                      {locked.label}
                    </td>
                    <td colSpan={3} className="py-3 px-2 sm:px-4 text-center">
                      <span className="inline-flex items-center justify-center gap-1.5 text-[11.5px] sm:text-[12px] text-[#616161]">
                        <Lock className="w-3.5 h-3.5 text-[#7A7A7A] shrink-0" />
                        <span>Owner only · hidden from Manager</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-[#EAEAEA] text-[12px] text-[#616161]">
            Edit includes viewing. Hidden areas do not appear in the Manager&apos;s menu and are blocked on the server.
          </div>
        </section>

        {/* Right Card: Manager login preview */}
        <section
          aria-label="Manager login preview"
          data-testid="manager-login-preview"
          className="xl:col-span-4 rounded-[12px] border border-[#E3E3E3] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        >
          <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
            Manager login preview
          </h2>
          <p className="mt-0.5 text-[12px] text-[#616161]">
            {hasUnsavedPermissionChanges
              ? 'Example access before Admin saves.'
              : 'Active access after Manager signs in.'}
          </p>

          <div className="mt-3.5 rounded-[10px] border border-[#EAEAEA] bg-[#F7F7F7] p-3.5 space-y-2.5">
            <p className="text-[12px] font-medium text-[#616161]">
              Visible after login
            </p>

            {previewItems.length === 0 ? (
              <p className="py-3 text-[12px] text-[#616161]">
                No admin areas enabled. Toggle an area above to grant Manager access.
              </p>
            ) : (
              <div className="space-y-2">
                {previewItems.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`manager-preview-item-${item.id}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-[13px] font-medium text-[#1A1A1A]">
                      {item.label}
                    </span>
                    {item.level === 'edit' ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D9FBE8] text-[#0E6245] text-[11.5px] font-medium shrink-0">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#0E6245]"
                          aria-hidden="true"
                        />
                        <span>Edit</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E5E7EB] text-[#4A4A4A] text-[11.5px] font-medium shrink-0">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-[#616161]"
                          aria-hidden="true"
                        />
                        <span>View only</span>
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-3.5 border-t border-[#EAEAEA] flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#616161] shrink-0 mt-0.5" />
            <div>
              <p className="text-[12.5px] font-semibold text-[#1A1A1A]">
                Always owner-only
              </p>
              <p className="mt-0.5 text-[12px] text-[#616161] leading-relaxed">
                Team &amp; Roles, settings, and billing never appear in the Manager&apos;s menu or API access.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
