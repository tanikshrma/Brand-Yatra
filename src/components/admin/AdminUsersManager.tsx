import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, KeyRound, RefreshCw, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import {
  listAdminInvites,
  listAdmins,
  logActivity,
  subscribeAdminInvites,
  subscribeAdmins,
  updateAdminUser,
  type CmsActor,
} from '../../cms/repository';
import type { AdminInviteRecord, AdminRole, AdminUserRecord } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { auth } from '../../lib/firebase';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  DataTableShell,
  Field,
  Modal,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  SelectInput,
  StatusLabel,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  formatAdminDate,
  useAdminTheme,
  useToast,
} from './ui';

type AdminDirectoryStatus = 'Active' | 'Deactivated' | 'Pending Invitation' | 'Expired';

type AdminDirectoryRow =
  | {
      kind: 'admin';
      key: string;
      displayName: string;
      email: string;
      role: AdminRole;
      status: AdminDirectoryStatus;
      acceptedAtMs?: number;
      updatedAtMs: number;
      admin: AdminUserRecord;
    }
  | {
      kind: 'invite';
      key: string;
      displayName: string;
      email: string;
      role: AdminRole;
      status: AdminDirectoryStatus;
      updatedAtMs: number;
      expiresAtMs?: number;
      invite: AdminInviteRecord;
    };

function resolveInviteStatus(invite: AdminInviteRecord, nowMs: number): AdminDirectoryStatus {
  if (invite.status === 'accepted' || invite.acceptedByUid || invite.acceptedAtMs) return 'Active';
  if (invite.status === 'revoked') return 'Deactivated';
  if (invite.status === 'expired') return 'Expired';
  if (invite.expiresAtMs && invite.expiresAtMs <= nowMs) return 'Expired';
  if (!invite.active) return 'Deactivated';
  return 'Pending Invitation';
}

