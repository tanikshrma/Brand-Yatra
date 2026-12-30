import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import {
  clearSitemapCache,
  getFirebaseServerMeta,
  getFirestoreForAdmin,
  isPlaceholderEnvValue,
  logServerAdminDiagnostic,
  resolveAdminApp,
} from './shared.ts';

export interface ScheduledArticleCandidate {
  id: string;
  data: Record<string, unknown>;
}

export interface ScheduledPublishStore {
  listScheduledArticles: () => Promise<ScheduledArticleCandidate[]>;
  publishArticleIfScheduled: (
    id: string,
    nowIso: string
  ) => Promise<'published' | 'skipped' | 'invalid'>;
}

export interface ScheduledPublishSummary {
  ok: true;
  checked: number;
  published: string[];
  skipped: Array<{ id: string; reason: string }>;
  failed: Array<{ id: string; reason: string }>;
  executedAt: string;
}

/**
 * Constant-time bearer secret check using SHA-256 digests so comparison
 * is immune to timing side channels and length differences.
 */
export function verifyCronSecret(
  authHeader: string | string[] | undefined,
  configuredSecret: string | undefined
): { ok: true } | { ok: false; statusCode: number; code: string; message: string } {
  const secret = (configuredSecret || '').trim();
  if (!secret || isPlaceholderEnvValue(secret)) {
    return {
      ok: false,
      statusCode: 503,
      code: 'CRON_SECRET_NOT_CONFIGURED',
      message: 'CRON_SECRET is not configured on the server.',
    };
  }

  const headerStr = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!headerStr || !headerStr.startsWith('Bearer ')) {
    return {
      ok: false,
      statusCode: 401,
      code: 'CRON_UNAUTHORIZED',
      message: 'Missing or invalid Authorization Bearer token for cron endpoint.',
    };
  }

  const provided = headerStr.slice('Bearer '.length).trim();
  if (!provided) {
    return {
      ok: false,
      statusCode: 401,
      code: 'CRON_UNAUTHORIZED',
      message: 'Empty cron bearer token.',
    };
  }

  const expectedDigest = crypto.createHash('sha256').update(secret, 'utf8').digest();
  const providedDigest = crypto.createHash('sha256').update(provided, 'utf8').digest();

  if (!crypto.timingSafeEqual(expectedDigest, providedDigest)) {
    return {
      ok: false,
      statusCode: 401,
      code: 'CRON_UNAUTHORIZED',
      message: 'Invalid cron authorization token.',
    };
  }

  return { ok: true };
}

export function isValidScheduledTimestamp(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

export function hasPublishableIntroduction(data: Record<string, unknown>): boolean {
  const intro = data.introduction;
  if (!Array.isArray(intro) || intro.length === 0) return false;
  return intro.some((item) => typeof item === 'string' && item.trim().length > 0);
}

/**
 * Pure, testable scheduled-article processor.
 * - Publishes only docs with status === 'scheduled', valid scheduledPublishAt <= nowIso,
 *   and at least one non-empty introduction paragraph (matching firestore.rules).
 * - Guarantees idempotency via store's atomic publishArticleIfScheduled().
 */
export async function processScheduledArticles(
  store: ScheduledPublishStore,
  nowIso: string
): Promise<ScheduledPublishSummary> {
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`Invalid nowIso timestamp: "${nowIso}"`);
  }

  const candidates = await store.listScheduledArticles();
  const published: string[] = [];
  const skipped: Array<{ id: string; reason: string }> = [];
  const failed: Array<{ id: string; reason: string }> = [];

  for (const candidate of candidates) {
    try {
      if (candidate.data.status !== 'scheduled') {
        skipped.push({ id: candidate.id, reason: 'not_scheduled' });
        continue;
      }

      const scheduledMs = isValidScheduledTimestamp(candidate.data.scheduledPublishAt);
      if (scheduledMs === null) {
        skipped.push({ id: candidate.id, reason: 'missing_or_invalid_schedule_date' });
        continue;
      }

      if (scheduledMs > nowMs) {
        skipped.push({ id: candidate.id, reason: 'scheduled_in_future' });
        continue;
      }

      if (!hasPublishableIntroduction(candidate.data)) {
        skipped.push({ id: candidate.id, reason: 'empty_introduction' });
        continue;
      }

      const outcome = await store.publishArticleIfScheduled(candidate.id, nowIso);
      if (outcome === 'published') {
        published.push(candidate.id);
      } else {
        skipped.push({
          id: candidate.id,
          reason: outcome === 'invalid' ? 'empty_introduction' : 'already_changed',
        });
      }
    } catch (err) {
      failed.push({
        id: candidate.id,
        reason: err instanceof Error ? err.message.slice(0, 160) : 'publish_failed',
      });
    }
  }

  return {
    ok: true,
    checked: candidates.length,
    published,
    skipped,
    failed,
    executedAt: nowIso,
  };
}

