import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteService,
  listAllServices,
  saveService,
  type CmsActor,
} from '../../cms/repository';
import type { CmsServiceRecord } from '../../cms/types';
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
  PaginationBar,
  SearchInput,
  SegmentedTabs,
  SideDrawer,
  StatusLabel,
  TextArea,
  TextInput,
  UnsavedChangesBanner,
  extractErrorMessage,
  slugify,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

const PAGE_SIZE = 12;

function makeEmptyService(nextOrder: number): CmsServiceRecord {
  return {
    slug: '',
    number: String(nextOrder).padStart(2, '0'),
    sortOrder: nextOrder,
    status: 'draft',
    icon: '',
    title: '',
    navigationLabel: '',
    eyebrow: 'SERVICE',
    heroHeadlineLines: ['', ''],
    highlightedHeadlineText: '',
    shortDescription: '',
    heroImage: '',
    heroImageAlt: '',
    overviewEyebrow: 'OVERVIEW',
    overviewHeading: ['', ''],
    overviewDescription: [],
    overviewImage: '',
    overviewImageAlt: '',
    capabilitiesHeading: ['What We', 'Deliver'],
    capabilitiesIntro: '',
    capabilities: [],
    approachHeading: ['How We', 'Execute'],
    approachIntro: '',
    approach: [],
    benefitsHeading: ['Why It', 'Matters'],
    benefitsIntro: '',
    benefits: [],
    faqs: [],
    ctaHeading: ['Ready To', 'Get Started?'],
    ctaDescription: '',
    ctaText: 'Start a Project',
    seoTitle: '',
    seoDescription: '',
  };
}

