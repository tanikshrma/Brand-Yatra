/**
 * Brand Yatra — Firestore Security Rules Emulator Test Suite
 *
 * Prerequisites (local or CI):
 *   1. Java 21+ installed (`java -version`)
 *   2. Install dev dependency: `npm install -D @firebase/rules-unit-testing`
 *   3. Run: `firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"`
 *
 * NOTE: This suite targets the local Firestore Emulator strictly.
 * It NEVER connects to production `brand-yatra`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';

const PROJECT_ID = 'demo-brand-yatra-rules-test';

function validArticlePayload(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'sample-article',
    title: 'Sample Brand Strategy Article',
    category: 'Branding',
    excerpt: 'A practical branding guide for founders.',
    featuredImage: '/images/services/graphic-design-editorial.jpg',
    imageAlt: 'Brand strategy desk',
    author: { name: 'Brand Yatra Team', role: 'Editorial' },
    publishedAt: '2026-01-15',
    articleUpdatedAt: '2026-01-15',
    tags: ['branding'],
    featured: false,
    featuredOnHome: false,
    status: 'published',
    sortOrder: 1,
    introduction: ['Clear brand positioning helps startups stand out.'],
    sections: [{ heading: 'Overview', paragraphs: ['Start with clarity.'] }],
    internalLinks: [],
    seoTitle: 'Sample Article | Brand Yatra',
    seoDescription: 'Practical branding guide for startups and growing brands.',
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    ...overrides,
  };
}

function validTestimonialPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: 'testi-1',
    clientName: 'Client Name',
    designation: 'Founder',
    company: 'Sample Brand',
    quote: 'Working with Brand Yatra clarified our entire digital presence.',
    featured: true,
    visible: true,
    sortOrder: 1,
    status: 'published',
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
    ...overrides,
  };
}

async function run() {
  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  });

  try {
    // Seed baseline records bypassing security rules
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, 'admins/super-uid'), {
        uid: 'super-uid',
        email: 'super@example.com',
        displayName: 'Super Admin',
        role: 'super_admin',
        active: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, 'admins/editor-uid'), {
        uid: 'editor-uid',
        email: 'editor@example.com',
        displayName: 'Editor User',
        role: 'editor',
        active: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, 'admins/inactive-uid'), {
        uid: 'inactive-uid',
        email: 'inactive@example.com',
        displayName: 'Inactive Admin',
        role: 'super_admin',
        active: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      await setDoc(doc(db, 'site_config/global'), {
        docKey: 'global',
        payload: { brandName: 'Brand Yatra' },
        updatedBy: 'super@example.com',
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, 'site_config/global/drafts/current'), {
        docKey: 'global',
        payload: { brandName: 'Brand Yatra Draft' },
        updatedBy: 'editor@example.com',
        updatedAt: Timestamp.now(),
      });

      await setDoc(doc(db, 'articles/pub-article'), validArticlePayload({ slug: 'pub-article', status: 'published' }));
      await setDoc(doc(db, 'articles/draft-article'), validArticlePayload({ slug: 'draft-article', status: 'draft', introduction: [] }));
      await setDoc(doc(db, 'articles/sched-article'), validArticlePayload({ slug: 'sched-article', status: 'scheduled', scheduledPublishAt: '2026-12-31T00:00:00.000Z' }));

      await setDoc(doc(db, 'pages/about'), {
        slug: 'about',
        title: 'About Brand Yatra',
        description: 'Studio overview page.',
        status: 'published',
        sections: [],
        seoTitle: 'About | Brand Yatra',
        seoDescription: 'About Brand Yatra studio.',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, 'pages/about/drafts/current'), {
        slug: 'about',
        title: 'About Brand Yatra (Draft)',
        description: 'Unpublished edits.',
        sections: [],
        seoTitle: 'About | Brand Yatra',
        seoDescription: 'Draft SEO description.',
        updatedBy: 'editor@example.com',
        updatedAt: Timestamp.now(),
      });

      await setDoc(doc(db, 'testimonials/pub-visible'), validTestimonialPayload({ id: 'pub-visible', status: 'published', visible: true }));
      await setDoc(doc(db, 'testimonials/pub-hidden'), validTestimonialPayload({ id: 'pub-hidden', status: 'published', visible: false }));
      await setDoc(doc(db, 'testimonials/draft-testi'), validTestimonialPayload({ id: 'draft-testi', status: 'draft', visible: true }));

      await setDoc(doc(db, 'leads/lead-1'), {
        fullName: 'Prospect User',
        email: 'prospect@example.com',
        phone: '',
        company: 'Acme Co',
        service: 'Web Development',
        budget: '50k-1L',
        projectDetails: 'Need a fast company website with SEO setup.',
        privacyConsent: true,
        source: 'contact_page',
        status: 'new',
        notes: '',
        emailDelivered: false,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      await setDoc(doc(db, 'media/media-1'), {
        name: 'hero.webp',
        url: 'https://res.cloudinary.com/demo/image/upload/hero.webp',
        storagePath: 'brand-yatra/home/hero',
        altText: 'Hero visual',
        contentType: 'image/webp',
        sizeBytes: 120000,
        folder: 'brand-yatra/home',
        uploadedBy: 'editor@example.com',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });

      await setDoc(doc(db, 'activity_logs/log-super'), {
        actorUid: 'super-uid',
        actorEmail: 'super@example.com',
        actorRole: 'super_admin',
        action: 'publish',
        entityType: 'article',
        entityId: 'pub-article',
        summary: 'Published sample article.',
        timestamp: Timestamp.now(),
      });

      await setDoc(doc(db, '_meta/seed'), {
        seededAtMs: Date.now(),
        seededBy: 'super@example.com',
        version: 1,
        counts: { siteConfig: 7, pages: 6, services: 12, projects: 11, articles: 11, clients: 15, testimonials: 0 },
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    const unverifiedDb = testEnv.authenticatedContext('unverified-uid', { email: 'unverified@example.com', email_verified: false }).firestore();
    const inactiveDb = testEnv.authenticatedContext('inactive-uid', { email: 'inactive@example.com', email_verified: true, admin: true, role: 'super_admin' }).firestore();
    const editorDb = testEnv.authenticatedContext('editor-uid', { email: 'editor@example.com', email_verified: true, admin: true, role: 'editor' }).firestore();
    const superDb = testEnv.authenticatedContext('super-uid', { email: 'super@example.com', email_verified: true, admin: true, role: 'super_admin' }).firestore();

    // 1. Public read rules & draft isolation
    await assertSucceeds(getDoc(doc(anonDb, 'site_config/global')));
    await assertFails(getDoc(doc(anonDb, 'site_config/global/drafts/current')));
    await assertSucceeds(getDoc(doc(anonDb, 'articles/pub-article')));
    await assertFails(getDoc(doc(anonDb, 'articles/draft-article')));
    await assertFails(getDoc(doc(anonDb, 'articles/sched-article')));
    await assertSucceeds(getDoc(doc(anonDb, 'testimonials/pub-visible')));
    await assertFails(getDoc(doc(anonDb, 'testimonials/pub-hidden')));
    await assertFails(getDoc(doc(anonDb, 'testimonials/draft-testi')));
    await assertSucceeds(getDoc(doc(anonDb, 'pages/about')));
    await assertFails(getDoc(doc(anonDb, 'pages/about/drafts/current')));
    await assertSucceeds(getDocs(query(collection(anonDb, 'articles'), where('status', '==', 'published'))));
    await assertSucceeds(getDocs(query(collection(anonDb, 'testimonials'), where('status', '==', 'published'), where('visible', '==', true))));
    await assertFails(getDoc(doc(anonDb, 'leads/lead-1')));
    await assertFails(getDoc(doc(anonDb, 'media/media-1')));
    await assertFails(getDoc(doc(anonDb, 'admins/super-uid')));
    await assertFails(getDoc(doc(anonDb, 'activity_logs/log-super')));
    await assertFails(getDoc(doc(anonDb, '_meta/seed')));

    // 2. Unverified & deactivated accounts blocked
    await assertFails(getDoc(doc(unverifiedDb, 'leads/lead-1')));
    await assertFails(getDoc(doc(unverifiedDb, 'articles/draft-article')));
    await assertFails(getDoc(doc(inactiveDb, 'leads/lead-1')));
    await assertFails(deleteDoc(doc(inactiveDb, 'articles/pub-article')));

    // 3. Editor permissions (create/edit/publish allowed, delete/admin-mgmt/spoofing denied)
    await assertSucceeds(getDoc(doc(editorDb, 'site_config/global/drafts/current')));
    await assertSucceeds(getDoc(doc(editorDb, 'pages/about/drafts/current')));
    await assertSucceeds(getDoc(doc(editorDb, 'articles/draft-article')));
    await assertSucceeds(
      setDoc(
        doc(editorDb, 'articles/new-draft'),
        validArticlePayload({
          slug: 'new-draft',
          status: 'draft',
          introduction: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );
    await assertFails(
      setDoc(
        doc(editorDb, 'articles/bad-pub'),
        validArticlePayload({
          slug: 'bad-pub',
          status: 'published',
          introduction: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      )
    );
    await assertFails(deleteDoc(doc(editorDb, 'articles/pub-article')));
    await assertFails(deleteDoc(doc(editorDb, 'leads/lead-1')));
    await assertFails(deleteDoc(doc(editorDb, 'media/media-1')));
    await assertSucceeds(getDoc(doc(editorDb, 'leads/lead-1')));
    await assertSucceeds(updateDoc(doc(editorDb, 'leads/lead-1'), { status: 'contacted', notes: 'Called founder.', updatedAt: serverTimestamp() }));
    await assertSucceeds(getDoc(doc(editorDb, 'admins/editor-uid')));
    await assertFails(getDocs(collection(editorDb, 'admins')));
    await assertFails(updateDoc(doc(editorDb, 'admins/editor-uid'), { role: 'super_admin', updatedAt: serverTimestamp() }));
    await assertFails(getDocs(collection(editorDb, 'adminInvites')));
    await assertFails(getDoc(doc(editorDb, 'activity_logs/log-super')));
    await assertFails(
      setDoc(doc(editorDb, 'activity_logs/log-spoof'), {
        actorUid: 'editor-uid',
        actorEmail: 'editor@example.com',
        actorRole: 'super_admin',
        action: 'publish',
        entityType: 'article',
        entityId: 'pub-article',
        summary: 'Attempted role spoof.',
        timestamp: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(editorDb, 'activity_logs/log-editor'), {
        actorUid: 'editor-uid',
        actorEmail: 'editor@example.com',
        actorRole: 'editor',
        action: 'save_draft',
        entityType: 'article',
        entityId: 'new-draft',
        summary: 'Saved draft article.',
        timestamp: serverTimestamp(),
      })
    );
    await assertSucceeds(getDocs(query(collection(editorDb, 'activity_logs'), where('actorUid', '==', 'editor-uid'))));

    // 4. Super Admin full permissions + append-only activity_logs
    await assertSucceeds(getDocs(collection(superDb, 'admins')));
    await assertSucceeds(getDocs(collection(superDb, 'activity_logs')));
    await assertSucceeds(deleteDoc(doc(superDb, 'media/media-1')));
    await assertSucceeds(deleteDoc(doc(superDb, 'leads/lead-1')));
    await assertSucceeds(deleteDoc(doc(superDb, 'articles/draft-article')));
    await assertFails(updateDoc(doc(superDb, 'activity_logs/log-super'), { summary: 'Tampered' }));
    await assertFails(deleteDoc(doc(superDb, 'activity_logs/log-super')));

    assert.ok(true);
    console.log('PASS: All Firestore security rule emulator assertions passed.');
  } finally {
    await testEnv.cleanup();
  }
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
