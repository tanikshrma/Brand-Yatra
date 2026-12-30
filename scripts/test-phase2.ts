/**
 * Phase 2 Validation, RBAC Matrix, Firestore Rules Structure & Idempotent Seed Tests.
 *
 * Run with:
 *   npx tsx scripts/test-phase2.ts
 *
 * Guarantees zero production writes — all seed tests execute against an in-memory adapter.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildSeedBundle,
  executeIdempotentSeed,
  validateSeedBundle,
  type SeedStoreAdapter,
} from '../src/cms/seed.ts';
import {
  validateActivityLogRecord,
  validateAdminInviteRecord,
  validateAdminUserRecord,
  validateArticleRecord,
  validateClientRecord,
  validateLeadRecord,
  validateMediaAssetRecord,
  validatePageDraft,
  validatePageRecord,
  validateProjectRecord,
  validateServiceRecord,
  validateSiteConfigPayload,
  validateTestimonialRecord,
} from '../src/cms/validators.ts';

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err instanceof Error ? err.message : String(err)}`);
  }
}

function createMemoryAdapter() {
  const docs = new Map<string, Record<string, unknown>>();
  let meta: Record<string, unknown> | null = null;
  const auditLogs: string[] = [];

  const adapter: SeedStoreAdapter = {
    async exists(col, id) {
      return docs.has(`${col}/${id}`);
    },
    async createIfAbsent(col, id, data) {
      const key = `${col}/${id}`;
      if (docs.has(key)) {
        throw new Error(`Overwrite guard triggered for ${key}`);
      }
      docs.set(key, structuredClone(data));
    },
    async writeMeta(m) {
      meta = { ...m };
    },
    async writeAuditLog(summary) {
      auditLogs.push(summary);
    },
  };

  return { docs, getMeta: () => meta, auditLogs, adapter };
}

async function main() {
  console.log('\n=== Brand Yatra Phase 2 Verification Suite ===\n');

  // 1. Seed Bundle Schema Validation
  await test('Seed bundle builds cleanly and passes all validators', () => {
    const bundle = buildSeedBundle();
    const report = validateSeedBundle(bundle);
    assert.equal(
      report.valid,
      true,
      `Invalid entries: ${JSON.stringify(report.invalidEntries, null, 2)}`
    );
    assert.equal(report.counts.siteConfig, 7, 'Expected 7 site_config documents');
    assert.equal(report.counts.pages, 6, 'Expected 6 pages documents');
    assert.equal(report.counts.services, 12, 'Expected 12 services');
    assert.equal(report.counts.projects, 11, 'Expected 11 projects');
    assert.equal(report.counts.articles, 11, 'Expected 11 articles (canonical collection)');
    assert.equal(report.counts.clients, 15, 'Expected 15 clients');
    assert.equal(report.counts.testimonials, 0, 'Must never seed fake testimonials');
    assert.equal(report.totalDocuments, 62, 'Expected 62 total seed documents');
  });

  await test('Articles preserve published/draft separation (9 published, 2 draft)', () => {
    const bundle = buildSeedBundle();
    const pub = bundle.articles.filter((a) => a.status === 'published');
    const draft = bundle.articles.filter((a) => a.status === 'draft');
    assert.equal(pub.length, 9);
    assert.equal(draft.length, 2);
  });

  await test('Clients preserve verified/draft separation (12 published, 3 draft)', () => {
    const bundle = buildSeedBundle();
    const pub = bundle.clients.filter((c) => c.status === 'published');
    const draft = bundle.clients.filter((c) => c.status === 'draft');
    assert.equal(pub.length, 12);
    assert.equal(draft.length, 3);
  });

  // 2. Idempotent Seed Behavior (In-Memory — Zero Production Writes)
  await test('Seed dryRun plans 62 docs and writes 0 docs, 0 meta, 0 audit logs', async () => {
    const mem = createMemoryAdapter();
    const res = await executeIdempotentSeed(mem.adapter, {
      actorEmail: 'owner@example.com',
      dryRun: true,
    });
    assert.equal(res.dryRun, true);
    assert.equal(res.created.length, 62);
    assert.equal(res.skipped.length, 0);
    assert.equal(mem.docs.size, 0);
    assert.equal(mem.getMeta(), null);
    assert.equal(mem.auditLogs.length, 0);
  });

  await test('Seed Run 1 creates 62 docs; Run 2 skips 62 and creates 0', async () => {
    const mem = createMemoryAdapter();
    const run1 = await executeIdempotentSeed(mem.adapter, {
      actorEmail: 'owner@example.com',
      dryRun: false,
    });
    assert.equal(run1.created.length, 62);
    assert.equal(run1.skipped.length, 0);
    assert.equal(run1.errors.length, 0);
    assert.ok(mem.getMeta() !== null);
    assert.equal(mem.auditLogs.length, 1);

    const run2 = await executeIdempotentSeed(mem.adapter, {
      actorEmail: 'owner@example.com',
      dryRun: false,
    });
    assert.equal(run2.created.length, 0);
    assert.equal(run2.skipped.length, 62);
    assert.equal(run2.errors.length, 0);
    assert.equal(mem.docs.size, 62);
  });

  await test('Existing production site_config/global and article are NEVER overwritten', async () => {
    const mem = createMemoryAdapter();
    const customGlobal = {
      docKey: 'global',
      payload: { brandName: 'EXISTING PROD BRAND' },
    };
    const customArticle = {
      slug: 'why-a-strong-brand-identity-matters-more-than-ever',
      title: 'LIVE EDITED TITLE',
    };
    mem.docs.set('site_config/global', customGlobal);
    mem.docs.set('articles/why-a-strong-brand-identity-matters-more-than-ever', customArticle);

    const res = await executeIdempotentSeed(mem.adapter, {
      actorEmail: 'owner@example.com',
      dryRun: false,
    });
    assert.equal(res.created.length, 60);
    assert.equal(res.skipped.length, 2);
    assert.deepEqual(mem.docs.get('site_config/global'), customGlobal);
    assert.deepEqual(
      mem.docs.get('articles/why-a-strong-brand-identity-matters-more-than-ever'),
      customArticle
    );
  });

  // 3. Negative Validation Tests (Anti-Schema-Drift & Anti-Shadow-Field)
  await test('Rejects invalid site_config key and unexpected shadow fields', () => {
    assert.equal(validateSiteConfigPayload('blog_posts', {}).valid, false);
    assert.equal(validateSiteConfigPayload('global', null).valid, false);
    assert.equal(
      validateSiteConfigPayload('global', { brandName: 'Brand Yatra' }, { updatedBy: 'a@b.com', requireUpdatedBy: true }).valid,
      true
    );
    assert.equal(
      validateSiteConfigPayload('global', { brandName: 'Brand Yatra' }, { requireUpdatedBy: true }).valid,
      false
    );
  });

  await test('Rejects bad page slugs, shadow fields, and accepts valid page & draft', () => {
    const validPage = {
      slug: 'about-us',
      title: 'About',
      description: 'Desc',
      status: 'published',
      sections: [],
      seoTitle: 'About',
      seoDescription: 'About desc',
    };
    assert.equal(validatePageRecord(validPage, 'about-us').valid, true);
    assert.equal(validatePageRecord(validPage, 'BAD_SLUG').valid, false);
    assert.equal(validatePageRecord({ ...validPage, rogueField: 123 }, 'about-us').valid, false);
    assert.equal(
      validatePageDraft({
        slug: 'about-us',
        title: 'About Draft',
        description: 'Desc',
        sections: [],
        seoTitle: 'Draft SEO',
        seoDescription: 'Draft desc',
        updatedBy: 'editor@example.com',
      }, 'about-us').valid,
      true
    );
  });

  await test('Rejects scheduled article missing scheduledPublishAt and accepts valid scheduled article', () => {
    const base = {
      slug: 'future-post',
      title: 'Future Post',
      category: 'Strategy',
      excerpt: 'Short excerpt',
      featuredImage: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
      imageAlt: 'Sample',
      status: 'scheduled',
      sortOrder: 1,
      introduction: ['Opening paragraph.'],
      sections: [],
      tags: ['branding', 'strategy'],
      seoTitle: 'Future Post',
      seoDescription: 'Future post description',
    };
    assert.equal(validateArticleRecord(base, 'future-post').valid, false);
    assert.equal(
      validateArticleRecord({ ...base, scheduledPublishAt: '2027-01-15T10:00:00.000Z' }, 'future-post').valid,
      true
    );
    assert.equal(
      validateArticleRecord({ ...base, scheduledPublishAt: '2027-01-15T10:00:00.000Z', status: 'archived' as never }, 'future-post').valid,
      false
    );
    assert.equal(
      validateArticleRecord({ ...base, status: 'draft', introduction: [] }, 'future-post').valid,
      true
    );
    assert.equal(
      validateArticleRecord({ ...base, status: 'published', introduction: [] }, 'future-post').valid,
      false
    );
  });

  await test('Validates project liveUrl and rejects invalid coverPresentation', () => {
    const valid = {
      slug: 'sample-project',
      number: '01',
      sortOrder: 1,
      status: 'published',
      featured: false,
      title: 'Sample Project',
      clientId: 'sample',
      clientName: 'Sample Brand',
      industry: 'Retail',
      category: 'Branding',
      categories: ['Branding'],
      services: ['Branding'],
      description: 'Desc',
      liveUrl: 'https://example.com',
      coverImage: '/images/home/hero-creative-studio-wide.jpg',
      coverImageAlt: 'Cover',
      coverPresentation: 'artwork',
      gallery: [],
      seoTitle: 'Sample',
      seoDescription: 'Sample desc',
    };
    assert.equal(validateProjectRecord(valid, 'sample-project').valid, true);
    assert.equal(validateProjectRecord({ ...valid, coverPresentation: 'invalid' }, 'sample-project').valid, false);
  });

  await test('Validates service, client, testimonial, lead (including closed), and media records', () => {
    const svc = buildSeedBundle().services[0];
    assert.equal(validateServiceRecord(svc as unknown as Record<string, unknown>, svc.slug).valid, true);
    assert.equal(validateServiceRecord({ ...svc, title: '' } as unknown as Record<string, unknown>, svc.slug).valid, false);

    const cli = buildSeedBundle().clients[0];
    assert.equal(validateClientRecord(cli as unknown as Record<string, unknown>, cli.id).valid, true);
    assert.equal(validateClientRecord({ ...cli, logoFit: 'giant' } as unknown as Record<string, unknown>, cli.id).valid, false);

    assert.equal(
      validateTestimonialRecord({
        id: 't-1',
        clientName: 'Jane Founder',
        designation: 'Founder',
        company: 'Acme Studio',
        quote: 'Exceptional branding clarity and measurable launch execution.',
        rating: 5,
        featured: true,
        visible: true,
        sortOrder: 1,
        status: 'published',
      }, 't-1').valid,
      true
    );
    assert.equal(
      validateTestimonialRecord({
        id: 't-1',
        clientName: 'Jane',
        designation: 'Founder',
        company: 'Acme',
        quote: 'Too short',
        rating: 6,
        featured: true,
        visible: true,
        sortOrder: 1,
        status: 'published',
      }, 't-1').valid,
      false
    );

    const lead = {
      fullName: 'Rahul Sharma',
      email: 'rahul@example.com',
      phone: '+91 98765 43210',
      company: 'Test Co',
      service: 'Branding',
      budget: '50k-1L',
      projectDetails: 'Looking for a complete brand identity and website refresh.',
      privacyConsent: true,
      source: 'contact_page',
      status: 'closed',
      notes: 'Proposal accepted.',
      emailDelivered: true,
    };
    assert.equal(validateLeadRecord(lead).valid, true);
    assert.equal(validateLeadRecord({ ...lead, privacyConsent: false }).valid, false);
    assert.equal(validateLeadRecord({ ...lead, email: 'not-an-email' }).valid, false);

    const media = {
      name: 'hero.webp',
      url: 'https://res.cloudinary.com/demo/image/upload/v1/hero.webp',
      storagePath: 'brand-yatra/hero.webp',
      cloudinaryPublicId: 'brand-yatra/hero',
      cloudinaryType: 'upload',
      resourceType: 'image',
      visibility: 'published',
      altText: 'Hero image',
      contentType: 'image/webp',
      sizeBytes: 245000,
      width: 1920,
      height: 1080,
      format: 'webp',
      folder: 'brand-yatra/home',
      uploadedBy: 'admin@example.com',
    };
    assert.equal(validateMediaAssetRecord(media).valid, true);
    assert.equal(validateMediaAssetRecord({ ...media, sizeBytes: 999999999 }).valid, false);
  });

  await test('Blocks editor from spoofing super_admin in activity_logs & validates admin records', () => {
    assert.equal(
      validateActivityLogRecord({
        actorUid: 'u1',
        actorEmail: 'editor@example.com',
        actorRole: 'super_admin',
        action: 'delete',
        entityType: 'project',
        entityId: 'cafe-zoya',
        summary: 'Attempted spoof',
      }, 'u1', 'editor').valid,
      false
    );
    assert.equal(
      validateActivityLogRecord({
        actorUid: 'u1',
        actorEmail: 'editor@example.com',
        actorRole: 'editor',
        action: 'publish',
        entityType: 'article',
        entityId: 'some-article',
        summary: 'Published article',
      }, 'u1', 'editor').valid,
      true
    );
    assert.equal(
      validateAdminUserRecord({
        uid: 'uid123',
        email: 'admin@example.com',
        displayName: 'Admin',
        role: 'editor',
        active: true,
      }, 'uid123').valid,
      true
    );
    assert.equal(
      validateAdminInviteRecord({
        email: 'invite@example.com',
        displayName: 'Invited Editor',
        role: 'editor',
        active: true,
        invitedBy: 'super@example.com',
      }).valid,
      true
    );
  });

  // 4. Firestore Security Rules Structural & RBAC Matrix Checks
  await test('firestore.rules enforces super_admin-only deletes, private drafts, canonical articles, and immutable logs', () => {
    const rules = fs.readFileSync('firestore.rules', 'utf8');

    // Canonical collection retained — no blog_posts
    assert.ok(rules.includes('match /articles/{articleId}'), 'Missing canonical /articles match block');
    assert.ok(!rules.includes('match /blog_posts'), 'Must NOT introduce blog_posts collection');

    // All new Phase 2 collections present
    for (const col of [
      'match /pages/{pageId}',
      'match /testimonials/{testimonialId}',
      'match /activity_logs/{logId}',
      'match /_meta/{metaId}',
      'match /drafts/{draftId}',
    ]) {
      assert.ok(rules.includes(col), `Missing rule block: ${col}`);
    }

    // Delete MUST require isSuperAdmin() on every mutable CMS collection
    const mustSuperAdminDelete = [
      'site_config',
      'pages',
      'services',
      'projects',
      'clients',
      'testimonials',
      'articles',
      'leads',
      'media',
      'admins',
      'adminInvites',
    ];
    for (const colName of mustSuperAdminDelete) {
      const idx = rules.indexOf(`match /${colName}/`);
      assert.ok(idx >= 0, `Could not locate match /${colName}/`);
      const nextBlock = rules.slice(idx, idx + 2200);
      assert.ok(
        /allow delete:[\s\S]*?isSuperAdmin\(\)/.test(nextBlock),
        `Collection "${colName}" allow delete MUST require isSuperAdmin()`
      );
      assert.ok(
        !/allow delete:\s*if[^\n;]*isAdmin\(\)/.test(nextBlock),
        `Collection "${colName}" allow delete MUST NOT grant delete to editor via isAdmin()`
      );
    }

    // Immutable activity logs & _meta delete ban
    const logsBlock = rules.slice(rules.indexOf('match /activity_logs/{logId}'));
    assert.ok(logsBlock.includes('allow update, delete: if false;'));
    assert.ok(rules.includes("data.actorRole != 'super_admin' || isSuperAdmin()"));

    // Public isolation for leads, media, drafts, scheduled articles, hidden testimonials
    assert.ok(rules.includes('match /leads/{leadId} {\n      allow get, list: if isAdmin();'));
    assert.ok(rules.includes('match /media/{mediaId} {\n      allow get, list: if isAdmin();'));
    assert.ok(rules.includes("existing().status == 'published' && existing().visible == true"));
    assert.ok(rules.includes("resource.data.status == 'published' && resource.data.visible == true"));
    assert.ok(rules.includes("match /admins/{adminUid}") && rules.includes('allow list: if isSuperAdmin();'));
    assert.ok(!rules.includes('tanik.creativemonk@gmail.com'), 'Must NEVER hardcode admin email in firestore.rules');
  });

  await test('firebase-blueprint.json stays synchronized with canonical collections', () => {
    const bp = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8')) as {
      entities: Record<string, unknown>;
      firestore: Record<string, unknown>;
    };
    const requiredPaths = [
      '/admins/{adminUid}',
      '/adminInvites/{inviteId}',
      '/site_config/{docId}',
      '/site_config/{docId}/drafts/{draftId}',
      '/pages/{pageId}',
      '/pages/{pageId}/drafts/{draftId}',
      '/services/{serviceId}',
      '/projects/{projectId}',
      '/clients/{clientId}',
      '/testimonials/{testimonialId}',
      '/articles/{articleId}',
      '/leads/{leadId}',
      '/media/{mediaId}',
      '/activity_logs/{logId}',
      '/_meta/{metaId}',
    ];
    for (const p of requiredPaths) {
      assert.ok(p in bp.firestore, `Blueprint missing path ${p}`);
    }
    assert.ok(!('/blog_posts/{postId}' in bp.firestore), 'Blueprint must not create blog_posts');
  });

  console.log(`\nResult: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
