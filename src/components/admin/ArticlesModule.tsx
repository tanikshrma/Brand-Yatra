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
  deleteArticle,
  listAllArticles,
  reorderArticles,
  saveArticle,
} from '../../cms/service';
import type { CmsArticleRecord, PublishStatus } from '../../cms/types';
import type { ArticleCategory } from '../../data/articles';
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

const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'Branding',
  'Digital Marketing',
  'SEO',
  'Web Development',
  'Social Media',
  'Design & Creative',
];

function createEmptyArticle(nextSort: number): CmsArticleRecord {
  return {
    slug: '',
    sortOrder: nextSort,
    status: 'draft',
    featured: false,
    featuredOnHome: false,
    title: '',
    category: 'Branding',
    excerpt: '',
    featuredImage: '/images/services/brand-strategy-craft.jpg',
    imageAlt: 'Article featured image',
    author: { name: 'Brand Yatra Editorial', role: 'Strategy Team' },
    publishedAt: '',
    articleUpdatedAt: '',
    introduction: [''],
    sections: [
      {
        id: 'section-1',
        heading: '',
        paragraphs: [''],
        keyPoints: [],
      },
    ],
    internalLinks: [],
    seoTitle: '',
    seoDescription: '',
  };
}

export function ArticlesModule({
  onNotify,
  onPreviewRoute,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
  onPreviewRoute: (path: string) => void;
}) {
  const { refreshPublicContent } = useCms();
  const [items, setItems] = useState<CmsArticleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [editing, setEditing] = useState<CmsArticleRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const list = await listAllArticles();
      setItems(list);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to fetch articles from Firestore.',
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
    const cleanSlug = slugifyValue(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim()) {
      onNotify('Article title and valid URL slug are required.', 'error');
      return;
    }

    setSaving(true);
    try {
      await saveArticle({ ...editing, slug: cleanSlug });
      await Promise.all([loadItems(), refreshPublicContent()]);
      setEditing(null);
      setIsNew(false);
      onNotify(`Saved article "${editing.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save article.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (article: CmsArticleRecord) => {
    try {
      await deleteArticle(article.slug);
      await Promise.all([loadItems(), refreshPublicContent()]);
      onNotify(`Deleted article "${article.title}".`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to delete article.',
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
      await reorderArticles(updated);
      await refreshPublicContent();
      onNotify('Article order updated.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Reorder failed.', 'error');
      void loadItems();
    }
  };

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#111111]">
              {isNew ? 'New Insight Article' : `Edit Article: ${editing.title}`}
            </h2>
            <p className="text-xs text-[#6B6A64] mt-0.5">
              Route: /insights/{editing.slug || 'slug-preview'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {editing.slug && !isNew && (
              <button
                type="button"
                onClick={() => onPreviewRoute(`/insights/${editing.slug}?preview=true`)}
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
              {saving ? 'Saving...' : 'Save Article'}
            </button>
          </div>
        </div>

        <SectionCard title="Article Metadata & Publishing">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <Field label="Article Title" required>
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
            <Field label="URL Slug" required>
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
            <Field label="Category">
              <select
                value={editing.category}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, category: e.target.value as ArticleCategory } : p
                  )
                }
                className={ADMIN_SELECT}
              >
                {ARTICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Author Name">
              <input
                type="text"
                value={editing.author?.name || ''}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          author: { name: e.target.value, role: p.author?.role },
                        }
                      : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Author Role">
              <input
                type="text"
                value={editing.author?.role || ''}
                onChange={(e) =>
                  setEditing((p) =>
                    p
                      ? {
                          ...p,
                          author: { name: p.author?.name || '', role: e.target.value },
                        }
                      : p
                  )
                }
                className={ADMIN_INPUT}
              />
            </Field>
            <Field label="Published Display Date">
              <input
                type="text"
                value={editing.publishedAt || ''}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, publishedAt: e.target.value } : p))
                }
                placeholder="Optional (e.g. Oct 2026)"
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <Field label="Excerpt Summary" required>
            <textarea
              rows={2}
              value={editing.excerpt}
              onChange={(e) =>
                setEditing((p) => (p ? { ...p, excerpt: e.target.value } : p))
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <ImageUrlField
              label="Featured Image"
              value={editing.featuredImage}
              onChange={(url) =>
                setEditing((p) => (p ? { ...p, featuredImage: url } : p))
              }
              onOpenPicker={() => setPickerOpen(true)}
            />
            <Field label="Featured Image Alt">
              <input
                type="text"
                value={editing.imageAlt}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, imageAlt: e.target.value } : p))
                }
                className={ADMIN_INPUT}
              />
            </Field>
          </div>

          <div className="flex flex-wrap gap-6 pt-2 border-t border-[#ECEBE6]">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) =>
                  setEditing((p) => (p ? { ...p, featured: e.target.checked } : p))
                }
                className="w-4 h-4 accent-[#111111]"
              />
              Featured Article on /insights
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#111111] cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.featuredOnHome)}
                onChange={(e) =>
                  setEditing((p) =>
                    p ? { ...p, featuredOnHome: e.target.checked } : p
                  )
                }
                className="w-4 h-4 accent-[#111111]"
              />
              Highlight in Homepage Latest Insights (top 3)
            </label>
          </div>
        </SectionCard>

        <SectionCard title="Introduction">
          <Field label="Opening Paragraphs" hint="One paragraph per line">
            <textarea
              rows={4}
              value={joinLines(editing.introduction)}
              onChange={(e) =>
                setEditing((p) =>
                  p ? { ...p, introduction: splitLines(e.target.value) } : p
                )
              }
              className={ADMIN_TEXTAREA}
            />
          </Field>
        </SectionCard>

        <SectionCard
          title={`Editorial Sections (${editing.sections.length})`}
          action={
            <button
              type="button"
              onClick={() =>
                setEditing((p) =>
                  p
                    ? {
                        ...p,
                        sections: [
                          ...p.sections,
                          {
                            id: `section-${p.sections.length + 1}`,
                            heading: '',
                            paragraphs: [''],
                            keyPoints: [],
                          },
                        ],
                      }
                    : p
                )
              }
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="w-3.5 h-3.5" /> Add Section
            </button>
          }
        >
          <div className="space-y-4">
            {editing.sections.map((sec, idx) => (
              <div
                key={idx}
                className="p-4 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#111111]">
                    Section {idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setEditing((p) =>
                        p
                          ? {
                              ...p,
                              sections: p.sections.filter((_, i) => i !== idx),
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
                  <Field label="Section Heading">
                    <input
                      type="text"
                      value={sec.heading}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                sections: p.sections.map((s, i) =>
                                  i === idx ? { ...s, heading: val } : s
                                ),
                              }
                            : p
                        );
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                  <Field label="Section ID Anchor">
                    <input
                      type="text"
                      value={sec.id}
                      onChange={(e) => {
                        const val = slugifyValue(e.target.value);
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                sections: p.sections.map((s, i) =>
                                  i === idx ? { ...s, id: val || s.id } : s
                                ),
                              }
                            : p
                        );
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                </div>
                <Field label="Paragraphs" hint="One paragraph per line">
                  <textarea
                    rows={3}
                    value={joinLines(sec.paragraphs)}
                    onChange={(e) => {
                      const val = splitLines(e.target.value);
                      setEditing((p) =>
                        p
                          ? {
                              ...p,
                              sections: p.sections.map((s, i) =>
                                i === idx ? { ...s, paragraphs: val } : s
                              ),
                            }
                          : p
                      );
                    }}
                    className={ADMIN_TEXTAREA}
                  />
                </Field>
                <Field label="Key Bullet Points (Optional)" hint="One point per line">
                  <textarea
                    rows={3}
                    value={joinLines(sec.keyPoints)}
                    onChange={(e) => {
                      const val = splitLines(e.target.value);
                      setEditing((p) =>
                        p
                          ? {
                              ...p,
                              sections: p.sections.map((s, i) =>
                                i === idx ? { ...s, keyPoints: val } : s
                              ),
                            }
                          : p
                      );
                    }}
                    className={ADMIN_TEXTAREA}
                  />
                </Field>
              </div>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          title="Related Internal Service Links"
          action={
            <button
              type="button"
              onClick={() =>
                setEditing((p) =>
                  p
                    ? {
                        ...p,
                        internalLinks: [
                          ...(p.internalLinks || []),
                          { label: '', href: '/services/branding-and-identity', description: '' },
                        ],
                      }
                    : p
                )
              }
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="w-3.5 h-3.5" /> Add Link
            </button>
          }
        >
          {(editing.internalLinks || []).length === 0 ? (
            <p className="text-xs text-[#6B6A64]">
              No internal links configured yet.
            </p>
          ) : (
            <div className="space-y-3">
              {(editing.internalLinks || []).map((link, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-md border border-[#E6E5E0] bg-[#FAF9F6] grid grid-cols-1 md:grid-cols-4 gap-2.5 items-end"
                >
                  <Field label="Label">
                    <input
                      type="text"
                      value={link.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                internalLinks: (p.internalLinks || []).map((l, i) =>
                                  i === idx ? { ...l, label: val } : l
                                ),
                              }
                            : p
                        );
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                  <Field label="Href">
                    <input
                      type="text"
                      value={link.href}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                internalLinks: (p.internalLinks || []).map((l, i) =>
                                  i === idx ? { ...l, href: val } : l
                                ),
                              }
                            : p
                        );
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                  <Field label="Description">
                    <input
                      type="text"
                      value={link.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                internalLinks: (p.internalLinks || []).map((l, i) =>
                                  i === idx ? { ...l, description: val } : l
                                ),
                              }
                            : p
                        );
                      }}
                      className={ADMIN_INPUT}
                    />
                  </Field>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing((p) =>
                          p
                            ? {
                                ...p,
                                internalLinks: (p.internalLinks || []).filter(
                                  (_, i) => i !== idx
                                ),
                              }
                            : p
                        )
                      }
                      className={ADMIN_BTN_DANGER}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
          isOpen={pickerOpen}
          onClose={() => setPickerOpen(false)}
          defaultFolder="insights"
          onSelect={(url, alt) =>
            setEditing((p) =>
              p
                ? {
                    ...p,
                    featuredImage: url,
                    imageAlt: alt || p.imageAlt,
                  }
                : p
            )
          }
        />
      </div>
    );
  }

  const filtered = items.filter((a) => {
    const matchesCat = categoryFilter === 'all' || a.category === categoryFilter;
    const matchesSearch =
      !search.trim() ||
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.excerpt.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Insights & Blogs ({items.length})
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Create, edit, reorder, draft, preview, and publish editorial guides.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setIsNew(true);
            setEditing(createEmptyArticle(items.length));
          }}
          className={ADMIN_BTN_PRIMARY}
        >
          <Plus className="w-4 h-4" />
          New Article
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#8E8D87] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search insights..."
            className={`${ADMIN_INPUT} pl-9`}
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={`${ADMIN_SELECT} w-auto`}
        >
          <option value="all">All Categories</option>
          {ARTICLE_CATEGORIES.map((c) => (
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
                <th className="py-3 px-4 font-semibold">Article</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Spotlight</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEBE6]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6B6A64]">
                    Loading insights...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-[#6B6A64]">
                    No articles found.
                  </td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <tr key={item.slug} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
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
                      <p className="text-xs text-[#6B6A64] line-clamp-1">
                        {item.excerpt}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#5B5A55]">
                      {item.category}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {item.featured && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#806000]">
                            <Star className="w-3 h-3 fill-[#F8C311] text-[#D4A300]" />
                            Featured
                          </span>
                        )}
                        {item.featuredOnHome && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F5F4F0] text-[10px] font-semibold uppercase text-[#111111]">
                            Home
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewRoute(`/insights/${item.slug}?preview=true`)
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
