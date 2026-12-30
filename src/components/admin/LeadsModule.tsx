import { useEffect, useState } from 'react';
import {
  Download,
  Mail,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteLead,
  exportLeadsToCsv,
  listLeads,
  updateLead,
} from '../../cms/service';
import type { LeadRecord, LeadStatus } from '../../cms/types';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_TEXTAREA,
  Field,
  StatusBadge,
  formatDateShort,
} from './adminStyles';

const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'archived'];

export function LeadsModule({
  onNotify,
}: {
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selected, setSelected] = useState<LeadRecord | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<LeadStatus>('new');
  const [saving, setSaving] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const list = await listLeads();
      setLeads(list);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to fetch leads from Firestore.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadItems();
  }, []);

  const openLead = (lead: LeadRecord) => {
    setSelected(lead);
    setNotesDraft(lead.notes || '');
    setStatusDraft(lead.status);
  };

  const handleSaveLead = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await updateLead(selected.id, {
        status: statusDraft,
        notes: notesDraft,
      });
      await loadItems();
      setSelected((prev) =>
        prev ? { ...prev, status: statusDraft, notes: notesDraft } : prev
      );
      onNotify(`Updated inquiry from ${selected.fullName}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to update lead.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteLead = async (lead: LeadRecord) => {
    try {
      await deleteLead(lead.id);
      if (selected?.id === lead.id) setSelected(null);
      await loadItems();
      onNotify(`Deleted inquiry from ${lead.fullName}.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to delete lead.',
        'error'
      );
    }
  };

  const filtered = leads.filter((lead) => {
    const matchesStatus = statusFilter === 'all' || lead.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      lead.fullName.toLowerCase().includes(q) ||
      lead.email.toLowerCase().includes(q) ||
      lead.company.toLowerCase().includes(q) ||
      lead.service.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            Leads & Inquiries ({leads.length})
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Private project inquiries submitted through Contact Us and Let&apos;s Talk Business forms.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadItems()}
            className={ADMIN_BTN_SECONDARY}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportLeadsToCsv(filtered)}
            className={ADMIN_BTN_PRIMARY}
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filtered.length})
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-[#8E8D87] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, company, service..."
            className={`${ADMIN_INPUT} pl-9`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${ADMIN_SELECT} w-auto`}
        >
          <option value="all">All Statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.toUpperCase()}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <div className={`${ADMIN_CARD} overflow-hidden ${selected ? 'xl:col-span-2' : 'xl:col-span-3'}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#ECEBE6] bg-[#FCFCFA] text-[11px] uppercase tracking-[0.08em] text-[#6B6A64]">
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Contact</th>
                  <th className="py-3 px-4 font-semibold">Service / Budget</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEBE6]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#6B6A64]">
                      Loading leads...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-xs text-[#6B6A64]">
                      No inquiries match your current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((lead) => (
                    <tr
                      key={lead.id}
                      onClick={() => openLead(lead)}
                      className={`cursor-pointer transition-colors ${
                        selected?.id === lead.id ? 'bg-[#FFFDF4]' : 'hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <td className="py-3 px-4 text-xs text-[#5B5A55] whitespace-nowrap">
                        {formatDateShort(lead.createdAtMs)}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#111111]">{lead.fullName}</p>
                        <p className="text-xs text-[#6B6A64]">{lead.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-medium text-[#111111]">
                          {lead.service}
                        </p>
                        <p className="text-[11px] text-[#6B6A64]">
                          {lead.budget || 'Budget unspecified'}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={lead.status} />
                      </td>
                      <td
                        className="py-3 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => void handleDeleteLead(lead)}
                          className={ADMIN_BTN_DANGER}
                          title="Delete lead"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selected && (
          <div className={`${ADMIN_CARD} p-5 space-y-4`}>
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#ECEBE6]">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B6A64]">
                  {selected.source === 'lets_talk_modal'
                    ? 'Let’s Talk Modal'
                    : 'Contact Page'}
                </span>
                <h3 className="text-base font-semibold text-[#111111] mt-0.5">
                  {selected.fullName}
                </h3>
                <a
                  href={`mailto:${selected.email}`}
                  className="inline-flex items-center gap-1 text-xs text-[#111111] underline mt-0.5"
                >
                  <Mail className="w-3 h-3" /> {selected.email}
                </a>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 rounded text-[#6B6A64] hover:text-[#111111] hover:bg-[#F5F4F0] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-[#6B6A64] block">Phone</span>
                <span className="font-medium text-[#111111]">
                  {selected.phone || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-[#6B6A64] block">Company</span>
                <span className="font-medium text-[#111111]">
                  {selected.company || 'Not provided'}
                </span>
              </div>
              <div>
                <span className="text-[#6B6A64] block">Service</span>
                <span className="font-medium text-[#111111]">{selected.service}</span>
              </div>
              <div>
                <span className="text-[#6B6A64] block">Budget</span>
                <span className="font-medium text-[#111111]">
                  {selected.budget || 'Not specified'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-md bg-[#FAF9F6] border border-[#ECEBE6] text-xs space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6B6A64]">
                Project Brief
              </span>
              <p className="text-[#111111] leading-relaxed whitespace-pre-wrap">
                {selected.projectDetails}
              </p>
            </div>

            <Field label="Lead Pipeline Status">
              <select
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value as LeadStatus)}
                className={ADMIN_SELECT}
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s.toUpperCase()}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Internal Admin Notes">
              <textarea
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Follow-up notes, scope discussion, proposal date..."
                className={ADMIN_TEXTAREA}
              />
            </Field>

            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-[#6B6A64]">
                Resend Email: {selected.emailDelivered ? 'Delivered' : 'Saved to CMS'}
              </span>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveLead}
                className={ADMIN_BTN_PRIMARY}
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
