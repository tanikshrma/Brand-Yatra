import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Plus, RefreshCw, Star, Trash2, Upload } from 'lucide-react';
import {
  deleteTestimonial,
  listAllTestimonials,
  saveTestimonial,
  type CmsActor,
} from '../../cms/repository';
import type { TestimonialRecord } from '../../cms/types';
import { useCms } from '../../context/CmsContext';
import { MediaPickerModal } from './MediaPickerModal';
import {
  AdminButton,
  AdminCardSkeleton,
  AdminEmptyState,
  AdminErrorState,
  ConfirmDialog,
  Field,
  ImageUploadField,
  PageHeader,
  SearchInput,
  SegmentedTabs,
  SideDrawer,
  StatusLabel,
  TextArea,
  TextInput,
  ToggleSwitch,
  UnsavedChangesBanner,
  extractErrorMessage,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

function makeEmptyTestimonial(nextOrder: number): TestimonialRecord {
  return {
    id: `testimonial-${Date.now()}`,
    clientName: '',
    designation: '',
    company: '',
    quote: '',
    rating: 5,
    clientLogo: '',
    featured: false,
    visible: true,
    sortOrder: nextOrder,
    status: 'draft',
  };
}

export function TestimonialsManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { refreshPublicContent } = useCms();
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [items, setItems] = useState<TestimonialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');

  const [editing, setEditing] = useState<TestimonialRecord | null>(null);
  const [baseline, setBaseline] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TestimonialRecord | null>(null);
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
      setItems(await listAllTestimonials());
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load testimonials.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = (item: TestimonialRecord, creating: boolean) => {
    const cloned = structuredClone(item);
    setIsNew(creating);
    setEditing(cloned);
    setBaseline(JSON.stringify(cloned));
  };

  const handleSave = async (nextStatus?: 'draft' | 'published') => {
    if (!editing) return;
    if (!editing.clientName.trim() || !editing.company.trim() || editing.quote.trim().length < 10) {
      pushToast('Client name, company, and a quote (min 10 characters) are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload: TestimonialRecord = {
        ...editing,
        clientName: editing.clientName.trim(),
        company: editing.company.trim(),
        designation: editing.designation.trim(),
        quote: editing.quote.trim(),
        status: nextStatus || editing.status,
      };
      await saveTestimonial(actor, payload, isNew);
      await refreshPublicContent({ bypassCache: true });
      pushToast(`Testimonial from "${payload.company}" saved.`, 'success');
      setEditing(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not save testimonial.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setDeleting(true);
    try {
      await deleteTestimonial(actor, deleteTarget.id);
      await refreshPublicContent({ bypassCache: true });
      pushToast('Testimonial permanently deleted.', 'success');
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
      all: items.length,
      published: items.filter((i) => i.status === 'published').length,
      draft: items.filter((i) => i.status === 'draft').length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !item.clientName.toLowerCase().includes(q) &&
        !item.company.toLowerCase().includes(q) &&
        !item.quote.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      return true;
    });
  }, [items, query, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Testimonials"
        description="Manage verified client reviews. Testimonials appear on the public website only when Published and Visible."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyTestimonial(items.length + 1), true)}
            >
              <Plus className="w-4 h-4" />
              Add Testimonial
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search client, company, or quote…"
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
        <AdminCardSkeleton cards={4} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No verified testimonials yet"
          description="We never insert placeholder reviews. Add real client feedback whenever you have explicit permission to publish it."
          action={
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => openEditor(makeEmptyTestimonial(items.length + 1), true)}
            >
              Add First Testimonial
            </AdminButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <div key={item.id} className={`p-5 flex flex-col gap-4 ${t.surface}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: item.rating || 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className="w-3.5 h-3.5 text-[#D99B00] fill-[#F8C311]"
                      aria-hidden="true"
                    />
                  ))}
                </div>
                {item.featured && (
                  <span className={`text-[11px] font-medium ${t.isDark ? 'text-[#F8C311]' : 'text-[#A16207]'}`}>
                    Featured
                  </span>
                )}
              </div>
              <p className={`text-[13.5px] leading-relaxed ${t.text}`}>“{item.quote}”</p>
              <div className={`mt-auto flex items-end justify-between gap-4 pt-3 border-t ${t.border}`}>
                <div className="min-w-0">
                  <p className={`text-[13.5px] font-semibold truncate ${t.text}`}>
                    {item.clientName}
                  </p>
                  <p className={`text-[12px] truncate ${t.textSubtle}`}>
                    {[item.designation, item.company].filter(Boolean).join(' · ')}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <StatusLabel status={item.status} />
                    <span className={`inline-flex items-center gap-1 text-[12px] ${t.textSubtle}`}>
                      {item.visible ? (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          Visible
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          Hidden
                        </>
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <AdminButton size="sm" variant="secondary" onClick={() => openEditor(item, false)}>
                    Edit
                  </AdminButton>
                  {isSuperAdmin && (
                    <AdminButton
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete testimonial from ${item.company}`}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                    </AdminButton>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <SideDrawer
        open={Boolean(editing)}
        title={isNew ? 'Add Testimonial' : `Edit Testimonial: ${editing?.company || ''}`}
        onClose={() => setEditing(null)}
        size="md"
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
              onDiscard={() => setEditing(JSON.parse(baseline) as TestimonialRecord)}
              onSave={() => handleSave('draft')}
              saving={saving}
              saveLabel="Save Draft"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Client Name" required>
                <TextInput
                  value={editing.clientName}
                  onChange={(e) => setEditing({ ...editing, clientName: e.target.value })}
                />
              </Field>
              <Field label="Company" required>
                <TextInput
                  value={editing.company}
                  onChange={(e) => setEditing({ ...editing, company: e.target.value })}
                />
              </Field>
              <Field label="Designation / Role">
                <TextInput
                  value={editing.designation}
                  onChange={(e) => setEditing({ ...editing, designation: e.target.value })}
                />
              </Field>
              <Field label="Rating (1–5)">
                <TextInput
                  type="number"
                  min={1}
                  max={5}
                  value={editing.rating ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      rating: e.target.value ? Math.min(5, Math.max(1, Number(e.target.value))) : undefined,
                    })
                  }
                />
              </Field>
            </div>
            <ImageUploadField
              label="Client Logo (optional)"
              value={editing.clientLogo || ''}
              onChange={(next) => setEditing({ ...editing, clientLogo: next })}
              onPick={() => setMediaOpen(true)}
              buttonLabel="Browse"
            />
            <Field label="Quote" required>
              <TextArea
                rows={4}
                value={editing.quote}
                onChange={(e) => setEditing({ ...editing, quote: e.target.value })}
              />
            </Field>
            <div className="space-y-3 pt-1">
              <ToggleSwitch
                label="Visible on Website"
                checked={editing.visible}
                onChange={(visible) => setEditing({ ...editing, visible })}
              />
              <ToggleSwitch
                label="Featured"
                checked={editing.featured}
                onChange={(featured) => setEditing({ ...editing, featured })}
              />
            </div>
          </div>
        )}
      </SideDrawer>

      <MediaPickerModal
        open={mediaOpen}
        actor={actor}
        defaultFolder="brand-yatra/testimonials"
        onClose={() => setMediaOpen(false)}
        onSelect={(asset) => {
          if (editing) setEditing({ ...editing, clientLogo: asset.url });
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Testimonial"
        message={`Permanently delete testimonial from "${deleteTarget?.company || ''}"?`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