export function ServicesManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [services, setServices] = useState<CmsServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [pageIdx, setPageIdx] = useState(1);

  const [editing, setEditing] = useState<CmsServiceRecord | null>(null);
  const [baseline, setBaseline] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<'hero' | 'overview' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CmsServiceRecord | null>(null);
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
      setServices(await listAllServices());
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load services.'));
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

  const openEditor = (svc: CmsServiceRecord, creating: boolean) => {
    const cloned = structuredClone(svc);
    setIsNew(creating);
    setEditing(cloned);
    setBaseline(JSON.stringify(cloned));
  };

  const handleSave = async (nextStatus?: 'draft' | 'published') => {
    if (!editing) return;
    const cleanSlug = slugify(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim() || !editing.shortDescription.trim()) {
      pushToast('Title, slug, and short description are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: CmsServiceRecord = {
        ...editing,
        slug: cleanSlug,
        title: editing.title.trim(),
        navigationLabel: editing.navigationLabel.trim() || editing.title.trim(),
        status: nextStatus || editing.status,
      };
      await saveService(actor, payload, isNew);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Service "${payload.title}" saved (${payload.status}).`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save service.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= services.length) return;
    const a = services[index];
    const b = services[target];
    try {
      await Promise.all([
        saveService(actor, { ...a, sortOrder: b.sortOrder }, false),
        saveService(actor, { ...b, sortOrder: a.sortOrder }, false),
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
      await deleteService(actor, deleteTarget.slug);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Deleted service "${deleteTarget.title}".`, 'success');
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
      all: services.length,
      published: services.filter((s) => s.status === 'published').length,
      draft: services.filter((s) => s.status === 'draft').length,
    }),
    [services]
  );

  const filtered = useMemo(() => {
    return services.filter((s) => {
      const q = query.trim().toLowerCase();
      if (q && !s.title.toLowerCase().includes(q) && !s.slug.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [services, query, statusFilter]);

  const paged = useMemo(
    () => filtered.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE),
    [filtered, pageIdx]
  );

  const canReorder = statusFilter === 'all' && !query.trim() && pageIdx === 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services"
        description="Manage agency service offerings, copy sections, FAQs, imagery, display order, visibility, and SEO metadata."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyService(services.length + 1), true)}
            >
              <Plus className="w-4 h-4" />
              New Service
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search services by title or slug…"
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
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Card gallery view"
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
          </div>
        </div>
      </div>

      {loading ? (
        viewMode === 'grid' ? <AdminCardSkeleton cards={6} /> : <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No services found"
          description="Services appear once seeded in Firestore or added here."
        />
      ) : viewMode === 'table' ? (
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
                <th className="py-2.5 px-4 font-medium w-20">Order</th>
                <th className="py-2.5 px-4 font-medium">Service</th>
                <th className="py-2.5 px-4 font-medium">Capabilities</th>
                <th className="py-2.5 px-4 font-medium">FAQs</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {paged.map((svc, idx) => (
                <tr key={svc.slug} className={`transition-colors ${t.hoverBg}`}>
                  <td className="py-3 px-4 tabular-nums">
                    <div className="inline-flex items-center gap-1">
                      <span className={`text-[12px] w-5 ${t.textSubtle}`}>{svc.sortOrder}</span>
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
                        disabled={idx === services.length - 1 || !canReorder}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311] cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-8 rounded-[4px] overflow-hidden shrink-0 border ${t.border} ${t.surfaceAlt} flex items-center justify-center`}
                      >
                        {svc.heroImage ? (
                          <img
                            src={svc.heroImage}
                            alt={svc.heroImageAlt || svc.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className={`w-3.5 h-3.5 ${t.textSubtle}`} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className={`font-medium truncate ${t.text}`}>
                          {svc.number}. {svc.title}
                        </p>
                        <p className={`text-[12px] font-mono truncate ${t.textSubtle}`}>
                          /services/{svc.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 tabular-nums ${t.textMuted}`}>
                    {svc.capabilities?.length || 0}
                  </td>
                  <td className={`py-3 px-4 tabular-nums ${t.textMuted}`}>
                    {svc.faqs?.length || 0}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={svc.status} />
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(svc, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(svc)}
                          aria-label={`Delete ${svc.title}`}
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
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {paged.map((svc) => (
              <div key={svc.slug} className={`flex flex-col overflow-hidden ${t.surface}`}>
                <div className={`aspect-16/9 ${t.surfaceAlt} overflow-hidden flex items-center justify-center`}>
                  {svc.heroImage ? (
                    <img
                      src={svc.heroImage}
                      alt={svc.heroImageAlt || svc.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className={`w-8 h-8 ${t.textSubtle}`} />
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div>
                    <p className={`text-[11px] font-mono tabular-nums ${t.textSubtle}`}>
                      #{svc.number} · /services/{svc.slug}
                    </p>
                    <h3 className={`mt-1 text-[15px] font-semibold leading-snug ${t.text}`}>
                      {svc.title}
                    </h3>
                    <p className={`mt-1 text-[12.5px] line-clamp-2 ${t.textMuted}`}>
                      {svc.shortDescription}
                    </p>
                  </div>
                  <div className={`mt-auto pt-3 border-t ${t.border} flex items-center justify-between gap-2`}>
                    <StatusLabel status={svc.status} />
                    <div className="flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(svc, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(svc)}>
                          <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                        </AdminButton>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <PaginationBar
            total={filtered.length}
            page={pageIdx}
            pageSize={PAGE_SIZE}
            onPageChange={setPageIdx}
          />
        </div>
      )}

      <SideDrawer
        open={Boolean(editing)}
        title={isNew ? 'New Service' : `Edit Service: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/services/${editing.slug}` : undefined}
        onClose={() => setEditing(null)}
        size="xl"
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
              onDiscard={() => setEditing(JSON.parse(baseline) as CmsServiceRecord)}
              onSave={() => handleSave('draft')}
              saving={saving}
              saveLabel="Save Draft"
            />

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Field label="Title" required>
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
              <Field label="Slug" required>
                <TextInput
                  value={editing.slug}
                  disabled={!isNew}
                  onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })}
                />
              </Field>
              <Field label="Nav Label">
                <TextInput
                  value={editing.navigationLabel}
                  onChange={(e) => setEditing({ ...editing, navigationLabel: e.target.value })}
                />
              </Field>
              <Field label="Sort Order">
                <TextInput
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) || 0 })}
                />
              </Field>
            </div>

            <Field label="Short Description" required>
              <TextArea
                rows={2}
                value={editing.shortDescription}
                onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
              />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ImageUploadField
                label="Hero Image"
                value={editing.heroImage}
                onChange={(next) => setEditing({ ...editing, heroImage: next })}
                onPick={() => setMediaTarget('hero')}
                buttonLabel="Browse"
              />
              <ImageUploadField
                label="Overview Image"
                value={editing.overviewImage}
                onChange={(next) => setEditing({ ...editing, overviewImage: next })}
                onPick={() => setMediaTarget('overview')}
                buttonLabel="Browse"
              />
            </div>

            <Field label="Overview Paragraphs (one per line)">
              <TextArea
                rows={3}
                value={editing.overviewDescription.join('\n')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    overviewDescription: e.target.value
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean),
                  })
                }
              />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="CTA Button Label">
                <TextInput
                  value={editing.ctaText}
                  onChange={(e) => setEditing({ ...editing, ctaText: e.target.value })}
                />
              </Field>
              <Field label="CTA Description">
                <TextInput
                  value={editing.ctaDescription}
                  onChange={(e) => setEditing({ ...editing, ctaDescription: e.target.value })}
                />
              </Field>
              <Field label="SEO Title">
                <TextInput
                  value={editing.seoTitle}
                  onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })}
                />
              </Field>
              <Field label="SEO Description">
                <TextInput
                  value={editing.seoDescription}
                  onChange={(e) => setEditing({ ...editing, seoDescription: e.target.value })}
                />
              </Field>
            </div>

            <div className={`pt-4 border-t ${t.border} space-y-3`}>
              <div className="flex items-center justify-between">
                <p className={`text-[13.5px] font-semibold ${t.text}`}>
                  FAQs ({editing.faqs.length})
                </p>
                <AdminButton
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      faqs: [...editing.faqs, { question: '', answer: '' }],
                    })
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add FAQ
                </AdminButton>
              </div>
              {editing.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-[4px] space-y-2 ${t.surfaceAlt} border ${t.border}`}
                >
                  <div className="flex gap-2 items-center">
                    <TextInput
                      placeholder="Question"
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...editing.faqs];
                        next[idx] = { ...faq, question: e.target.value };
                        setEditing({ ...editing, faqs: next });
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          faqs: editing.faqs.filter((_, i) => i !== idx),
                        })
                      }
                      className="text-[12px] font-medium text-[#DC2626] hover:underline shrink-0 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  <TextArea
                    rows={2}
                    placeholder="Answer"
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...editing.faqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      setEditing({ ...editing, faqs: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </SideDrawer>

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        actor={actor}
        defaultFolder="brand-yatra/services"
        onClose={() => setMediaTarget(null)}
        onSelect={(asset) => {
          if (!editing) return;
          if (mediaTarget === 'hero') {
            setEditing({
              ...editing,
              heroImage: asset.url,
              heroImageAlt: editing.heroImageAlt || asset.altText,
            });
          } else if (mediaTarget === 'overview') {
            setEditing({
              ...editing,
              overviewImage: asset.url,
              overviewImageAlt: editing.overviewImageAlt || asset.altText,
            });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service"
        message={`Permanently delete service "${deleteTarget?.title || ''}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
