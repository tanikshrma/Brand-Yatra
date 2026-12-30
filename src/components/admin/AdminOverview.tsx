import { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight,
  FolderKanban,
  FileText,
  Inbox,
  RefreshCw,
  Users,
  Wrench,
  FileEdit,
} from 'lucide-react';
import {
  listAllArticles,
  listAllClients,
  listAllProjects,
  listAllServices,
  listLeads,
  listRecentActivityLogs,
  type CmsActor,
} from '../../cms/repository';
import type {
  ActivityLogRecord,
  CmsArticleRecord,
  CmsClientRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  LeadRecord,
} from '../../cms/types';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  SectionHeader,
  StatusLabel,
  extractErrorMessage,
  formatAdminDateTime,
  useAdminTheme,
} from './ui';

interface OverviewProps {
  actor: CmsActor;
  isSuperAdmin: boolean;
  onNavigateTab: (tab: string) => void;
}

export function AdminOverview({ actor, isSuperAdmin, onNavigateTab }: OverviewProps) {
  const { t } = useAdminTheme();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<CmsProjectRecord[]>([]);
  const [services, setServices] = useState<CmsServiceRecord[]>([]);
  const [articles, setArticles] = useState<CmsArticleRecord[]>([]);
  const [clients, setClients] = useState<CmsClientRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, s, a, c, l, act] = await Promise.all([
        listAllProjects(),
        listAllServices(),
        listAllArticles(),
        listAllClients(),
        listLeads(),
        listRecentActivityLogs(actor, 12),
      ]);
      setProjects(p);
      setServices(s);
      setArticles(a);
      setClients(c);
      setLeads(l);
      setLogs(act);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load dashboard metrics from Firestore.'));
    } finally {
      setLoading(false);
    }
  }, [actor]);

  useEffect(() => {
    void load();
  }, [load]);

  const publishedServices = services.filter((s) => s.status === 'published').length;
  const publishedArticles = articles.filter((a) => a.status === 'published').length;
  const draftCount =
    projects.filter((p) => p.status === 'draft').length +
    services.filter((s) => s.status === 'draft').length +
    articles.filter((a) => a.status === 'draft').length +
    clients.filter((c) => c.status === 'draft').length;
  const scheduledArticles = articles.filter((a) => a.status === 'scheduled').length;
  const newLeadsCount = leads.filter((l) => l.status === 'new').length;

  const stats = [
    {
      label: 'Total Projects',
      value: projects.length,
      note: `${projects.filter((p) => p.status === 'published').length} published`,
      icon: FolderKanban,
      tab: 'projects',
    },
    {
      label: 'Published Services',
      value: publishedServices,
      note: `${services.length} total`,
      icon: Wrench,
      tab: 'services',
    },
    {
      label: 'Published Articles',
      value: publishedArticles,
      note: scheduledArticles > 0 ? `${scheduledArticles} scheduled` : `${articles.length} total`,
      icon: FileText,
      tab: 'articles',
    },
    {
      label: 'Total Clients',
      value: clients.length,
      note: `${clients.filter((c) => c.status === 'published').length} live`,
      icon: Users,
      tab: 'clients',
    },
    {
      label: 'Total Leads',
      value: leads.length,
      note: newLeadsCount > 0 ? `${newLeadsCount} new` : 'All reviewed',
      icon: Inbox,
      tab: 'leads',
    },
    {
      label: 'Draft Content',
      value: draftCount,
      note: 'Across collections',
      icon: FileEdit,
      tab: 'articles',
    },
  ];

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Dashboard Overview"
        description="Live content counts, recent enquiries, and editorial activity directly from Cloud Firestore."
        actions={
          <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </AdminButton>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`h-28 animate-pulse ${t.isDark ? 'bg-[#1A1A1A]' : 'bg-[#ECECE6]'}`}
              />
            ))}
          </div>
          <AdminLoadingRows rows={5} />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <button
                  key={stat.label}
                  type="button"
                  onClick={() => onNavigateTab(stat.tab)}
                  className={`text-left p-5 transition-colors group ${t.surface} ${t.hoverBg}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-medium ${t.textMuted}`}>{stat.label}</span>
                    <Icon className={`w-4 h-4 ${t.textSubtle} group-hover:text-[#F8C311] transition-colors shrink-0`} />
                  </div>
                  <p className={`mt-3 font-heading text-4xl leading-none tabular-nums ${t.text}`}>
                    {stat.value}
                  </p>
                  <p className={`mt-2 text-xs ${t.textSubtle} tabular-nums`}>{stat.note}</p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <section className={`xl:col-span-7 ${t.surface}`}>
              <div className={`flex items-center justify-between gap-4 px-5 py-4 border-b ${t.border}`}>
                <div>
                  <h3 className={`text-sm font-semibold ${t.text}`}>Latest Enquiries</h3>
                  <p className={`text-xs ${t.textMuted}`}>Most recent contact submissions</p>
                </div>
                <AdminButton variant="ghost" size="sm" onClick={() => onNavigateTab('leads')}>
                  View All
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </AdminButton>
              </div>
              {leads.length === 0 ? (
                <div className="p-5">
                  <AdminEmptyState
                    title="No enquiries yet"
                    description="Submissions from the Contact page and Let's Talk modal appear here automatically."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                        <th className="py-2.5 px-5 font-medium">Name</th>
                        <th className="py-2.5 px-4 font-medium">Service</th>
                        <th className="py-2.5 px-4 font-medium">Status</th>
                        <th className="py-2.5 px-5 font-medium text-right">Received</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${t.divider}`}>
                      {leads.slice(0, 6).map((lead) => (
                        <tr key={lead.id} className={t.hoverBg}>
                          <td className="py-3 px-5">
                            <p className={`font-medium ${t.text}`}>{lead.fullName}</p>
                            <p className={`text-xs ${t.textSubtle}`}>{lead.email}</p>
                          </td>
                          <td className={`py-3 px-4 text-xs ${t.textMuted}`}>{lead.service}</td>
                          <td className="py-3 px-4">
                            <StatusLabel status={lead.status} />
                          </td>
                          <td className={`py-3 px-5 text-xs text-right tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                            {formatAdminDateTime(lead.createdAtMs)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className={`xl:col-span-5 ${t.surface}`}>
              <div className={`flex items-center justify-between gap-4 px-5 py-4 border-b ${t.border}`}>
                <div>
                  <h3 className={`text-sm font-semibold ${t.text}`}>
                    {isSuperAdmin ? 'Recent Activity' : 'Your Recent Activity'}
                  </h3>
                  <p className={`text-xs ${t.textMuted}`}>Immutable audit trail</p>
                </div>
                {isSuperAdmin && (
                  <AdminButton variant="ghost" size="sm" onClick={() => onNavigateTab('activity')}>
                    Audit Logs
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </AdminButton>
                )}
              </div>
              {logs.length === 0 ? (
                <div className="p-5">
                  <AdminEmptyState
                    title="No activity recorded yet"
                    description="Editorial changes, publishes, uploads, and admin updates will appear here."
                  />
                </div>
              ) : (
                <ul className={`divide-y ${t.divider}`}>
                  {logs.slice(0, 8).map((log, i) => (
                    <li key={log.id || i} className="px-5 py-3 space-y-1">
                      <p className={`text-sm leading-snug ${t.text}`}>{log.summary}</p>
                      <p className={`text-xs ${t.textSubtle} tabular-nums`}>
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
