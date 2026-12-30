import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteClient,
  listAllClients,
  reorderClients,
  saveClient,
} from '../../cms/service';
import type { CmsClientRecord, PublishStatus } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_SELECT,
  Field,
  ImageUrlField,
  SectionCard,
  StatusBadge,
  slugifyValue,
} from './adminStyles';
import { MediaPickerModal } from './MediaPickerModal';

function createEmptyClient(nextSort: number): CmsClientRecord {
  return {
    id: '',
    name: '',
    industry: '',
    logo: null,
    logoAlt: '',
    logoFit: 'standard',
    adaptWhiteInkToDark: false,
    website: '',
    verified: false,
    featured: false,
    sortOrder: nextSort,
    status: 'draft',
  };
}

export function ClientsModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { refreshPublicContent } = useCms();
  const [items, setItems] = useState<CmsClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<CmsClientRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const list = await listAllClients();
      setItems(list);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to fetch clients from Firestore.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  const handleSave = async () => {
    if (!editing) return;
    const cleanId = slugifyValue(editing.id || editing.name);
    if (!cleanId || !editing.name.trim()) {
      onNotify('Client name and valid ID are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveClient({ ...editing, id: cleanId });
      await Promise.all([loadItems(), refreshPublicContent()]);
      setEditing(null);
      setIsNew(false);
      onNotify(`Saved client "${editing.name}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save client.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (client: CmsClientRecord) => {
    try {
      await deleteClient(client.id);
      await Promise.all([loadItems(), refreshPublicContent()]);
      onNotify(`Removed client "${client.name}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to delete client.',
        'error'
      );
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const reordered = [...items];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    const updated = reordered.map((item, idx) => ({ ...item, sortOrder: idx }));
    setItems(updated);
    try {
      await reorderClients(updated);
      await refreshPublicContent();
      onNotify('Client order updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed.', 'error');
      void loadItems();
    }
  };

  const filtered = items.filter((c) =>
    !search.trim()
      ? true
      : c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.industry.toLowerCase().includes(search.toLowerCase())
  );

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#111111]">
              {isNew ? 'Add Client' : `Edit Client: ${editing.name}`}
            </h2>
            <p className="text-xs text-[#6B6A64] mt-0.5">
              Client logos display in Selected Clients only when both Published and Verified + Featured are enabled.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setIsNew(false);
              }}
              className={ADMIN_BTN_SECONDARY}
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className={ADMIN_BTN_PRIMARY}
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Client'}
            </button>
          </div>
        </div>

        <SectionCard title="Client Profile & Logo Presentation">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Client Name" required>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          name: val,
                          id: isNew ? slugifyValue(val) : p.id,
                          logoAlt: p.logoAlt || `${val} logo`,
                        }
                      : p
                  );
                }}
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Client ID" required hint={isNew ? 'Auto-slug' : 'Document ID'}>
              <input
                type="text"
                disabled={!isNew}
                value={editing.id}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, id: slugifyValue(e.target.value) } : p))
                }
                className={`${ADMIN_INPUT} disabled:bg-[#F3F2EE]`}
              />
            </Field>
            <Field label="Industry / Sector">
              <input
                type="text"
                value={editing.industry}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, industry: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ImageUrlField
              label="Original Client Logo"
              value={editing.logo || ''}
              onChange={(url) =>
                setEditing((p) => (p ? { ...p, logo: url || null } : p))
              }
              onOpenPicker={() => setPickerOpen(true)}
            />
            <Field label="Logo Alt Text">
              <input
                type="text"
                value={editing.logoAlt}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, logoAlt: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Logo Framing Preset">
              <select
                value={editing.logoFit || 'standard'}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          logoFit: e.target.value as 'compact' | 'standard' | 'wide',
                        }
                      : p
                  )
                }
                className={ADMIN_SELECT}
              >
                <option value="compact">Compact (Square / Emblem)</option>
                <option value="standard">Standard</option>
                <option value="wide">Wide Wordmark</option>
              </select>
            </Field>
            <Field label="Website URL (Optional)">
              <input
                type="url"
                value={editing.website || ''}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, website: e.target.value } : p))
                }
                placeholder="https://..."
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Status">
              <select
                value={editing.status}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, status: e.target.value as PublishStatus } : p
                  )
                }
                className={ADMIN_SELECT}
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </Field>
          </div>

          <div className="flex flex-wrap gap-6 pt-2 border-t border-[#ECEBE6]">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={editing.verified}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, verified: e.target.checked } : p))
                }
                className="w-4 h-4 accent-[#111111]"
              />
              Verified Client Relationship & Original Logo Approved
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={editing.featured}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, featured: e.target.checked } : p))
                }
                className="w-4 h-4 accent-[#111111]"
              />
              Featured in Homepage Selected Clients
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.adaptWhiteInkToDark)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, adaptWhiteInkToDark: e.target.checked } : p
                  )
                }
                className="w-4 h-4 accent-[#111111]"
              />
              Adapt Pure-White Ink to Dark on Light Cards
            </label>
          </div>
        </SectionCard>

        <MediaPickerModal
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          defaultFolder="clients"
          onSelect={(url, alt) =>
            setEditing((p) =>
              p
                ? {
                    ...p,
                    logo: url,
                    logoAlt: alt || p.logoAlt || `${p.name} logo`,
                  }
                : p
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Clients ({items.length})
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Manage verified clients, original logo assets, framing presets, and Selected Clients visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setEditing(createEmptyClient(items.length));
          }}
          className={ADMIN_BTN_PRIMARY}
        >
          <Plus className="w-4 h-4" />
          Add Client
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-[#8E8D87] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search clients..."
          className={`${ADMIN_INPUT} pl-9`}
        />
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#ECEBE6] bg-[#FCFCFA] text-[11px] uppercase tracking-[0.08em] text-[#6B6A64]">
                <th className="py-3 px-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Client</th>
                <th className="py-3 px-4 font-semibold">Industry</th>
                <th className="py-3 px-4 font-semibold">Verified / Featured</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEBE6]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6B6A64]">
                    Loading clients...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6B6A64]">
                    No clients found.
                  </td>
                </tr>
              ) : (
                filtered.map((client, idx) => (
                  <tr key={client.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || Boolean(search)}
                          onClick={() => void handleMove(idx, -1)}
                          className="p-1 text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === filtered.length - 1 || Boolean(search)}
                          onClick={() => void handleMove(idx, 1)}
                          className="p-1 text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-8 rounded border border-[#E6E5E0] bg-[#F5F4F0] flex items-center justify-center overflow-hidden shrink-0">
                          {client.logo ? (
                            <img
                              src={client.logo}
                              alt={client.logoAlt || client.name}
                              className="max-w-full max-h-full object-contain p-1"
                            />
                          ) : (
                            <span className="text-[10px] text-[#8E8D87]">No Logo</span>
                          )}
                        </div>
                        <span className="font-medium text-[#111111]">{client.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5B5A55]">
                      {client.industry || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-2 text-xs">
                        {client.verified ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                          </span>
                        ) : (
                          <span className="text-[#8E8D87]">Unverified</span>
                        )}
                        {client.featured && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FFF8DF] border border-[#F3D878] text-[10px] font-semibold uppercase text-[#806000]">
                            Featured
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={client.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setEditing(client);
                          }}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(client)}
                          className={ADMIN_BTN_DANGER}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
