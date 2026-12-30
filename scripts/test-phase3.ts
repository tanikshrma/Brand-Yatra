import assert from 'node:assert/strict';
import {
  bootstrapSuperAdmin,
  requireVerifiedAdmin,
  syncAdminClaims,
  verifyFirebaseBearerToken,
} from '../src/server/shared.ts';
import {
  getMediaStatusPayload,
  handleMediaDeleteRequest,
  handleMediaSignRequest,
  handleMediaSignedUrlRequest,
  handleMediaVisibilityRequest,
  signCloudinaryParams,
  validateMediaFolder,
  validatePublicId,
  validateUploadDescriptor,
} from '../src/server/cloudinary.ts';
import {
  hasPublishableIntroduction,
  processScheduledArticles,
  verifyCronSecret,
  type ScheduledArticleCandidate,
  type ScheduledPublishStore,
} from '../src/server/cron.ts';
import { DEFAULT_SITE_CONFIG } from '../src/cms/defaults.ts';

let passed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}`);
}

async function run() {
  /* ---------------- Auth & RBAC ---------------- */
  await test('verifyFirebaseBearerToken rejects missing Authorization header with 401', async () => {
    const res = await verifyFirebaseBearerToken(undefined);
    assert.equal(res.statusCode, 401);
    assert.equal(res.payload.ok, false);
    assert.equal(res.payload.code, 'MISSING_AUTH_HEADER');
  });

  await test('verifyFirebaseBearerToken rejects empty Bearer token with 401', async () => {
    const res = await verifyFirebaseBearerToken('Bearer   ');
    assert.equal(res.statusCode, 401);
    assert.equal(res.payload.ok, false);
    assert.equal(res.payload.code, 'EMPTY_TOKEN');
  });

  await test('requireVerifiedAdmin rejects unauthenticated request cleanly', async () => {
    const res = await requireVerifiedAdmin(undefined, {
      requiredRole: 'super_admin',
      route: '/api/media/delete',
    });
    assert.equal(res.ok, false);
    assert.equal(res.statusCode, 401);
  });

  await test('bootstrapSuperAdmin rejects missing Bearer header with 401', async () => {
    const res = await bootstrapSuperAdmin(undefined);
    assert.equal(res.statusCode, 401);
    assert.equal(res.payload.ok, false);
  });

  await test('syncAdminClaims rejects missing Bearer header with 401', async () => {
    const res = await syncAdminClaims(undefined, {});
    assert.equal(res.statusCode, 401);
    assert.equal(res.payload.ok, false);
  });

  /* ---------------- Cloudinary Validation & Auth ---------------- */
  await test('getMediaStatusPayload never leaks secrets', () => {
    const status = getMediaStatusPayload();
    assert.equal(status.ok, true);
    assert.equal(typeof status.configured, 'boolean');
    assert.ok(Array.isArray(status.missingVars));
    const keys = Object.keys(status).sort();
    assert.deepEqual(keys, ['configured', 'missingVars', 'ok']);
  });

  await test('validateMediaFolder allows approved folders and blocks traversal', () => {
    assert.deepEqual(validateMediaFolder('brand-yatra/projects'), {
      ok: true,
      folder: 'brand-yatra/projects',
    });
    assert.equal(validateMediaFolder('brand-yatra/../etc').ok, false);
    assert.equal(validateMediaFolder('other-tenant/assets').ok, false);
    assert.equal(validateMediaFolder('/brand-yatra/home').ok, false);
  });

  await test('validatePublicId enforces brand-yatra/ prefix and safe chars', () => {
    assert.equal(validatePublicId('brand-yatra/articles/cover_01').ok, true);
    assert.equal(validatePublicId('foreign/asset-1').ok, false);
    assert.equal(validatePublicId('brand-yatra/../secret').ok, false);
    assert.equal(validatePublicId('').ok, false);
  });

  await test('validateUploadDescriptor enforces MIME, resource type, and size limits', () => {
    const okImg = validateUploadDescriptor({
      folder: 'brand-yatra/home',
      contentType: 'image/webp',
      sizeBytes: 250_000,
    });
    assert.equal(okImg.ok, true);

    const badMime = validateUploadDescriptor({
      folder: 'brand-yatra/home',
      contentType: 'application/x-msdownload',
      sizeBytes: 1024,
    });
    assert.equal(badMime.ok, false);
    if (!badMime.ok) assert.equal(badMime.code, 'UNSUPPORTED_FILE_TYPE');

    const tooLarge = validateUploadDescriptor({
      folder: 'brand-yatra/home',
      contentType: 'image/png',
      sizeBytes: 15 * 1024 * 1024,
    });
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) assert.equal(tooLarge.code, 'FILE_TOO_LARGE');

    const typeMismatch = validateUploadDescriptor({
      folder: 'brand-yatra/home',
      contentType: 'image/jpeg',
      resourceType: 'video',
      sizeBytes: 10_000,
    });
    assert.equal(typeMismatch.ok, false);
    if (!typeMismatch.ok) assert.equal(typeMismatch.code, 'RESOURCE_TYPE_MISMATCH');
  });

  await test('signCloudinaryParams produces deterministic sorted SHA-1 signature', () => {
    const sigA = signCloudinaryParams({ timestamp: 1700000000, folder: 'brand-yatra/media' }, 'test-secret');
    const sigB = signCloudinaryParams({ folder: 'brand-yatra/media', timestamp: 1700000000 }, 'test-secret');
    const sigC = signCloudinaryParams({ folder: 'brand-yatra/media', timestamp: 1700000000 }, 'different-secret');
    assert.equal(sigA, sigB);
    assert.notEqual(sigA, sigC);
    assert.match(sigA, /^[0-9a-f]{40}$/);
  });

  await test('All protected Cloudinary endpoints reject unauthenticated calls with 401', async () => {
    const signRes = await handleMediaSignRequest(undefined, {});
    const delRes = await handleMediaDeleteRequest(undefined, { publicId: 'brand-yatra/home/a' });
    const visRes = await handleMediaVisibilityRequest(undefined, { publicId: 'brand-yatra/home/a', visibility: 'draft' });
    const urlRes = await handleMediaSignedUrlRequest(undefined, { publicId: 'brand-yatra/home/a' });
    assert.equal(signRes.statusCode, 401);
    assert.equal(delRes.statusCode, 401);
    assert.equal(visRes.statusCode, 401);
    assert.equal(urlRes.statusCode, 401);
  });

  /* ---------------- Scheduled Publishing Cron ---------------- */
  await test('verifyCronSecret enforces configured secret and constant-time match', () => {
    const missing = verifyCronSecret('Bearer abc', '');
    assert.equal(missing.ok, false);
    if (!missing.ok) assert.equal(missing.statusCode, 503);

    const noHeader = verifyCronSecret(undefined, 'super-secret-value');
    assert.equal(noHeader.ok, false);
    if (!noHeader.ok) assert.equal(noHeader.statusCode, 401);

    const wrong = verifyCronSecret('Bearer wrong-value', 'super-secret-value');
    assert.equal(wrong.ok, false);
    if (!wrong.ok) assert.equal(wrong.statusCode, 401);

    const valid = verifyCronSecret('Bearer super-secret-value', 'super-secret-value');
    assert.equal(valid.ok, true);
  });

  await test('processScheduledArticles publishes eligible docs, skips invalid/future, and is idempotent', async () => {
    const docs = new Map<string, Record<string, unknown>>([
      [
        'due-valid',
        {
          status: 'scheduled',
          scheduledPublishAt: '2026-12-01T00:00:00.000Z',
          introduction: ['Ready to publish.'],
        },
      ],
      [
        'due-empty-intro',
        {
          status: 'scheduled',
          scheduledPublishAt: '2026-12-01T00:00:00.000Z',
          introduction: [],
        },
      ],
      [
        'future-article',
        {
          status: 'scheduled',
          scheduledPublishAt: '2027-01-15T00:00:00.000Z',
          introduction: ['Future post.'],
        },
      ],
      [
        'draft-article',
        {
          status: 'draft',
          scheduledPublishAt: '2026-12-01T00:00:00.000Z',
          introduction: ['Still draft.'],
        },
      ],
      [
        'flaky-article',
        {
          status: 'scheduled',
          scheduledPublishAt: '2026-12-01T00:00:00.000Z',
          introduction: ['Will fail once.'],
        },
      ],
    ]);

    const store: ScheduledPublishStore = {
      async listScheduledArticles(): Promise<ScheduledArticleCandidate[]> {
        return Array.from(docs.entries()).map(([id, data]) => ({ id, data }));
      },
      async publishArticleIfScheduled(id) {
        if (id === 'flaky-article') {
          throw new Error('simulated transient firestore error');
        }
        const entry = docs.get(id);
        if (!entry || entry.status !== 'scheduled') return 'skipped';
        if (!hasPublishableIntroduction(entry)) return 'invalid';
        entry.status = 'published';
        return 'published';
      },
    };

    const run1 = await processScheduledArticles(store, '2026-12-15T12:00:00.000Z');
    assert.deepEqual(run1.published, ['due-valid']);
    assert.equal(run1.skipped.some((s) => s.id === 'due-empty-intro' && s.reason === 'empty_introduction'), true);
    assert.equal(run1.skipped.some((s) => s.id === 'future-article' && s.reason === 'scheduled_in_future'), true);
    assert.equal(run1.skipped.some((s) => s.id === 'draft-article' && s.reason === 'not_scheduled'), true);
    assert.equal(run1.failed.some((f) => f.id === 'flaky-article'), true);

    // Run 2 must be idempotent (0 newly published)
    const run2 = await processScheduledArticles(store, '2026-12-15T12:05:00.000Z');
    assert.deepEqual(run2.published, []);
  });

  /* ---------------- Static Default Integrity ---------------- */
  await test('DEFAULT_SITE_CONFIG retains required public website structure', () => {
    assert.equal(DEFAULT_SITE_CONFIG.global.brandName, 'Brand Yatra');
    assert.ok(DEFAULT_SITE_CONFIG.homepage.hero.stats.length > 0);
    assert.ok(DEFAULT_SITE_CONFIG.navigation.headerItems.length > 0);
  });

  console.log(`\nALL ${passed} PHASE 3 UNIT TESTS PASSED.`);
}

run().catch((err) => {
  console.error('PHASE 3 TEST FAILURE:', err);
  process.exit(1);
});
