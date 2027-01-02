import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  deleteProject,
  listAllClients,
  listAllProjects,
  saveProject,
  type CmsActor,
} from '../../cms/repository';
import type { CmsClientRecord, CmsProjectRecord } from '../../cms/types';
import type { CoverPresentation, PortfolioCategory, ProjectVisualItem } from '../../data/projects';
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
  Modal,
  PageHeader,
  PaginationBar,
  SearchInput,
  SegmentedTabs,
  SelectInput,
  SideDrawer,
  StatusLabel,
  TextArea,
  TextInput,
  ToggleSwitch,
  UnsavedChangesBanner,
  extractErrorMessage,
  safeExternalUrl,
  slugify,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

const CATEGORIES: PortfolioCategory[] = [
  'Branding',
  'Web Development',
  'Digital Marketing',
  'Social Media',
  'Creative Studio',
];

const PAGE_SIZE = 12;

function makeEmptyProject(nextOrder: number): CmsProjectRecord {
  return {
    slug: '',
    number: String(nextOrder).padStart(2, '0'),
    sortOrder: nextOrder,
    status: 'draft',
    featured: false,
    title: '',
    clientId: '',
    clientName: '',
    industry: '',
    category: 'Branding',
    categories: ['Branding'],
    services: [],
    description: '',
    liveUrl: '',
    coverImage: '',
    coverImageAlt: '',
    coverPresentation: 'artwork',
    gallery: [],
    overview: [],
    challenge: '',
    scopeOfWork: [],
    creativeApproach: [],
    deliverables: [],
    verifiedOutcomes: [],
    seoTitle: '',
    seoDescription: '',
  };
}

