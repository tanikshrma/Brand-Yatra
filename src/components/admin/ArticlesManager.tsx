import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Plus, RefreshCw, Save, Search, Trash2, Upload } from 'lucide-react';
import {
  deleteArticle,
  listAllArticles,
  saveArticle,
  type CmsActor,
} from '../../cms/repository';
import type { ArticleStatus, CmsArticleRecord } from '../../cms/types';
import type { ArticleCategory, ArticleSection } from '../../data/articles';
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
  slugify,
  useAdminTheme,
  useToast,
} from './ui';

const CATEGORIES: ArticleCategory[] = [
  'Branding',
  'Digital Marketing',
  'SEO',
  'Web Development',
  'Social Media',
  'Design & Creative',
];

function makeEmptyArticle(nextOrder: number): CmsArticleRecord {
  return {
    slug: '',
    title: '',
    category: 'Branding',
    excerpt: '',
    featuredImage: '',
    imageAlt: '',
    status: 'draft',
    sortOrder: nextOrder,
    featured: false,
    featuredOnHome: false,
    tags: [],
    introduction: [],
    sections: [],
    seoTitle: '',
    seoDescription: '',
    scheduledPublishAt: '',
  };
}

function linesToArray(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/**
 * Manages the canonical `articles` Firestore collection (preserving all 11 existing
 * articles including drafts, sitemap REST integration, and scheduled cron publishing).
 */
export function ArticlesManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [articles, setArticles] = useState<CmsArticleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ArticleStatus>('all');
  const [catFilter, setCatFilter] = useState<string>('all');

  const [editing, setEditing] = useState<CmsArticleRecord | null>(null);
  const [tagsText, setTagsText] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CmsArticleRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setArticles(await listAllArticles());
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load articles.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = (article: CmsArticleRecord, creating: boolean) => {
    setIsNew(creating);
    setEditing(structuredClone(article));
    setTagsText((article.tags || []).join(', '));
  };

  const handleSave = async (nextStatus?: ArticleStatus) => {
    if (!editing) return;
    const status = nextStatus || editing.status;
    const cleanSlug = slugify(editing.slug || editing.title);
    if (!cleanSlug || !editing.title.trim() || !editing.excerpt.trim()) {
      pushToast('Title, slug, and excerpt are required.', 'error');
      return;
    }
    if (status !== 'draft' && editing.introduction.filter((p) => p.trim()).length === 0) {
      pushToast('At least one introduction paragraph is required before publishing or scheduling.', 'error');
      return;
    }
    if (status === 'scheduled' && !editing.scheduledPublishAt?.trim()) {
      pushToast('Select a scheduled publish date/time.', 'error');
      return;
    }

    const parsedTags = tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, 15);

    const scheduleIso =
      status === 'scheduled' && editing.scheduledPublishAt
        ? new Date(editing.scheduledPublishAt).toISOString()
        : undefined;

    setSaving(true);
    try {
      const payload: CmsArticleRecord = {
        ...editing,
        slug: cleanSlug,
        title: editing.title.trim(),
        excerpt: editing.excerpt.trim(),
        status,
        tags: parsedTags,
        ...(scheduleIso ? { scheduledPublishAt: scheduleIso } : { scheduledPublishAt: undefined }),
        seoTitle: editing.seoTitle.trim() || `${editing.title.trim()} | Brand Yatra`,
        seoDescription: editing.seoDescription.trim() || editing.excerpt.trim().slice(0, 160),
      };
      await saveArticle(actor, payload, isNew);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Article "${payload.title}" saved (${status}).`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save article.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setDeleting(true);
    try {
      await deleteArticle(actor, deleteTarget.slug);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Deleted article "${deleteTarget.title}".`, 'success');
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
    const sec: ArticleSection = {
      id: `section-${editing.sections.length + 1}`,
      heading: '',
      paragraphs: [],
      keyPoints: [],
    };
    setEditing({ ...editing, sections: [...editing.sections, sec] });
  };

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      const q = query.trim().toLowerCase();
      if (q && !a.title.toLowerCase().includes(q) && !a.slug.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      return true;
    });
  }, [articles, query, statusFilter, catFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Blog & Insights"
        description="Canonical articles collection supporting structured rich content, drafts, scheduled publishing, and SEO metadata."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyArticle(articles.length + 1), true)}
            >
              <Plus className="w-4 h-4" />
              New Article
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
            placeholder="Search articles by title or slug…"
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
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ArticleStatus)}
            className="w-auto"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
            <option value="draft">Draft</option>
          </SelectInput>
        </div>
      </div>

      {loading ? (
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No articles found"
          description="Create an article or adjust your active filters."
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-5 font-medium">Article</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Schedule</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((art) => (
                <tr key={art.slug} className={t.hoverBg}>
                  <td className="py-3 px-5">
                    <p className={`font-medium ${t.text}`}>{art.title}</p>
                    <p className={`text-xs font-mono ${t.textSubtle}`}>/insights/{art.slug}</p>
                  </td>
                  <td className={`py-3 px-4 text-xs ${t.textMuted}`}>{art.category}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={art.status} />
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums ${t.textSubtle}`}>
                    {art.scheduledPublishAt ? art.scheduledPublishAt.slice(0, 16).replace('T', ' ') : art.publishedAt || '—'}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(art, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(art)}>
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
        title={isNew ? 'New Article' : `Edit Article: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/insights/${editing.slug}` : undefined}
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
                <Save className="w-4 h-4" />
                Save Draft
              </AdminButton>
              <AdminButton variant="secondary" onClick={() => handleSave('scheduled')} disabled={saving}>
                Schedule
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Article Title" required>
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
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Field label="Category">
                <SelectInput
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value as ArticleCategory })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label="Tags (comma-separated)">
                <TextInput
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="branding, seo, startups"
                />
              </Field>
              <Field label="Scheduled Publish Date & Time">
                <TextInput
                  type="datetime-local"
                  value={editing.scheduledPublishAt ? editing.scheduledPublishAt.slice(0, 16) : ''}
                  onChange={(e) =>
                    setEditing({ ...editing, scheduledPublishAt: e.target.value })
                  }
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Cover Image URL">
                <div className="flex gap-2">
                  <TextInput
                    value={editing.featuredImage}
                    onChange={(e) => setEditing({ ...editing, featuredImage: e.target.value })}
                  />
                  <AdminButton variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
                    Upload
                  </AdminButton>
                </div>
              </Field>
              <Field label="Cover Image Alt Text">
                <TextInput
                  value={editing.imageAlt}
                  onChange={(e) => setEditing({ ...editing, imageAlt: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Excerpt" required>
              <TextArea
                rows={2}
                value={editing.excerpt}
                onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
              />
            </Field>

            <Field label="Introduction Paragraphs (one per line; required to publish/schedule)">
              <TextArea
                rows={3}
                value={editing.introduction.join('\n')}
                onChange={(e) => setEditing({ ...editing, introduction: linesToArray(e.target.value) })}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ToggleSwitch
                label="Featured Article"
                checked={Boolean(editing.featured)}
                onChange={(featured) => setEditing({ ...editing, featured })}
              />
              <ToggleSwitch
                label="Show on Homepage Insights"
                checked={Boolean(editing.featuredOnHome)}
                onChange={(featuredOnHome) => setEditing({ ...editing, featuredOnHome })}
              />
            </div>

            <div className={`pt-4 border-t ${t.border} space-y-3`}>
              <div className="flex items-center justify-between">
                <p className={`text-sm font-medium ${t.text}`}>Article Sections ({editing.sections.length})</p>
                <AdminButton variant="secondary" size="sm" onClick={addSection}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Section
                </AdminButton>
              </div>
              {editing.sections.map((sec, idx) => (
                <div key={idx} className={`p-4 space-y-3 ${t.surfaceAlt} border ${t.border}`}>
                  <div className="flex items-center gap-2">
                    <TextInput
                      placeholder="Section Heading"
                      value={sec.heading}
                      onChange={(e) => {
                        const next = [...editing.sections];
                        next[idx] = { ...sec, heading: e.target.value };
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
                  <TextArea
                    rows={3}
                    placeholder="Paragraphs (one per line)"
                    value={sec.paragraphs.join('\n')}
                    onChange={(e) => {
                      const next = [...editing.sections];
                      next[idx] = { ...sec, paragraphs: linesToArray(e.target.value) };
                      setEditing({ ...editing, sections: next });
                    }}
                  />
                  <TextArea
                    rows={2}
                    placeholder="Key Points (optional, one per line)"
                    value={(sec.keyPoints || []).join('\n')}
                    onChange={(e) => {
                      const next = [...editing.sections];
                      next[idx] = { ...sec, keyPoints: linesToArray(e.target.value) };
                      setEditing({ ...editing, sections: next });
                    }}
                  />
                </div>
              ))}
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

      <Modal open={previewOpen} title="Article Preview" onClose={() => setPreviewOpen(false)} size="lg">
        {editing && (
          <article className="space-y-4">
            {editing.featuredImage && (
              <img
                src={editing.featuredImage}
                alt={editing.imageAlt || editing.title}
                referrerPolicy="no-referrer"
                className="w-full aspect-16/9 object-cover"
              />
            )}
            <p className={`text-xs ${t.textSubtle}`}>{editing.category} · {editing.status}</p>
            <h4 className={`font-heading text-4xl leading-none ${t.text}`}>{editing.title}</h4>
            <p className={`text-sm font-medium ${t.textMuted}`}>{editing.excerpt}</p>
            <div className={`space-y-3 text-sm leading-relaxed ${t.text}`}>
              {editing.introduction.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {editing.sections.map((sec, i) => (
              <div key={i} className="space-y-2 pt-2">
                <h5 className={`font-heading text-2xl ${t.text}`}>{sec.heading}</h5>
                {sec.paragraphs.map((p, pi) => (
                  <p key={pi} className={`text-sm leading-relaxed ${t.textMuted}`}>
                    {p}
                  </p>
                ))}
              </div>
            ))}
          </article>
        )}
      </Modal>

      <MediaPickerModal
        open={mediaOpen}
        actor={actor}
        defaultFolder="brand-yatra/articles"
        onClose={() => setMediaOpen(false)}
        onSelect={(asset) => {
          if (editing) {
            setEditing({
              ...editing,
              featuredImage: asset.url,
              imageAlt: editing.imageAlt || asset.altText,
            });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Article"
        message={`Permanently delete article "${deleteTarget?.title || ''}" from the articles collection?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
