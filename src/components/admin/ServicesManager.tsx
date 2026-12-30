import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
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
  extractErrorMessage,
  slugify,
  useAdminTheme,
  useToast,
} from './ui';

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

  const [editing, setEditing] = useState<CmsServiceRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaTarget, setMediaTarget] = useState<'hero' | 'overview' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CmsServiceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const filtered = useMemo(() => {
    return services.filter((s) => {
      const q = query.trim().toLowerCase();
      if (q && !s.title.toLowerCase().includes(q) && !s.slug.toLowerCase().includes(q)) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [services, query, statusFilter]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Services"
        description="Manage all 12 core services including copy sections, FAQs, imagery, display order, visibility, and SEO metadata."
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
                setEditing(makeEmptyService(services.length + 1));
              }}
            >
              <Plus className="w-4 h-4" />
              New Service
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
            placeholder="Search services…"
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
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No services found"
          description="Services appear once seeded in Firestore or added here."
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-4 font-medium w-20">Order</th>
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Capabilities</th>
                <th className="py-3 px-4 font-medium">FAQs</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((svc, idx) => (
                <tr key={svc.slug} className={t.hoverBg}>
                  <td className="py-3 px-4 tabular-nums">
                    <div className="inline-flex items-center gap-1">
                      <span className={`text-xs w-5 ${t.textSubtle}`}>{svc.sortOrder}</span>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, -1)}
                        disabled={idx === 0 || statusFilter !== 'all' || Boolean(query)}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311]"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorder(idx, 1)}
                        disabled={idx === services.length - 1 || statusFilter !== 'all' || Boolean(query)}
                        className="p-0.5 disabled:opacity-25 hover:text-[#F8C311]"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <p className={`font-medium ${t.text}`}>
                      {svc.number}. {svc.title}
                    </p>
                    <p className={`text-xs font-mono ${t.textSubtle}`}>/services/{svc.slug}</p>
                  </td>
                  <td className={`py-3 px-4 tabular-nums ${t.textMuted}`}>{svc.capabilities?.length || 0}</td>
                  <td className={`py-3 px-4 tabular-nums ${t.textMuted}`}>{svc.faqs?.length || 0}</td>
                  <td className="py-3 px-4">
                    <StatusLabel status={svc.status} />
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setIsNew(false);
                          setEditing(structuredClone(svc));
                        }}
                      >
                        Edit
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(svc)}>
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
                <Upload className="w-4 h-4" />
                {saving ? 'Saving…' : 'Publish'}
              </AdminButton>
            </>
          )
        }
      >
        {editing && (
          <div className="space-y-5">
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
              <Field label="Hero Image">
                <div className="flex gap-2">
                  <TextInput
                    value={editing.heroImage}
                    onChange={(e) => setEditing({ ...editing, heroImage: e.target.value })}
                  />
                  <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('hero')}>
                    Pick
                  </AdminButton>
                </div>
              </Field>
              <Field label="Overview Image">
                <div className="flex gap-2">
                  <TextInput
                    value={editing.overviewImage}
                    onChange={(e) => setEditing({ ...editing, overviewImage: e.target.value })}
                  />
                  <AdminButton variant="secondary" size="sm" onClick={() => setMediaTarget('overview')}>
                    Pick
                  </AdminButton>
                </div>
              </Field>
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
                <p className={`text-sm font-medium ${t.text}`}>FAQs ({editing.faqs.length})</p>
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
                <div key={idx} className={`p-3 space-y-2 ${t.surfaceAlt} border ${t.border}`}>
                  <div className="flex gap-2">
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
                      className="text-xs text-[#F87171] hover:underline shrink-0"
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
      </Modal>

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
