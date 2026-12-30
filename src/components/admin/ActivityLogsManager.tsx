import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { listRecentActivityLogs, type CmsActor } from '../../cms/repository';
import type { ActivityLogRecord } from '../../cms/types';
import {
  AdminButton,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingRows,
  SectionHeader,
  SelectInput,
  TextInput,
  extractErrorMessage,
  formatAdminDateTime,
  useAdminTheme,
} from './ui';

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

  return (
    <div className="space-y-6">
      <SectionHeader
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

      <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${t.textSubtle}`} />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search summary, actor, or entity ID…"
            className="pl-9"
          />
        </div>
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
        </div>
      </div>

      {loading ? (
        <AdminLoadingRows rows={8} />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No activity logs found"
          description="Editorial actions and administrator changes are recorded automatically here."
        />
      ) : (
        <div className={`overflow-x-auto ${t.surface}`}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className={`border-b ${t.border} text-xs ${t.textSubtle}`}>
                <th className="py-3 px-5 font-medium">Timestamp</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Entity</th>
                <th className="py-3 px-5 font-medium">Summary</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {filtered.map((log, i) => (
                <tr key={log.id || i} className={t.hoverBg}>
                  <td className={`py-3 px-5 text-xs tabular-nums whitespace-nowrap ${t.textSubtle}`}>
                    {formatAdminDateTime(log.timestampMs)}
                  </td>
                  <td className="py-3 px-4">
                    <p className={`text-xs font-medium ${t.text}`}>{log.actorEmail}</p>
                    <p className={`text-[11px] font-mono ${t.textSubtle}`}>{log.actorRole}</p>
                  </td>
                  <td className={`py-3 px-4 text-xs font-mono ${t.textMuted}`}>{log.action}</td>
                  <td className={`py-3 px-4 text-xs ${t.textMuted}`}>
                    {log.entityType} · {log.entityId}
                  </td>
                  <td className={`py-3 px-5 text-xs ${t.text}`}>{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
