import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
} from '../lib/firebase';
import { COLLECTIONS, clearPublicCmsCache, logActivity, type CmsActor } from './repository';
import {
  executeIdempotentSeed,
  type SeedRunResult,
  type SeedStoreAdapter,
} from './seed';

/**
 * Firestore-backed idempotent seed runner (SUPER_ADMIN ONLY).
 * - Checks `getDoc` on every document before creating; NEVER overwrites existing docs.
 * - Defaults to `dryRun: true` so operators explicitly opt in to writes.
 * - Writes `_meta/seed` sentinel and an immutable `activity_logs` entry on completion.
 */
export async function runFirestoreIdempotentSeed(
  actor: CmsActor,
  options?: { dryRun?: boolean }
): Promise<SeedRunResult> {
  if (!isFirebaseConfigured) {
    throw new Error('Firebase is not configured in this build.');
  }
  if (actor.role !== 'super_admin') {
    throw new Error('Permission denied: seeding requires super_admin role.');
  }

  const dryRun = options?.dryRun !== false;

  const adapter: SeedStoreAdapter = {
    async exists(colName, id) {
      const path = `${colName}/${id}`;
      try {
        const snap = await getDoc(doc(db, colName, id));
        return snap.exists();
      } catch (err) {
        return handleFirestoreError(err, OperationType.GET, path);
      }
    },
    async createIfAbsent(colName, id, data) {
      const path = `${colName}/${id}`;
      try {
        const ref = doc(db, colName, id);
        const snap = await getDoc(ref);
        if (snap.exists()) return;
        const timestamps =
          colName === COLLECTIONS.siteConfig
            ? { updatedAt: serverTimestamp() }
            : { createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
        await setDoc(ref, { ...data, ...timestamps });
      } catch (err) {
        return handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    async writeMeta(meta) {
      const path = `${COLLECTIONS.meta}/seed`;
      try {
        await setDoc(doc(db, COLLECTIONS.meta, 'seed'), {
          seededBy: meta.seededBy,
          version: meta.version,
          counts: meta.counts,
          seededAt: serverTimestamp(),
        });
      } catch (err) {
        return handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    async writeAuditLog(summary) {
      await logActivity(actor, {
        action: 'seed',
        entityType: 'system',
        entityId: 'seed',
        summary,
      });
    },
  };

  const result = await executeIdempotentSeed(adapter, {
    actorEmail: actor.email,
    dryRun,
  });

  if (!dryRun && result.created.length > 0) {
    clearPublicCmsCache();
  }

  return result;
}