export function AdminUsersManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const { sendAdminPasswordReset } = useCms();

  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [invites, setInvites] = useState<AdminInviteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AdminDirectoryStatus>('all');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRole>('editor');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const stableActor = useMemo<CmsActor>(
    () => ({ uid: actor.uid, email: actor.email, role: actor.role }),
    [actor.uid, actor.email, actor.role]
  );

  const [editing, setEditing] = useState<AdminUserRecord | null>(null);
  const [syncingUid, setSyncingUid] = useState<string | null>(null);
  const [resettingAdmin, setResettingAdmin] = useState<AdminUserRecord | null>(null);
  const [sendingReset, setSendingReset] = useState(false);
  const [deletingInvite, setDeletingInvite] = useState<AdminInviteRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [adminsResult, invitesResult] = await Promise.allSettled([
        listAdmins(stableActor),
        listAdminInvites(stableActor),
      ]);

      const errs: string[] = [];
      if (adminsResult.status === 'fulfilled') {
        setAdmins(adminsResult.value);
      } else {
        errs.push(extractErrorMessage(adminsResult.reason, 'Unable to load registered administrators.'));
      }

      if (invitesResult.status === 'fulfilled') {
        setInvites(invitesResult.value);
      } else {
        errs.push(extractErrorMessage(invitesResult.reason, 'Unable to load administrator invitations.'));
      }

      if (errs.length > 0) {
        setError(errs.join(' '));
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load administrators.'));
    } finally {
      setLoading(false);
    }
  }, [stableActor, isSuperAdmin]);

  /* Real-time listeners so accepted or deleted invitations update automatically without manual reload */
  useEffect(() => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError(null);

    let adminsReady = false;
    let invitesReady = false;
    let adminsErr: string | null = null;
    let invitesErr: string | null = null;

    const syncStatus = () => {
      if (adminsReady && invitesReady) {
        setLoading(false);
      }
      const errs = [adminsErr, invitesErr].filter(Boolean) as string[];
      setError(errs.length > 0 ? errs.join(' ') : null);
    };

    const unsubAdmins = subscribeAdmins(
      stableActor,
      (items) => {
        adminsReady = true;
        adminsErr = null;
        setAdmins(items);
        syncStatus();
      },
      (err) => {
        adminsReady = true;
        adminsErr = extractErrorMessage(err, 'Unable to load registered administrators.');
        syncStatus();
      }
    );

    const unsubInvites = subscribeAdminInvites(
      stableActor,
      (items) => {
        invitesReady = true;
        invitesErr = null;
        setInvites(items);
        syncStatus();
      },
      (err) => {
        invitesReady = true;
        invitesErr = extractErrorMessage(err, 'Unable to load administrator invitations.');
        syncStatus();
      }
    );

    return () => {
      unsubAdmins();
      unsubInvites();
    };
  }, [stableActor, isSuperAdmin]);

  const rows = useMemo<AdminDirectoryRow[]>(() => {
    const nowMs = Date.now();
    const adminEmails = new Set<string>();
    const adminUids = new Set<string>();
    const bestAdminByKey = new Map<string, AdminUserRecord>();
    const combined: AdminDirectoryRow[] = [];

    for (const admin of admins) {
      const normalizedEmail = (admin.email || '').trim().toLowerCase();
      if (normalizedEmail) adminEmails.add(normalizedEmail);
      if (admin.uid) adminUids.add(admin.uid);
      const dedupeKey = normalizedEmail || admin.uid;
      const existing = bestAdminByKey.get(dedupeKey);
      const currentTs = admin.updatedAtMs || admin.createdAtMs || 0;
      const existingTs = existing ? existing.updatedAtMs || existing.createdAtMs || 0 : 0;
      if (
        !existing ||
        (admin.active && !existing.active) ||
        (admin.active === existing.active && currentTs > existingTs)
      ) {
        bestAdminByKey.set(dedupeKey, admin);
      }
    }

    /* Map accepted timestamps from adminInvites by UID and normalized email so admin rows preserve acceptance date */
    const acceptedAtByUid = new Map<string, number>();
    const acceptedAtByEmail = new Map<string, number>();
    for (const invite of invites) {
      const acceptedMs = invite.acceptedAtMs || 0;
      if (acceptedMs <= 0) continue;
      if (invite.acceptedByUid) {
        const prev = acceptedAtByUid.get(invite.acceptedByUid) || 0;
        if (acceptedMs > prev) acceptedAtByUid.set(invite.acceptedByUid, acceptedMs);
      }
      const normEmail = (invite.email || '').trim().toLowerCase();
      if (normEmail) {
        const prev = acceptedAtByEmail.get(normEmail) || 0;
        if (acceptedMs > prev) acceptedAtByEmail.set(normEmail, acceptedMs);
      }
    }

    for (const admin of bestAdminByKey.values()) {
      const normEmail = (admin.email || '').trim().toLowerCase();
      const acceptedAtMs =
        (admin.uid ? acceptedAtByUid.get(admin.uid) : undefined) ||
        (normEmail ? acceptedAtByEmail.get(normEmail) : undefined);
      combined.push({
        kind: 'admin',
        key: `admin:${admin.uid}`,
        displayName: admin.displayName,
        email: admin.email,
        role: admin.role,
        status: admin.active ? 'Active' : 'Deactivated',
        acceptedAtMs,
        updatedAtMs: admin.updatedAtMs || admin.createdAtMs || 0,
        admin,
      });
    }

    /* Deduplicate invites by normalized email using status priority so an accepted doc always wins over legacy pending duplicates */
    const statusRank: Record<AdminDirectoryStatus, number> = {
      Active: 4,
      'Pending Invitation': 3,
      Expired: 2,
      Deactivated: 1,
    };
    const bestInviteByEmail = new Map<
      string,
      { invite: AdminInviteRecord; status: AdminDirectoryStatus; updatedAtMs: number }
    >();

    for (const invite of invites) {
      const normalizedEmail = (invite.email || '').trim().toLowerCase();
      if (!normalizedEmail) continue;
      /* Once the invited user exists in admins (matched by email or acceptedByUid), show only their admin record */
      if (
        adminEmails.has(normalizedEmail) ||
        (invite.acceptedByUid && adminUids.has(invite.acceptedByUid))
      ) {
        continue;
      }

      const status = resolveInviteStatus(invite, nowMs);
      const updatedAtMs = invite.acceptedAtMs || invite.updatedAtMs || invite.createdAtMs || 0;
      const existing = bestInviteByEmail.get(normalizedEmail);
      if (
        !existing ||
        statusRank[status] > statusRank[existing.status] ||
        (statusRank[status] === statusRank[existing.status] && updatedAtMs > existing.updatedAtMs)
      ) {
        bestInviteByEmail.set(normalizedEmail, { invite, status, updatedAtMs });
      }
    }

    for (const [normalizedEmail, entry] of bestInviteByEmail.entries()) {
      combined.push({
        kind: 'invite',
        key: `invite:${entry.invite.id || normalizedEmail}`,
        displayName: entry.invite.displayName || normalizedEmail,
        email: normalizedEmail,
        role: entry.invite.role,
        status: entry.status,
        updatedAtMs: entry.updatedAtMs,
        expiresAtMs: entry.invite.expiresAtMs,
        invite: entry.invite,
      });
    }

    return combined.sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0));
  }, [admins, invites]);

  const statusCounts = useMemo(
    () => ({
      all: rows.length,
      Active: rows.filter((r) => r.status === 'Active').length,
      'Pending Invitation': rows.filter((r) => r.status === 'Pending Invitation').length,
      Expired: rows.filter((r) => r.status === 'Expired').length,
      Deactivated: rows.filter((r) => r.status === 'Deactivated').length,
    }),
    [rows]
  );

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !row.displayName.toLowerCase().includes(q) &&
        !row.email.toLowerCase().includes(q) &&
        !row.role.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      return true;
    });
  }, [rows, query, statusFilter]);

  if (!isSuperAdmin) {
    return (
      <AdminErrorState message="Access restricted. Only Super Administrators can manage administrator accounts and roles." />
    );
  }

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = inviteEmail.trim().toLowerCase();
    const cleanName = inviteName.trim();
    if (!cleanEmail || !cleanName) return;

    setInviteError(null);
    setSaving(true);
    try {
      const token = await auth?.currentUser?.getIdToken(true);
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const res = await fetch('/api/admin/invite', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          displayName: cleanName,
          email: cleanEmail,
          role: inviteRole,
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        email?: string;
        displayName?: string;
        role?: AdminRole;
        expiresAtMs?: number;
        emailDelivered?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok || data.emailDelivered !== true) {
        const msg =
          data?.message ||
          `Invitation email delivery failed (HTTP ${res.status}).`;
        setInviteError(msg);
        pushToast(msg, 'error');
        return;
      }

      const savedEmail = (data.email || cleanEmail).trim().toLowerCase();
      const nowMs = Date.now();
      setInvites((prev) => [
        {
          email: savedEmail,
          displayName: data.displayName || cleanName,
          role: data.role || inviteRole,
          active: true,
          invitedBy: actor.email,
          status: 'pending',
          expiresAtMs: data.expiresAtMs,
          emailDelivered: true,
          createdAtMs: nowMs,
          updatedAtMs: nowMs,
        },
        ...prev.filter((item) => item.email.trim().toLowerCase() !== savedEmail),
      ]);

      pushToast(
        data.message || `Invitation email sent to ${cleanEmail} as ${inviteRole}.`,
        'success'
      );
      setInviteOpen(false);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('editor');
      setInviteError(null);
      await load();
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to send administrator invitation.');
      setInviteError(msg);
      pushToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const syncServerClaims = async (uid: string) => {
    setSyncingUid(uid);
    try {
      const token = await auth?.currentUser?.getIdToken(true);
      if (!token) throw new Error('Session expired.');
      const res = await fetch('/api/admin/claims', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ uid }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
      } | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || `Claim sync failed (HTTP ${res.status}).`);
      }
      pushToast(data.message || 'Custom claims synced.', 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Failed to sync server custom claims.'), 'error');
    } finally {
      setSyncingUid(null);
    }
  };

  const handleDeleteInvite = async () => {
    if (!deletingInvite) return;
    const targetEmail = deletingInvite.email.trim().toLowerCase();
    setDeleting(true);
    try {
      const token = await auth?.currentUser?.getIdToken(true);
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const res = await fetch('/api/admin/invite-delete', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: targetEmail,
          ...(deletingInvite.id ? { docId: deletingInvite.id } : {}),
        }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        message?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || `Failed to delete invitation (HTTP ${res.status}).`);
      }

      setInvites((prev) =>
        prev.filter((item) => item.email.trim().toLowerCase() !== targetEmail)
      );
      pushToast(data.message || `Invitation request for ${targetEmail} deleted.`, 'success');
      setDeletingInvite(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Unable to delete invitation request.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleSaveAdmin = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateAdminUser(stableActor, editing.uid, {
        displayName: editing.displayName.trim(),
        role: editing.role,
        active: editing.active,
      });
      await syncServerClaims(editing.uid);
      pushToast(`Updated ${editing.email}.`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Update failed.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!resettingAdmin) return;
    const targetEmail = resettingAdmin.email.trim().toLowerCase();
    setSendingReset(true);
    try {
      await sendAdminPasswordReset(targetEmail);
      try {
        await logActivity(stableActor, {
          action: 'update',
          entityType: 'admin',
          entityId: resettingAdmin.uid,
          summary: `Sent Firebase password reset email to ${targetEmail}.`,
        });
      } catch {
        /* Do not fail reset feedback if non-critical audit log write encounters a transient issue */
      }
      pushToast(`Password reset email sent to ${targetEmail}.`, 'success');
      setResettingAdmin(null);
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      const msg =
        code === 'auth/too-many-requests'
          ? 'Too many reset requests. Please wait a few minutes before trying again.'
          : code === 'auth/operation-not-allowed'
            ? 'Email/Password sign-in is disabled in Firebase Authentication settings.'
            : code === 'auth/user-not-found'
              ? `No Firebase Authentication account was found for ${targetEmail}.`
              : extractErrorMessage(err, 'Unable to send password reset email.');
      pushToast(msg, 'error');
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Users & Roles"
        description="Super Admin only. Invite editors, manage active status, and synchronize server-side Firebase custom claims."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => {
                setInviteError(null);
                setInviteOpen(true);
              }}
            >
              <UserPlus className="w-4 h-4" />
              Invite Admin
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      {!loading && rows.length > 0 && (
        <div className="flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search name, email, or role…"
            className="flex-1 max-w-sm"
          />
          <SegmentedTabs
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { id: 'all', label: 'All', count: statusCounts.all },
              { id: 'Active', label: 'Active', count: statusCounts.Active },
              { id: 'Pending Invitation', label: 'Pending', count: statusCounts['Pending Invitation'] },
              { id: 'Expired', label: 'Expired', count: statusCounts.Expired },
              { id: 'Deactivated', label: 'Deactivated', count: statusCounts.Deactivated },
            ]}
          />
        </div>
      )}

      {loading ? (
        <AdminLoadingRows rows={4} />
      ) : filteredRows.length === 0 ? (
        <AdminEmptyState
          title={rows.length === 0 ? 'No admin records found' : 'No matching administrators'}
          description={
            rows.length === 0
              ? 'Invite a verified team member to grant CMS access.'
              : 'Try adjusting your search or status filter.'
          }
        />
      ) : (
        <DataTableShell>
          <table className="w-full text-left text-[13px]">
            <thead className={t.tableHeaderBg}>
              <tr className={`border-b ${t.border} text-[12px] ${t.textSubtle}`}>
                <th className="py-2.5 px-5 font-medium">Administrator</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Accepted</th>
                <th className="py-2.5 px-4 font-medium">Updated</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filteredRows.map((row) => (
                <tr key={row.key} className={`transition-colors ${t.hoverBg}`}>
                  <td className="py-3 px-5">
                    <p className={`font-medium ${t.text}`}>{row.displayName}</p>
                    <p className={`text-xs ${t.textSubtle}`}>{row.email}</p>
                  </td>
                  <td className={`py-3 px-4 text-xs font-mono ${t.textMuted}`}>{row.role}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={row.status} />
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums ${t.textSubtle}`}>
                    {row.kind === 'admin' && row.acceptedAtMs
                      ? formatAdminDate(row.acceptedAtMs)
                      : '—'}
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums ${t.textSubtle}`}>
                    {formatAdminDate(row.updatedAtMs)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    {row.kind === 'admin' ? (
                      <div className="inline-flex items-center gap-1.5">
                        {row.admin.active && (
                          <AdminButton
                            size="sm"
                            variant="secondary"
                            onClick={() => setResettingAdmin(row.admin)}
                            disabled={sendingReset && resettingAdmin?.uid === row.admin.uid}
                            title={`Send password reset email to ${row.email}`}
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            Reset Password
                          </AdminButton>
                        )}
                        <AdminButton
                          size="sm"
                          variant="secondary"
                          onClick={() => syncServerClaims(row.admin.uid)}
                          disabled={syncingUid === row.admin.uid}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {syncingUid === row.admin.uid ? 'Syncing…' : 'Sync Claims'}
                        </AdminButton>
                        <AdminButton
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditing(structuredClone(row.admin))}
                        >
                          Manage
                        </AdminButton>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-3">
                        <span className={`text-xs ${t.textSubtle}`}>
                          {row.status === 'Pending Invitation'
                            ? row.expiresAtMs
                              ? `Expires ${formatAdminDate(row.expiresAtMs)}`
                              : 'Awaiting acceptance'
                            : row.status === 'Expired'
                              ? 'Invitation expired'
                              : row.status === 'Active'
                                ? 'Accepted'
                                : 'Inactive invite'}
                        </span>
                        {row.status !== 'Active' && (
                          <AdminButton
                            size="sm"
                            variant="secondary"
                            onClick={() => setDeletingInvite(row.invite)}
                            disabled={deleting && deletingInvite?.email === row.invite.email}
                            className="text-[#F87171] hover:text-[#FCA5A5]"
                            aria-label={`Delete invitation for ${row.email}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </AdminButton>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      <Modal
        open={inviteOpen}
        title="Invite Administrator"
        onClose={() => {
          setInviteError(null);
          setInviteOpen(false);
        }}
        size="sm"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <Field label="Display Name" required>
            <TextInput
              required
              value={inviteName}
              onChange={(e) => {
                setInviteError(null);
                setInviteName(e.target.value);
              }}
            />
          </Field>
          <Field label="Verified Email Address" required>
            <TextInput
              required
              type="email"
              value={inviteEmail}
              onChange={(e) => {
                setInviteError(null);
                setInviteEmail(e.target.value);
              }}
            />
          </Field>
          <Field label="Role">
            <SelectInput
              value={inviteRole}
              onChange={(e) => {
                setInviteError(null);
                setInviteRole(e.target.value as AdminRole);
              }}
            >
              <option value="editor">Editor (no permanent delete / no admin management)</option>
              <option value="super_admin">Super Admin (full access)</option>
            </SelectInput>
          </Field>
          {inviteError && (
            <div
              role="alert"
              className={`flex items-start gap-2.5 p-3 rounded-[4px] border text-[12px] leading-relaxed ${
                t.isDark
                  ? 'border-[#DC2626]/40 bg-[#DC2626]/10 text-[#FCA5A5]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
              <span>{inviteError}</span>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <AdminButton
              variant="secondary"
              onClick={() => {
                setInviteError(null);
                setInviteOpen(false);
              }}
            >
              Cancel
            </AdminButton>
            <AdminButton type="submit" variant="primary" disabled={saving}>
              {saving ? 'Sending Invite…' : 'Send Invite'}
            </AdminButton>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editing)}
        title={editing ? `Manage ${editing.email}` : 'Manage Admin'}
        onClose={() => setEditing(null)}
        size="sm"
        footer={
          editing && (
            <>
              <AdminButton variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </AdminButton>
              <AdminButton variant="primary" onClick={handleSaveAdmin} disabled={saving}>
                {saving ? 'Saving…' : 'Save & Sync Claims'}
              </AdminButton>
            </>
          )
        }
      >
        {editing && (
          <div className="space-y-4">
            <Field label="Display Name">
              <TextInput
                value={editing.displayName}
                onChange={(e) => setEditing({ ...editing, displayName: e.target.value })}
              />
            </Field>
            <Field label="Role">
              <SelectInput
                value={editing.role}
                disabled={editing.uid === stableActor.uid}
                onChange={(e) => setEditing({ ...editing, role: e.target.value as AdminRole })}
              >
                <option value="editor">Editor</option>
                <option value="super_admin">Super Admin</option>
              </SelectInput>
            </Field>
            <ToggleSwitch
              label="Account Active"
              description="Deactivating immediately blocks CMS access and revokes claims on sync."
              checked={editing.active}
              disabled={editing.uid === stableActor.uid}
              onChange={(active) => setEditing({ ...editing, active })}
            />
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(resettingAdmin)}
        title="Send Password Reset Email"
        message={
          resettingAdmin
            ? `Send a secure Firebase Authentication password reset link to ${resettingAdmin.email}? For security, administrator passwords are never stored or visible in the Admin Console.`
            : ''
        }
        confirmLabel="Send Reset Email"
        busy={sendingReset}
        onConfirm={handleSendPasswordReset}
        onCancel={() => {
          if (!sendingReset) setResettingAdmin(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingInvite)}
        title="Delete Invitation Request"
        message={
          deletingInvite
            ? `Permanently delete the administrator invitation for ${deletingInvite.email}? The existing invitation link will immediately stop working, and you can send a new invite later.`
            : ''
        }
        confirmLabel="Delete Request"
        busy={deleting}
        onConfirm={handleDeleteInvite}
        onCancel={() => {
          if (!deleting) setDeletingInvite(null);
        }}
      />
    </div>
  );
}
