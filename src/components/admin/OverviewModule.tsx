import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Database,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  listAdmins,
  listAllArticles,
  listAllClients,
  listAllProjects,
  listAllServices,
  listLeads,
  listMediaAssets,
} from '../../cms/service';
import {
  migrateAllDatasetsToFirestore,
  type MigrationReport,
} from '../../cms/migration';
import { useCms } from '../../context/CmsContext';
import { auth, firebaseProjectMetadata } from '../../lib/firebase';
import {
  ADMIN_BTN_DARK,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_CARD,
  SectionCard,
  StatusBadge,
} from './adminStyles';

export type AdminModuleId =
  | 'overview'
  | 'homepage'
  | 'about'
  | 'services'
  | 'projects'
  | 'clients'
  | 'articles'
  | 'leads'
  | 'media'
  | 'navigation'
  | 'seo'
  | 'settings'
  | 'admins';

interface OverviewStats {
  servicesPublished: number;
  servicesDraft: number;
  projectsPublished: number;
  projectsDraft: number;
  clientsPublished: number;
  clientsDraft: number;
  articlesPublished: number;
  articlesDraft: number;
  leadsTotal: number;
  leadsNew: number;
  mediaCount: number;
  adminsActive: number;
}

export function OverviewModule({
  onSelectModule,
  onNotify,
}: {
  onSelectModule: (id: AdminModuleId) => void;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}) {
  const {
    firebaseUser,
    adminProfile,
    isMigrated,
    migratedCount,
    refreshPublicContent,
  } = useCms();

  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [migrating, setMigrating] = useState(false);
  const [migrationReport, setMigrationReport] = useState<MigrationReport | null>(
    null
  );
  const [serverTokenCheck, setServerTokenCheck] = useState<{
    checked: boolean;
    ok: boolean;
    detail: string;
  } | null>(null);

  const loadLiveStats = async () => {
    setLoadingStats(true);
    try {
      const [srv, proj, cli, art, leads, media, admins] = await Promise.all([
        listAllServices(),
        listAllProjects(),
        listAllClients(),
        listAllArticles(),
        listLeads(),
        listMediaAssets(),
        listAdmins(),
      ]);

      setStats({
        servicesPublished: srv.filter((s) => s.status === 'published').length,
        servicesDraft: srv.filter((s) => s.status === 'draft').length,
        projectsPublished: proj.filter((p) => p.status === 'published').length,
        projectsDraft: proj.filter((p) => p.status === 'draft').length,
        clientsPublished: cli.filter((c) => c.status === 'published').length,
        clientsDraft: cli.filter((c) => c.status === 'draft').length,
        articlesPublished: art.filter((a) => a.status === 'published').length,
        articlesDraft: art.filter((a) => a.status === 'draft').length,
        leadsTotal: leads.length,
        leadsNew: leads.filter((l) => l.status === 'new').length,
        mediaCount: media.length,
        adminsActive: admins.filter((u) => u.active).length,
      });
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to load live Firestore counts.',
        'error'
      );
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    void loadLiveStats();
  }, []);

  const handleRunMigration = async () => {
    if (!firebaseUser?.email) return;
    setMigrating(true);
    try {
      const report = await migrateAllDatasetsToFirestore({
        overwriteExisting,
        userEmail: firebaseUser.email,
      });
      setMigrationReport(report);
      await refreshPublicContent();
      await loadLiveStats();
      onNotify('Initial Brand Yatra datasets synchronized with Cloud Firestore.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Firestore migration failed.',
        'error'
      );
    } finally {
      setMigrating(false);
    }
  };

  const handleVerifyServerToken = async () => {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        setServerTokenCheck({
          checked: true,
          ok: false,
          detail: 'No active Firebase ID token found.',
        });
        return;
      }
      const res = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
      });
      const payload = (await res.json().catch(() => null)) as
        | { ok?: boolean; email?: string; message?: string }
        | null;
      setServerTokenCheck({
        checked: true,
        ok: Boolean(res.ok && payload?.ok),
        detail:
          payload?.message ||
          (res.ok
            ? `Verified token for ${payload?.email || firebaseUser?.email}`
            : `Server returned HTTP ${res.status}`),
      });
    } catch (err) {
      setServerTokenCheck({
        checked: true,
        ok: false,
        detail:
          err instanceof Error
            ? err.message
            : 'Unable to reach /api/admin/verify.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-[#111111]">
            CMS Overview
          </h2>
          <p className="text-sm text-[#6B6A64] mt-0.5">
            Live Firestore inventory, dataset migration, and administrator status for{' '}
            <span className="font-medium text-[#111111]">
              {adminProfile?.displayName || firebaseUser?.email}
            </span>
            .
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadLiveStats()}
          disabled={loadingStats}
          className={ADMIN_BTN_SECONDARY}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
          Refresh Counts
        </button>
      </div>

      {/* Live Firestore Collection Counts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Services',
            value: stats ? stats.servicesPublished + stats.servicesDraft : '—',
            sub: stats
              ? `${stats.servicesPublished} published · ${stats.servicesDraft} draft`
              : 'Loading...',
            target: 'services' as AdminModuleId,
          },
          {
            label: 'Portfolio Projects',
            value: stats ? stats.projectsPublished + stats.projectsDraft : '—',
            sub: stats
              ? `${stats.projectsPublished} published · ${stats.projectsDraft} draft`
              : 'Loading...',
            target: 'projects' as AdminModuleId,
          },
          {
            label: 'Clients',
            value: stats ? stats.clientsPublished + stats.clientsDraft : '—',
            sub: stats
              ? `${stats.clientsPublished} published · ${stats.clientsDraft} draft`
              : 'Loading...',
            target: 'clients' as AdminModuleId,
          },
          {
            label: 'Insights / Blogs',
            value: stats ? stats.articlesPublished + stats.articlesDraft : '—',
            sub: stats
              ? `${stats.articlesPublished} published · ${stats.articlesDraft} draft`
              : 'Loading...',
            target: 'articles' as AdminModuleId,
          },
          {
            label: 'Leads / Inquiries',
            value: stats ? stats.leadsTotal : '—',
            sub: stats ? `${stats.leadsNew} new inquiries` : 'Loading...',
            target: 'leads' as AdminModuleId,
          },
          {
            label: 'Media Assets',
            value: stats ? stats.mediaCount : '—',
            sub: 'Cloudinary CDN library',
            target: 'media' as AdminModuleId,
          },
          {
            label: 'Active Admins',
            value: stats ? stats.adminsActive : '—',
            sub: `Your role: ${adminProfile?.role || 'editor'}`,
            target: 'admins' as AdminModuleId,
          },
          {
            label: 'Firestore Sync',
            value: isMigrated ? 'Live' : 'Pending',
            sub: `${migratedCount} active config/collection groups`,
            target: 'homepage' as AdminModuleId,
          },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onSelectModule(card.target)}
            className={`${ADMIN_CARD} p-5 text-left hover:border-[#111111] transition-colors cursor-pointer group`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6B6A64]">
                {card.label}
              </span>
              <ArrowUpRight className="w-4 h-4 text-[#8E8D87] group-hover:text-[#111111]" />
            </div>
            <p className="text-2xl font-semibold text-[#111111] mt-2">
              {card.value}
            </p>
            <p className="text-xs text-[#6B6A64] mt-1">{card.sub}</p>
          </button>
        ))}
      </div>

      {/* Dataset Migration Card */}
      <SectionCard
        title="Existing Website Content Migration"
        subtitle="Import existing src/data/* datasets (site config, 8 services, portfolio projects, verified clients, insights articles) into Cloud Firestore without duplicates."
        action={
          isMigrated ? (
            <StatusBadge status="published" />
          ) : (
            <StatusBadge status="draft" />
          )
        }
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 text-xs text-[#4D4C47] max-w-2xl">
            <p className="leading-relaxed">
              This idempotent process writes only missing documents by default, preserving every existing slug, verified client flag, project gallery, and SEO field. Any edits you have already saved in Firestore stay untouched unless you explicitly check overwrite.
            </p>
            <label className="inline-flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={overwriteExisting}
                onChange={(e) => setOverwriteExisting(e.target.checked)}
                className="w-4 h-4 accent-[#111111]"
              />
              <span className="font-medium text-[#111111]">
                Overwrite existing Firestore documents with bundled defaults
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={migrating}
            onClick={handleRunMigration}
            className={`${ADMIN_BTN_PRIMARY} shrink-0`}
          >
            <Database className="w-4 h-4" />
            {migrating ? 'Migrating Datasets...' : 'Import / Sync Datasets'}
          </button>
        </div>

        {migrationReport && (
          <div className="mt-4 pt-4 border-t border-[#ECEBE6] grid grid-cols-2 sm:grid-cols-5 gap-3">
            {(
              [
                ['Site Config', migrationReport.siteConfig],
                ['Services', migrationReport.services],
                ['Clients', migrationReport.clients],
                ['Projects', migrationReport.projects],
                ['Articles', migrationReport.articles],
              ] as const
            ).map(([label, counts]) => (
              <div
                key={label}
                className="p-3 rounded-md bg-[#F7F7F5] border border-[#E6E5E0] text-xs"
              >
                <p className="font-semibold text-[#111111]">{label}</p>
                <p className="text-[#4D4C47] mt-1">
                  +{counts.created} created · {counts.updated} updated · {counts.skipped} skipped
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Server ID Token Verification Check */}
      <SectionCard
        title="Backend Token & API Verification"
        subtitle="Verify your Firebase Auth ID token against the Express / Vercel backend (/api/admin/verify)."
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2 text-xs text-[#4D4C47]">
            <p>
              Connected Firebase target:{' '}
              <span className="font-semibold text-[#111111]">
                {firebaseProjectMetadata.projectId || 'Not configured'}
              </span>{' '}
              · Database:{' '}
              <span className="font-semibold text-[#111111]">
                {firebaseProjectMetadata.databaseId}
              </span>{' '}
              · Source:{' '}
              <span className="font-semibold text-[#111111]">
                {firebaseProjectMetadata.configSource === 'env'
                  ? 'Environment Variables'
                  : firebaseProjectMetadata.configSource === 'applet-config'
                    ? 'Fallback Config'
                    : 'Missing'}
              </span>
            </p>
            {serverTokenCheck ? (
              <div className="flex items-center gap-2">
                {serverTokenCheck.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                )}
                <span className="font-medium text-[#111111]">
                  {serverTokenCheck.detail}
                </span>
              </div>
            ) : (
              <span>
                Run a live check to verify Firebase ID token signature & audience claims on the server endpoint.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleVerifyServerToken}
            className={ADMIN_BTN_DARK}
          >
            <ShieldCheck className="w-4 h-4" />
            Verify Admin Token
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
