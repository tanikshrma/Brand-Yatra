import { FieldValue } from 'firebase-admin/firestore';
import {
  executeIdempotentSeed,
  type SeedStoreAdapter,
} from '../cms/seed.ts';
import {
  clearSitemapCache,
  getFirestoreForAdmin,
  logServerAdminDiagnostic,
  requireVerifiedAdmin,
  resolveAdminApp,
} from './shared.ts';

function isAlreadyExistsError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown };
  return (
    record.code === 6 ||
    record.code === 'already-exists' ||
    record.code === 'ALREADY_EXISTS' ||
    (typeof record.message === 'string' &&
      record.message.toUpperCase().includes('ALREADY_EXISTS'))
  );
}

export async function handleAdminSeedRequest(
  authHeader: string | string[] | undefined,
  rawBody?: unknown
): Promise<{ statusCode: number; payload: Record<string, unknown> }> {
  const admin = await requireVerifiedAdmin(authHeader, {
    requiredRole: 'super_admin',
    route: '/api/admin/seed',
  });
  if (!admin.ok) {
    return { statusCode: admin.statusCode, payload: admin.payload };
  }

  const init = resolveAdminApp('/api/admin/seed');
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

  const bodyObj =
    rawBody && typeof rawBody === 'object'
      ? (rawBody as Record<string, unknown>)
      : {};
  const dryRun = bodyObj.dryRun === true;

  try {
    const firestore = getFirestoreForAdmin(init.app, init.meta.databaseId);

    const adapter: SeedStoreAdapter = {
      async exists(colName, id) {
        const snap = await firestore.collection(colName).doc(id).get();
        return snap.exists;
      },
      async createIfAbsent(colName, id, data) {
        const ref = firestore.collection(colName).doc(id);
        const timestamps =
          colName === 'site_config'
            ? { updatedAt: FieldValue.serverTimestamp() }
            : {
                createdAt: FieldValue.serverTimestamp(),
                updatedAt: FieldValue.serverTimestamp(),
              };
        try {
          await ref.create({ ...data, ...timestamps });
        } catch (err) {
          if (isAlreadyExistsError(err)) return;
          throw err;
        }
      },
      async writeMeta(meta) {
        await firestore.collection('_meta').doc('seed').set({
          seededBy: meta.seededBy,
          version: meta.version,
          counts: meta.counts,
          seededAt: FieldValue.serverTimestamp(),
        });
      },
      async writeAuditLog(summary) {
        await firestore.collection('activity_logs').doc().set({
          actorUid: admin.uid,
          actorEmail: admin.email,
          actorRole: admin.role,
          action: 'seed',
          entityType: 'system',
          entityId: 'seed',
          summary: summary.slice(0, 400),
          timestamp: FieldValue.serverTimestamp(),
        });
      },
    };

    const result = await executeIdempotentSeed(adapter, {
      actorEmail: admin.email,
      dryRun,
    });

    if (!dryRun && result.created.length > 0) {
      clearSitemapCache();
    }

    return {
      statusCode: result.errors.length > 0 ? 500 : 200,
      payload: {
        ok: result.errors.length === 0,
        ...result,
      },
    };
  } catch (err) {
    logServerAdminDiagnostic({
      route: '/api/admin/seed',
      stage: 'seed_execution',
      code: 'SEED_FAILED',
      error: err,
      meta: init.meta,
      extra: { uid: admin.uid, credentialMode: init.credentialMode },
    });
    return {
      statusCode: 500,
      payload: {
        ok: false,
        code: 'SEED_FAILED',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to import website data into Firestore.',
      },
    };
  }
}
