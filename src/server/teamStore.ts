import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MANAGER_PERMISSIONS,
  type ManagerPermissionMap,
  normalizeManagerPermissions,
} from '../data/peopleRoleLogic.ts';
import {
  hashPasswordScrypt,
  normalizeEmail,
  timingSafeEqualStrings,
  verifyPasswordScrypt,
} from './cmsAuth.ts';

export type TeamMemberRole = 'manager' | 'viewer';
export type TeamMemberStoredStatus = 'invited' | 'active' | 'disabled';
export type TeamMemberDisplayStatus =
  | 'invited'
  | 'expired'
  | 'active'
  | 'disabled'
  | 'password_reset_required';

export const INVITE_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
const LAST_ACTIVE_THROTTLE_MS = 60 * 1000; // 1 minute

interface PasswordRecord {
  salt: string;
  hash: string;
}

export interface StoredTeamMember {
  id: string;
  email: string;
  name: string;
  role: TeamMemberRole;
  status: TeamMemberStoredStatus;
  passwordHash?: PasswordRecord;
  mustChangePassword: boolean;
  tokenVersion: number;
  inviteTokenHash?: string;
  inviteExpiresAt?: number;
  resetTokenHash?: string;
  resetExpiresAt?: number;
  invitedBy: string;
  invitedAt: string;
  acceptedAt?: string;
  lastActiveAt?: string;
  lastInviteSentAt?: string;
  lastInviteDeliveryStatus?: 'sent' | 'not-configured' | 'failed';
  lastResetSentAt?: string;
  lastResetDeliveryStatus?: 'sent' | 'not-configured' | 'failed';
  updatedAt: string;
}

export interface PublicTeamMember {
  id: string;
  email: string;
  name: string;
  role: TeamMemberRole;
  roleLabel: string;
  status: TeamMemberStoredStatus;
  displayStatus: TeamMemberDisplayStatus;
  mustChangePassword: boolean;
  invitedBy: string;
  invitedAt: string;
  acceptedAt?: string;
  lastActiveAt?: string;
  inviteExpiresAt?: number;
  resetPending: boolean;
  resetExpiresAt?: number;
  lastInviteSentAt?: string;
  lastInviteDeliveryStatus?: 'sent' | 'not-configured' | 'failed';
  lastResetSentAt?: string;
  lastResetDeliveryStatus?: 'sent' | 'not-configured' | 'failed';
  updatedAt: string;
}

export interface PrimaryOwnerSummary {
  id: string;
  name: string;
  email: string;
  role: 'owner';
  roleLabel: 'Admin';
  ownerLabel: 'Primary owner';
  accessLabel: 'Full access';
  status: 'active' | 'invited' | 'expired' | 'password_not_set';
  statusLabel: string;
  lastActiveLabel: string;
  passwordSet: boolean;
  canSendInvite: boolean;
  lastInviteSentAt?: string;
  lastInviteDeliveryStatus?: 'sent' | 'not-configured' | 'failed';
  inviteExpiresAt?: number;
}

export interface StoredPrimaryOwnerInvite {
  email: string;
  name: string;
  role: 'owner';
  passwordHash?: PasswordRecord;
  inviteTokenHash?: string;
  inviteExpiresAt?: number;
  invitedBy: string;
  invitedAt: string;
  lastInviteSentAt?: string;
  lastInviteDeliveryStatus?: 'sent' | 'not-configured' | 'failed';
  acceptedAt?: string;
  lastActiveAt?: string;
  updatedAt: string;
}

interface TeamStoreFileSchema {
  members: StoredTeamMember[];
  primaryOwnerInvites?: StoredPrimaryOwnerInvite[];
  managerPermissions: ManagerPermissionMap;
  permissionsUpdatedAt?: string;
}

export interface TeamStoreOptions {
  storageFilePath?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidTeamRole(val: unknown): val is TeamMemberRole {
  return val === 'manager' || val === 'viewer';
}

export function getTeamRoleLabel(role: TeamMemberRole): string {
  return role === 'viewer' ? 'Read-only Manager' : 'Manager';
}

export function isValidEmailAddress(raw: string): boolean {
  const clean = normalizeEmail(raw);
  return Boolean(clean && clean.length <= 254 && EMAIL_REGEX.test(clean));
}

function hashActionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

function generateActionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  return { rawToken, tokenHash: hashActionToken(rawToken) };
}

