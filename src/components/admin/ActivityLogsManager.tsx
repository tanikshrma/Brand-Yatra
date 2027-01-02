import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, List, RefreshCw } from 'lucide-react';
import { listRecentActivityLogs, type CmsActor } from '../../cms/repository';
import type { ActivityLogRecord } from '../../cms/types';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  DataTableShell,
  PageHeader,
  PaginationBar,
  SearchInput,
  SelectInput,
  extractErrorMessage,
  formatAdminDateTime,
  formatRelativeTime,
  useAdminTheme,
} from './ui';

const PAGE_SIZE = 20;

export function ActivityLogsManager({
  actor,
  isSuperAdmin,
}: {
  actor: CmsActor;
  isSuperAdmin: boolean;
}) {
  const { t } = useAdminTheme();
  const [logs, setLogs] = useState<ActivityLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'timeline' | 'table'>('timeline');
  const [pageIdx, setPageIdx] = useState(1);

  const load = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError(null);
    try {
      setLogs(await listRecentActivityLogs(actor, 100));
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load activity logs.'));
    } finally {
      setLoading(false);
    }
  }, [actor, isSuperAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setPageIdx(1);
  }, [query, entityFilter, actionFilter]);

  if (!isSuperAdmin) {
    return (
      <AdminErrorState message="Access restricted. Full Activity Logs are available strictly to Super Administrators." />
    );
  }

  const entities = Array.from(new Set(logs.map((l) => l.entityType))).sort();
  const actions = Array.from(new Set(logs.map((l) => l.action))).sort();

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      const q = query.trim().toLowerCase();
      if (
        q &&
        !log.summary.toLowerCase().includes(q) &&
        !log.actorEmail.toLowerCase().includes(q) &&
        !log.entityId.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
      if (actionFilter !== 'all' && log.action !== actionFilter) return false;
      return true;
    });
  }, [logs, query, entityFilter, actionFilter]);

  const paged = useMemo(
    () => filtered.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE),
    [filtered, pageIdx]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Logs"
        description="Immutable append-only audit trail recording content edits, publishes, uploads, deletions, and administrator actions."
        actions={
          <AdminButton variant="secondary" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </AdminButton>
        }
      />

      {error && <AdminErrorState message={error} onRetry={load} />}

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search summary, actor, or entity ID…"
          className="flex-1 max-w-sm"
        />
        <div className="flex flex-wrap items-center gap-2">
          <SelectInput value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)} className="w-auto">
            <option value="all">All Entities</option>
            {entities.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </SelectInput>
          <SelectInput value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="w-auto">
            <option value="all">All Actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </SelectInput>
          <div
            className={`inline-flex items-center p-1 rounded-[4px] border ${t.border} ${
              t.isDark ? 'bg-[#101010]' : 'bg-[#EFEFEB]'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              aria-label="Timeline view"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium rounded-[4px] cursor-pointer transition-colors ${
                viewMode === 'timeline'
                  ? t.isDark
                    ? 'bg-[#232323] text-white'
                    : 'bg-white text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.06)]'
                  : t.textSubtle
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Timeline
            </button>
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
          </div>
        </div>
      </div>

      {loading ? (
        <AdminLoadingRows rows={8} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No activity logs found"
          description="Editorial actions and administrator changes are recorded automatically here."
        />
      ) : viewMode === 'timeline' ? (
        <div className="space-y-4">
          <div className={`${t.surface} overflow-hidden`}>
            <ol className={`divide-y ${t.divider}`}>
              {paged.map((log, i) => (
                <li key={log.id || i} className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 transition-colors ${t.hoverBg}`}>
                  <div className="min-w-0 space-y-0.5">
                    <p className={`text-[13.5px] font-medium leading-snug ${t.text}`}>
                      {log.summary}
                    </p>
                    <p className={`text-[12px] ${t.textSubtle}`}>
                      <span className={`font-medium ${t.textMuted}`}>{log.actorEmail}</span>
                      {' · '}
                      <span className="font-mono">{log.action}</span>
                      {' · '}
                      <span className="font-mono">
                        {log.entityType}/{log.entityId}
                      </span>
                    </p>
                  </div>
                  <div className={`text-[12px] tabular-nums sm:text-right shrink-0 ${t.textSubtle}`}>
                    <p>{formatRelativeTime(log.timestampMs)}</p>
                    <p className="text-[11px]">{formatAdminDateTime(log.timestampMs)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <PaginationBar
            total={filtered.length}
            page={pageIdx}
            pageSize={PAGE_SIZE}
            onPageChange={setPageIdx}
          />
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
                <th className="py-2.5 px-5 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Entity</th>
                <th className="py-2.5 px-5 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {paged.map((log, i) => (
                <tr key={log.id || i} className={`transition-colors ${t.hoverBg}`}>
                  <td className={`py-3 px-5 text-[12px] tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                    {formatAdminDateTime(log.timestampMs)}
                  </td>
                  <td className="py-3 px-4">
                    <p className={`text-[12.5px] font-medium ${t.text}`}>{log.actorEmail}</p>
                    <p className={`text-[11px] font-mono ${t.textSubtle}`}>{log.actorRole}</p>
                  </td>
                  <td className={`py-3 px-4 text-[12px] font-mono ${t.textMuted}`}>{log.action}</td>
                  <td className={`py-3 px-4 text-[12px] ${t.textMuted}`}>
                    {log.entityType} · {log.entityId}
                  </td>
                  <td className={`py-3 px-5 text-[12.5px] ${t.text}`}>{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </DataTableShell>
      )}
    </div>
  );
}
