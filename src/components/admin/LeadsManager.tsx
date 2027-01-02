import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Kanban,
  List,
  RefreshCw,
  Trash2,
} from 'lucide-react';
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
  DataTableShell,
  Field,
  PageHeader,
  PaginationBar,
  SearchInput,
  SegmentedTabs,
  SelectInput,
  SideDrawer,
  StatusLabel,
  TextArea,
  UnsavedChangesBanner,
  csvCell,
  extractErrorMessage,
  formatAdminDateTime,
  formatRelativeTime,
  useAdminTheme,
  useToast,
  useUnsavedGuard,
} from './ui';

const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'closed', 'archived'];
const PAGE_SIZE = 12;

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
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [pageIdx, setPageIdx] = useState(1);
  const [quickUpdatingId, setQuickUpdatingId] = useState<string | null>(null);

  const [active, setActive] = useState<LeadRecord | null>(null);
  const [statusDraft, setStatusDraft] = useState<LeadStatus>('new');
  const [notesDraft, setNotesDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<LeadRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isDirty = useMemo(
    () =>
      Boolean(active) &&
      (statusDraft !== active?.status || notesDraft !== (active?.notes || '')),
    [active, statusDraft, notesDraft]
  );
  useUnsavedGuard(isDirty);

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

  useEffect(() => {
    setPageIdx(1);
  }, [query, statusFilter]);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: leads.length };
    for (const s of LEAD_STATUSES) map[s] = 0;
    for (const l of leads) {
      map[l.status] = (map[l.status] || 0) + 1;
    }
    return map;
  }, [leads]);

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
      if (viewMode === 'table' && statusFilter !== 'all' && l.status !== statusFilter) return false;
      return true;
    });
  }, [leads, query, statusFilter, viewMode]);

  const paged = useMemo(
    () => filtered.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE),
    [filtered, pageIdx]
  );

  const openLead = (lead: LeadRecord) => {
    setActive(lead);
    setStatusDraft(lead.status);
    setNotesDraft(lead.notes || '');
  };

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

  const handleQuickStatus = async (lead: LeadRecord, nextStatus: LeadStatus) => {
    if (lead.status === nextStatus) return;
    setQuickUpdatingId(lead.id);
    try {
      await updateLeadStatusAndNotes(actor, lead.id, {
        status: nextStatus,
        notes: lead.notes || '',
      });
      setLeads((prev) =>
        prev.map((item) => (item.id === lead.id ? { ...item, status: nextStatus } : item))
      );
      pushToast(`Moved ${lead.fullName} to ${nextStatus}.`, 'success');
    } catch (err) {
      pushToast(extractErrorMessage(err, 'Could not update status.'), 'error');
    } finally {
      setQuickUpdatingId(null);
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
      <PageHeader
        title="Leads & Inquiries"
        description="Track inbound client inquiries across pipeline stages, record follow-up notes, and export CSV safely."
        actions={
          <>
            <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={handleExportCsv}>
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </AdminButton>
          </>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col xl:flex-row gap-3 xl:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search name, email, company, service…"
          className="flex-1 max-w-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'table' && (
            <SegmentedTabs
              value={statusFilter}
              onChange={setStatusFilter}
              tabs={[
                { id: 'all', label: 'All', count: counts.all },
                ...LEAD_STATUSES.map((s) => ({
                  id: s,
                  label: s.charAt(0).toUpperCase() + s.slice(1),
                  count: counts[s] || 0,
                })),
              ]}
            />
          )}
          <div
            className={`inline-flex items-center p-1 rounded-[4px] border ${t.border} ${
              t.isDark ? 'bg-[#101010]' : 'bg-[#EFEFEB]'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'table'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              aria-label="Kanban pipeline view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'kanban'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Board
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <AdminLoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No enquiries match"
          description="Contact page and Let's Talk modal submissions appear here securely."
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 items-start overflow-x-auto pb-2">
          {LEAD_STATUSES.map((colStatus) => {
            const colItems = filtered.filter((l) => l.status === colStatus);
            return (
              <section
                key={colStatus}
                className={`rounded-[4px] border ${t.border} ${
                  t.isDark ? 'bg-[#111111]' : 'bg-[#F0F0EC]'
                } p-2.5 min-w-[220px] space-y-2.5`}
              >
                <div className="flex items-center justify-between px-1.5 py-1">
                  <StatusLabel status={colStatus} />
                  <span className={`text-[11.5px] font-medium tabular-nums ${t.textSubtle}`}>
                    {colItems.length}
                  </span>
                </div>
                {colItems.length === 0 ? (
                  <p className={`px-2 py-6 text-center text-[12px] ${t.textSubtle}`}>No leads</p>
                ) : (
                  <div className="space-y-2">
                    {colItems.map((lead) => (
                      <article
                        key={lead.id}
                        className={`p-3 rounded-[4px] border space-y-2.5 ${
                          t.isDark
                            ? 'bg-[#171717] border-[#262626]'
                            : 'bg-[#FFFFFF] border-[#E5E5E2]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openLead(lead)}
                          className="w-full text-left cursor-pointer"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <p className={`text-[13px] font-semibold truncate ${t.text}`}>
                              {lead.fullName}
                            </p>
                            <span className={`text-[11px] shrink-0 tabular-nums ${t.textSubtle}`}>
                              {formatRelativeTime(lead.createdAtMs)}
                            </span>
                          </div>
                          <p className={`mt-0.5 text-[12px] truncate ${t.textMuted}`}>
                            {lead.company || lead.email}
                          </p>
                          <p className={`mt-1 text-[11.5px] truncate ${t.textSubtle}`}>
                            {lead.service}
                            {lead.budget ? ` · ${lead.budget}` : ''}
                          </p>
                        </button>
                        <SelectInput
                          aria-label={`Move ${lead.fullName} status`}
                          value={lead.status}
                          disabled={quickUpdatingId === lead.id}
                          onChange={(e) => handleQuickStatus(lead, e.target.value as LeadStatus)}
                          className="h-8 text-[12px]"
                        >
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.charAt(0).toUpperCase() + s.slice(1)}
                            </option>
                          ))}
                        </SelectInput>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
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
                <th className="py-2.5 px-5 font-medium">Contact</th>
                <th className="py-2.5 px-4 font-medium">Service</th>
                <th className="py-2.5 px-4 font-medium">Budget</th>
                <th className="py-2.5 px-4 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium">Received</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {paged.map((lead) => (
                <tr key={lead.id} className={`transition-colors ${t.hoverBg}`}>
                  <td className="py-3 px-5">
                    <p className={`font-medium ${t.text}`}>{lead.fullName}</p>
                    <p className={`text-[12px] ${t.textSubtle}`}>
                      {lead.email}
                      {lead.company ? ` · ${lead.company}` : ''}
                    </p>
                  </td>
                  <td className={`py-3 px-4 text-[12.5px] ${t.textMuted}`}>{lead.service}</td>
                  <td className={`py-3 px-4 text-[12.5px] tabular-nums ${t.textMuted}`}>
                    {lead.budget || '—'}
                  </td>
                  <td className="py-3 px-4">
                    <StatusLabel status={lead.status} />
                  </td>
                  <td className={`py-3 px-4 text-[12px] tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                    {formatAdminDateTime(lead.createdAtMs)}
                  </td>
                  <td className="py-3 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <AdminButton size="sm" variant="secondary" onClick={() => openLead(lead)}>
                        View
                      </AdminButton>
                      {isSuperAdmin && (
                        <AdminButton
                          size="sm"
                          variant="ghost"
                          onClick={() => setDeleteTarget(lead)}
                          aria-label={`Delete enquiry from ${lead.fullName}`}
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
        open={Boolean(active)}
        title={active?.fullName || 'Enquiry Details'}
        subtitle={
          active ? `${active.email} · ${active.source} · ${formatAdminDateTime(active.createdAtMs)}` : undefined
        }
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
          <div className="space-y-5">
            <UnsavedChangesBanner
              visible={isDirty}
              onDiscard={() => {
                setStatusDraft(active.status);
                setNotesDraft(active.notes || '');
              }}
              onSave={handleSave}
              saving={saving}
              saveLabel="Save Update"
            />

            <div className={`grid grid-cols-2 gap-3 p-4 rounded-[4px] ${t.surfaceAlt} border ${t.border} text-[12.5px]`}>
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
              <p className={`text-[12.5px] font-medium mb-1.5 ${t.text}`}>Project Details</p>
              <p
                className={`p-4 rounded-[4px] text-[13px] whitespace-pre-wrap leading-relaxed ${t.surfaceAlt} border ${t.border} ${t.textMuted}`}
              >
                {active.projectDetails}
              </p>
            </div>
            <Field label="Pipeline Status">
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
      </SideDrawer>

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
