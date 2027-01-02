import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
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
  slugify,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

const CATEGORIES: ArticleCategory[] = [
  'Branding',
  'Digital Marketing',
  'SEO',
  'Web Development',
  'Social Media',
  'Design & Creative',
];

const PAGE_SIZE = 10;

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
 * Manages the canonical `articles` Firestore collection (preserving all existing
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
  const [pageIdx, setPageIdx] = useState(1);

  const [editing, setEditing] = useState<CmsArticleRecord | null>(null);
  const [baseline, setBaseline] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [baselineTags, setBaselineTags] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CmsArticleRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isDirty = useMemo(
    () =>
      Boolean(editing) &&
      (JSON.stringify(editing) !== baseline || tagsText !== baselineTags),
    [editing, baseline, tagsText, baselineTags]
  );
  useUnsavedGuard(isDirty);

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

  useEffect(() => {
    setPageIdx(1);
  }, [query, statusFilter, catFilter]);

  const openEditor = (article: CmsArticleRecord, creating: boolean) => {
    const cloned = structuredClone(article);
    const nextTags = (article.tags || []).join(', ');
    setIsNew(creating);
    setEditing(cloned);
    setBaseline(JSON.stringify(cloned));
    setTagsText(nextTags);
    setBaselineTags(nextTags);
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

  const counts = useMemo(
    () => ({
      all: articles.length,
      draft: articles.filter((a) => a.status === 'draft').length,
      scheduled: articles.filter((a) => a.status === 'scheduled').length,
      published: articles.filter((a) => a.status === 'published').length,
    }),
    [articles]
  );

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      const q = query.trim().toLowerCase();
      if (q && !a.title.toLowerCase().includes(q) && !a.slug.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (catFilter !== 'all' && a.category !== catFilter) return false;
      return true;
    });
  }, [articles, query, statusFilter, catFilter]);

  const paged = useMemo(
    () => filtered.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE),
    [filtered, pageIdx]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Articles & Insights"
        description="Manage editorial articles with structured sections, isolated drafts, scheduled publishing, and live SEO previews."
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

      <div className="flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
        <SegmentedTabs
          value={statusFilter}
          onChange={setStatusFilter}
          tabs={[
            { id: 'all', label: 'All', count: counts.all },
            { id: 'draft', label: 'Draft', count: counts.draft },
            { id: 'scheduled', label: 'Scheduled', count: counts.scheduled },
            { id: 'published', label: 'Published', count: counts.published },
          ]}
        />
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search articles…"
            className="sm:w-64"
          />
          <SelectInput value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="w-auto">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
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
                <th className="py-2.5 px-5 font-medium">Article</th>
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Schedule / Published</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {paged.map((art) => (
                <tr key={art.slug} className={`transition-colors ${t.hoverBg}`}>
                  <td className="py-3 px-5">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-8 rounded-[4px] overflow-hidden shrink-0 border ${t.border} ${t.surfaceAlt} flex items-center justify-center`}
                      >
                        {art.featuredImage ? (
                          <img
                            src={art.featuredImage}
                            alt={art.imageAlt || art.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className={`w-3.5 h-3.5 ${t.textSubtle}`} />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className={`font-medium flex items-center gap-1.5 ${t.text}`}>
                          <span className="truncate">{art.title}</span>
                          {art.featured && (
                            <Star className="w-3.5 h-3.5 text-[#D99B00] fill-[#F8C311] shrink-0" />
                          )}
                        </p>
                        <p className={`text-[12px] font-mono truncate ${t.textSubtle}`}>
                          /insights/{art.slug}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 text-[12.5px] ${t.textMuted}`}>{art.category}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={art.status} />
                  </td>
                  <td className={`py-3 px-4 text-[12px] tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                    {art.scheduledPublishAt
                      ? art.scheduledPublishAt.slice(0, 16).replace('T', ' ')
                      : art.publishedAt || '—'}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openEditor(art, false)}>
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(art)}
                          aria-label={`Delete ${art.title}`}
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
        title={isNew ? 'New Article' : `Edit Article: ${editing?.title || ''}`}
        subtitle={editing?.slug ? `/insights/${editing.slug}` : undefined}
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
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </AdminButton>
              <AdminButton variant="secondary" onClick={() => handleSave('scheduled')} disabled={saving}>
                Schedule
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
              onDiscard={() => {
                setEditing(JSON.parse(baseline) as CmsArticleRecord);
                setTagsText(baselineTags);
              }}
              onSave={() => handleSave('draft')}
              saving={saving}
              saveLabel="Save Draft"
            />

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
              <Field label="Scheduled Publish">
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
              <ImageUploadField
                label="Cover Image"
                value={editing.featuredImage}
                onChange={(next) => setEditing({ ...editing, featuredImage: next })}
                onPick={() => setMediaOpen(true)}
                buttonLabel="Browse"
              />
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
                <p className={`text-[13.5px] font-semibold ${t.text}`}>
                  Article Sections ({editing.sections.length})
                </p>
                <AdminButton variant="secondary" size="sm" onClick={addSection}>
                  <Plus className="w-3.5 h-3.5" />
                  Add Section
                </AdminButton>
              </div>
              {editing.sections.map((sec, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-[4px] space-y-3 ${t.surfaceAlt} border ${t.border}`}
                >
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
                      className="text-[12px] font-medium text-[#DC2626] hover:underline shrink-0 cursor-pointer"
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

            <div className={`pt-4 border-t ${t.border} space-y-4`}>
              <p className={`text-[13.5px] font-semibold ${t.text}`}>SEO & Search Preview</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
              <div className={`p-4 rounded-[4px] border ${t.border} ${t.surfaceAlt} space-y-1`}>
                <p className={`text-[11px] font-medium ${t.isDark ? 'text-[#4ADE80]' : 'text-[#15803D]'}`}>
                  brandyatra.com/insights/{editing.slug || 'article-slug'}
                </p>
                <p className={`text-[15px] font-medium truncate ${t.isDark ? 'text-[#93C5FD]' : 'text-[#1D4ED8]'}`}>
                  {editing.seoTitle || editing.title || 'Article Title | Brand Yatra'}
                </p>
                <p className={`text-[12.5px] leading-relaxed line-clamp-2 ${t.textMuted}`}>
                  {editing.seoDescription || editing.excerpt || 'Meta description preview will appear here.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </SideDrawer>

      <Modal open={previewOpen} title="Article Preview" onClose={() => setPreviewOpen(false)} size="lg">
        {editing && (
          <article className="space-y-4">
            {editing.featuredImage && (
              <img
                src={editing.featuredImage}
                alt={editing.imageAlt || editing.title}
                referrerPolicy="no-referrer"
                className="w-full rounded-[4px] aspect-16/9 object-cover"
              />
            )}
            <p className={`text-[12px] ${t.textSubtle}`}>{editing.category} · {editing.status}</p>
            <h4 className={`font-admin-display text-[34px] font-normal tracking-[0.025em] leading-[1.05] ${t.text}`}>
              {editing.title}
            </h4>
            <p className={`text-[14px] font-medium ${t.textMuted}`}>{editing.excerpt}</p>
            <div className={`space-y-3 text-[13.5px] leading-relaxed ${t.text}`}>
              {editing.introduction.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {editing.sections.map((sec, i) => (
              <div key={i} className="space-y-2 pt-2">
                <h5 className={`font-admin-display text-[24px] font-normal tracking-[0.025em] leading-[1.1] ${t.text}`}>{sec.heading}</h5>
                {sec.paragraphs.map((p, pi) => (
                  <p key={pi} className={`text-[13.5px] leading-relaxed ${t.textMuted}`}>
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
