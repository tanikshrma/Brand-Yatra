import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BadgeCheck,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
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
  AdminCardSkeleton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  DataTableShell,
  Field,
  ImageUploadField,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  SelectInput,
  SideDrawer,
  StatusLabel,
  TextInput,
  ToggleSwitch,
  UnsavedChangesBanner,
  extractErrorMessage,
  slugify,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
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
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [editing, setEditing] = useState<CmsClientRecord | null>(null);
  const [baseline, setBaseline] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CmsClientRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isDirty = useMemo(
    () => Boolean(editing) && JSON.stringify(editing) !== baseline,
    [editing, baseline]
  );
  useUnsavedGuard(isDirty);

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

  const openEditor = (client: CmsClientRecord, creating: boolean) => {
    const cloned = structuredClone(client);
    setIsNew(creating);
    setEditing(cloned);
    setBaseline(JSON.stringify(cloned));
  };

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

  const handleReorder = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= clients.length) return;
    const a = clients[index];
    const b = clients[target];
    try {
      await Promise.all([
        saveClient(actor, { ...a, sortOrder: b.sortOrder }, false),
        saveClient(actor, { ...b, sortOrder: a.sortOrder }, false),
      ]);
      await refreshPublicContent({ bypassCache: true });
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Reorder failed.'), 'error');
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

  const counts = useMemo(
    () => ({
      all: clients.length,
      published: clients.filter((c) => c.status === 'published').length,
      draft: clients.filter((c) => c.status === 'draft').length,
    }),
    [clients]
  );

  const filtered = useMemo(() => {
    return clients.filter((c) => {
      const q = query.trim().toLowerCase();
      if (q && !c.name.toLowerCase().includes(q) && !c.industry.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      return true;
    });
  }, [clients, query, statusFilter]);

  const canReorder = statusFilter === 'all' && !query.trim();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients"
        description="Manage verified client logos, display ordering, logo fitting, and homepage marquee visibility."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyClient(clients.length + 1), true)}
            >
              <Plus className="w-4 h-4" />
              New Client
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search clients or industry…"
          className="flex-1 max-w-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedTabs
            value={statusFilter}
            onChange={setStatusFilter}
            tabs={[
              { id: 'all', label: 'All', count: counts.all },
              { id: 'published', label: 'Published', count: counts.published },
              { id: 'draft', label: 'Draft', count: counts.draft },
            ]}
          />
          <div
            className={`inline-flex items-center p-1 rounded-[4px] border ${t.border} ${
              t.isDark ? 'bg-[#101010]' : 'bg-[#EFEFEB]'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Logo gallery view"
              className={`p-1.5 rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`p-1.5 rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'table'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        viewMode === 'grid' ? <AdminCardSkeleton cards={8} /> : <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No clients found"
          description="Add a client logo or adjust your active filters."
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((client) => (
            <div key={client.id} className={`flex flex-col overflow-hidden ${t.surface}`}>
              <div className="h-28 bg-[#141414] flex items-center justify-center p-5 border-b border-[#242424]">
                {client.logo ? (
                  <img
                    src={client.logo}
                    alt={client.logoAlt || client.name}
                    referrerPolicy="no-referrer"
                    className="max-h-14 max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[12px] text-[#737373]">No logo uploaded</span>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col gap-3">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-[14px] font-semibold truncate ${t.text}`}>{client.name}</p>
                    <div className="flex items-center gap-1 shrink-0">
                      {client.verified && (
                        <BadgeCheck className="w-3.5 h-3.5 text-[#16A34A]" aria-label="Verified" />
                      )}
                      {client.featured && (
                        <Star className="w-3.5 h-3.5 text-[#D99B00] fill-[#F8C311]" aria-label="Featured" />
                      )}
                    </div>
                  </div>
                  <p className={`text-[12px] truncate ${t.textSubtle}`}>
                    {client.industry || 'Uncategorized'} · #{client.sortOrder}
                  </p>
                </div>
                <div className={`mt-auto pt-3 border-t ${t.border} flex items-center justify-between gap-2`}>
                  <StatusLabel status={client.status} />
                  <div className="flex items-center gap-1">
                    <AdminButton size="sm" variant="secondary" onClick={() => openEditor(client, false)}>
                      Edit
                    </AdminButton>
                    {isSuperAdmin && (
                      <AdminButton
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleteTarget(client)}
                        aria-label={`Delete ${client.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                      </AdminButton>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <DataTableShell>
          <table className="w-full text-left text-[13px]">
            <thead className={t.tableHeaderBg}>
              <tr className={`border-b ${t.border} text-[12px] ${t.textSubtle}`}>
                <th className="py-2.5 px-4 font-medium w-20">Order</th>
                <th className="py-2.5 px-4 font-medium">Client</th>
                <th className="py-2.5 px-4 font-medium">Industry</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((client, idx) => (
                <tr key={client.id} className={`transition-colors ${t.hoverBg}`}>
                  <td className="py-3 px-4 tabular-nums">
                    <div className="inline-flex items-center gap-1">
                      <span className={`text-[12px] w-5 ${t.textSubtle}`}>{client.sortOrder}</span>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, -1)}
                        disabled={idx === 0 || !canReorder}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311] cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, 1)}
                        disabled={idx === clients.length - 1 || !canReorder}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311] cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-9 rounded-[4px] bg-[#141414] flex items-center justify-center p-1 shrink-0">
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
                        <p className={`text-[12px] ${t.textSubtle}`}>
                          {client.verified ? 'Verified' : 'Unverified'}
                          {client.featured ? ' · Featured' : ''}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-[12.5px] ${t.textMuted}`}>{client.industry || '—'}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={client.status} />
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(client, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(client)}
                          aria-label={`Delete ${client.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                        </AdminButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}

      <SideDrawer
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
                <Upload className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Publish'}
              </AdminButton>
            </>
          )
        }
      >
        {editing && (
          <div className="space-y-5">
            <UnsavedChangesBanner
              visible={isDirty}
              onDiscard={() => setEditing(JSON.parse(baseline) as CmsClientRecord)}
              onSave={() => handleSave('draft')}
              saving={saving}
              saveLabel="Save Draft"
            />

            {editing.logo && (
              <div className="grid grid-cols-2 gap-3">
                <div className="h-20 rounded-[4px] bg-[#141414] border border-[#242424] flex flex-col items-center justify-center p-3 gap-1">
                  <img
                    src={editing.logo}
                    alt={editing.logoAlt || editing.name}
                    referrerPolicy="no-referrer"
                    className="max-h-10 max-w-full object-contain"
                  />
                  <span className="text-[10px] text-[#7A7A7A]">Dark surface</span>
                </div>
                <div className="h-20 rounded-[4px] bg-[#F7F7F5] border border-[#E5E5E2] flex flex-col items-center justify-center p-3 gap-1">
                  <img
                    src={editing.logo}
                    alt={editing.logoAlt || editing.name}
                    referrerPolicy="no-referrer"
                    className={`max-h-10 max-w-full object-contain ${
                      editing.adaptWhiteInkToDark ? 'invert' : ''
                    }`}
                  />
                  <span className="text-[10px] text-[#747474]">Light surface</span>
                </div>
              </div>
            )}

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
            <ImageUploadField
              label="Logo Image"
              value={editing.logo || ''}
              onChange={(next) => setEditing({ ...editing, logo: next })}
              onPick={() => setMediaOpen(true)}
              buttonLabel="Browse"
            />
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
      </SideDrawer>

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
