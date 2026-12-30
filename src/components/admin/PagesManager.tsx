import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Plus, RefreshCw, Save, Search, Trash2, Upload } from 'lucide-react';
import {
  deletePage,
  getPageDraft,
  listAllPages,
  savePage,
  savePageDraft,
  type CmsActor,
} from '../../cms/repository';
import type { PageRecord, PageSectionRecord } from '../../cms/types';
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
  TextArea,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  formatAdminDate,
  slugify,
  useAdminTheme,
  useToast,
} from './ui';

function makeEmptyPage(): PageRecord {
  return {
    slug: '',
    title: '',
    description: '',
    status: 'draft',
    sections: [],
    seoTitle: '',
    seoDescription: '',
    canonicalUrl: '',
    ogImage: '',
  };
}

export function PagesManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [pages, setPages] = useState<PageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const [editing, setEditing] = useState<PageRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PageRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPages(await listAllPages());
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load website pages.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = async (page: PageRecord) => {
    setIsNew(false);
    try {
      const draft = await getPageDraft(page.slug);
      if (draft) {
        setEditing({
          ...page,
          title: draft.title,
          description: draft.description,
          sections: draft.sections,
          seoTitle: draft.seoTitle,
          seoDescription: draft.seoDescription,
          canonicalUrl: draft.canonicalUrl || '',
          ogImage: draft.ogImage || '',
        });
        pushToast('Loaded saved draft changes.', 'info');
        return;
      }
    } catch {
      /* Fallback to published record if no draft exists */
    }
    setEditing({ ...page, sections: page.sections.map((s) => ({ ...s })) });
  };

  const handleSaveDraft = async () => {
    if (!editing) return;
    const cleanSlug = slugify(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim()) {
      pushToast('Title and slug are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await savePageDraft(actor, {
        slug: cleanSlug,
        title: editing.title.trim(),
        description: editing.description.trim(),
        sections: editing.sections,
        seoTitle: editing.seoTitle.trim(),
        seoDescription: editing.seoDescription.trim(),
        ...(editing.canonicalUrl?.trim() ? { canonicalUrl: editing.canonicalUrl.trim() } : {}),
        ...(editing.ogImage?.trim() ? { ogImage: editing.ogImage.trim() } : {}),
      });
      pushToast(`Draft saved for "/${cleanSlug}".`, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save page draft.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (nextStatus: 'published' | 'draft') => {
    if (!editing) return;
    const cleanSlug = slugify(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim()) {
      pushToast('Title and slug are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      await savePage(
        actor,
        {
          ...editing,
          slug: cleanSlug,
          title: editing.title.trim(),
          status: nextStatus,
        },
        isNew
      );
      pushToast(
        nextStatus === 'published'
          ? `Page "/${cleanSlug}" published.`
          : `Page "/${cleanSlug}" saved as draft.`,
        'success'
      );
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save page.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setDeleting(true);
    try {
      await deletePage(actor, deleteTarget.slug);
      pushToast(`Deleted page "/${deleteTarget.slug}".`, 'success');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const addSection = () => {
    if (!editing) return;
    const next: PageSectionRecord = {
      id: `section-${Date.now()}`,
      type: 'content',
      label: `Section ${editing.sections.length + 1}`,
      enabled: true,
      order: editing.sections.length + 1,
      content: {},
    };
    setEditing({ ...editing, sections: [...editing.sections, next] });
  };

  const filtered = useMemo(() => {
    return pages.filter((p) => {
      const q = query.trim().toLowerCase();
      if (q && !p.title.toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });
  }, [pages, query, statusFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Website Pages"
        description="Manage page-level metadata, sections, SEO tags, and isolated drafts before publishing."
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
                setEditing(makeEmptyPage());
              }}
            >
              <Plus className="w-4 h-4" />
              New Page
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
            placeholder="Search pages by title or slug…"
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
        <AdminLoadingRows rows={5} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No website pages found"
          description="Create a page record or run the seed script once ready to populate canonical routes."
          action={
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => {
                setIsNew(true);
                setEditing(makeEmptyPage());
              }}
            >
              Create Page
            </AdminButton>
          }
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-5 font-medium">Page</th>
                <th className="py-3 px-4 font-medium">Sections</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Updated</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((page) => (
                <tr key={page.slug} className={t.hoverBg}>
                  <td className="py-3 px-5">
                    <p className={`font-medium ${t.text}`}>{page.title}</p>
                    <p className={`text-xs font-mono ${t.textSubtle}`}>/{page.slug}</p>
                  </td>
                  <td className={`py-3 px-4 tabular-nums ${t.textMuted}`}>{page.sections?.length || 0}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={page.status} />
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums ${t.textSubtle}`}>
                    {formatAdminDate(page.updatedAtMs)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(page)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(page)}>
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

      {/* Editor Modal */}
      <Modal
        open={Boolean(editing)}
        title={isNew ? 'Create Website Page' : `Edit Page: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/${editing.slug}` : undefined}
        onClose={() => setEditing(null)}
        size="lg"
        footer={
          editing && (
            <>
              <AdminButton variant="secondary" onClick={() => setPreviewing(true)}>
                <Eye className="w-4 h-4" />
                Preview
              </AdminButton>
              {!isNew && (
                <AdminButton variant="secondary" onClick={handleSaveDraft} disabled={saving}>
                  <Save className="w-4 h-4" />
                  Save Draft
                </AdminButton>
              )}
              <AdminButton variant="secondary" onClick={() => handlePublish('draft')} disabled={saving}>
                Unpublish
              </AdminButton>
              <AdminButton variant="primary" onClick={() => handlePublish('published')} disabled={saving}>
                <Upload className="w-4 h-4" />
                {saving ? 'Saving…' : 'Publish'}
              </AdminButton>
            </>
          )
        }
      >
        {editing && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Page Title" required>
                <TextInput
                  value={editing.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setEditing({
                      ...editing,
                      title,
                      ...(isNew && !editing.slug ? { slug: slugify(title) } : {}),
                    });
                  }}
                />
              </Field>
              <Field label="Slug" required hint="lowercase-with-hyphens">
                <TextInput
                  value={editing.slug}
                  disabled={!isNew}
                  onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })}
                />
              </Field>
            </div>
            <Field label="Page Description">
              <TextArea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="SEO Title">
                <TextInput
                  value={editing.seoTitle}
                  onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                />
              </Field>
              <Field label="OG Image URL">
                <div className="flex gap-2">
                  <TextInput
                    value={editing.ogImage || ''}
                    onChange={(e) => setEditing({ ...editing, ogImage: e.target.value })}
                  />
                  <AdminButton variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
                    Pick
                  </AdminButton>
                </div>
              </Field>
            </div>
            <Field label="SEO Meta Description">
              <TextArea
                rows={2}
                value={editing.seoDescription}
                onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
              />
            </Field>
            <Field label="Canonical URL (optional)">
              <TextInput
                value={editing.canonicalUrl || ''}
                onChange={(e) => setEditing({ ...editing, canonicalUrl: e.target.value })}
                placeholder="https://brandyatra.com/..."
              />
            </Field>

            <div className={`pt-4 border-t ${t.border} space-y-3`}>
              <div className="flex items-center justify-between">
                <p className={`text-sm font-medium ${t.text}`}>Page Sections ({editing.sections.length})</p>
                <AdminButton variant="secondary" size="sm" onClick={addSection}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Section
                </AdminButton>
              </div>
              {editing.sections.map((sec, idx) => (
                <div key={sec.id} className={`p-3.5 flex flex-col sm:flex-row sm:items-center gap-3 ${t.surfaceAlt} border ${t.border}`}>
                  <TextInput
                    value={sec.label}
                    onChange={(e) => {
                      const next = [...editing.sections];
                      next[idx] = { ...sec, label: e.target.value };
                      setEditing({ ...editing, sections: next });
                    }}
                    className="flex-1"
                  />
                  <TextInput
                    value={sec.type}
                    onChange={(e) => {
                      const next = [...editing.sections];
                      next[idx] = { ...sec, type: e.target.value };
                      setEditing({ ...editing, sections: next });
                    }}
                    className="w-full sm:w-36"
                  />
                  <ToggleSwitch
                    label="Visible"
                    checked={sec.enabled}
                    onChange={(val) => {
                      const next = [...editing.sections];
                      next[idx] = { ...sec, enabled: val };
                      setEditing({ ...editing, sections: next });
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        sections: editing.sections.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-xs text-[#F87171] hover:underline shrink-0"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={previewing} title="Page Preview" onClose={() => setPreviewing(false)} size="md">
        {editing && (
          <div className="space-y-4">
            <div>
              <p className={`text-xs font-mono ${t.textSubtle}`}>/{editing.slug}</p>
              <h4 className={`font-heading text-3xl mt-1 ${t.text}`}>{editing.title}</h4>
              <p className={`text-sm mt-2 ${t.textMuted}`}>{editing.description}</p>
            </div>
            <div className={`p-4 border ${t.border} ${t.surfaceAlt} space-y-1`}>
              <p className="text-xs text-[#F8C311]">SEO Snippet Preview</p>
              <p className={`text-sm font-medium ${t.text}`}>{editing.seoTitle || editing.title}</p>
              <p className={`text-xs ${t.textMuted}`}>{editing.seoDescription || editing.description}</p>
            </div>
          </div>
        )}
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        actor={actor}
        defaultFolder="brand-yatra/seo"
        onClose={() => setMediaOpen(false)}
        onSelect={(asset) => {
          if (editing) setEditing({ ...editing, ogImage: asset.url });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Website Page"
        message={`Permanently delete page "/${deleteTarget?.slug || ''}"? This cannot be undone.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
