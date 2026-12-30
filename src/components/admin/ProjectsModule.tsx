import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Pencil,
  Plus,
  Save,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteProject,
  listAllClients,
  listAllProjects,
  reorderProjects,
  saveProject,
} from '../../cms/service';
import type { CmsClientRecord, CmsProjectRecord, PublishStatus } from '../../cms/types';
import type {
  CoverPresentation,
  PortfolioCategory,
  ProjectVisualItem,
} from '../../data/projects';
import { useCms } from '../../context/CmsContext';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_TEXTAREA,
  Field,
  ImageUrlField,
  SectionCard,
  StatusBadge,
  joinLines,
  slugifyValue,
  splitLines,
} from './adminStyles';
import { MediaPickerModal } from './MediaPickerModal';

const PROJECT_CATEGORIES: PortfolioCategory[] = [
  'Branding',
  'Web Development',
  'Digital Marketing',
  'Social Media',
  'Creative Studio',
];

function createEmptyProject(nextSort: number): CmsProjectRecord {
  return {
    slug: '',
    number: String(nextSort + 1).padStart(2, '0'),
    sortOrder: nextSort,
    status: 'draft',
    featured: false,
    title: '',
    clientId: '',
    clientName: '',
    industry: '',
    category: 'Branding',
    categories: ['Branding'],
    services: ['Branding & Visual Identity'],
    description: '',
    coverImage: '/images/services/brand-strategy-craft.jpg',
    coverImageAlt: 'Project cover image',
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

export function ProjectsModule({
  onNotify,
  onPreviewRoute,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onPreviewRoute: (path: string) => void;
}) {
  const { refreshPublicContent } = useCms();
  const [items, setItems] = useState<CmsProjectRecord[]>([]);
  const [clients, setClients] = useState<CmsClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [editing, setEditing] = useState<CmsProjectRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<
    null | ((url: string, alt?: string) => void)
  >(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [projList, clientList] = await Promise.all([
        listAllProjects(),
        listAllClients(),
      ]);
      setItems(projList);
      setClients(clientList);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to load projects from Firestore.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSave = async () => {
    if (!editing) return;
    const cleanSlug = slugifyValue(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim()) {
      onNotify('Project title and valid URL slug are required.', 'error');
      return;
    }

    const categories: PortfolioCategory[] =
      editing.categories && editing.categories.length > 0
        ? editing.categories
        : [editing.category];

    setSaving(true);
    try {
      await saveProject({
        ...editing,
        slug: cleanSlug,
        categories,
      });
      await Promise.all([loadData(), refreshPublicContent()]);
      setEditing(null);
      setIsNew(false);
      onNotify(`Saved project "${editing.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save project.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (project: CmsProjectRecord) => {
    try {
      await deleteProject(project.slug);
      await Promise.all([loadData(), refreshPublicContent()]);
      onNotify(`Deleted project "${project.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to delete project.',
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
    const updated = reordered.map((item, idx) => ({
      ...item,
      sortOrder: idx,
      number: String(idx + 1).padStart(2, '0'),
    }));
    setItems(updated);
    try {
      await reorderProjects(updated);
      await refreshPublicContent();
      onNotify('Project order updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed.', 'error');
      void loadData();
    }
  };

  const toggleProjectCategory = (cat: PortfolioCategory) => {
    if (!editing) return;
    const current = editing.categories || [];
    const exists = current.includes(cat);
    const next = exists ? current.filter((c) => c !== cat) : [...current, cat];
    setEditing({
      ...editing,
      categories: next.length ? next : [editing.category],
    });
  };

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#111111]">
              {isNew ? 'New Project' : `Edit Project: ${editing.title}`}
            </h2>
            <p className="text-xs text-[#6B6A64] mt-0.5">
              Route: /work/{editing.slug || 'slug-preview'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editing.slug && !isNew && (
              <button
                type="button"
                onClick={() => onPreviewRoute(`/work/${editing.slug}?preview=true`)}
                className={ADMIN_BTN_SECONDARY}
              >
                <ExternalLink className="w-3.5 h-3.5" /> Preview
              </button>
            )}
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
              {saving ? 'Saving...' : 'Save Project'}
            </button>
          </div>
        </div>

        <SectionCard title="Project Identity & Client Relationship">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Field label="Project Title" required>
                <input
                  type="text"
                  value={editing.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditing((p) =>
                      p
                        ? {
                            ...p,
                            title: val,
                            slug: isNew ? slugifyValue(val) : p.slug,
                          }
                        : p
                    );
                  }}
                  className={ADMIN_INPUT}
                />
              </Field>
            </div>
            <Field label="URL Slug" required hint={isNew ? 'Auto-generated' : 'Immutable ID'}>
              <input
                type="text"
                disabled={!isNew}
                value={editing.slug}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, slug: slugifyValue(e.target.value) } : p))
                }
                className={`${ADMIN_INPUT} disabled:bg-[#F3F2EE]`}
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

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Field label="Linked Client (Optional)">
              <select
                value={editing.clientId}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  const matched = clients.find((c) => c.id === chosenId);
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          clientId: chosenId,
                          clientName: matched ? matched.name : p.clientName,
                          industry: matched?.industry || p.industry,
                        }
                      : p
                  );
                }}
                className={ADMIN_SELECT}
              >
                <option value="">— Custom / Unlinked —</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Display Client Name" required>
              <input
                type="text"
                value={editing.clientName}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, clientName: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Industry">
              <input
                type="text"
                value={editing.industry}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, industry: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Year (Only if verified)">
              <input
                type="text"
                value={editing.year || ''}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, year: e.target.value } : p))
                }
                placeholder="Optional"
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Primary Category">
              <select
                value={editing.category}
                onChange={(e) => {
                  const cat = e.target.value as PortfolioCategory;
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          category: cat,
                          categories: p.categories.includes(cat)
                            ? p.categories
                            : [cat, ...p.categories],
                        }
                      : p
                  );
                }}
                className={ADMIN_SELECT}
              >
                {PROJECT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Project Number">
              <input
                type="text"
                value={editing.number}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, number: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Homepage Featured Order">
              <input
                type="number"
                value={editing.featuredOrder ?? ''}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          featuredOrder: e.target.value ? Number(e.target.value) : undefined,
                        }
                      : p
                  )
                }
                placeholder="1, 2, 3, 4"
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
              Filter Categories (/work)
            </span>
            <div className="flex flex-wrap gap-2">
              {PROJECT_CATEGORIES.map((cat) => {
                const active = editing.categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleProjectCategory(cat)}
                    className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#4D4C47] border-[#DCDAD2] hover:border-[#111111]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="inline-flex items-center gap-2 pt-2 text-xs font-semibold text-[#111111] cursor-pointer">
            <input
              type="checkbox"
              checked={editing.featured}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, featured: e.target.checked } : p))
              }
              className="w-4 h-4 accent-[#111111]"
            />
            Feature in Homepage Selected Work (top 4 featured published projects show)
          </label>
        </SectionCard>

        <SectionCard title="Cover Visual & Presentation">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ImageUrlField
              label="Cover Image"
              value={editing.coverImage}
              onChange={(url) =>
                setEditing((p) => (p ? { ...p, coverImage: url } : p))
              }
              onOpenPicker={() =>
                setPickerTarget(() => (url: string, alt?: string) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          coverImage: url,
                          coverImageAlt: alt || p.coverImageAlt,
                        }
                      : p
                  )
                )
              }
            />
            <Field label="Cover Image Alt">
              <input
                type="text"
                value={editing.coverImageAlt}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, coverImageAlt: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Cover Presentation Mode">
              <select
                value={editing.coverPresentation}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          coverPresentation: e.target.value as CoverPresentation,
                        }
                      : p
                  )
                }
                className={ADMIN_SELECT}
              >
                <option value="artwork">Full Artwork Frame</option>
                <option value="website-scroll">Website Scrollable Preview</option>
                <option value="logo-plate">Client Logo Plate</option>
              </select>
            </Field>
            <Field label="Browser Chrome Label (for website-scroll)">
              <input
                type="text"
                value={editing.browserLabel || ''}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, browserLabel: e.target.value } : p))
                }
                placeholder="example.com"
                className={ADMIN_INPUT}
              />
            </Field>
          </div>
          <Field label="Short Project Summary" required>
            <textarea
              rows={2}
              value={editing.description}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, description: e.target.value } : p))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
        </SectionCard>

        <SectionCard title="Case Study Narrative & Deliverables" subtitle="Leave verified outcomes blank if no verified client metrics exist — do not invent figures.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Services Delivered" hint="One per line">
              <textarea
                rows={4}
                value={joinLines(editing.services)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, services: splitLines(e.target.value) } : p
                  )
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
            <Field label="Scope of Work" hint="One per line">
              <textarea
                rows={4}
                value={joinLines(editing.scopeOfWork)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, scopeOfWork: splitLines(e.target.value) } : p
                  )
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
          </div>

          <Field label="Project Overview Paragraphs" hint="One paragraph per line">
            <textarea
              rows={3}
              value={joinLines(editing.overview)}
              onChange={(e) =>
                setEditing((p) =>
                  p ? { ...p, overview: splitLines(e.target.value) } : p
                )
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>

          <Field label="Client Challenge">
            <textarea
              rows={2}
              value={editing.challenge || ''}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, challenge: e.target.value } : p))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Creative Approach" hint="One point per line">
              <textarea
                rows={4}
                value={joinLines(editing.creativeApproach)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, creativeApproach: splitLines(e.target.value) } : p
                  )
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
            <Field label="Deliverables" hint="One item per line">
              <textarea
                rows={4}
                value={joinLines(editing.deliverables)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, deliverables: splitLines(e.target.value) } : p
                  )
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
            <Field label="Verified Outcomes (Optional)" hint="Verified outcomes only">
              <textarea
                rows={4}
                value={joinLines(editing.verifiedOutcomes)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, verifiedOutcomes: splitLines(e.target.value) } : p
                  )
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          title={`Gallery Visuals (${editing.gallery.length})`}
          action={
            <button
              type="button"
              onClick={() =>
                setEditing((p) =>
                  p
                    ? {
                        ...p,
                        gallery: [
                          ...p.gallery,
                          {
                            src: '',
                            alt: '',
                            caption: '',
                            layout: 'wide',
                            presentation: 'artwork',
                          },
                        ],
                      }
                    : p
                )
              }
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="w-3.5 h-3.5" /> Add Gallery Frame
            </button>
          }
        >
          {editing.gallery.length === 0 ? (
            <p className="text-xs text-[#6B6A64]">
              No gallery frames added yet. Click "Add Gallery Frame" to attach project visuals.
            </p>
          ) : (
            <div className="space-y-4">
              {editing.gallery.map((g, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#111111]">
                      Frame {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                gallery: p.gallery.filter((_, i) => i !== idx),
                              }
                            : p
                        )
                      }
                      className={ADMIN_BTN_DANGER}
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <ImageUrlField
                      label="Image Source"
                      value={g.src}
                      onChange={(url) =>
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                gallery: p.gallery.map((item, i) =>
                                  i === idx ? { ...item, src: url } : item
                                ),
                              }
                            : p
                        )
                      }
                      onOpenPicker={() =>
                        setPickerTarget(() => (url: string, alt?: string) =>
                          setEditing((p) =>
                            p
                              ? {
                                  ...p,
                                  gallery: p.gallery.map((item, i) =>
                                    i === idx
                                      ? { ...item, src: url, alt: alt || item.alt }
                                      : item
                                  ),
                                }
                              : p
                          )
                        )
                      }
                    />
                    <Field label="Alt Text">
                      <input
                        type="text"
                        value={g.alt}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditing((p) =>
                            p
                              ? {
                                  ...p,
                                  gallery: p.gallery.map((item, i) =>
                                    i === idx ? { ...item, alt: val } : item
                                  ),
                                }
                              : p
                          );
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                    <Field label="Caption">
                      <input
                        type="text"
                        value={g.caption}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditing((p) =>
                            p
                              ? {
                                  ...p,
                                  gallery: p.gallery.map((item, i) =>
                                    i === idx ? { ...item, caption: val } : item
                                  ),
                                }
                              : p
                          );
                        }}
                        className={ADMIN_INPUT}
                      />
                    </Field>
                    <div className="grid grid-cols-2 gap-2">
                      <Field label="Layout">
                        <select
                          value={g.layout}
                          onChange={(e) => {
                            const val = e.target.value as ProjectVisualItem['layout'];
                            setEditing((p) =>
                              p
                                ? {
                                    ...p,
                                    gallery: p.gallery.map((item, i) =>
                                      i === idx ? { ...item, layout: val } : item
                                    ),
                                  }
                                : p
                            );
                          }}
                          className={ADMIN_SELECT}
                        >
                          <option value="wide">Wide (Full Width)</option>
                          <option value="split-left">Split Left</option>
                          <option value="split-right">Split Right</option>
                        </select>
                      </Field>
                      <Field label="Presentation">
                        <select
                          value={g.presentation || 'artwork'}
                          onChange={(e) => {
                            const val = e.target.value as 'artwork' | 'website-full';
                            setEditing((p) =>
                              p
                                ? {
                                    ...p,
                                    gallery: p.gallery.map((item, i) =>
                                      i === idx ? { ...item, presentation: val } : item
                                    ),
                                  }
                                : p
                            );
                          }}
                          className={ADMIN_SELECT}
                        >
                          <option value="artwork">Artwork</option>
                          <option value="website-full">Full Website Scroll</option>
                        </select>
                      </Field>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="SEO Metadata">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="SEO Title">
              <input
                type="text"
                value={editing.seoTitle}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, seoTitle: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="SEO Meta Description">
              <textarea
                rows={2}
                value={editing.seoDescription}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, seoDescription: e.target.value } : p))
                }
                className={ADMIN_TEXTAREA}
              />
            </Field>
          </div>
        </SectionCard>

        <MediaPickerModal
          isOpen={Boolean(pickerTarget)}
          onClose={() => setPickerTarget(null)}
          defaultFolder="work"
          onSelect={(url, alt) => pickerTarget?.(url, alt)}
        />
      </div>
    );
  }

  const filtered = items.filter((p) => {
    const matchesCat =
      categoryFilter === 'all' ||
      p.category === categoryFilter ||
      p.categories.includes(categoryFilter as PortfolioCategory);
    const matchesSearch =
      !search.trim() ||
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.clientName.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Projects & Case Studies ({items.length})
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Create, reorder, feature, preview, and publish portfolio case studies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setEditing(createEmptyProject(items.length));
          }}
          className={ADMIN_BTN_PRIMARY}
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#8E8D87] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects or clients..."
            className={`${ADMIN_INPUT} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`${ADMIN_SELECT} w-auto`}
        >
          <option value="all">All Categories</option>
          {PROJECT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className={`${ADMIN_CARD} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#ECEBE6] bg-[#FCFCFA] text-[11px] uppercase tracking-[0.08em] text-[#6B6A64]">
                <th className="py-3 px-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Project</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Featured</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEBE6]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6B6A64]">
                    Loading projects...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6B6A64]">
                    No projects found.
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr key={item.slug} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <span className="text-xs font-mono text-[#6B6A64] w-6">
                          {item.number}
                        </span>
                        <button
                          type="button"
                          disabled={idx === 0 || Boolean(search) || categoryFilter !== 'all'}
                          onClick={() => void handleMove(idx, -1)}
                          className="p-1 text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            idx === filtered.length - 1 ||
                            Boolean(search) ||
                            categoryFilter !== 'all'
                          }
                          onClick={() => void handleMove(idx, 1)}
                          className="p-1 text-[#6B6A64] hover:text-[#111111] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#111111]">{item.title}</p>
                      <p className="text-xs text-[#6B6A64]">{item.clientName}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5B5A55]">
                      {item.category}
                    </td>
                    <td className="py-3 px-4">
                      {item.featured ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#806000]">
                          <Star className="w-3.5 h-3.5 fill-[#F8C311] text-[#D4A300]" />
                          Featured {item.featuredOrder ? `#${item.featuredOrder}` : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-[#8E8D87]">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewRoute(`/work/${item.slug}?preview=true`)
                          }
                          className={ADMIN_BTN_SECONDARY}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsNew(false);
                            setEditing(item);
                          }}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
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