function linesToArray(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function ProjectsManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [projects, setProjects] = useState<CmsProjectRecord[]>([]);
  const [clients, setClients] = useState<CmsClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [pageIdx, setPageIdx] = useState(1);

  const [editing, setEditing] = useState<CmsProjectRecord | null>(null);
  const [baseline, setBaseline] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<'cover' | 'gallery' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CmsProjectRecord | null>(null);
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
      const [p, c] = await Promise.all([listAllProjects(), listAllClients()]);
      setProjects(p);
      setClients(c);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load projects.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPageIdx(1);
  }, [query, statusFilter, catFilter]);

  const openEditor = (proj: CmsProjectRecord, creating: boolean) => {
    const cloned = structuredClone(proj);
    setIsNew(creating);
    setEditing(cloned);
    setBaseline(JSON.stringify(cloned));
  };

  const handleSave = async (nextStatus?: 'draft' | 'published') => {
    if (!editing) return;
    const cleanSlug = slugify(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim() || !editing.clientName.trim()) {
      pushToast('Title, slug, and client name are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: CmsProjectRecord = {
        ...editing,
        slug: cleanSlug,
        title: editing.title.trim(),
        clientName: editing.clientName.trim(),
        status: nextStatus || editing.status,
        categories:
          editing.categories.length > 0 ? editing.categories : [editing.category],
        seoTitle: editing.seoTitle.trim() || `${editing.title.trim()} | Brand Yatra`,
        seoDescription: editing.seoDescription.trim() || editing.description.trim().slice(0, 160),
      };
      await saveProject(actor, payload, isNew);
      await refreshPublicContent({ bypassCache: true });
      pushToast(
        `Project "${payload.title}" ${payload.status === 'published' ? 'published' : 'saved as draft'}.`,
        'success'
      );
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save project.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReorder = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= projects.length) return;
    const a = projects[index];
    const b = projects[target];
    try {
      await Promise.all([
        saveProject(actor, { ...a, sortOrder: b.sortOrder }, false),
        saveProject(actor, { ...b, sortOrder: a.sortOrder }, false),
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
      await deleteProject(actor, deleteTarget.slug);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Deleted project "${deleteTarget.title}".`, 'success');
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
      all: projects.length,
      published: projects.filter((p) => p.status === 'published').length,
      draft: projects.filter((p) => p.status === 'draft').length,
    }),
    [projects]
  );

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.clientName.toLowerCase().includes(q) &&
        !p.slug.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      return true;
    });
  }, [projects, query, statusFilter, catFilter]);

  const paged = useMemo(
    () => filtered.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE),
    [filtered, pageIdx]
  );

  const canReorder = statusFilter === 'all' && catFilter === 'all' && !query.trim() && pageIdx === 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Manage portfolio case studies, gallery uploads, featured flags, display order, live URLs, and SEO metadata."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyProject(projects.length + 1), true)}
            >
              <Plus className="w-4 h-4" />
              New Project
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search projects, clients, or slugs…"
          className="flex-1 max-w-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <SelectInput value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-auto">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectInput>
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
              aria-label="Gallery view"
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
        viewMode === 'grid' ? <AdminCardSkeleton cards={6} /> : <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No projects found"
          description="Create your first project or adjust your active filters."
          action={
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyProject(projects.length + 1), true)}
            >
              Add Project
            </AdminButton>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {paged.map((proj) => (
              <div key={proj.slug} className={`flex flex-col overflow-hidden group ${t.surface}`}>
                <button
                  type="button"
                  onClick={() => openEditor(proj, false)}
                  className={`aspect-16/10 overflow-hidden relative flex items-center justify-center ${t.surfaceAlt} cursor-pointer`}
                >
                  {proj.coverImage ? (
                    <img
                      src={proj.coverImage}
                      alt={proj.coverImageAlt || proj.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <ImageIcon className={`w-8 h-8 ${t.textSubtle}`} />
                  )}
                </button>
                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11.5px] truncate ${t.textSubtle}`}>
                        {proj.clientName} · {proj.category}
                      </span>
                      {proj.featured && (
                        <Star className="w-3.5 h-3.5 text-[#D99B00] fill-[#F8C311] shrink-0" />
                      )}
                    </div>
                    <h3 className={`mt-1 text-[15px] font-semibold truncate ${t.text}`}>
                      {proj.title}
                    </h3>
                    <p className={`text-[12px] font-mono truncate ${t.textSubtle}`}>
                      /work/{proj.slug}
                    </p>
                  </div>
                  <div className={`mt-auto pt-3 border-t ${t.border} flex items-center justify-between gap-2`}>
                    <StatusLabel status={proj.status} />
                    <div className="flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(proj, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(proj)}
                          aria-label={`Delete ${proj.title}`}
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
          <PaginationBar
            total={filtered.length}
            page={pageIdx}
            pageSize={PAGE_SIZE}
            onPageChange={setPageIdx}
          />
        </div>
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
                <th className="py-2.5 px-4 font-medium w-20">Order</th>
                <th className="py-2.5 px-4 font-medium">Project</th>
                <th className="py-2.5 px-4 font-medium">Client</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {paged.map((proj, idx) => (
                <tr key={proj.slug} className={`transition-colors ${t.hoverBg}`}>
                  <td className="py-3 px-4 tabular-nums">
                    <div className="inline-flex items-center gap-1">
                      <span className={`text-[12px] w-5 ${t.textSubtle}`}>{proj.sortOrder}</span>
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
                        disabled={idx === projects.length - 1 || !canReorder}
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
                        {proj.coverImage ? (
                          <img
                            src={proj.coverImage}
                            alt={proj.coverImageAlt || proj.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className={`w-3.5 h-3.5 ${t.textSubtle}`} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className={`font-medium flex items-center gap-1.5 ${t.text}`}>
                          <span className="truncate">{proj.title}</span>
                          {proj.featured && (
                            <Star className="w-3.5 h-3.5 text-[#D99B00] fill-[#F8C311] shrink-0" />
                          )}
                        </p>
                        <p className={`text-[12px] font-mono truncate ${t.textSubtle}`}>
                          /work/{proj.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-[12.5px] ${t.textMuted}`}>{proj.clientName}</td>
                  <td className={`py-3 px-4 text-[12.5px] ${t.textMuted}`}>{proj.category}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={proj.status} />
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(proj, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(proj)}
                          aria-label={`Delete ${proj.title}`}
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

      {/* Side Drawer Editor */}
      <SideDrawer
        open={Boolean(editing)}
        title={isNew ? 'New Project' : `Edit Project: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/work/${editing.slug}` : undefined}
        onClose={() => setEditing(null)}
        size="xl"
        footer={
          editing && (
            <>
              <AdminButton variant="secondary" onClick={() => setPreviewOpen(true)}>
                <Eye className="w-3.5 h-3.5" />
                Preview
              </AdminButton>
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
              onDiscard={() => setEditing(JSON.parse(baseline) as CmsProjectRecord)}
              onSave={() => handleSave('draft')}
              saving={saving}
              saveLabel="Save Draft"
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Project Title" required>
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
              <Field label="Display Number">
                <TextInput
                  value={editing.number}
                  onChange={(e) => setEditing({ ...editing, number: e.target.value })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Link Existing Client">
                <SelectInput
                  value={editing.clientId}
                  onChange={(e) => {
                    const found = clients.find((c) => c.id === e.target.value);
                    setEditing({
                      ...editing,
                      clientId: e.target.value,
                      ...(found ? { clientName: found.name, industry: found.industry } : {}),
                    });
                  }}
                >
                  <option value="">Custom client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Client Name" required>
                <TextInput
                  value={editing.clientName}
                  onChange={(e) => setEditing({ ...editing, clientName: e.target.value })}
                />
              </Field>
              <Field label="Industry">
                <TextInput
                  value={editing.industry}
                  onChange={(e) => setEditing({ ...editing, industry: e.target.value })}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Field label="Primary Category">
                <SelectInput
                  value={editing.category}
                  onChange={(e) => {
                    const cat = e.target.value as PortfolioCategory;
                    setEditing({
                      ...editing,
                      category: cat,
                      categories: Array.from(new Set([cat, ...editing.categories])),
                    });
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Cover Presentation">
                <SelectInput
                  value={editing.coverPresentation}
                  onChange={(e) =>
                    setEditing({ ...editing, coverPresentation: e.target.value as CoverPresentation })
                  }
                >
                  <option value="artwork">Artwork</option>
                  <option value="website-scroll">Website Scroll</option>
                  <option value="logo-plate">Logo Plate</option>
                </SelectInput>
              </Field>
              <Field label="Sort Order">
                <TextInput
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) || 0 })}
                />
              </Field>
              <Field label="Year">
                <TextInput
                  value={editing.year || ''}
                  onChange={(e) => setEditing({ ...editing, year: e.target.value })}
                  placeholder="2026"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ImageUploadField
                label="Cover Image"
                value={editing.coverImage}
                onChange={(next) => setEditing({ ...editing, coverImage: next })}
                onPick={() => setMediaTarget('cover')}
                buttonLabel="Browse"
              />
              <Field label="Live Website URL">
                <TextInput
                  value={editing.liveUrl || ''}
                  onChange={(e) => setEditing({ ...editing, liveUrl: e.target.value })}
                  placeholder="https://example.com"
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Cover Image Alt Text">
                <TextInput
                  value={editing.coverImageAlt}
                  onChange={(e) => setEditing({ ...editing, coverImageAlt: e.target.value })}
                />
              </Field>
              <div className="flex items-end pb-1">
                <ToggleSwitch
                  label="Featured on Homepage"
                  checked={editing.featured}
                  onChange={(featured) => setEditing({ ...editing, featured })}
                />
              </div>
            </div>

            <Field label="Short Description">
              <TextArea
                rows={2}
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </Field>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Overview (one paragraph per line)">
                <TextArea
                  rows={3}
                  value={(editing.overview || []).join('\n')}
                  onChange={(e) => setEditing({ ...editing, overview: linesToArray(e.target.value) })}
                />
              </Field>
              <Field label="Challenge">
                <TextArea
                  rows={3}
                  value={editing.challenge || ''}
                  onChange={(e) => setEditing({ ...editing, challenge: e.target.value })}
                />
              </Field>
              <Field label="Creative Approach / Solution (one per line)">
                <TextArea
                  rows={3}
                  value={(editing.creativeApproach || []).join('\n')}
                  onChange={(e) =>
                    setEditing({ ...editing, creativeApproach: linesToArray(e.target.value) })
                  }
                />
              </Field>
              <Field label="Deliverables (one per line)">
                <TextArea
                  rows={3}
                  value={(editing.deliverables || []).join('\n')}
                  onChange={(e) =>
                    setEditing({ ...editing, deliverables: linesToArray(e.target.value) })
                  }
                />
              </Field>
            </div>

            <div className={`pt-4 border-t ${t.border} space-y-3`}>
              <div className="flex items-center justify-between">
                <p className={`text-[13.5px] font-semibold ${t.text}`}>
                  Gallery Items ({editing.gallery.length})
                </p>
                <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('gallery')}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Gallery Media
                </AdminButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {editing.gallery.map((g, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-[4px] flex gap-3 items-start ${t.surfaceAlt} border ${t.border}`}
                  >
                    <img
                      src={g.src}
                      alt={g.alt}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 rounded-[4px] object-cover shrink-0 bg-[#1A1A1A]"
                    />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <TextInput
                        value={g.caption}
                        placeholder="Caption"
                        onChange={(e) => {
                          const next = [...editing.gallery];
                          next[idx] = { ...g, caption: e.target.value };
                          setEditing({ ...editing, gallery: next });
                        }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            gallery: editing.gallery.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-[12px] font-medium text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className={`pt-4 border-t ${t.border} grid grid-cols-1 md:grid-cols-2 gap-4`}>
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
          </div>
        )}
      </SideDrawer>

      <Modal open={previewOpen} title="Project Preview" onClose={() => setPreviewOpen(false)} size="md">
        {editing && (
          <div className="space-y-4">
            {editing.coverImage && (
              <img
                src={editing.coverImage}
                alt={editing.coverImageAlt || editing.title}
                referrerPolicy="no-referrer"
                className="w-full rounded-[4px] aspect-16/10 object-cover"
              />
            )}
            <div>
              <p className={`text-[12px] ${t.textSubtle}`}>
                {editing.clientName} · {editing.category} · {editing.status}
              </p>
              <h4 className={`font-admin-display text-[28px] font-normal tracking-[0.025em] leading-[1.08] mt-1 ${t.text}`}>
                {editing.title}
              </h4>
              <p className={`mt-2 text-[13.5px] ${t.textMuted}`}>{editing.description}</p>
              {safeExternalUrl(editing.liveUrl) && (
                <a
                  href={safeExternalUrl(editing.liveUrl) || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1.5 mt-3 text-[12.5px] font-medium underline ${
                    t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'
                  }`}
                >
                  Visit Live Site
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </Modal>

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        actor={actor}
        defaultFolder="brand-yatra/projects"
        onClose={() => setMediaTarget(null)}
        onSelect={(asset) => {
          if (!editing) return;
          if (mediaTarget === 'cover') {
            setEditing({
              ...editing,
              coverImage: asset.url,
              coverImageAlt: editing.coverImageAlt || asset.altText,
            });
          } else if (mediaTarget === 'gallery') {
            const newItem: ProjectVisualItem = {
              src: asset.url,
              alt: asset.altText || editing.title,
              caption: '',
              layout: 'wide',
            };
            setEditing({ ...editing, gallery: [...editing.gallery, newItem] });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        message={`Permanently delete "${deleteTarget?.title || ''}"? This removes the case study from Firestore and cannot be undone.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
