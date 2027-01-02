import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deletePage,
  getPageDraft,
  listAllPages,
  savePage,
  savePageDraft,
  type CmsActor,
} from '../../cms/repository';
import type { PageRecord, PageSectionRecord } from '../../cms/types';
import { HomepageManager } from './HomepageManager';
import { MediaPickerModal } from './MediaPickerModal';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  DataTableShell,
  Field,
  ImageUploadField,
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  SegmentedTabs,
  SideDrawer,
  StatusLabel,
  TextArea,
  TextInput,
  ToggleSwitch,
  UnsavedChangesBanner,
  extractErrorMessage,
  formatAdminDate,
  slugify,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

const PAGE_SIZE = 10;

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
  initialView = 'pages',
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
  initialView?: 'pages' | 'homepage';
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [view, setView] = useState<'pages' | 'homepage'>(initialView);
  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const [pages, setPages] = useState<PageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [pageIdx, setPageIdx] = useState(1);

  const [editing, setEditing] = useState<PageRecord | null>(null);
  const [baseline, setBaseline] = useState<string>('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PageRecord | null>(null);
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

  useEffect(() => {
    setPageIdx(1);
  }, [query, statusFilter]);

  const openNewPage = () => {
    const empty = makeEmptyPage();
    setIsNew(true);
    setEditing(empty);
    setBaseline(JSON.stringify(empty));
  };

  const openEditor = async (page: PageRecord) => {
    setIsNew(false);
    try {
      const draft = await getPageDraft(page.slug);
      if (draft) {
        const next: PageRecord = {
          ...page,
          title: draft.title,
          description: draft.description,
          sections: draft.sections,
          seoTitle: draft.seoTitle,
          seoDescription: draft.seoDescription,
          canonicalUrl: draft.canonicalUrl || '',
          ogImage: draft.ogImage || '',
        };
        setEditing(next);
        setBaseline(JSON.stringify(next));
        pushToast('Loaded saved draft changes.', 'info');
        return;
      }
    } catch {
      /* Fallback to published record if no draft exists */
    }
    const next = { ...page, sections: page.sections.map((s) => ({ ...s })) };
    setEditing(next);
    setBaseline(JSON.stringify(next));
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
      setBaseline(JSON.stringify(editing));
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

  const moveSection = (idx: number, delta: -1 | 1) => {
    if (!editing) return;
    const target = idx + delta;
    if (target < 0 || target >= editing.sections.length) return;
    const next = [...editing.sections];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setEditing({
      ...editing,
      sections: next.map((sec, i) => ({ ...sec, order: i + 1 })),
    });
  };

  const counts = useMemo(
    () => ({
      all: pages.length,
      published: pages.filter((p) => p.status === 'published').length,
      draft: pages.filter((p) => p.status === 'draft').length,
    }),
    [pages]
  );

  const filtered = useMemo(() => {
    return pages.filter((p) => {
      const q = query.trim().toLowerCase();
      if (q && !p.title.toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      return true;
    });
  }, [pages, query, statusFilter]);

  const paged = useMemo(
    () => filtered.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE),
    [filtered, pageIdx]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Pages"
        description="Manage page-level metadata, ordered sections, SEO tags, isolated drafts, and homepage section visibility."
        actions={
          view === 'pages' ? (
            <>
              <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </AdminButton>
              <AdminButton variant="primary" size="sm" onClick={openNewPage}>
                <Plus className="w-4 h-4" />
                New Page
              </AdminButton>
            </>
          ) : undefined
        }
      />

      <SegmentedTabs
        value={view}
        onChange={setView}
        tabs={[
          { id: 'pages', label: 'All Pages', count: pages.length },
          { id: 'homepage', label: 'Homepage Sections' },
        ]}
      />

      {view === 'homepage' ? (
        <HomepageManager actor={actor} embedded />
      ) : (
        <>
          {error && <AdminErrorState message={error} onRetry={load} />}

          <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder="Search pages by title or slug…"
              className="flex-1 max-w-sm"
            />
            <SegmentedTabs
              value={statusFilter}
              onChange={setStatusFilter}
              tabs={[
                { id: 'all', label: 'All', count: counts.all },
                { id: 'published', label: 'Published', count: counts.published },
                { id: 'draft', label: 'Draft', count: counts.draft },
              ]}
            />
          </div>

          {loading ? (
            <AdminLoadingRows rows={5} />
          ) : filtered.length === 0 ? (
            <AdminEmptyState
              title="No website pages found"
              description="Create a page record or adjust your active filters."
              action={
                <AdminButton variant="primary" size="sm" onClick={openNewPage}>
                  Create Page
                </AdminButton>
              }
            />
          ) : (
            <DataTableShell
              footer={
                <PaginationBar
                  total={filtered.length}
                  page={pageIdx}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPageIdx}
                />
              }
            >
              <table className="w-full text-left text-[13px]">
                <thead className={t.tableHeaderBg}>
                  <tr className={`border-b ${t.border} text-[12px] ${t.textSubtle}`}>
                    <th className="py-2.5 px-5 font-medium">Page</th>
                    <th className="py-2.5 px-4 font-medium">Sections</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium">Updated</th>
                    <th className="py-2.5 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${t.divider}`}>
                  {paged.map((page) => (
                    <tr key={page.slug} className={`transition-colors ${t.hoverBg}`}>
                      <td className="py-3 px-5">
                        <p className={`font-medium ${t.text}`}>{page.title}</p>
                        <p className={`text-[12px] font-mono ${t.textSubtle}`}>/{page.slug}</p>
                      </td>
                      <td className={`py-3 px-4 tabular-nums ${t.textMuted}`}>
                        {page.sections?.length || 0}
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel status={page.status} />
                      </td>
                      <td className={`py-3 px-4 text-[12px] tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                        {formatAdminDate(page.updatedAtMs)}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <AdminButton size="sm" variant="secondary" onClick={() => openEditor(page)}>
                            Edit
                          </AdminButton>
                          {isSuperAdmin && (
                            <AdminButton
                              size="sm"
                              variant="ghost"
                              onClick={() => setDeleteTarget(page)}
                              aria-label={`Delete ${page.title}`}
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
        </>
      )}

      {/* Side Drawer Editor */}
      <SideDrawer
        open={Boolean(editing)}
        title={isNew ? 'Create Website Page' : `Edit Page: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/${editing.slug}` : undefined}
        onClose={() => setEditing(null)}
        size="lg"
        footer={
          editing && (
            <>
              <AdminButton variant="secondary" onClick={() => setPreviewing(true)}>
                <Eye className="w-3.5 h-3.5" />
                Preview
              </AdminButton>
              {!isNew && (
                <AdminButton variant="secondary" onClick={handleSaveDraft} disabled={saving}>
                  <Save className="w-3.5 h-3.5" />
                  Save Draft
                </AdminButton>
              )}
              <AdminButton variant="secondary" onClick={() => handlePublish('draft')} disabled={saving}>
                Unpublish
              </AdminButton>
              <AdminButton variant="primary" onClick={() => handlePublish('published')} disabled={saving}>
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
              onDiscard={() => setEditing(JSON.parse(baseline) as PageRecord)}
              onSave={isNew ? () => handlePublish('draft') : handleSaveDraft}
              saving={saving}
              saveLabel={isNew ? 'Save Draft' : 'Save Draft'}
            />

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
              <Field label="Canonical URL (optional)">
                <TextInput
                  value={editing.canonicalUrl || ''}
                  onChange={(e) => setEditing({ ...editing, canonicalUrl: e.target.value })}
                  placeholder="https://brandyatra.com/..."
                />
              </Field>
            </div>
            <ImageUploadField
              label="OpenGraph Image"
              value={editing.ogImage || ''}
              onChange={(next) => setEditing({ ...editing, ogImage: next })}
              onPick={() => setMediaOpen(true)}
              buttonLabel="Browse"
            />
            <Field label="SEO Meta Description">
              <TextArea
                rows={2}
                value={editing.seoDescription}
                onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
              />
            </Field>

            <div className={`pt-4 border-t ${t.border} space-y-3`}>
              <div className="flex items-center justify-between">
                <p className={`text-[13.5px] font-semibold ${t.text}`}>
                  Page Sections ({editing.sections.length})
                </p>
                <AdminButton variant="secondary" size="sm" onClick={addSection}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Section
                </AdminButton>
              </div>
              {editing.sections.length === 0 ? (
                <p className={`text-[12.5px] py-4 text-center rounded-[4px] border border-dashed ${t.borderStrong} ${t.textSubtle}`}>
                  No custom sections configured for this page yet.
                </p>
              ) : (
                editing.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className={`p-3 rounded-[4px] flex flex-col sm:flex-row sm:items-center gap-2.5 ${t.surfaceAlt} border ${t.border}`}
                  >
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className={`p-1 rounded-[4px] disabled:opacity-25 cursor-pointer ${t.textSubtle} hover:text-[#F8C311]`}
                        aria-label="Move section up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === editing.sections.length - 1}
                        className={`p-1 rounded-[4px] disabled:opacity-25 cursor-pointer ${t.textSubtle} hover:text-[#F8C311]`}
                        aria-label="Move section down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                      className="w-full sm:w-32"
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
                      className="text-[12px] font-medium text-[#DC2626] hover:underline shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </SideDrawer>

      <Modal open={previewing} title="Page Preview" onClose={() => setPreviewing(false)} size="md">
        {editing && (
          <div className="space-y-4">
            <div>
              <p className={`text-[12px] font-mono ${t.textSubtle}`}>/{editing.slug}</p>
              <h4 className={`font-admin-display text-[28px] font-normal tracking-[0.025em] leading-[1.08] mt-1 ${t.text}`}>
                {editing.title}
              </h4>
              <p className={`text-[13.5px] mt-2 ${t.textMuted}`}>{editing.description}</p>
            </div>
            <div className={`p-4 rounded-[4px] border ${t.border} ${t.surfaceAlt} space-y-1`}>
              <p className={`text-[11px] font-medium ${t.isDark ? 'text-[#4ADE80]' : 'text-[#15803D]'}`}>
                brandyatra.com/{editing.slug}
              </p>
              <p className={`text-[15px] font-medium ${t.isDark ? 'text-[#93C5FD]' : 'text-[#1D4ED8]'}`}>
                {editing.seoTitle || editing.title}
              </p>
              <p className={`text-[12.5px] leading-relaxed ${t.textMuted}`}>
                {editing.seoDescription || editing.description}
              </p>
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
