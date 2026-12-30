import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw, Shield, Trash2, UserPlus } from 'lucide-react';
import {
  deleteAdminInvite,
  deleteAdminUser,
  listAdminInvites,
  listAdmins,
  syncAdminClaimsOnServer,
  updateAdminUser,
  upsertAdminInvite,
} from '../../cms/service';
import type {
  AdminInviteRecord,
  AdminRole,
  AdminUserRecord,
} from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { auth } from '../../lib/firebase';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_SELECT,
  Field,
  SectionCard,
  StatusBadge,
  formatDateShort,
} from './adminStyles';

export function AdminUsersModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { adminProfile, isSuperAdmin, firebaseUser } = useCms();
  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [invites, setInvites] = useState<AdminInviteRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRole>('editor');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [adminList, inviteList] = await Promise.all([
        listAdmins(),
        isSuperAdmin ? listAdminInvites() : Promise.resolve([]),
      ]);
      setAdmins(adminList);
      setInvites(inviteList);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to load admin users.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [isSuperAdmin]);

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSubmitting(true);
    try {
      await upsertAdminInvite({
        email: inviteEmail,
        displayName: inviteName || inviteEmail,
        role: inviteRole,
        active: true,
        invitedBy: firebaseUser?.email || 'super_admin',
      });
      setInviteEmail('');
      setInviteName('');
      setInviteRole('editor');
      await loadData();
      onNotify('Pre-authorized admin invite saved. User gains access upon signing in with that verified email.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to create admin invite.',
        'error'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const syncClaimsWithFeedback = async (uid: string, successLabel: string) => {
    const idToken = await auth?.currentUser?.getIdToken().catch(() => null);
    if (!idToken) {
      onNotify(`${successLabel} (Sign in again to sync custom claims.)`);
      return;
    }
    const sync = await syncAdminClaimsOnServer(idToken, uid);
    if (sync.ok) {
      onNotify(`${successLabel} Custom claims synced.`);
    } else {
      onNotify(`${successLabel} Note: ${sync.message}`, 'error');
    }
  };

  const handleToggleRole = async (user: AdminUserRecord, nextRole: AdminRole) => {
    try {
      await updateAdminUser(user.uid, { role: nextRole });
      await loadData();
      await syncClaimsWithFeedback(
        user.uid,
        `Updated role for ${user.email} to ${nextRole}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Role update failed.', 'error');
    }
  };

  const handleToggleActive = async (user: AdminUserRecord) => {
    if (user.uid === adminProfile?.uid) {
      onNotify('You cannot deactivate your own active Super Admin account.', 'error');
      return;
    }
    try {
      await updateAdminUser(user.uid, { active: !user.active });
      await loadData();
      await syncClaimsWithFeedback(
        user.uid,
        `${user.email} ${user.active ? 'deactivated' : 'reactivated'}.`
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Status update failed.',
        'error'
      );
    }
  };

  const handleRemoveAdmin = async (user: AdminUserRecord) => {
    if (user.uid === adminProfile?.uid) {
      onNotify('You cannot remove your own administrator record.', 'error');
      return;
    }
    try {
      await deleteAdminUser(user.uid);
      await loadData();
      await syncClaimsWithFeedback(
        user.uid,
        `Removed administrator ${user.email}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to remove admin.', 'error');
    }
  };

  const handleRevokeInvite = async (email: string) => {
    try {
      await deleteAdminInvite(email);
      await loadData();
      onNotify(`Revoked invite for ${email}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to revoke invite.',
        'error'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Admin Users & Access Control
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Public registration is strictly disabled. Only Super Admins can authorize new CMS team members.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className={ADMIN_BTN_SECONDARY}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {isSuperAdmin && (
        <SectionCard
          title="Pre-Authorize New Administrator"
          subtitle="Add a verified email address below. When that person signs in via Google or Email/Password on /admin, their admin profile activates automatically."
        >
          <form
            onSubmit={handleCreateInvite}
            className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <Field label="Admin Email" required>
              <input
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@brandyatra.com"
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Display Name">
              <input
                type="text"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="Full Name"
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Role">
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as AdminRole)}
                className={ADMIN_SELECT}
              >
                <option value="editor">Editor (Manage CMS Content & Leads)</option>
                <option value="super_admin">Super Admin (Full Access + Users)</option>
              </select>
            </Field>
            <button
              type="submit"
              disabled={submitting}
              className={`${ADMIN_BTN_PRIMARY} w-full`}
            >
              <UserPlus className="w-4 h-4" />
              {submitting ? 'Authorizing...' : 'Authorize Email'}
            </button>
          </form>
        </SectionCard>
      )}

      {/* Active Admin Accounts */}
      <div className={`${ADMIN_CARD} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#ECEBE6] bg-[#FCFCFA] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#111111]">
            Registered Administrators ({admins.length})
          </h3>
          <span className="inline-flex items-center gap-1 text-xs text-[#6B6A64]">
            <Shield className="w-3.5 h-3.5 text-[#D4A300]" />
            Firestore Enforced RBAC
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#ECEBE6] bg-[#FCFCFA] text-[11px] uppercase tracking-[0.08em] text-[#6B6A64]">
                <th className="py-3 px-4 font-semibold">Administrator</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Added</th>
                {isSuperAdmin && (
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEBE6]">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#6B6A64]">
                    Loading administrator directory...
                  </td>
                </tr>
              ) : (
                admins.map((u) => {
                  const isSelf = u.uid === adminProfile?.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#111111]">
                          {u.displayName || 'Admin'}{' '}
                          {isSelf && (
                            <span className="ml-1 text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[#FFF8DF] text-[#806000]">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#6B6A64]">{u.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        {isSuperAdmin && !isSelf ? (
                          <select
                            value={u.role}
                            onChange={(e) =>
                              void handleToggleRole(u, e.target.value as AdminRole)
                            }
                            className={`${ADMIN_SELECT} w-auto py-1 text-xs`}
                          >
                            <option value="editor">editor</option>
                            <option value="super_admin">super_admin</option>
                          </select>
                        ) : (
                          <span className="text-xs font-mono text-[#111111]">
                            {u.role}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={u.active ? 'active' : 'archived'} />
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5B5A55]">
                        {formatDateShort(u.createdAtMs)}
                      </td>
                      {isSuperAdmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {!isSelf && (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleToggleActive(u)}
                                className={ADMIN_BTN_SECONDARY}
                              >
                                {u.active ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveAdmin(u)}
                                className={ADMIN_BTN_DANGER}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pending / Active Invites */}
      {isSuperAdmin && (
        <div className={`${ADMIN_CARD} overflow-hidden`}>
          <div className="px-5 py-3.5 border-b border-[#ECEBE6] bg-[#FCFCFA]">
            <h3 className="text-sm font-semibold text-[#111111]">
              Pre-Authorized Invites ({invites.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#ECEBE6] bg-[#FCFCFA] text-[11px] uppercase tracking-[0.08em] text-[#6B6A64]">
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold">Invited By</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEBE6]">
                {invites.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-[#6B6A64]">
                      No pre-authorized invites created.
                    </td>
                  </tr>
                ) : (
                  invites.map((inv) => (
                    <tr key={inv.email} className="hover:bg-[#FAF9F6]">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#111111]">
                          {inv.displayName}
                        </p>
                        <p className="text-xs text-[#6B6A64]">{inv.email}</p>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{inv.role}</td>
                      <td className="py-3 px-4 text-xs text-[#5B5A55]">
                        {inv.invitedBy}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => void handleRevokeInvite(inv.email)}
                          className={ADMIN_BTN_DANGER}
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Revoke
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
