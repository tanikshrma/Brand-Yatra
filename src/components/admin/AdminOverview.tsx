import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Database,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  Inbox,
  Loader2,
  Plus,
  RefreshCw,
  Users,
  Wrench,
} from 'lucide-react';
import {
  clearPublicCmsCache,
  listAllArticles,
  listAllClients,
  listAllPages,
  listAllProjects,
  listAllServices,
  listAllTestimonials,
  listLeads,
  listRecentActivityLogs,
  type CmsActor,
} from '../../cms/repository';
import { auth, isFirebaseConfigured } from '../../lib/firebase';
import { fetchMediaServiceStatus } from '../../lib/cloudinary';
import { useCms } from '../../context/CmsContext';
import type {
  ActivityLogRecord,
  CmsArticleRecord,
  CmsClientRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  LeadRecord,
  PageRecord,
  TestimonialRecord,
} from '../../cms/types';
import {
  AdminButton,
  AdminCardSkeleton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  DropdownMenu,
  StatusLabel,
  extractErrorMessage,
  formatAdminDateTime,
  formatRelativeTime,
  useAdminTheme,
  useToast,
} from './ui';

interface OverviewProps {
  actor: CmsActor;
  isSuperAdmin: boolean;
  displayName?: string;
  onNavigateTab: (tab: string, opts?: { subTab?: string }) => void;
}

interface IntegrationHealth {
  firebaseOk: boolean;
  cloudinaryConfigured: boolean | null;
  cloudinaryMissing: string[];
  emailConfigured: boolean | null;
  emailProvider?: string;
}

