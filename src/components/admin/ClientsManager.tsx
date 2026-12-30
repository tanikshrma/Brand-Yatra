import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import {
  deleteClient,
  listAllClients,
  saveClient,
  type CmsActor,
} from '../../cms/repository';
import type { CmsClientRecord } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { MediaPickerModal } from './MediaPickerModal';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  Field,
  Modal,
  SectionHeader,
  SelectInput,
  StatusLabel,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  slugify,
  useAdminTheme,
  useToast,
} from './ui';

function makeEmptyClient(nextOrder: number): CmsClientRecord {
  return {
    id: '',
    name: '',
    industry: '',
    logo: '',
    logoAlt: '',
    logoFit: 'standard',
    adaptWhiteInkToDark: false,
    website: '',
    verified: false,
    featured: false,
    sortOrder: nextOrder,
    status: 'draft',
  };
}

export function ClientsManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [clients, setClients] = useState<CmsClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const [editing, setEditing] = useState<CmsClientRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CmsClientRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setClients(await listAllClients());
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load clients.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (nextStatus?: 'draft' | 'published') => {
    if (!editing) return;
    const cleanId = slugify(editing.id || editing.name);
    if (!cleanId || !editing.name.trim()) {
      pushToast('Client name and ID are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: CmsClientRecord = {
        ...editing,
        id: cleanId,
        name: editing.name.trim(),
        logoAlt: editing.logoAlt.trim() || `${editing.name.trim()} logo`,
        status: nextStatus || editing.status,
      };
      await saveClient(actor, payload, isNew);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Client "${payload.name}" saved (${payload.status}).`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save client.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setDeleting(true);
    try {
      await deleteClient(actor, deleteTarget.id);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Deleted client "${deleteTarget.name}".`, 'success');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      const q = query.trim().toLowerCase();
      if (q && !c.name.toLowerCase().includes(q) && !c.industry.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      return true;
    });
  }, [clients, query, statusFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Clients"
        description="Manage verified client logos, display ordering, logo fitting, and visibility."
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
                setIsNew(true);
                setEditing(makeEmptyClient(clients.length + 1));
              }}
            >
              <Plus className="w-4 h-4" />
              New Client
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSubtle}`} />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients or industry…"
            className="pl-9"
          />
        </div>
        <SelectInput
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'published' | 'draft')}
          className="w-auto"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </SelectInput>
      </div>

      {loading ? (
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No clients found"
          description="Add a client logo or adjust your active filters."
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-5 font-medium">Client</th>
                <th className="py-3 px-4 font-medium">Industry</th>
                <th className="py-3 px-4 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((client) => (
                <tr key={client.id} className={t.hoverBg}>
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-9 bg-[#1A1A1A] flex items-center justify-center p-1 shrink-0">
                        {client.logo ? (
                          <img
                            src={client.logo}
                            alt={client.logoAlt || client.name}
                            referrerPolicy="no-referrer"
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <span className="text-[10px] text-[#737373]">No logo</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className={`font-medium truncate ${t.text}`}>{client.name}</p>
                        <p className={`text-xs ${t.textSubtle}`}>
                          {client.verified ? 'Verified' : 'Unverified'}
                          {client.featured ? ' · Featured' : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-xs ${t.textMuted}`}>{client.industry || '—'}</td>
                  <td className={`py-3 px-4 tabular-nums text-xs ${t.textMuted}`}>{client.sortOrder}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={client.status} />
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setIsNew(false);
                          setEditing(structuredClone(client));
                        }}
                      >
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(client)}>
                          <Trash2 className="w-3.5 h-3.5 text-[#F87171]" />
                        </AdminButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        title={isNew ? 'New Client' : `Edit Client: ${editing?.name || ''}`}
        onClose={() => setEditing(null)}
        size="md"
        footer={
          editing && (
            <>
              <AdminButton variant="secondary" onClick={() => handleSave('draft')} disabled={saving}>
                Save Draft
              </AdminButton>
              <AdminButton variant="primary" onClick={() => handleSave('published')} disabled={saving}>
                <Upload className="w-4 h-4" />
                {saving ? 'Saving…' : 'Publish'}
              </AdminButton>
            </>
          )
        }
      >
        {editing && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Client Name" required>
                <TextInput
                  value={editing.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setEditing({
                      ...editing,
                      name,
                      ...(isNew && !editing.id ? { id: slugify(name) } : {}),
                    });
                  }}
                />
              </Field>
              <Field label="Client ID" required>
                <TextInput
                  value={editing.id}
                  disabled={!isNew}
                  onChange={(e) => setEditing({ ...editing, id: slugify(e.target.value) })}
                />
              </Field>
              <Field label="Industry">
                <TextInput
                  value={editing.industry}
                  onChange={(e) => setEditing({ ...editing, industry: e.target.value })}
                />
              </Field>
              <Field label="Website URL">
                <TextInput
                  value={editing.website || ''}
                  onChange={(e) => setEditing({ ...editing, website: e.target.value })}
                  placeholder="https://..."
                />
              </Field>
            </div>
            <Field label="Logo URL">
              <div className="flex gap-2">
                <TextInput
                  value={editing.logo || ''}
                  onChange={(e) => setEditing({ ...editing, logo: e.target.value })}
                />
                <AdminButton variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
                  Upload
                </AdminButton>
              </div>
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Logo Fit">
                <SelectInput
                  value={editing.logoFit || 'standard'}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      logoFit: e.target.value as 'compact' | 'standard' | 'wide',
                    })
                  }
                >
                  <option value="compact">Compact</option>
                  <option value="standard">Standard</option>
                  <option value="wide">Wide</option>
                </SelectInput>
              </Field>
              <Field label="Sort Order">
                <TextInput
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>
            <div className="space-y-3 pt-2">
              <ToggleSwitch
                label="Verified Partner"
                checked={editing.verified}
                onChange={(verified) => setEditing({ ...editing, verified })}
              />
              <ToggleSwitch
                label="Featured in Marquee"
                checked={editing.featured}
                onChange={(featured) => setEditing({ ...editing, featured })}
              />
              <ToggleSwitch
                label="Invert White Logo for Light Surfaces"
                checked={Boolean(editing.adaptWhiteInkToDark)}
                onChange={(adaptWhiteInkToDark) =>
                  setEditing({ ...editing, adaptWhiteInkToDark })
                }
              />
            </div>
          </div>
        )}
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        actor={actor}
        defaultFolder="brand-yatra/clients"
        onClose={() => setMediaOpen(false)}
        onSelect={(asset) => {
          if (editing) {
            setEditing({
              ...editing,
              logo: asset.url,
              logoAlt: editing.logoAlt || asset.altText,
            });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Client"
        message={`Permanently delete client "${deleteTarget?.name || ''}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
