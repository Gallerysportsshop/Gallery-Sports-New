import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Check, Lock, Pencil, UserCheck } from 'lucide-react';
import {
  type AdminRoleType,
  type CoOwnerProfile,
  LOCKED_OWNER_ONLY_AREAS,
  type ManagerPermissionMap,
  PERMISSION_AREA_ROWS,
  type PermissionAreaId,
  type PermissionLevel,
  formatCoOwnerSubtitle,
  resolveVisibleManagerPreviewItems,
} from '../data/peopleRoleLogic';

interface CmsTeamRolesPanelProps {
  coOwner: CoOwnerProfile;
  savedPermissions: ManagerPermissionMap;
  activeRole: AdminRoleType;
  onSaveCoOwner: (next: CoOwnerProfile) => void;
  onSavePermissions: (next: ManagerPermissionMap) => void;
  onSwitchRole: (role: AdminRoleType) => void;
}

export function CmsTeamRolesPanel({
  coOwner,
  savedPermissions,
  activeRole,
  onSaveCoOwner,
  onSavePermissions,
  onSwitchRole,
}: CmsTeamRolesPanelProps) {
  const [draftPermissions, setDraftPermissions] = useState<ManagerPermissionMap>(
    savedPermissions
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const [editingCoOwner, setEditingCoOwner] = useState(false);
  const [partnerName, setPartnerName] = useState(coOwner.name);
  const [partnerEmail, setPartnerEmail] = useState(coOwner.email);
  const [partnerPhone, setPartnerPhone] = useState(coOwner.phone);
  const [partnerSavedNotice, setPartnerSavedNotice] = useState(false);

  useEffect(() => {
    setDraftPermissions(savedPermissions);
  }, [savedPermissions]);

  useEffect(() => {
    setPartnerName(coOwner.name);
    setPartnerEmail(coOwner.email);
    setPartnerPhone(coOwner.phone);
  }, [coOwner]);

  const hasUnsavedPermissionChanges = useMemo(() => {
    return PERMISSION_AREA_ROWS.some(
      (row) => draftPermissions[row.id] !== savedPermissions[row.id]
    );
  }, [draftPermissions, savedPermissions]);

  const previewItems = useMemo(
    () => resolveVisibleManagerPreviewItems(draftPermissions),
    [draftPermissions]
  );

  const handlePermissionChange = (areaId: PermissionAreaId, level: PermissionLevel) => {
    setSavedNotice(false);
    setDraftPermissions((prev) => ({
      ...prev,
      [areaId]: level,
    }));
  };

  const handleSavePermissions = () => {
    onSavePermissions(draftPermissions);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleSavePartner = (e: FormEvent) => {
    e.preventDefault();
    onSaveCoOwner({
      name: partnerName.trim(),
      email: partnerEmail.trim(),
      phone: partnerPhone.trim(),
    });
    setEditingCoOwner(false);
    setPartnerSavedNotice(true);
    window.setTimeout(() => setPartnerSavedNotice(false), 3000);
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
            Manage the store team and choose what each role can see or edit.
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
            {activeRole === 'manager' ? 'Switch back to Shoikot' : 'Preview as Manager'}
          </span>
        </button>
      </div>

      {/* Top Card: Store team */}
      <section
        aria-label="Store team"
        className="rounded-[12px] border border-[#E3E3E3] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden"
      >
        <div className="px-5 py-4">
          <h2 className="text-[14.5px] font-semibold text-[#1A1A1A]">
            Store team
          </h2>
          <p className="mt-0.5 text-[12px] text-[#616161]">
            Two owners, with separate admin roles.
          </p>
        </div>

        {/* Mobile Store team cards (< 640px) */}
        <div className="sm:hidden border-t border-[#EAEAEA] divide-y divide-[#EAEAEA]">
          <div className="px-4 py-3.5 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[#1A1A1A]">Shoikot</p>
              <p className="text-[12px] text-[#616161] mt-0.5">
                Founder and primary owner
              </p>
              <p className="text-[11.5px] text-[#4A4A4A] mt-1">
                Store owner · Full access
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFEFEF] text-[#4A4A4A] text-[11px] font-medium shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#616161]" aria-hidden="true" />
              <span>Owner only</span>
            </span>
          </div>

          <div className="px-4 py-3.5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-[13.5px] font-semibold text-[#1A1A1A]">Co-owner</p>
                  <button
                    type="button"
                    onClick={() => setEditingCoOwner((v) => !v)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border border-[#E3E3E3] bg-[#FAFAFA] hover:bg-[#F0F0F0] text-[11px] font-medium text-[#4A4A4A] cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{editingCoOwner ? 'Cancel' : 'Edit profile'}</span>
                  </button>
                </div>
                <p className="text-[12px] text-[#616161] mt-0.5 break-words">
                  {formatCoOwnerSubtitle(coOwner)}
                </p>
                <p className="text-[11.5px] text-[#4A4A4A] mt-1">
                  Manager · Access set by Shoikot
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E8F2FF] text-[#005BD3] text-[11px] font-medium shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-[#005BD3]" aria-hidden="true" />
                <span>Custom access</span>
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Store team table (>= 640px) */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F7F7F7] border-y border-[#EAEAEA] text-[12px] font-medium text-[#616161]">
                <th className="py-2.5 px-5 font-medium">Team member</th>
                <th className="py-2.5 px-4 font-medium">Admin role</th>
                <th className="py-2.5 px-4 font-medium">Access</th>
                <th className="py-2.5 px-5 font-medium text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEAEA]">
              {/* Primary Owner Row (Locked) */}
              <tr>
                <td className="py-3.5 px-5">
                  <p className="text-[13.5px] font-semibold text-[#1A1A1A]">
                    Shoikot
                  </p>
                  <p className="text-[12px] text-[#616161] mt-0.5">
                    Founder and primary owner
                  </p>
                </td>
                <td className="py-3.5 px-4 font-medium text-[#1A1A1A] whitespace-nowrap">
                  Store owner
                </td>
                <td className="py-3.5 px-4 text-[#4A4A4A] whitespace-nowrap">
                  Full access
                </td>
                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EFEFEF] text-[#4A4A4A] text-[11.5px] font-medium">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#616161]"
                      aria-hidden="true"
                    />
                    <span>Owner only</span>
                  </span>
                </td>
              </tr>

              {/* Co-owner / Manager Row (Editable) */}
              <tr>
                <td className="py-3.5 px-5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[13.5px] font-semibold text-[#1A1A1A]">
                      Co-owner
                    </p>
                    <button
                      type="button"
                      data-testid="edit-coowner-btn"
                      onClick={() => setEditingCoOwner((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] border border-[#E3E3E3] bg-[#FAFAFA] hover:bg-[#F0F0F0] text-[11px] font-medium text-[#4A4A4A] cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{editingCoOwner ? 'Cancel' : 'Edit profile'}</span>
                    </button>
                    {partnerSavedNotice && (
                      <span className="text-[11px] font-medium text-[#008060]">
                        Partner updated
                      </span>
                    )}
                  </div>
                  <p
                    data-testid="coowner-subtitle"
                    className="text-[12px] text-[#616161] mt-0.5"
                  >
                    {formatCoOwnerSubtitle(coOwner)}
                  </p>
                </td>
                <td className="py-3.5 px-4 font-medium text-[#1A1A1A] whitespace-nowrap">
                  Manager
                </td>
                <td className="py-3.5 px-4 text-[#4A4A4A] whitespace-nowrap">
                  Access set by Shoikot
                </td>
                <td className="py-3.5 px-5 text-right whitespace-nowrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E8F2FF] text-[#005BD3] text-[11.5px] font-medium">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#005BD3]"
                      aria-hidden="true"
                    />
                    <span>Custom access</span>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Inline Co-owner Editor Drawer */}
        {editingCoOwner && (
          <form
            onSubmit={handleSavePartner}
            data-testid="coowner-edit-form"
            className="px-5 py-4 border-t border-[#EAEAEA] bg-[#FAFAFA] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label
                htmlFor="coowner-name"
                className="block text-[11.5px] font-medium text-[#303030] mb-1"
              >
                Partner name
              </label>
              <input
                id="coowner-name"
                type="text"
                data-testid="coowner-name-input"
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="e.g. Iftekhar Alam"
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>
            <div>
              <label
                htmlFor="coowner-email"
                className="block text-[11.5px] font-medium text-[#303030] mb-1"
              >
                Email / Login ID
              </label>
              <input
                id="coowner-email"
                type="email"
                data-testid="coowner-email-input"
                value={partnerEmail}
                onChange={(e) => setPartnerEmail(e.target.value)}
                placeholder="partner@gallerysports.club"
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>
            <div>
              <label
                htmlFor="coowner-phone"
                className="block text-[11.5px] font-medium text-[#303030] mb-1"
              >
                Phone
              </label>
              <input
                id="coowner-phone"
                type="text"
                data-testid="coowner-phone-input"
                value={partnerPhone}
                onChange={(e) => setPartnerPhone(e.target.value)}
                placeholder="+880 17..."
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#D4D4D4] bg-white text-[12.5px] text-[#1A1A1A] focus:outline-none focus:ring-2 focus:ring-[#005BD3]"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="submit"
                data-testid="save-coowner-btn"
                className="h-8 px-3.5 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12px] font-medium cursor-pointer"
              >
                Save partner
              </button>
            </div>
          </form>
        )}
      </section>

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
                Only Shoikot can change and save this role.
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
                data-testid="save-permissions-btn"
                onClick={handleSavePermissions}
                className="h-9 px-4 rounded-[8px] bg-[#1A1A1A] hover:bg-[#303030] text-white text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                Save permissions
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
            Edit includes viewing. Hidden areas do not appear in the Manager&apos;s menu.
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
              ? 'Example access before Shoikot saves.'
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
                Team &amp; Roles, settings, and billing never appear in the Manager&apos;s menu.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
