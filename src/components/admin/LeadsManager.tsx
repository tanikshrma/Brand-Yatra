import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search, Trash2 } from 'lucide-react';
import {
  deleteLead,
  listLeads,
  updateLeadStatusAndNotes,
  type CmsActor,
} from '../../cms/repository';
import type { LeadRecord, LeadStatus } from '../../cms/types';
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
  csvCell,
  extractErrorMessage,
  formatAdminDateTime,
  useAdminTheme,
  useToast,
} from './ui';

const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'closed', 'archived'];

export function LeadsManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();

  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');

  const [active, setActive] = useState<LeadRecord | null>(null);
  const [statusDraft, setStatusDraft] = useState<LeadStatus>('new');
  const [notesDraft, setNotesDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LeadRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLeads(await listLeads());
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load enquiries.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !l.fullName.toLowerCase().includes(q) &&
        !l.email.toLowerCase().includes(q) &&
        !l.company.toLowerCase().includes(q) &&
        !l.service.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      return true;
    });
  }, [leads, query, statusFilter]);

  const handleSave = async () => {
    if (!active) return;
    setSaving(true);
    try {
      await updateLeadStatusAndNotes(actor, active.id, {
        status: statusDraft,
        notes: notesDraft,
      });
      pushToast('Enquiry updated.', 'success');
      setActive(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not update enquiry.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !isSuperAdmin) return;
    setDeleting(true);
    try {
      await deleteLead(actor, deleteTarget.id);
      pushToast('Enquiry permanently deleted.', 'success');
      setDeleteTarget(null);
      setActive(null);
      await load();
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Delete failed.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      pushToast('No enquiries to export.', 'info');
      return;
    }
    const headers = [
      'ID',
      'Full Name',
      'Email',
      'Phone',
      'Company',
      'Service',
      'Budget',
      'Status',
      'Source',
      'Email Delivered',
      'Project Details',
      'Internal Notes',
      'Received At',
    ];
    const rows = filtered.map((l) => [
      l.id,
      l.fullName,
      l.email,
      l.phone,
      l.company,
      l.service,
      l.budget,
      l.status,
      l.source,
      l.emailDelivered ? 'Yes' : 'No',
      l.projectDetails,
      l.notes,
      l.createdAtMs ? new Date(l.createdAtMs).toISOString() : '',
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `brand-yatra-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast(`Exported ${filtered.length} enquiries safely to CSV.`, 'success');
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Leads & Enquiries"
        description="Private contact submissions restricted to verified administrators. Track follow-ups, internal notes, and export CSV safely."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={handleExportCsv}>
              <Download className="w-4 h-4" />
              Export CSV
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
            placeholder="Search name, email, company, service…"
            className="pl-9"
          />
        </div>
        <SelectInput
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | LeadStatus)}
          className="w-auto"
        >
          <option value="all">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </option>
          ))}
        </SelectInput>
      </div>

      {loading ? (
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No enquiries match"
          description="Contact page and Let's Talk modal submissions appear here securely."
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-5 font-medium">Contact</th>
                <th className="py-3 px-4 font-medium">Service</th>
                <th className="py-3 px-4 font-medium">Budget</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium">Received</th>
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((lead) => (
                <tr key={lead.id} className={t.hoverBg}>
                  <td className="py-3 px-5">
                    <p className={`font-medium ${t.text}`}>{lead.fullName}</p>
                    <p className={`text-xs ${t.textSubtle}`}>
                      {lead.email}
                      {lead.company ? ` · ${lead.company}` : ''}
                    </p>
                  </td>
                  <td className={`py-3 px-4 text-xs ${t.textMuted}`}>{lead.service}</td>
                  <td className={`py-3 px-4 text-xs tabular-nums ${t.textMuted}`}>
                    {lead.budget || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={lead.status} />
                  </td>
                  <td className={`py-3 px-4 text-xs tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                    {formatAdminDateTime(lead.createdAtMs)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setActive(lead);
                          setStatusDraft(lead.status);
                          setNotesDraft(lead.notes || '');
                        }}
                      >
                        View
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton size="sm" variant="ghost" onClick={() => setDeleteTarget(lead)}>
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
        open={Boolean(active)}
        title={active?.fullName || 'Enquiry Details'}
        subtitle={active ? `${active.email} · ${active.source} · ${formatAdminDateTime(active.createdAtMs)}` : undefined}
        onClose={() => setActive(null)}
        size="md"
        footer={
          active && (
            <>
              {isSuperAdmin && (
                <AdminButton variant="danger" onClick={() => setDeleteTarget(active)}>
                  Delete
                </AdminButton>
              )}
              <AdminButton variant="primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : 'Save Update'}
              </AdminButton>
            </>
          )
        }
      >
        {active && (
          <div className="space-y-4">
            <div className={`grid grid-cols-2 gap-3 p-4 ${t.surfaceAlt} border ${t.border} text-xs`}>
              <div>
                <span className={t.textSubtle}>Phone</span>
                <p className={`mt-0.5 font-medium ${t.text}`}>{active.phone || '—'}</p>
              </div>
              <div>
                <span className={t.textSubtle}>Company</span>
                <p className={`mt-0.5 font-medium ${t.text}`}>{active.company || '—'}</p>
              </div>
              <div>
                <span className={t.textSubtle}>Service</span>
                <p className={`mt-0.5 font-medium ${t.text}`}>{active.service}</p>
              </div>
              <div>
                <span className={t.textSubtle}>Budget</span>
                <p className={`mt-0.5 font-medium ${t.text}`}>{active.budget || 'Not specified'}</p>
              </div>
            </div>
            <div>
              <p className={`text-xs font-medium mb-1.5 ${t.text}`}>Project Details</p>
              <p className={`p-4 text-sm whitespace-pre-wrap leading-relaxed ${t.surfaceAlt} border ${t.border} ${t.textMuted}`}>
                {active.projectDetails}
              </p>
            </div>
            <Field label="Status">
              <SelectInput
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value as LeadStatus)}
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label="Internal Notes">
              <TextArea
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Add follow-up notes, call summary, or proposal status…"
              />
            </Field>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Enquiry"
        message={`Permanently delete the enquiry from "${deleteTarget?.fullName || ''}"? This cannot be undone.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