export async function handleScheduledPublishCron(
  authHeader: string | string[] | undefined
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const authCheck = verifyCronSecret(authHeader, process.env.CRON_SECRET);
  if (!authCheck.ok) {
    return {
      statusCode: authCheck.statusCode,
      payload: {
        ok: false,
        code: authCheck.code,
        message: authCheck.message,
      },
    };
  }

  const init = resolveAdminApp('/api/cron/publish');
  if (!init.ok) {
    return {
      statusCode: init.statusCode,
      payload: {
        ok: false,
        code: init.code,
        message: init.message,
      },
    };
  }

  const meta = getFirebaseServerMeta();
  const firestore = getFirestoreForAdmin(init.app, meta.databaseId);
  const nowIso = new Date().toISOString();
  const todayLabel = nowIso.slice(0, 10);

  const store: ScheduledPublishStore = {
    async listScheduledArticles() {
      const snap = await firestore
        .collection('articles')
        .where('status', '==', 'scheduled')
        .limit(100)
        .get();
      return snap.docs.map((docSnap) => ({
        id: docSnap.id,
        data: docSnap.data() as Record<string, unknown>,
      }));
    },
    async publishArticleIfScheduled(id, executedIso) {
      const ref = firestore.doc(`articles/${id}`);
      const executedMs = Date.parse(executedIso);
      return firestore.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists) return 'skipped';
        const data = (snap.data() || {}) as Record<string, unknown>;
        if (data.status !== 'scheduled') return 'skipped';

        const schedMs = isValidScheduledTimestamp(data.scheduledPublishAt);
        if (schedMs === null || schedMs > executedMs) return 'skipped';

        if (!hasPublishableIntroduction(data)) return 'invalid';

        const title = typeof data.title === 'string' ? data.title : id;
        tx.update(ref, {
          status: 'published',
          publishedAt:
            typeof data.publishedAt === 'string' && data.publishedAt.trim()
              ? data.publishedAt
              : todayLabel,
          articleUpdatedAt: todayLabel,
          updatedAt: FieldValue.serverTimestamp(),
        });

        const logRef = firestore.collection('activity_logs').doc();
        tx.set(logRef, {
          actorUid: 'system_cron',
          actorEmail: 'cron@system.brandyatra.internal',
          actorRole: 'super_admin',
          action: 'publish',
          entityType: 'article',
          entityId: id,
          summary: `Scheduled cron automatically published article "${title}".`,
          timestamp: FieldValue.serverTimestamp(),
        });

        return 'published';
      });
    },
  };

  try {
    const summary = await processScheduledArticles(store, nowIso);
    if (summary.published.length > 0) {
      clearSitemapCache();
    }
    return {
      statusCode: 200,
      payload: summary as unknown as Record<string, unknown>,
    };
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/cron/publish',
      stage: 'process_scheduled_articles',
      code: 'CRON_PUBLISH_FAILED',
      error: err,
      meta,
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'CRON_PUBLISH_FAILED',
        message: 'Failed to process scheduled articles.',
      },
    };
  }
}
