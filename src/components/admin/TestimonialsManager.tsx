import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2, Upload } from 'lucide-react';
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
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  ConfirmDialog,
  Field,
  Modal,
  SectionHeader,
  StatusLabel,
  TextArea,
  TextInput,
  ToggleSwitch,
  extractErrorMessage,
  useAdminTheme,
  useToast,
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
  const [editing, setEditing] = useState<TestimonialRecord | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<TestimonialRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Testimonials"
        description="Add only genuine, verified client testimonials. Testimonials appear publicly only when Published and Visible."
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
                setEditing(makeEmptyTestimonial(items.length + 1));
              }}
            >
              <Plus className="w-4 h-4" />
              Add Testimonial
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      {loading ? (
        <AdminLoadingRows rows={4} />
      ) : items.length === 0 ? (
        <AdminEmptyState
          title="No verified testimonials yet"
          description="We never insert placeholder reviews. Add real client feedback whenever you have explicit permission to publish it."
          action={
            <AdminButton
              variant="primary"
              size="sm"
              onClick={() => {
                setIsNew(true);
                setEditing(makeEmptyTestimonial(1));
              }}
            >
              Add First Testimonial
            </AdminButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div key={item.id} className={`p-5 flex flex-col gap-4 ${t.surface}`}>
              <p className={`text-sm leading-relaxed ${t.text}`}>“{item.quote}”</p>
              <div className="mt-auto flex items-end justify-between gap-4 pt-3 border-t border-current/10">
                <div>
                  <p className={`text-sm font-medium ${t.text}`}>{item.clientName}</p>
                  <p className={`text-xs ${t.textSubtle}`}>
                    {[item.designation, item.company].filter(Boolean).join(' · ')}
                  </p>
                  <div className="mt-2 flex items-center gap-3">
                    <StatusLabel status={item.status} />
                    <span className={`text-xs ${t.textSubtle}`}>
                      {item.visible ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <AdminButton
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setIsNew(false);
                      setEditing(structuredClone(item));
                    }}
                  >
                    Edit
                  </AdminButton>
                  {isSuperAdmin && (
                    <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(item)}>
                      <Trash2 className="w-3.5 h-3.5 text-[#F87171]" />
                    </AdminButton>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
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
                <Upload className="w-4 h-4" />
                {saving ? 'Saving…' : 'Publish'}
              </AdminButton>
            </>
          )
        }
      >
        {editing && (
          <div className="space-y-4">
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
            <Field label="Client Logo URL (optional)">
              <div className="flex gap-2">
                <TextInput
                  value={editing.clientLogo || ''}
                  onChange={(e) => setEditing({ ...editing, clientLogo: e.target.value })}
                />
                <AdminButton variant="secondary" size="sm" onClick={() => setMediaOpen(true)}>
                  Pick
                </AdminButton>
              </div>
            </Field>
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
      </Modal>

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
