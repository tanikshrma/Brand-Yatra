import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import {
  listAdmins,
  updateAdminUser,
  type CmsActor,
} from '../../cms/repository';
import type { AdminRole, AdminUserRecord } from '../../cms/types';
import { auth } from '../../lib/firebase';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  Field,
  Modal,
  SectionHeader,
  SelectInput,
  StatusLabel,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  formatAdminDate,
  useAdminTheme,
  useToast,
} from './ui';

export function AdminUsersManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [admins, setAdmins] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AdminRole>('editor');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<AdminUserRecord | null>(null);
  const [syncingUid, setSyncingUid] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      setAdmins(await listAdmins(actor));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load administrators.'));
    } finally {
      setLoading(false);
    }
  }, [actor, isSuperAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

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

      pushToast(
        data.message || `Invitation email sent to ${cleanEmail} as ${inviteRole}.`,
        'success'
      );
      setInviteOpen(false);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('editor');
      setInviteError(null);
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

  const handleSaveAdmin = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await updateAdminUser(actor, editing.uid, {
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

  return (
    <div className="space-y-6">
      <SectionHeader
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

      {loading ? (
        <AdminLoadingRows rows={4} />
      ) : admins.length === 0 ? (
        <AdminEmptyState
          title="No admin records found"
          description="Invite a verified team member to grant CMS access."
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-5 font-medium">Administrator</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Updated</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {admins.map((admin) => (
                <tr key={admin.uid} className={t.hoverBg}>
                  <td className="py-3 px-5">
                    <p className={`font-medium ${t.text}`}>{admin.displayName}</p>
                    <p className={`text-xs ${t.textSubtle}`}>{admin.email}</p>
                  </td>
                  <td className={`py-3 px-4 text-xs font-mono ${t.textMuted}`}>{admin.role}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={admin.active ? 'active' : 'inactive'} />
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums ${t.textSubtle}`}>
                    {formatAdminDate(admin.updatedAtMs)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => syncServerClaims(admin.uid)}
                        disabled={syncingUid === admin.uid}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {syncingUid === admin.uid ? 'Syncing…' : 'Sync Claims'}
                      </AdminButton>
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => setEditing(structuredClone(admin))}
                      >
                        Manage
                      </AdminButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
              className="flex items-start gap-2.5 p-3 border border-[#DC2626]/40 bg-[#DC2626]/10 text-xs text-[#FCA5A5] leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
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
                disabled={editing.uid === actor.uid}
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
              disabled={editing.uid === actor.uid}
              onChange={(active) => setEditing({ ...editing, active })}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