function getGreeting(): string {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export function AdminOverview({
  actor,
  isSuperAdmin,
  displayName,
  onNavigateTab,
}: OverviewProps) {
  const { t } = useAdminTheme();
  const { pushToast } = useToast();
  const { refreshPublicContent } = useCms();

  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [pages, setPages] = useState<PageRecord[]>([]);
  const [projects, setProjects] = useState<CmsProjectRecord[]>([]);
  const [services, setServices] = useState<CmsServiceRecord[]>([]);
  const [articles, setArticles] = useState<CmsArticleRecord[]>([]);
  const [clients, setClients] = useState<CmsClientRecord[]>([]);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [health, setHealth] = useState<IntegrationHealth>({
    firebaseOk: isFirebaseConfigured,
    cloudinaryConfigured: null,
    cloudinaryMissing: [],
    emailConfigured: null,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pg, p, s, a, c, tm, l, act, mediaStatus, contactStatus] = await Promise.all([
        listAllPages(),
        listAllProjects(),
        listAllServices(),
        listAllArticles(),
        listAllClients(),
        listAllTestimonials(),
        listLeads(),
        listRecentActivityLogs(actor, 12),
        fetchMediaServiceStatus().catch(() => null),
        fetch('/api/contact/status')
          .then((r) => (r.ok ? (r.json() as Promise<{ configured?: boolean; emailConfigured?: boolean; provider?: string }>) : null))
          .catch(() => null),
      ]);
      setPages(pg);
      setProjects(p);
      setServices(s);
      setArticles(a);
      setClients(c);
      setTestimonials(tm);
      setLeads(l);
      setLogs(act);
      setHealth({
        firebaseOk: isFirebaseConfigured,
        cloudinaryConfigured: mediaStatus ? mediaStatus.configured : null,
        cloudinaryMissing: mediaStatus ? mediaStatus.missingVars : [],
        emailConfigured: contactStatus
          ? Boolean(contactStatus.configured ?? contactStatus.emailConfigured)
          : null,
        emailProvider: contactStatus?.provider,
      });
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard metrics from Firestore.'));
      setHealth((prev) => ({ ...prev, firebaseOk: false }));
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleImportWebsiteData = useCallback(async () => {
    if (!isSuperAdmin || importing) return;
    setImporting(true);
    setError(null);
    try {
      const token = await auth?.currentUser?.getIdToken(true);
      if (!token) throw new Error('Your admin session expired. Please sign in again.');
      const response = await fetch('/api/admin/seed', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ dryRun: false }),
      });
      const result = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        created?: string[];
        skipped?: string[];
        errors?: Array<{ path: string; message: string }>;
      };
      if (!response.ok || !result.ok) {
        const firstErr = result.errors?.[0];
        const msg = firstErr
          ? `Imported ${result.created?.length ?? 0} records, but ${result.errors?.length ?? 0} failed (e.g. ${firstErr.path}: ${firstErr.message}).`
          : result.message || `Import failed (HTTP ${response.status}).`;
        throw new Error(msg);
      }
      clearPublicCmsCache();
      await load();
      await refreshPublicContent({ bypassCache: true });
      pushToast(
        `Imported ${result.created?.length ?? 0} live website records into Firestore (${result.skipped?.length ?? 0} already existed).`,
        'success'
      );
    } catch (err) {
      const msg = extractErrorMessage(err, 'Unable to import website data into Firestore.');
      setError(msg);
      pushToast(msg, 'error');
    } finally {
      setImporting(false);
    }
  }, [importing, isSuperAdmin, load, pushToast, refreshPublicContent]);

  const needsSeedImport =
    isSuperAdmin &&
    !loading &&
    (projects.length === 0 || services.length === 0 || articles.length === 0 || clients.length === 0);

  const publishedTotal =
    pages.filter((x) => x.status === 'published').length +
    services.filter((x) => x.status === 'published').length +
    projects.filter((x) => x.status === 'published').length +
    articles.filter((x) => x.status === 'published').length +
    clients.filter((x) => x.status === 'published').length +
    testimonials.filter((x) => x.status === 'published').length;

  const draftTotal =
    pages.filter((x) => x.status === 'draft').length +
    services.filter((x) => x.status === 'draft').length +
    projects.filter((x) => x.status === 'draft').length +
    articles.filter((x) => x.status === 'draft').length +
    clients.filter((x) => x.status === 'draft').length +
    testimonials.filter((x) => x.status === 'draft').length;

  const scheduledList = useMemo(
    () =>
      articles
        .filter((a) => a.status === 'scheduled')
        .sort((a, b) =>
          (a.scheduledPublishAt || '').localeCompare(b.scheduledPublishAt || '')
        ),
    [articles]
  );

  const newLeadsCount = leads.filter((l) => l.status === 'new').length;
  const qualifiedLeadsCount = leads.filter((l) => l.status === 'qualified').length;
  const contactedLeadsCount = leads.filter((l) => l.status === 'contacted').length;

  /* Real 14-day inquiry activity computed strictly from Firestore leads.createdAtMs */
  const inquiryChart = useMemo(() => {
    const days: Array<{ key: string; label: string; count: number }> = [];
    const now = new Date();
    const bucket = new Map<string, number>();

    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      bucket.set(key, 0);
      days.push({
        key,
        label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        count: 0,
      });
    }

    for (const lead of leads) {
      if (!lead.createdAtMs) continue;
      const d = new Date(lead.createdAtMs);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (bucket.has(key)) {
        bucket.set(key, (bucket.get(key) || 0) + 1);
      }
    }

    let max = 0;
    let total14 = 0;
    for (const day of days) {
      day.count = bucket.get(day.key) || 0;
      total14 += day.count;
      if (day.count > max) max = day.count;
    }

    return { days, max: Math.max(max, 1), total14 };
  }, [leads]);

  /* Real recently updated content items merged across collections */
  const recentUpdates = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      collection: string;
      status: string;
      updatedAtMs: number;
      tab: string;
    }> = [
      ...pages.map((p) => ({
        id: `page:${p.slug}`,
        title: p.title,
        collection: 'Page',
        status: p.status,
        updatedAtMs: p.updatedAtMs || p.createdAtMs || 0,
        tab: 'pages',
      })),
      ...projects.map((p) => ({
        id: `proj:${p.slug}`,
        title: p.title,
        collection: 'Project',
        status: p.status,
        updatedAtMs: p.updatedAtMs || p.createdAtMs || 0,
        tab: 'projects',
      })),
      ...services.map((s) => ({
        id: `svc:${s.slug}`,
        title: s.title,
        collection: 'Service',
        status: s.status,
        updatedAtMs: s.updatedAtMs || s.createdAtMs || 0,
        tab: 'services',
      })),
      ...articles.map((a) => ({
        id: `art:${a.slug}`,
        title: a.title,
        collection: 'Article',
        status: a.status,
        updatedAtMs: a.updatedAtMs || a.createdAtMs || 0,
        tab: 'articles',
      })),
      ...clients.map((c) => ({
        id: `cli:${c.id}`,
        title: c.name,
        collection: 'Client',
        status: c.status,
        updatedAtMs: c.updatedAtMs || c.createdAtMs || 0,
        tab: 'clients',
      })),
    ];
    return items
      .filter((x) => x.updatedAtMs > 0)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .slice(0, 6);
  }, [articles, clients, pages, projects, services]);

  const firstName = (displayName || actor.email.split('@')[0] || 'Admin').split(/\s+/)[0];
  const todayStr = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const statCards = [
    {
      label: 'Published Content',
      value: publishedTotal,
      detail: `${draftTotal} drafts across collections`,
      tab: 'pages',
      icon: CheckCircle2,
    },
    {
      label: 'Projects',
      value: projects.length,
      detail: `${projects.filter((p) => p.status === 'published').length} live · ${projects.filter((p) => p.featured).length} featured`,
      tab: 'projects',
      icon: FolderKanban,
    },
    {
      label: 'Articles',
      value: articles.length,
      detail: `${articles.filter((a) => a.status === 'published').length} live · ${scheduledList.length} scheduled`,
      tab: 'articles',
      icon: FileText,
    },
    {
      label: 'Total Inquiries',
      value: leads.length,
      detail: `${newLeadsCount} new · ${qualifiedLeadsCount} qualified`,
      tab: 'leads',
      icon: Inbox,
    },
  ];

  const quickCreateItems = [
    { label: 'Website Page', icon: <FileText className="w-3.5 h-3.5" />, onSelect: () => onNavigateTab('pages') },
    { label: 'Service', icon: <Wrench className="w-3.5 h-3.5" />, onSelect: () => onNavigateTab('services') },
    { label: 'Project', icon: <FolderKanban className="w-3.5 h-3.5" />, onSelect: () => onNavigateTab('projects') },
    { label: 'Article', icon: <FileText className="w-3.5 h-3.5" />, onSelect: () => onNavigateTab('articles') },
    { label: 'Client', icon: <Users className="w-3.5 h-3.5" />, onSelect: () => onNavigateTab('clients') },
    { label: 'Upload Media', icon: <ImageIcon className="w-3.5 h-3.5" />, onSelect: () => onNavigateTab('media') },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Welcome Header */}
      <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b ${t.border}`}>
        <div className="min-w-0">
          <p className={`text-[12px] font-medium ${t.textSubtle}`}>{todayStr}</p>
          <h1 className={`mt-1 font-admin-display text-[34px] sm:text-[40px] font-normal tracking-[0.025em] leading-[1.04] ${t.text}`}>
            {getGreeting()}, {firstName}
          </h1>
          <p className={`mt-1.5 text-[13.5px] ${t.textSubtle}`}>
            Live overview of your published content, inquiry pipeline, and studio activity.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </AdminButton>
          <DropdownMenu
            label="Quick create"
            align="right"
            items={quickCreateItems}
            trigger={
              <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[4px] bg-[#F8C311] hover:bg-[#E7B50E] text-[#141414] text-[12.5px] font-semibold whitespace-nowrap transition-colors">
                <Plus className="w-3.5 h-3.5" />
                Quick Create
              </span>
            }
          />
        </div>
      </div>

      {error && <AdminErrorState message={error} onRetry={load} />}

      {needsSeedImport && (
        <section
          className={`flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-[4px] border border-[#F8C311]/55 ${
            t.isDark ? 'bg-[#19160A]' : 'bg-[#FFFBEB]'
          }`}
        >
          <div className="space-y-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#D99B00] shrink-0" />
              <h3 className={`text-[13.5px] font-semibold ${t.text}`}>Import Live Website Data</h3>
            </div>
            <p className={`text-[12.5px] leading-relaxed ${t.textMuted}`}>
              Firestore is missing some collections. Import the real Brand Yatra records (site settings, pages, services, projects, articles, and clients) without overwriting existing documents.
            </p>
          </div>
          <AdminButton variant="primary" onClick={handleImportWebsiteData} disabled={importing}>
            {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
            {importing ? 'Importing…' : 'Import Website Data'}
          </AdminButton>
        </section>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className={`h-28 rounded-[4px] border ${t.border} animate-pulse ${
                  t.isDark ? 'bg-[#161616]' : 'bg-[#FFFFFF]'
                }`}
              />
            ))}
          </div>
          <AdminCardSkeleton cards={3} />
          <AdminLoadingRows rows={5} />
        </div>
      ) : (
        <>
          {/* Primary Real Statistics Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {statCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => onNavigateTab(card.tab)}
                  className={`text-left p-5 transition-colors group cursor-pointer ${t.surface} ${t.hoverBg}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[12.5px] font-medium ${t.textSubtle}`}>{card.label}</span>
                    <Icon
                      className={`w-4 h-4 shrink-0 ${t.textSubtle} group-hover:text-[#D99B00] transition-colors`}
                    />
                  </div>
                  <p
                    className={`mt-3 font-admin-display text-[40px] font-normal tracking-[0.02em] leading-none tabular-nums ${t.text}`}
                  >
                    {card.value}
                  </p>
                  <p className={`mt-2 text-[12px] tabular-nums ${t.textSubtle}`}>{card.detail}</p>
                </button>
              );
            })}
          </div>

          {/* Secondary Row: Real 14-Day Inquiry Activity Chart + Content Breakdown */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            <section className={`xl:col-span-8 flex flex-col ${t.surface}`}>
              <div className={`px-5 py-4 border-b ${t.border} flex flex-wrap items-center justify-between gap-2`}>
                <div>
                  <h3 className={`text-[14px] font-semibold ${t.text}`}>Inquiry Activity</h3>
                  <p className={`text-[12px] ${t.textSubtle}`}>
                    Submissions received over the last 14 days
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[12px] tabular-nums">
                  <span className={t.textSubtle}>
                    14d total: <strong className={t.text}>{inquiryChart.total14}</strong>
                  </span>
                  <span className={t.textSubtle}>
                    Contacted: <strong className={t.text}>{contactedLeadsCount}</strong>
                  </span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-end min-h-[210px]">
                <div className="flex items-end gap-1.5 sm:gap-2 h-36">
                  {inquiryChart.days.map((day) => {
                    const pct = day.count > 0 ? Math.max(12, Math.round((day.count / inquiryChart.max) * 100)) : 4;
                    return (
                      <div
                        key={day.key}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group"
                        title={`${day.label}: ${day.count} ${day.count === 1 ? 'inquiry' : 'inquiries'}`}
                      >
                        <div className="w-full h-full flex items-end justify-center">
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full max-w-[30px] rounded-t-[4px] transition-colors ${
                              day.count > 0
                                ? 'bg-[#F8C311] group-hover:bg-[#E0AF0B]'
                                : t.isDark
                                  ? 'bg-[#222222]'
                                  : 'bg-[#ECECE8]'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className={`mt-2.5 flex items-center justify-between text-[11px] tabular-nums ${t.textSubtle}`}>
                  <span>{inquiryChart.days[0]?.label}</span>
                  <span>{inquiryChart.days[6]?.label}</span>
                  <span>{inquiryChart.days[13]?.label}</span>
                </div>
              </div>
            </section>

            <section className={`xl:col-span-4 flex flex-col ${t.surface}`}>
              <div className={`px-5 py-4 border-b ${t.border}`}>
                <h3 className={`text-[14px] font-semibold ${t.text}`}>Content Inventory</h3>
                <p className={`text-[12px] ${t.textSubtle}`}>Published vs draft across collections</p>
              </div>
              <div className={`divide-y ${t.divider} flex-1`}>
                {[
                  { label: 'Website Pages', items: pages, tab: 'pages' },
                  { label: 'Services', items: services, tab: 'services' },
                  { label: 'Projects', items: projects, tab: 'projects' },
                  { label: 'Articles', items: articles, tab: 'articles' },
                  { label: 'Clients', items: clients, tab: 'clients' },
                  { label: 'Testimonials', items: testimonials, tab: 'testimonials' },
                ].map((row) => {
                  const pub = row.items.filter((x) => x.status === 'published').length;
                  const total = row.items.length;
                  const draft = total - pub;
                  return (
                    <button
                      key={row.label}
                      type="button"
                      onClick={() => onNavigateTab(row.tab)}
                      className={`w-full px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${t.hoverBg}`}
                    >
                      <span className={`text-[13px] font-medium ${t.text}`}>{row.label}</span>
                      <span className={`text-[12px] tabular-nums ${t.textSubtle}`}>
                        <strong className={t.text}>{pub}</strong> live
                        {draft > 0 ? ` · ${draft} draft/sched.` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Third Row: Recent Inquiries + Integration Health & Scheduled Publications */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <section className={`xl:col-span-7 overflow-hidden ${t.surface}`}>
              <div className={`flex items-center justify-between gap-4 px-5 py-4 border-b ${t.border}`}>
                <div>
                  <h3 className={`text-[14px] font-semibold ${t.text}`}>Recent Inquiries</h3>
                  <p className={`text-[12px] ${t.textSubtle}`}>Latest contact submissions</p>
                </div>
                <AdminButton variant="ghost" size="sm" onClick={() => onNavigateTab('leads')}>
                  View All
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </AdminButton>
              </div>
              {leads.length === 0 ? (
                <div className="p-5">
                  <AdminEmptyState
                    title="No inquiries yet"
                    description="Submissions from the Contact page and Let's Talk modal appear here automatically."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className={`border-b ${t.border} ${t.tableHeaderBg} text-[11.5px] ${t.textSubtle}`}>
                        <th className="py-2.5 px-5 font-medium">Contact</th>
                        <th className="py-2.5 px-4 font-medium">Service</th>
                        <th className="py-2.5 px-4 font-medium">Status</th>
                        <th className="py-2.5 px-5 font-medium text-right">Received</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${t.divider}`}>
                      {leads.slice(0, 6).map((lead) => (
                        <tr
                          key={lead.id}
                          onClick={() => onNavigateTab('leads')}
                          className={`cursor-pointer transition-colors ${t.hoverBg}`}
                        >
                          <td className="py-3 px-5">
                            <p className={`font-medium ${t.text}`}>{lead.fullName}</p>
                            <p className={`text-[12px] ${t.textSubtle}`}>{lead.email}</p>
                          </td>
                          <td className={`py-3 px-4 text-[12.5px] ${t.textMuted}`}>{lead.service}</td>
                          <td className="py-3 px-4">
                            <StatusLabel status={lead.status} />
                          </td>
                          <td className={`py-3 px-5 text-[12px] text-right tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                            {formatRelativeTime(lead.createdAtMs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="xl:col-span-5 space-y-5">
              {/* Scheduled Publications */}
              <section className={t.surface}>
                <div className={`px-5 py-4 border-b ${t.border} flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-[#D99B00]" />
                    <h3 className={`text-[14px] font-semibold ${t.text}`}>Scheduled Publications</h3>
                  </div>
                  <AdminButton variant="ghost" size="sm" onClick={() => onNavigateTab('articles')}>
                    Articles
                  </AdminButton>
                </div>
                {scheduledList.length === 0 ? (
                  <p className={`px-5 py-5 text-[12.5px] ${t.textSubtle}`}>
                    No articles scheduled for future release.
                  </p>
                ) : (
                  <ul className={`divide-y ${t.divider}`}>
                    {scheduledList.slice(0, 4).map((art) => (
                      <li key={art.slug} className="px-5 py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className={`text-[13px] font-medium truncate ${t.text}`}>{art.title}</p>
                          <p className={`text-[11.5px] ${t.textSubtle}`}>{art.category}</p>
                        </div>
                        <span className={`text-[12px] tabular-nums whitespace-nowrap ${t.textMuted}`}>
                          {art.scheduledPublishAt
                            ? art.scheduledPublishAt.slice(0, 16).replace('T', ' ')
                            : 'Pending date'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Website Integration Health (strictly real runtime checks) */}
              <section className={t.surface}>
                <div className={`px-5 py-4 border-b ${t.border} flex items-center justify-between gap-2`}>
                  <h3 className={`text-[14px] font-semibold ${t.text}`}>Integration Status</h3>
                  <AdminButton
                    variant="ghost"
                    size="sm"
                    onClick={() => onNavigateTab('settings', { subTab: 'integrations' })}
                  >
                    Manage
                  </AdminButton>
                </div>
                <ul className={`divide-y ${t.divider} text-[13px]`}>
                  <li className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className={`font-medium ${t.text}`}>Firebase &amp; Firestore</p>
                      <p className={`text-[11.5px] ${t.textSubtle}`}>Authentication and CMS storage</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${
                        health.firebaseOk
                          ? t.isDark
                            ? 'text-[#4ADE80]'
                            : 'text-[#15803D]'
                          : 'text-[#DC2626]'
                      }`}
                    >
                      {health.firebaseOk ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {health.firebaseOk ? 'Connected' : 'Check config'}
                    </span>
                  </li>
                  <li className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className={`font-medium ${t.text}`}>Cloudinary Media</p>
                      <p className={`text-[11.5px] ${t.textSubtle}`}>
                        {health.cloudinaryConfigured === false && health.cloudinaryMissing.length > 0
                          ? `Missing: ${health.cloudinaryMissing.join(', ')}`
                          : 'Signed media uploads'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${
                        health.cloudinaryConfigured === true
                          ? t.isDark
                            ? 'text-[#4ADE80]'
                            : 'text-[#15803D]'
                          : health.cloudinaryConfigured === false
                            ? 'text-[#DC2626]'
                            : t.textSubtle
                      }`}
                    >
                      {health.cloudinaryConfigured === true ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : health.cloudinaryConfigured === false ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : null}
                      {health.cloudinaryConfigured === true
                        ? 'Configured'
                        : health.cloudinaryConfigured === false
                          ? 'Not configured'
                          : 'Unavailable'}
                    </span>
                  </li>
                  <li className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className={`font-medium ${t.text}`}>Email Delivery</p>
                      <p className={`text-[11.5px] ${t.textSubtle}`}>
                        {health.emailProvider ? `Provider: ${health.emailProvider}` : 'Contact & invite dispatch'}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${
                        health.emailConfigured === true
                          ? t.isDark
                            ? 'text-[#4ADE80]'
                            : 'text-[#15803D]'
                          : health.emailConfigured === false
                            ? 'text-[#DC2626]'
                            : t.textSubtle
                      }`}
                    >
                      {health.emailConfigured === true ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : health.emailConfigured === false ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : null}
                      {health.emailConfigured === true
                        ? 'Configured'
                        : health.emailConfigured === false
                          ? 'Not configured'
                          : 'Unavailable'}
                    </span>
                  </li>
                </ul>
              </section>
            </div>
          </div>

          {/* Fourth Row: Recent Content Updates + Recent Administrator Activity */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <section className={`xl:col-span-6 ${t.surface}`}>
              <div className={`px-5 py-4 border-b ${t.border}`}>
                <h3 className={`text-[14px] font-semibold ${t.text}`}>Recent Content Updates</h3>
                <p className={`text-[12px] ${t.textSubtle}`}>Most recently modified website records</p>
              </div>
              {recentUpdates.length === 0 ? (
                <p className={`px-5 py-6 text-[12.5px] ${t.textSubtle}`}>
                  No updated timestamps recorded yet.
                </p>
              ) : (
                <ul className={`divide-y ${t.divider}`}>
                  {recentUpdates.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onNavigateTab(item.tab)}
                        className={`w-full px-5 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${t.hoverBg}`}
                      >
                        <div className="min-w-0">
                          <p className={`text-[13px] font-medium truncate ${t.text}`}>{item.title}</p>
                          <p className={`text-[11.5px] ${t.textSubtle}`}>
                            {item.collection} · {formatRelativeTime(item.updatedAtMs)}
                          </p>
                        </div>
                        <StatusLabel status={item.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={`xl:col-span-6 ${t.surface}`}>
              <div className={`px-5 py-4 border-b ${t.border} flex items-center justify-between gap-2`}>
                <div>
                  <h3 className={`text-[14px] font-semibold ${t.text}`}>
                    {isSuperAdmin ? 'Recent Activity' : 'Your Recent Activity'}
                  </h3>
                  <p className={`text-[12px] ${t.textSubtle}`}>Chronological audit log</p>
                </div>
                {isSuperAdmin && (
                  <AdminButton variant="ghost" size="sm" onClick={() => onNavigateTab('activity')}>
                    All Logs
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </AdminButton>
                )}
              </div>
              {logs.length === 0 ? (
                <p className={`px-5 py-6 text-[12.5px] ${t.textSubtle}`}>
                  Editorial changes, publishes, uploads, and admin updates will appear here.
                </p>
              ) : (
                <ul className={`divide-y ${t.divider}`}>
                  {logs.slice(0, 6).map((log, i) => (
                    <li key={log.id || i} className="px-5 py-3 space-y-0.5">
                      <p className={`text-[13px] leading-snug ${t.text}`}>{log.summary}</p>
                      <p className={`text-[11.5px] tabular-nums ${t.textSubtle}`}>
                        {log.actorEmail} · {log.entityType} · {formatAdminDateTime(log.timestampMs)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
