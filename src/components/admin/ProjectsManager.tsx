import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, ExternalLink, Plus, RefreshCw, Search, Star, Trash2, Upload } from 'lucide-react';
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
  safeExternalUrl,
  slugify,
  useAdminTheme,
  useToast,
} from './ui';

const CATEGORIES: PortfolioCategory[] = [
  'Branding',
  'Web Development',
  'Digital Marketing',
  'Social Media',
  'Creative Studio',
];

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

  const [editing, setEditing] = useState<CmsProjectRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<'cover' | 'gallery' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CmsProjectRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  return (
    <div className="space-y-6">
      <SectionHeader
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
              onClick={() => {
                setIsNew(true);
                setEditing(makeEmptyProject(projects.length + 1));
              }}
            >
              <Plus className="w-4 h-4" />
              New Project
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSubtle}`} />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, clients, or slugs…"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectInput value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-auto">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectInput>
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
      </div>

      {loading ? (
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No projects found"
          description="Create your first project or adjust your active filters."
          action={
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => {
                setIsNew(true);
                setEditing(makeEmptyProject(projects.length + 1));
              }}
            >
              Add Project
            </AdminButton>
          }
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-4 font-medium w-16">Order</th>
                <th className="py-3 px-4 font-medium">Project</th>
                <th className="py-3 px-4 font-medium">Client</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((proj, idx) => (
                <tr key={proj.slug} className={t.hoverBg}>
                  <td className="py-3 px-4 tabular-nums">
                    <div className="inline-flex items-center gap-1">
                      <span className={`text-xs w-5 ${t.textSubtle}`}>{proj.sortOrder}</span>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, -1)}
                        disabled={idx === 0 || statusFilter !== 'all' || catFilter !== 'all' || Boolean(query)}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311]"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, 1)}
                        disabled={idx === projects.length - 1 || statusFilter !== 'all' || catFilter !== 'all' || Boolean(query)}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311]"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      {proj.coverImage ? (
                        <img
                          src={proj.coverImage}
                          alt={proj.coverImageAlt || proj.title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-8 object-cover shrink-0 bg-[#1A1A1A]"
                        />
                      ) : (
                        <div className="w-12 h-8 bg-[#1A1A1A] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className={`font-medium flex items-center gap-1.5 ${t.text}`}>
                          <span className="truncate">{proj.title}</span>
                          {proj.featured && <Star className="w-3.5 h-3.5 text-[#F8C311] shrink-0" />}
                        </p>
                        <p className={`text-xs font-mono truncate ${t.textSubtle}`}>/work/{proj.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-xs ${t.textMuted}`}>{proj.clientName}</td>
                  <td className={`py-3 px-4 text-xs ${t.textMuted}`}>{proj.category}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={proj.status} />
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setIsNew(false);
                          setEditing(structuredClone(proj));
                        }}
                      >
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(proj)}>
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
        title={isNew ? 'New Project' : `Edit Project: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/work/${editing.slug}` : undefined}
        onClose={() => setEditing(null)}
        size="xl"
        footer={
          editing && (
            <>
              <AdminButton variant="secondary" onClick={() => setPreviewOpen(true)}>
                <Eye className="w-4 h-4" />
                Preview
              </AdminButton>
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
          <div className="space-y-5">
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
              <Field label="Cover Image URL">
                <div className="flex gap-2">
                  <TextInput
                    value={editing.coverImage}
                    onChange={(e) => setEditing({ ...editing, coverImage: e.target.value })}
                  />
                  <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('cover')}>
                    Upload
                  </AdminButton>
                </div>
              </Field>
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
                <p className={`text-sm font-medium ${t.text}`}>Gallery Items ({editing.gallery.length})</p>
                <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('gallery')}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Gallery Media
                </AdminButton>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {editing.gallery.map((g, idx) => (
                  <div key={idx} className={`p-3 flex gap-3 items-start ${t.surfaceAlt} border ${t.border}`}>
                    <img
                      src={g.src}
                      alt={g.alt}
                      referrerPolicy="no-referrer"
                      className="w-16 h-12 object-cover shrink-0 bg-[#1A1A1A]"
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
                        className="text-xs text-[#F87171] hover:underline"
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
      </Modal>

      <Modal open={previewOpen} title="Project Preview" onClose={() => setPreviewOpen(false)} size="md">
        {editing && (
          <div className="space-y-4">
            {editing.coverImage && (
              <img
                src={editing.coverImage}
                alt={editing.coverImageAlt || editing.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-16/10 object-cover"
              />
            )}
            <div>
              <p className={`text-xs ${t.textSubtle}`}>
                {editing.clientName} · {editing.category} · {editing.status}
              </p>
              <h4 className={`font-heading text-3xl mt-1 ${t.text}`}>{editing.title}</h4>
              <p className={`mt-2 text-sm ${t.textMuted}`}>{editing.description}</p>
              {safeExternalUrl(editing.liveUrl) && (
                <a
                  href={safeExternalUrl(editing.liveUrl) || '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 mt-3 text-xs text-[#F8C311] underline"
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