export function validateNewPassword(password: string, confirmPassword: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must be 128 characters or fewer.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

function toPublicMember(member: StoredTeamMember, nowMs = Date.now()): PublicTeamMember {
  const inviteExpired =
    member.status === 'invited' &&
    typeof member.inviteExpiresAt === 'number' &&
    member.inviteExpiresAt <= nowMs;
  const resetPending =
    typeof member.resetTokenHash === 'string' &&
    typeof member.resetExpiresAt === 'number' &&
    member.resetExpiresAt > nowMs;

  let displayStatus: TeamMemberDisplayStatus = member.status;
  if (member.status === 'disabled') {
    displayStatus = 'disabled';
  } else if (inviteExpired) {
    displayStatus = 'expired';
  } else if (member.status === 'active' && member.mustChangePassword) {
    displayStatus = 'password_reset_required';
  }

  return {
    id: member.id,
    email: member.email,
    name: member.name,
    role: member.role,
    roleLabel: getTeamRoleLabel(member.role),
    status: member.status,
    displayStatus,
    mustChangePassword: member.mustChangePassword,
    invitedBy: member.invitedBy,
    invitedAt: member.invitedAt,
    acceptedAt: member.acceptedAt,
    lastActiveAt: member.lastActiveAt,
    inviteExpiresAt: member.inviteExpiresAt,
    resetPending,
    resetExpiresAt: resetPending ? member.resetExpiresAt : undefined,
    lastInviteSentAt: member.lastInviteSentAt,
    lastInviteDeliveryStatus: member.lastInviteDeliveryStatus,
    lastResetSentAt: member.lastResetSentAt,
    lastResetDeliveryStatus: member.lastResetDeliveryStatus,
    updatedAt: member.updatedAt,
  };
}

export function createTeamStore(options: TeamStoreOptions = {}) {
  const storagePath = options.storageFilePath
    ? path.resolve(options.storageFilePath)
    : undefined;

  let state: TeamStoreFileSchema = {
    members: [],
    primaryOwnerInvites: [],
    managerPermissions: { ...DEFAULT_MANAGER_PERMISSIONS },
  };

  if (storagePath && fs.existsSync(storagePath)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(storagePath, 'utf8')
      ) as Partial<TeamStoreFileSchema>;
      const members = Array.isArray(parsed.members)
        ? parsed.members.filter(
            (m): m is StoredTeamMember =>
              Boolean(
                m &&
                  typeof m === 'object' &&
                  typeof m.id === 'string' &&
                  typeof m.email === 'string' &&
                  isValidTeamRole(m.role) &&
                  (m.status === 'invited' || m.status === 'active' || m.status === 'disabled')
              )
          )
        : [];
      const primaryOwnerInvites = Array.isArray(parsed.primaryOwnerInvites)
        ? parsed.primaryOwnerInvites.filter(
            (o): o is StoredPrimaryOwnerInvite =>
              Boolean(
                o &&
                  typeof o === 'object' &&
                  typeof o.email === 'string' &&
                  o.role === 'owner'
              )
          )
        : [];
      state = {
        members,
        primaryOwnerInvites,
        managerPermissions: normalizeManagerPermissions(parsed.managerPermissions),
        permissionsUpdatedAt:
          typeof parsed.permissionsUpdatedAt === 'string'
            ? parsed.permissionsUpdatedAt
            : undefined,
      };
    } catch {
      // Keep clean default state if store file is malformed
    }
  }

  const persist = (): void => {
    if (!storagePath) return;
    try {
      const dir = path.dirname(storagePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${storagePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmpPath, storagePath);
    } catch {
      // Ignore write failures in read-only runtimes
    }
  };

  const findByEmail = (email: string): StoredTeamMember | undefined => {
    const clean = normalizeEmail(email);
    if (!clean) return undefined;
    return state.members.find((m) => m.email === clean);
  };

  const findById = (id: string): StoredTeamMember | undefined => {
    if (!id) return undefined;
    return state.members.find((m) => m.id === id);
  };

  const listMembers = (nowMs = Date.now()): PublicTeamMember[] =>
    state.members
      .map((m) => toPublicMember(m, nowMs))
      .sort((a, b) => Date.parse(b.invitedAt) - Date.parse(a.invitedAt));

  const getManagerPermissions = (): ManagerPermissionMap => ({
    ...state.managerPermissions,
  });

  const getPermissionsUpdatedAt = (): string | undefined => state.permissionsUpdatedAt;

  const setManagerPermissions = (raw: unknown): ManagerPermissionMap => {
    const normalized = normalizeManagerPermissions(
      raw && typeof raw === 'object' ? (raw as Partial<Record<keyof ManagerPermissionMap, unknown>>) : undefined
    );
    state.managerPermissions = normalized;
    state.permissionsUpdatedAt = new Date().toISOString();
    persist();
    return { ...normalized };
  };

  const createInvite = (params: {
    email: string;
    name?: string;
    role: TeamMemberRole;
    invitedBy: string;
    isOwnerEmail: (email: string) => boolean;
    nowMs?: number;
  }):
    | { ok: true; member: PublicTeamMember; inviteToken: string; expiresAt: number }
    | { ok: false; status: number; error: string } => {
    const nowMs = params.nowMs ?? Date.now();
    const cleanEmail = normalizeEmail(params.email);
    if (!isValidEmailAddress(cleanEmail)) {
      return { ok: false, status: 400, error: 'Enter a valid Gmail address.' };
    }
    if (!isValidTeamRole(params.role)) {
      return { ok: false, status: 400, error: 'Select a valid team role.' };
    }
    if (params.isOwnerEmail(cleanEmail)) {
      return {
        ok: false,
        status: 409,
        error: 'This email already has Store Owner access.',
      };
    }

    const existing = findByEmail(cleanEmail);
    if (existing) {
      return {
        ok: false,
        status: 409,
        error:
          existing.status === 'invited'
            ? 'This email already has a pending invitation. Use Resend invite instead.'
            : 'This email is already in Team & Roles.',
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    const { rawToken, tokenHash } = generateActionToken();
    const expiresAt = nowMs + INVITE_TTL_MS;
    const cleanName = (params.name ?? '').trim().slice(0, 80);

    const record: StoredTeamMember = {
      id: `tm_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
      email: cleanEmail,
      name: cleanName,
      role: params.role,
      status: 'invited',
      mustChangePassword: false,
      tokenVersion: 1,
      inviteTokenHash: tokenHash,
      inviteExpiresAt: expiresAt,
      invitedBy: normalizeEmail(params.invitedBy),
      invitedAt: nowIso,
      updatedAt: nowIso,
    };

    state.members.push(record);
    persist();
    return {
      ok: true,
      member: toPublicMember(record, nowMs),
      inviteToken: rawToken,
      expiresAt,
    };
  };

  const resendInvite = (
    memberId: string,
    nowMs = Date.now()
  ):
    | { ok: true; member: PublicTeamMember; inviteToken: string; expiresAt: number }
    | { ok: false; status: number; error: string } => {
    const member = findById(memberId);
    if (!member) {
      return { ok: false, status: 404, error: 'Team member not found.' };
    }
    if (member.status === 'active') {
      return {
        ok: false,
        status: 409,
        error: 'This member has already accepted their invitation. Use Reset password instead.',
      };
    }
    if (member.status === 'disabled') {
      return {
        ok: false,
        status: 409,
        error: 'Re-enable this member before sending a new invitation.',
      };
    }

    const { rawToken, tokenHash } = generateActionToken();
    const expiresAt = nowMs + INVITE_TTL_MS;
    member.inviteTokenHash = tokenHash;
    member.inviteExpiresAt = expiresAt;
    member.updatedAt = new Date(nowMs).toISOString();
    persist();

    return {
      ok: true,
      member: toPublicMember(member, nowMs),
      inviteToken: rawToken,
      expiresAt,
    };
  };

  const recordInviteDelivery = (
    memberId: string,
    status: 'sent' | 'not-configured' | 'failed',
    nowMs = Date.now()
  ): PublicTeamMember | null => {
    const member = findById(memberId);
    if (!member) return null;
    member.lastInviteSentAt = new Date(nowMs).toISOString();
    member.lastInviteDeliveryStatus = status;
    member.updatedAt = member.lastInviteSentAt;
    persist();
    return toPublicMember(member, nowMs);
  };

  const recordResetDelivery = (
    memberId: string,
    status: 'sent' | 'not-configured' | 'failed',
    nowMs = Date.now()
  ): PublicTeamMember | null => {
    const member = findById(memberId);
    if (!member) return null;
    member.lastResetSentAt = new Date(nowMs).toISOString();
    member.lastResetDeliveryStatus = status;
    member.updatedAt = member.lastResetSentAt;
    persist();
    return toPublicMember(member, nowMs);
  };

  const updateMemberRole = (
    memberId: string,
    role: TeamMemberRole,
    nowMs = Date.now()
  ): { ok: true; member: PublicTeamMember } | { ok: false; status: number; error: string } => {
    const member = findById(memberId);
    if (!member) {
      return { ok: false, status: 404, error: 'Team member not found.' };
    }
    if (!isValidTeamRole(role)) {
      return { ok: false, status: 400, error: 'Invalid role specified.' };
    }
    member.role = role;
    member.updatedAt = new Date(nowMs).toISOString();
    persist();
    return { ok: true, member: toPublicMember(member, nowMs) };
  };

  const setMemberDisabled = (
    memberId: string,
    disabled: boolean,
    nowMs = Date.now()
  ): { ok: true; member: PublicTeamMember } | { ok: false; status: number; error: string } => {
    const member = findById(memberId);
    if (!member) {
      return { ok: false, status: 404, error: 'Team member not found.' };
    }
    if (disabled) {
      member.status = 'disabled';
      member.tokenVersion += 1; // Immediately invalidate active sessions
      delete member.resetTokenHash;
      delete member.resetExpiresAt;
    } else {
      member.status = member.passwordHash ? 'active' : 'invited';
    }
    member.updatedAt = new Date(nowMs).toISOString();
    persist();
    return { ok: true, member: toPublicMember(member, nowMs) };
  };

  const removeMember = (
    memberId: string
  ): { ok: true; removedEmail: string } | { ok: false; status: number; error: string } => {
    const index = state.members.findIndex((m) => m.id === memberId);
    if (index < 0) {
      return { ok: false, status: 404, error: 'Team member not found.' };
    }
    const [removed] = state.members.splice(index, 1);
    persist();
    return { ok: true, removedEmail: removed.email };
  };

  const createPasswordResetToken = (
    memberId: string,
    nowMs = Date.now()
  ):
    | { ok: true; member: PublicTeamMember; resetToken: string; expiresAt: number }
    | { ok: false; status: number; error: string } => {
    const member = findById(memberId);
    if (!member) {
      return { ok: false, status: 404, error: 'Team member not found.' };
    }
    if (member.status === 'disabled') {
      return {
        ok: false,
        status: 409,
        error: 'Re-enable this team member before resetting their password.',
      };
    }
    if (member.status === 'invited') {
      return {
        ok: false,
        status: 409,
        error: 'This member has not accepted their invitation yet. Use Resend invite instead.',
      };
    }

    const { rawToken, tokenHash } = generateActionToken();
    const expiresAt = nowMs + PASSWORD_RESET_TTL_MS;
    member.resetTokenHash = tokenHash;
    member.resetExpiresAt = expiresAt;
    member.updatedAt = new Date(nowMs).toISOString();
    persist();

    return {
      ok: true,
      member: toPublicMember(member, nowMs),
      resetToken: rawToken,
      expiresAt,
    };
  };

  const setTemporaryPassword = (
    memberId: string,
    tempPassword: string,
    nowMs = Date.now()
  ): { ok: true; member: PublicTeamMember } | { ok: false; status: number; error: string } => {
    const member = findById(memberId);
    if (!member) {
      return { ok: false, status: 404, error: 'Team member not found.' };
    }
    if (member.status === 'disabled') {
      return {
        ok: false,
        status: 409,
        error: 'Re-enable this team member before setting a temporary password.',
      };
    }
    if (typeof tempPassword !== 'string' || tempPassword.length < 8) {
      return {
        ok: false,
        status: 400,
        error: 'Temporary password must be at least 8 characters long.',
      };
    }
    if (tempPassword.length > 128) {
      return {
        ok: false,
        status: 400,
        error: 'Temporary password must be 128 characters or fewer.',
      };
    }

    member.passwordHash = hashPasswordScrypt(tempPassword);
    member.status = 'active';
    member.mustChangePassword = true;
    member.tokenVersion += 1; // Immediately sign out existing sessions
    delete member.inviteTokenHash;
    delete member.inviteExpiresAt;
    delete member.resetTokenHash;
    delete member.resetExpiresAt;
    member.updatedAt = new Date(nowMs).toISOString();
    persist();

    return { ok: true, member: toPublicMember(member, nowMs) };
  };

  const findMemberByActionToken = (
    type: 'invite' | 'reset',
    rawToken: string,
    nowMs = Date.now()
  ):
    | { ok: true; member: StoredTeamMember; expiresAt: number }
    | { ok: false; status: number; error: string } => {
    const clean = typeof rawToken === 'string' ? rawToken.trim() : '';
    if (!clean || clean.length < 20) {
      return { ok: false, status: 400, error: 'Invalid or missing link token.' };
    }
    const candidateHash = hashActionToken(clean);
    let matched: StoredTeamMember | undefined;
    for (const member of state.members) {
      const targetHash = type === 'invite' ? member.inviteTokenHash : member.resetTokenHash;
      if (!targetHash) continue;
      if (timingSafeEqualStrings(candidateHash, targetHash)) {
        matched = member;
      }
    }

    if (!matched) {
      return {
        ok: false,
        status: 404,
        error:
          type === 'invite'
            ? 'This invitation link is invalid or has already been used.'
            : 'This password reset link is invalid or has already been used.',
      };
    }

    if (matched.status === 'disabled') {
      return {
        ok: false,
        status: 403,
        error: 'This account has been disabled by the store owner.',
      };
    }

    const expiresAt = type === 'invite' ? matched.inviteExpiresAt : matched.resetExpiresAt;
    if (typeof expiresAt !== 'number' || expiresAt <= nowMs) {
      return {
        ok: false,
        status: 410,
        error:
          type === 'invite'
            ? 'This invitation link has expired. Ask the store owner to resend it.'
            : 'This password reset link has expired. Ask the store owner for a new link.',
      };
    }

    return { ok: true, member: matched, expiresAt };
  };

  const findPrimaryOwnerInviteByEmail = (
    email: string
  ): StoredPrimaryOwnerInvite | undefined => {
    const clean = normalizeEmail(email);
    if (!clean) return undefined;
    const list = state.primaryOwnerInvites ?? [];
    return list.find((entry) => entry.email === clean);
  };

  const createPrimaryOwnerInvite = (params: {
    email: string;
    name?: string;
    invitedBy: string;
    isOwnerEmail: (email: string) => boolean;
    alreadyActive?: boolean;
    nowMs?: number;
  }):
    | { ok: true; record: StoredPrimaryOwnerInvite; inviteToken: string; expiresAt: number; isResend: boolean }
    | { ok: false; status: number; error: string } => {
    const nowMs = params.nowMs ?? Date.now();
    const cleanEmail = normalizeEmail(params.email);
    if (!isValidEmailAddress(cleanEmail) || !params.isOwnerEmail(cleanEmail)) {
      return {
        ok: false,
        status: 403,
        error: 'Only allowlisted primary owner emails can receive a primary owner invitation.',
      };
    }
    if (params.alreadyActive) {
      return {
        ok: false,
        status: 409,
        error: 'This primary owner account is already active.',
      };
    }

    if (!Array.isArray(state.primaryOwnerInvites)) {
      state.primaryOwnerInvites = [];
    }
    let existing = findPrimaryOwnerInviteByEmail(cleanEmail);
    if (existing?.passwordHash) {
      return {
        ok: false,
        status: 409,
        error: 'This primary owner has already set a password.',
      };
    }

    const isResend = Boolean(existing?.inviteTokenHash || existing?.lastInviteSentAt);
    const nowIso = new Date(nowMs).toISOString();
    const { rawToken, tokenHash } = generateActionToken();
    const expiresAt = nowMs + INVITE_TTL_MS;
    const cleanName = (params.name ?? existing?.name ?? '').trim().slice(0, 80);

    if (existing) {
      existing.name = cleanName || existing.name;
      existing.role = 'owner'; // Never downgrade a primary owner
      existing.inviteTokenHash = tokenHash;
      existing.inviteExpiresAt = expiresAt;
      existing.invitedBy = normalizeEmail(params.invitedBy);
      existing.updatedAt = nowIso;
    } else {
      existing = {
        email: cleanEmail,
        name: cleanName || cleanEmail.split('@')[0],
        role: 'owner',
        inviteTokenHash: tokenHash,
        inviteExpiresAt: expiresAt,
        invitedBy: normalizeEmail(params.invitedBy),
        invitedAt: nowIso,
        updatedAt: nowIso,
      };
      state.primaryOwnerInvites.push(existing);
    }

    persist();
    return {
      ok: true,
      record: { ...existing },
      inviteToken: rawToken,
      expiresAt,
      isResend,
    };
  };

  const recordPrimaryOwnerInviteDelivery = (
    email: string,
    status: 'sent' | 'not-configured' | 'failed',
    nowMs = Date.now()
  ): StoredPrimaryOwnerInvite | null => {
    const existing = findPrimaryOwnerInviteByEmail(email);
    if (!existing) return null;
    existing.lastInviteSentAt = new Date(nowMs).toISOString();
    existing.lastInviteDeliveryStatus = status;
    existing.updatedAt = existing.lastInviteSentAt;
    persist();
    return { ...existing };
  };

  const findPrimaryOwnerByInviteToken = (
    rawToken: string,
    nowMs = Date.now()
  ):
    | { ok: true; ownerInvite: StoredPrimaryOwnerInvite; expiresAt: number }
    | { ok: false; status: number; error: string }
    | null => {
    const clean = typeof rawToken === 'string' ? rawToken.trim() : '';
    if (!clean || clean.length < 20) return null;
    const candidateHash = hashActionToken(clean);
    let matched: StoredPrimaryOwnerInvite | undefined;
    for (const entry of state.primaryOwnerInvites ?? []) {
      if (!entry.inviteTokenHash) continue;
      if (timingSafeEqualStrings(candidateHash, entry.inviteTokenHash)) {
        matched = entry;
      }
    }
    if (!matched) return null;
    if (typeof matched.inviteExpiresAt !== 'number' || matched.inviteExpiresAt <= nowMs) {
      return {
        ok: false,
        status: 410,
        error: 'This invitation link has expired. Ask an active Admin to resend it.',
      };
    }
    return { ok: true, ownerInvite: matched, expiresAt: matched.inviteExpiresAt };
  };

  const verifyPrimaryOwnerOwnPassword = (
    email: string,
    password: string,
    nowMs = Date.now()
  ): boolean => {
    const entry = findPrimaryOwnerInviteByEmail(email);
    if (!entry?.passwordHash || typeof password !== 'string' || password.length === 0) {
      return false;
    }
    if (!verifyPasswordScrypt(password, entry.passwordHash)) {
      return false;
    }
    entry.lastActiveAt = new Date(nowMs).toISOString();
    entry.updatedAt = entry.lastActiveAt;
    persist();
    return true;
  };

  const inspectActionToken = (
    type: 'invite' | 'reset',
    rawToken: string,
    nowMs = Date.now()
  ) => {
    if (type === 'invite') {
      const ownerMatch = findPrimaryOwnerByInviteToken(rawToken, nowMs);
      if (ownerMatch) {
        if (!ownerMatch.ok) return ownerMatch;
        return {
          ok: true as const,
          type,
          email: ownerMatch.ownerInvite.email,
          name: ownerMatch.ownerInvite.name,
          role: 'owner' as const,
          roleLabel: 'Admin',
          expiresAt: ownerMatch.expiresAt,
        };
      }
    }

    const found = findMemberByActionToken(type, rawToken, nowMs);
    if (!found.ok) return found;
    return {
      ok: true as const,
      type,
      email: found.member.email,
      name: found.member.name,
      role: found.member.role,
      roleLabel: getTeamRoleLabel(found.member.role),
      expiresAt: found.expiresAt,
    };
  };

  const acceptInvite = (params: {
    token: string;
    email: string;
    password: string;
    confirmPassword: string;
    nowMs?: number;
  }):
    | {
        ok: true;
        isPrimaryOwner: true;
        email: string;
        name: string;
        role: 'owner';
      }
    | {
        ok: true;
        isPrimaryOwner: false;
        member: StoredTeamMember;
        publicMember: PublicTeamMember;
      }
    | { ok: false; status: number; error: string } => {
    const nowMs = params.nowMs ?? Date.now();
    const ownerMatch = findPrimaryOwnerByInviteToken(params.token, nowMs);
    if (ownerMatch) {
      if (!ownerMatch.ok) return ownerMatch;
      const suppliedEmail = normalizeEmail(params.email || '');
      if (!suppliedEmail || !timingSafeEqualStrings(suppliedEmail, ownerMatch.ownerInvite.email)) {
        return {
          ok: false,
          status: 403,
          error: 'This invitation link can only be used with the invited Gmail address.',
        };
      }
      const pwdError = validateNewPassword(params.password, params.confirmPassword);
      if (pwdError) {
        return { ok: false, status: 400, error: pwdError };
      }
      const nowIso = new Date(nowMs).toISOString();
      ownerMatch.ownerInvite.passwordHash = hashPasswordScrypt(params.password);
      ownerMatch.ownerInvite.role = 'owner'; // Immutable Admin full access
      delete ownerMatch.ownerInvite.inviteTokenHash; // Single-use token invalidated
      delete ownerMatch.ownerInvite.inviteExpiresAt;
      ownerMatch.ownerInvite.acceptedAt = nowIso;
      ownerMatch.ownerInvite.lastActiveAt = nowIso;
      ownerMatch.ownerInvite.updatedAt = nowIso;
      persist();
      return {
        ok: true,
        isPrimaryOwner: true,
        email: ownerMatch.ownerInvite.email,
        name: ownerMatch.ownerInvite.name,
        role: 'owner',
      };
    }

    const found = findMemberByActionToken('invite', params.token, nowMs);
    if (!found.ok) return found;

    const suppliedEmail = normalizeEmail(params.email || '');
    if (!suppliedEmail || !timingSafeEqualStrings(suppliedEmail, found.member.email)) {
      return {
        ok: false,
        status: 403,
        error: 'This invitation link can only be used with the invited Gmail address.',
      };
    }

    const pwdError = validateNewPassword(params.password, params.confirmPassword);
    if (pwdError) {
      return { ok: false, status: 400, error: pwdError };
    }

    const nowIso = new Date(nowMs).toISOString();
    found.member.passwordHash = hashPasswordScrypt(params.password);
    found.member.status = 'active';
    found.member.mustChangePassword = false;
    found.member.tokenVersion += 1;
    delete found.member.inviteTokenHash;
    delete found.member.inviteExpiresAt;
    delete found.member.resetTokenHash;
    delete found.member.resetExpiresAt;
    found.member.acceptedAt = nowIso;
    found.member.lastActiveAt = nowIso;
    found.member.updatedAt = nowIso;
    persist();

    return {
      ok: true,
      isPrimaryOwner: false,
      member: found.member,
      publicMember: toPublicMember(found.member, nowMs),
    };
  };

  const completePasswordReset = (params: {
    token: string;
    email: string;
    password: string;
    confirmPassword: string;
    nowMs?: number;
  }):
    | { ok: true; member: StoredTeamMember; publicMember: PublicTeamMember }
    | { ok: false; status: number; error: string } => {
    const nowMs = params.nowMs ?? Date.now();
    const found = findMemberByActionToken('reset', params.token, nowMs);
    if (!found.ok) return found;

    const suppliedEmail = normalizeEmail(params.email || '');
    if (!suppliedEmail || !timingSafeEqualStrings(suppliedEmail, found.member.email)) {
      return {
        ok: false,
        status: 403,
        error: 'This password reset link only works for the matching Gmail address.',
      };
    }

    const pwdError = validateNewPassword(params.password, params.confirmPassword);
    if (pwdError) {
      return { ok: false, status: 400, error: pwdError };
    }

    const nowIso = new Date(nowMs).toISOString();
    found.member.passwordHash = hashPasswordScrypt(params.password);
    found.member.status = 'active';
    found.member.mustChangePassword = false;
    found.member.tokenVersion += 1; // Revoke all old sessions immediately
    delete found.member.resetTokenHash;
    delete found.member.resetExpiresAt;
    found.member.lastActiveAt = nowIso;
    found.member.updatedAt = nowIso;
    persist();

    return {
      ok: true,
      member: found.member,
      publicMember: toPublicMember(found.member, nowMs),
    };
  };

  const changePassword = (params: {
    email: string;
    newPassword: string;
    confirmPassword: string;
    currentPassword?: string;
    requireCurrentPassword?: boolean;
    nowMs?: number;
  }):
    | { ok: true; member: StoredTeamMember; publicMember: PublicTeamMember }
    | { ok: false; status: number; error: string } => {
    const nowMs = params.nowMs ?? Date.now();
    const member = findByEmail(params.email);
    if (!member || member.status !== 'active' || !member.passwordHash) {
      return { ok: false, status: 404, error: 'Active team account not found.' };
    }

    if (params.requireCurrentPassword) {
      if (
        typeof params.currentPassword !== 'string' ||
        !verifyPasswordScrypt(params.currentPassword, member.passwordHash)
      ) {
        return { ok: false, status: 401, error: 'Current password is incorrect.' };
      }
    }

    const pwdError = validateNewPassword(params.newPassword, params.confirmPassword);
    if (pwdError) {
      return { ok: false, status: 400, error: pwdError };
    }

    if (verifyPasswordScrypt(params.newPassword, member.passwordHash)) {
      return {
        ok: false,
        status: 400,
        error: 'Please choose a new password different from your temporary password.',
      };
    }

    const nowIso = new Date(nowMs).toISOString();
    member.passwordHash = hashPasswordScrypt(params.newPassword);
    member.mustChangePassword = false;
    member.tokenVersion += 1;
    delete member.resetTokenHash;
    delete member.resetExpiresAt;
    member.lastActiveAt = nowIso;
    member.updatedAt = nowIso;
    persist();

    return {
      ok: true,
      member,
      publicMember: toPublicMember(member, nowMs),
    };
  };

  const verifyMemberLogin = (
    email: string,
    password: string,
    nowMs = Date.now()
  ):
    | { ok: true; member: StoredTeamMember }
    | { ok: false; status: number; error: string } => {
    const member = findByEmail(email);
    if (!member) {
      return { ok: false, status: 401, error: 'Access denied. Invalid email or password.' };
    }
    if (member.status === 'disabled') {
      return {
        ok: false,
        status: 403,
        error: 'Your access has been disabled by the store owner.',
      };
    }
    if (member.status === 'invited' || !member.passwordHash) {
      return {
        ok: false,
        status: 403,
        error: 'Please accept your invitation link to set your password before signing in.',
      };
    }
    if (typeof password !== 'string' || !verifyPasswordScrypt(password, member.passwordHash)) {
      return { ok: false, status: 401, error: 'Access denied. Invalid email or password.' };
    }

    member.lastActiveAt = new Date(nowMs).toISOString();
    member.updatedAt = member.lastActiveAt;
    persist();

    return { ok: true, member };
  };

  const touchLastActive = (email: string, nowMs = Date.now()): void => {
    const member = findByEmail(email);
    if (!member || member.status !== 'active') return;
    const prevMs = member.lastActiveAt ? Date.parse(member.lastActiveAt) : 0;
    if (Number.isFinite(prevMs) && nowMs - prevMs < LAST_ACTIVE_THROTTLE_MS) {
      return;
    }
    member.lastActiveAt = new Date(nowMs).toISOString();
    persist();
  };

  return {
    listMembers,
    findByEmail,
    findById,
    getManagerPermissions,
    getPermissionsUpdatedAt,
    setManagerPermissions,
    createInvite,
    resendInvite,
    recordInviteDelivery,
    recordResetDelivery,
    updateMemberRole,
    setMemberDisabled,
    removeMember,
    createPasswordResetToken,
    setTemporaryPassword,
    inspectActionToken,
    acceptInvite,
    completePasswordReset,
    changePassword,
    verifyMemberLogin,
    touchLastActive,
    findPrimaryOwnerInviteByEmail,
    createPrimaryOwnerInvite,
    recordPrimaryOwnerInviteDelivery,
    verifyPrimaryOwnerOwnPassword,
  };
}
