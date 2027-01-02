import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
} from '../lib/firebase';
import {
  SITE_CONFIG_KEYS,
  type ActivityAction,
  type ActivityEntityType,
  type ActivityLogRecord,
  type AdminInviteRecord,
  type AdminRole,
  type AdminUserRecord,
  type ArticleStatus,
  type CmsArticleRecord,
  type CmsClientRecord,
  type CmsProjectRecord,
  type CmsServiceRecord,
  type LeadRecord,
  type LeadStatus,
  type MediaAssetRecord,
  type PageDraftDocument,
  type PageRecord,
  type SiteConfigBundle,
  type SiteConfigDraftDocument,
  type SiteConfigKey,
  type TestimonialRecord,
} from './types';
import {
  assertValid,
  isValidId,
  isValidSlug,
  stripUndefinedDeep,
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
  type PartialSiteConfigMap,
} from './validators';

/**
 * Canonical Firestore collection names.
 * NOTE: `articles` is intentionally retained as the canonical blog collection
 * to preserve all existing production documents, slugs, sitemap REST queries, and SEO.
 */
export const COLLECTIONS = {
  siteConfig: 'site_config',
  pages: 'pages',
  services: 'services',
  projects: 'projects',
  articles: 'articles',
  clients: 'clients',
  testimonials: 'testimonials',
  leads: 'leads',
  media: 'media',
  admins: 'admins',
  adminInvites: 'adminInvites',
  activityLogs: 'activity_logs',
  meta: '_meta',
} as const;

export interface CmsActor {
  uid: string;
  email: string;
  role: AdminRole;
}

export interface PublicCmsBundle {
  siteConfig: PartialSiteConfigMap;
  services: CmsServiceRecord[] | null;
  projects: CmsProjectRecord[] | null;
  articles: CmsArticleRecord[] | null;
  clients: CmsClientRecord[] | null;
  testimonials: TestimonialRecord[] | null;
  publicReadDenied: boolean;
}

function assertConfigured(): void {
  if (!isFirebaseConfigured) {
    throw new Error(
      'Firebase is not configured in this build. Set FIREBASE_* environment variables before accessing Firestore.'
    );
  }
}

function assertSuperAdmin(actor: CmsActor, operation: string): void {
  if (actor.role !== 'super_admin') {
    throw new Error(`Permission denied: "${operation}" requires super_admin role.`);
  }
}

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object') {
    if ('toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
      return (val as Timestamp).toMillis();
    }
    const obj = val as { seconds?: unknown; _seconds?: unknown };
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      return obj.seconds * 1000;
    }
    if (typeof obj._seconds === 'number' && Number.isFinite(obj._seconds)) {
      return obj._seconds * 1000;
    }
    if (val instanceof Date && Number.isFinite(val.getTime())) {
      return val.getTime();
    }
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function omitRawTimestampFields(raw: Record<string, unknown>): Record<string, unknown> {
  const clone = { ...raw };
  delete clone.createdAt;
  delete clone.updatedAt;
  delete clone.timestamp;
  return clone;
}

function stripTimestampsForWrite<T extends Record<string, unknown>>(
  record: T
): Omit<T, 'createdAt' | 'updatedAt' | 'timestamp' | 'createdAtMs' | 'updatedAtMs' | 'timestampMs'> {
  const clone = { ...record };
  delete clone.createdAt;
  delete clone.updatedAt;
  delete clone.timestamp;
  delete clone.createdAtMs;
  delete clone.updatedAtMs;
  delete clone.timestampMs;
  return stripUndefinedDeep(clone) as Omit<
    T,
    'createdAt' | 'updatedAt' | 'timestamp' | 'createdAtMs' | 'updatedAtMs' | 'timestampMs'
  >;
}

function omitImmutableKey<T extends Record<string, unknown>>(
  record: T,
  key: 'id' | 'slug'
): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...record };
  delete clone[key];
  return clone;
}

function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error || '');
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  return code === 'permission-denied' || msg.includes('Missing or insufficient permissions');
}

/* ============================================================================
 * Public Cached Read Helpers (STRICTLY published-only, safe fallback on error)
 * ============================================================================ */

const CACHE_TTL_MS = 60_000;
let publicCache: { expiresAt: number; bundle: PublicCmsBundle } | null = null;

export function clearPublicCmsCache(): void {
  publicCache = null;
}

export async function fetchPublicCmsBundle(options?: { bypassCache?: boolean }): Promise<PublicCmsBundle> {
  if (!isFirebaseConfigured) {
    return {
      siteConfig: {},
      services: null,
      projects: null,
      articles: null,
      clients: null,
      testimonials: null,
      publicReadDenied: false,
    };
  }

  if (!options?.bypassCache && publicCache && publicCache.expiresAt > Date.now()) {
    return publicCache.bundle;
  }

  let publicReadDenied = false;
  const siteConfig: PartialSiteConfigMap = {};

  const safeQuery = async <T>(fn: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await fn();
    } catch (err) {
      if (isPermissionDeniedError(err)) {
        publicReadDenied = true;
      }
      return fallback;
    }
  };

  const [configEntries, services, projects, articles, clients, testimonials] = await Promise.all([
    safeQuery(async () => {
      const snaps = await Promise.all(
        SITE_CONFIG_KEYS.map((key) => getDoc(doc(db, COLLECTIONS.siteConfig, key)))
      );
      return snaps.map((snap, idx) => ({
        key: SITE_CONFIG_KEYS[idx],
        data: snap.exists() ? (snap.data().payload as SiteConfigBundle[SiteConfigKey]) : undefined,
      }));
    }, []),
    safeQuery(() => listPublishedServices({ silentPermissionError: true }), null),
    safeQuery(() => listPublishedProjects({ silentPermissionError: true }), null),
    safeQuery(() => listPublishedArticles({ silentPermissionError: true }), null),
    safeQuery(() => listPublishedClients({ silentPermissionError: true }), null),
    safeQuery(() => listPublicTestimonials({ silentPermissionError: true }), null),
  ]);

  for (const entry of configEntries) {
    if (entry.data !== undefined) {
      (siteConfig as Record<string, unknown>)[entry.key] = entry.data;
    }
  }

  const bundle: PublicCmsBundle = {
    siteConfig,
    services,
    projects,
    articles,
    clients,
    testimonials,
    publicReadDenied,
  };

  if (!publicReadDenied) {
    publicCache = { expiresAt: Date.now() + CACHE_TTL_MS, bundle };
  }
  return bundle;
}

export interface PublicQueryOptions {
  silentPermissionError?: boolean;
}

function handlePublicReadError(
  error: unknown,
  operationType: OperationType,
  path: string,
  options?: PublicQueryOptions
): never {
  if (options?.silentPermissionError && isPermissionDeniedError(error)) {
    throw error;
  }
  return handleFirestoreError(error, operationType, path);
}

export async function listPublishedServices(
  options?: PublicQueryOptions
): Promise<CmsServiceRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.services;
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsServiceRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handlePublicReadError(err, OperationType.LIST, path, options);
  }
}

export async function listPublishedProjects(
  options?: PublicQueryOptions
): Promise<CmsProjectRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.projects;
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsProjectRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handlePublicReadError(err, OperationType.LIST, path, options);
  }
}

export async function listPublishedArticles(
  options?: PublicQueryOptions
): Promise<CmsArticleRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.articles;
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsArticleRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handlePublicReadError(err, OperationType.LIST, path, options);
  }
}

export async function listPublishedClients(
  options?: PublicQueryOptions
): Promise<CmsClientRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.clients;
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsClientRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handlePublicReadError(err, OperationType.LIST, path, options);
  }
}

export async function listPublicTestimonials(
  options?: PublicQueryOptions
): Promise<TestimonialRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.testimonials;
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'published'),
      where('visible', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as TestimonialRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handlePublicReadError(err, OperationType.LIST, path, options);
  }
}

export async function getPublishedPage(slug: string): Promise<PageRecord | null> {
  assertConfigured();
  if (!isValidSlug(slug)) return null;
  const path = `${COLLECTIONS.pages}/${slug}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.pages, slug));
    if (!snap.exists()) return null;
    const raw = snap.data();
    if (raw.status !== 'published') return null;
    return {
      ...(omitRawTimestampFields(raw) as unknown as PageRecord),
      createdAtMs: timestampToMs(raw.createdAt),
      updatedAtMs: timestampToMs(raw.updatedAt),
    };
  } catch (err) {
    return handleFirestoreError(err, OperationType.GET, path);
  }
}

/* ============================================================================
 * Activity Logs (Immutable Append-Only Audit Trail)
 * ============================================================================ */

export async function logActivity(
  actor: CmsActor,
  params: {
    action: ActivityAction;
    entityType: ActivityEntityType;
    entityId: string;
    summary: string;
  }
): Promise<void> {
  assertConfigured();
  const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const payload = {
    actorUid: actor.uid,
    actorEmail: actor.email.toLowerCase().slice(0, 180),
    actorRole: actor.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId.slice(0, 128),
    summary: params.summary.slice(0, 400),
  };
  assertValid(validateActivityLogRecord(payload, actor.uid, actor.role), 'activityLog');
  const path = `${COLLECTIONS.activityLogs}/${logId}`;
  try {
    await setDoc(doc(db, COLLECTIONS.activityLogs, logId), {
      ...payload,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listRecentActivityLogs(
  actor: CmsActor,
  maxItems = 50
): Promise<ActivityLogRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.activityLogs;
  try {
    const q =
      actor.role === 'super_admin'
        ? query(collection(db, path), orderBy('timestamp', 'desc'), limit(maxItems))
        : query(
            collection(db, path),
            where('actorUid', '==', actor.uid),
            limit(maxItems)
          );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          actorUid: String(raw.actorUid || ''),
          actorEmail: String(raw.actorEmail || ''),
          actorRole: raw.actorRole as AdminRole,
          action: raw.action as ActivityAction,
          entityType: raw.entityType as ActivityEntityType,
          entityId: String(raw.entityId || ''),
          summary: String(raw.summary || ''),
          timestampMs: timestampToMs(raw.timestamp),
        };
      })
      .sort((a, b) => (b.timestampMs ?? 0) - (a.timestampMs ?? 0));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

/* ============================================================================
 * Site Config — Save Draft / Preview / Publish (Isolated subcollection drafts)
 * ============================================================================ */

export async function getSiteConfigDraft<K extends SiteConfigKey>(
  docKey: K
): Promise<SiteConfigDraftDocument<K> | null> {
  assertConfigured();
  const path = `${COLLECTIONS.siteConfig}/${docKey}/drafts/current`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.siteConfig, docKey, 'drafts', 'current'));
    if (!snap.exists()) return null;
    const raw = snap.data();
    return {
      docKey,
      payload: raw.payload as SiteConfigBundle[K],
      updatedBy: String(raw.updatedBy || ''),
      updatedAtMs: timestampToMs(raw.updatedAt),
    };
  } catch (err) {
    return handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function listAllSiteConfig(): Promise<PartialSiteConfigMap> {
  assertConfigured();
  const path = COLLECTIONS.siteConfig;
  try {
    const snap = await getDocs(query(collection(db, path), limit(20)));
    const map: PartialSiteConfigMap = {};
    for (const d of snap.docs) {
      const key = d.id as SiteConfigKey;
      if ((SITE_CONFIG_KEYS as readonly string[]).includes(key)) {
        const raw = d.data();
        if (raw && typeof raw.payload === 'object' && raw.payload !== null) {
          (map as Record<string, unknown>)[key] = raw.payload;
        }
      }
    }
    return map;
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveSiteConfigDraft<K extends SiteConfigKey>(
  actor: CmsActor,
  docKey: K,
  payload: SiteConfigBundle[K]
): Promise<void> {
  assertConfigured();
  const cleanPayload = stripUndefinedDeep(payload);
  assertValid(
    validateSiteConfigPayload(docKey, cleanPayload, { updatedBy: actor.email, requireUpdatedBy: true }),
    `site_config/${docKey}/drafts/current`
  );
  const path = `${COLLECTIONS.siteConfig}/${docKey}/drafts/current`;
  try {
    await setDoc(doc(db, COLLECTIONS.siteConfig, docKey, 'drafts', 'current'), {
      docKey,
      payload: cleanPayload,
      updatedBy: actor.email,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, {
      action: 'save_draft',
      entityType: 'site_config',
      entityId: docKey,
      summary: `Saved draft changes for site_config/${docKey}.`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishSiteConfig<K extends SiteConfigKey>(
  actor: CmsActor,
  docKey: K,
  payload: SiteConfigBundle[K]
): Promise<void> {
  assertConfigured();
  const cleanPayload = stripUndefinedDeep(payload);
  assertValid(
    validateSiteConfigPayload(docKey, cleanPayload, { updatedBy: actor.email }),
    `site_config/${docKey}`
  );
  const path = `${COLLECTIONS.siteConfig}/${docKey}`;
  try {
    await setDoc(doc(db, COLLECTIONS.siteConfig, docKey), {
      docKey,
      payload: cleanPayload,
      updatedBy: actor.email,
      updatedAt: serverTimestamp(),
    });
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'publish',
      entityType: 'site_config',
      entityId: docKey,
      summary: `Published site_config/${docKey}.`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/* ============================================================================
 * Pages — Save Draft / Publish / Super-Admin Delete
 * ============================================================================ */

export async function listAllPages(): Promise<PageRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.pages;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as PageRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => a.slug.localeCompare(b.slug));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function getPageDraft(slug: string): Promise<PageDraftDocument | null> {
  assertConfigured();
  if (!isValidSlug(slug)) return null;
  const path = `${COLLECTIONS.pages}/${slug}/drafts/current`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.pages, slug, 'drafts', 'current'));
    if (!snap.exists()) return null;
    const raw = snap.data();
    return {
      ...(omitRawTimestampFields(raw) as unknown as PageDraftDocument),
      updatedAtMs: timestampToMs(raw.updatedAt),
    };
  } catch (err) {
    return handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function savePageDraft(
  actor: CmsActor,
  draft: Omit<PageDraftDocument, 'updatedBy' | 'updatedAtMs'>
): Promise<void> {
  assertConfigured();
  const clean = stripUndefinedDeep({ ...draft, updatedBy: actor.email });
  assertValid(validatePageDraft(clean as Record<string, unknown>, draft.slug), `pages/${draft.slug}/drafts/current`);
  const path = `${COLLECTIONS.pages}/${draft.slug}/drafts/current`;
  try {
    await setDoc(doc(db, COLLECTIONS.pages, draft.slug, 'drafts', 'current'), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, {
      action: 'save_draft',
      entityType: 'page',
      entityId: draft.slug,
      summary: `Saved draft for page "/${draft.slug}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function savePage(
  actor: CmsActor,
  page: PageRecord,
  isNew: boolean
): Promise<void> {
  assertConfigured();
  const clean = stripTimestampsForWrite({ ...page, updatedBy: actor.email } as Record<string, unknown>);
  assertValid(validatePageRecord(clean, page.slug), `pages/${page.slug}`);
  const ref = doc(db, COLLECTIONS.pages, page.slug);
  const path = `${COLLECTIONS.pages}/${page.slug}`;
  try {
    if (isNew) {
      await setDoc(ref, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...omitImmutableKey(clean, 'slug'),
        updatedAt: serverTimestamp(),
      });
    }
    clearPublicCmsCache();
    await logActivity(actor, {
      action: page.status === 'published' ? 'publish' : isNew ? 'create' : 'update',
      entityType: 'page',
      entityId: page.slug,
      summary: `${isNew ? 'Created' : 'Updated'} page "/${page.slug}" (${page.status}).`,
    });
  } catch (err) {
    return handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deletePage(actor: CmsActor, slug: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deletePage');
  const path = `${COLLECTIONS.pages}/${slug}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.pages, slug));
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'delete',
      entityType: 'page',
      entityId: slug,
      summary: `Permanently deleted page "/${slug}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Services CRUD (editor: create/update/publish; super_admin: delete)
 * ============================================================================ */

export async function listAllServices(): Promise<CmsServiceRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.services;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsServiceRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveService(
  actor: CmsActor,
  service: CmsServiceRecord,
  isNew: boolean
): Promise<void> {
  assertConfigured();
  const clean = stripTimestampsForWrite(service as unknown as Record<string, unknown>);
  assertValid(validateServiceRecord(clean, service.slug), `services/${service.slug}`);
  const ref = doc(db, COLLECTIONS.services, service.slug);
  const path = `${COLLECTIONS.services}/${service.slug}`;
  try {
    if (isNew) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...omitImmutableKey(clean, 'slug'), updatedAt: serverTimestamp() });
    }
    clearPublicCmsCache();
    await logActivity(actor, {
      action: service.status === 'published' ? 'publish' : isNew ? 'create' : 'update',
      entityType: 'service',
      entityId: service.slug,
      summary: `${isNew ? 'Created' : 'Updated'} service "${service.title}" (${service.status}).`,
    });
  } catch (err) {
    return handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteService(actor: CmsActor, slug: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteService');
  const path = `${COLLECTIONS.services}/${slug}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.services, slug));
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'delete',
      entityType: 'service',
      entityId: slug,
      summary: `Permanently deleted service "${slug}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Projects CRUD (editor: create/update/publish; super_admin: delete)
 * ============================================================================ */

export async function listAllProjects(): Promise<CmsProjectRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.projects;
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsProjectRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveProject(
  actor: CmsActor,
  project: CmsProjectRecord,
  isNew: boolean
): Promise<void> {
  assertConfigured();
  const clean = stripTimestampsForWrite(project as unknown as Record<string, unknown>);
  assertValid(validateProjectRecord(clean, project.slug), `projects/${project.slug}`);
  const ref = doc(db, COLLECTIONS.projects, project.slug);
  const path = `${COLLECTIONS.projects}/${project.slug}`;
  try {
    if (isNew) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...omitImmutableKey(clean, 'slug'), updatedAt: serverTimestamp() });
    }
    clearPublicCmsCache();
    await logActivity(actor, {
      action: project.status === 'published' ? 'publish' : isNew ? 'create' : 'update',
      entityType: 'project',
      entityId: project.slug,
      summary: `${isNew ? 'Created' : 'Updated'} project "${project.title}" (${project.status}).`,
    });
  } catch (err) {
    return handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProject(actor: CmsActor, slug: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteProject');
  const path = `${COLLECTIONS.projects}/${slug}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.projects, slug));
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'delete',
      entityType: 'project',
      entityId: slug,
      summary: `Permanently deleted project "${slug}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Articles CRUD (Canonical blog collection — draft / scheduled / published)
 * ============================================================================ */

export async function listAllArticles(): Promise<CmsArticleRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.articles;
  try {
    const snap = await getDocs(query(collection(db, path), limit(250)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsArticleRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveArticle(
  actor: CmsActor,
  article: CmsArticleRecord,
  isNew: boolean
): Promise<void> {
  assertConfigured();
  const clean = stripTimestampsForWrite(article as unknown as Record<string, unknown>);
  assertValid(validateArticleRecord(clean, article.slug), `articles/${article.slug}`);
  const ref = doc(db, COLLECTIONS.articles, article.slug);
  const path = `${COLLECTIONS.articles}/${article.slug}`;
  try {
    if (isNew) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...omitImmutableKey(clean, 'slug'), updatedAt: serverTimestamp() });
    }
    clearPublicCmsCache();
    const action: ActivityAction =
      article.status === 'published'
        ? 'publish'
        : article.status === 'scheduled'
          ? 'schedule'
          : isNew
            ? 'create'
            : 'save_draft';
    await logActivity(actor, {
      action,
      entityType: 'article',
      entityId: article.slug,
      summary: `${isNew ? 'Created' : 'Updated'} article "${article.title}" (${article.status as ArticleStatus}).`,
    });
  } catch (err) {
    return handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteArticle(actor: CmsActor, slug: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteArticle');
  const path = `${COLLECTIONS.articles}/${slug}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.articles, slug));
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'delete',
      entityType: 'article',
      entityId: slug,
      summary: `Permanently deleted article "${slug}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Clients CRUD (editor: create/update/publish; super_admin: delete)
 * ============================================================================ */

export async function listAllClients(): Promise<CmsClientRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.clients;
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as CmsClientRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveClient(
  actor: CmsActor,
  client: CmsClientRecord,
  isNew: boolean
): Promise<void> {
  assertConfigured();
  const clean = stripTimestampsForWrite(client as unknown as Record<string, unknown>);
  assertValid(validateClientRecord(clean, client.id), `clients/${client.id}`);
  const ref = doc(db, COLLECTIONS.clients, client.id);
  const path = `${COLLECTIONS.clients}/${client.id}`;
  try {
    if (isNew) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...omitImmutableKey(clean, 'id'), updatedAt: serverTimestamp() });
    }
    clearPublicCmsCache();
    await logActivity(actor, {
      action: client.status === 'published' ? 'publish' : isNew ? 'create' : 'update',
      entityType: 'client',
      entityId: client.id,
      summary: `${isNew ? 'Created' : 'Updated'} client "${client.name}" (${client.status}).`,
    });
  } catch (err) {
    return handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteClient(actor: CmsActor, clientId: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteClient');
  const path = `${COLLECTIONS.clients}/${clientId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.clients, clientId));
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'delete',
      entityType: 'client',
      entityId: clientId,
      summary: `Permanently deleted client "${clientId}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Testimonials CRUD (editor: create/update/publish; super_admin: delete)
 * ============================================================================ */

export async function listAllTestimonials(): Promise<TestimonialRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.testimonials;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as TestimonialRecord),
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveTestimonial(
  actor: CmsActor,
  testimonial: TestimonialRecord,
  isNew: boolean
): Promise<void> {
  assertConfigured();
  const clean = stripTimestampsForWrite(testimonial as unknown as Record<string, unknown>);
  assertValid(validateTestimonialRecord(clean, testimonial.id), `testimonials/${testimonial.id}`);
  const ref = doc(db, COLLECTIONS.testimonials, testimonial.id);
  const path = `${COLLECTIONS.testimonials}/${testimonial.id}`;
  try {
    if (isNew) {
      await setDoc(ref, { ...clean, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, { ...omitImmutableKey(clean, 'id'), updatedAt: serverTimestamp() });
    }
    clearPublicCmsCache();
    await logActivity(actor, {
      action: testimonial.status === 'published' ? 'publish' : isNew ? 'create' : 'update',
      entityType: 'testimonial',
      entityId: testimonial.id,
      summary: `${isNew ? 'Created' : 'Updated'} testimonial from "${testimonial.company}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTestimonial(actor: CmsActor, testimonialId: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteTestimonial');
  const path = `${COLLECTIONS.testimonials}/${testimonialId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.testimonials, testimonialId));
    clearPublicCmsCache();
    await logActivity(actor, {
      action: 'delete',
      entityType: 'testimonial',
      entityId: testimonialId,
      summary: `Permanently deleted testimonial "${testimonialId}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Leads (admin: read/update status & notes; super_admin: delete)
 * ============================================================================ */

export async function listLeads(): Promise<LeadRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.leads;
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(300))
    );
    return snap.docs.map((d) => {
      const raw = d.data();
      return {
        ...(omitRawTimestampFields(raw) as unknown as LeadRecord),
        id: d.id,
        createdAtMs: timestampToMs(raw.createdAt),
        updatedAtMs: timestampToMs(raw.updatedAt),
      };
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateLeadStatusAndNotes(
  actor: CmsActor,
  leadId: string,
  updates: { status: LeadStatus; notes: string }
): Promise<void> {
  assertConfigured();
  if (!isValidId(leadId)) throw new Error('Invalid lead ID.');
  const path = `${COLLECTIONS.leads}/${leadId}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.leads, leadId));
    if (!snap.exists()) throw new Error('Lead not found.');
    const existing = snap.data();
    const candidate = {
      ...existing,
      status: updates.status,
      notes: updates.notes.slice(0, 4000),
    };
    assertValid(validateLeadRecord(candidate as Record<string, unknown>), path);
    await updateDoc(doc(db, COLLECTIONS.leads, leadId), {
      status: updates.status,
      notes: updates.notes.slice(0, 4000),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, {
      action: 'update',
      entityType: 'lead',
      entityId: leadId,
      summary: `Updated lead "${leadId}" status to "${updates.status}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteLead(actor: CmsActor, leadId: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteLead');
  const path = `${COLLECTIONS.leads}/${leadId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.leads, leadId));
    await logActivity(actor, {
      action: 'delete',
      entityType: 'lead',
      entityId: leadId,
      summary: `Permanently deleted lead "${leadId}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Media Registry (editor: create/update; super_admin: delete)
 * ============================================================================ */

export async function listMediaAssets(): Promise<MediaAssetRecord[]> {
  assertConfigured();
  const path = COLLECTIONS.media;
  try {
    /* Avoid orderBy('createdAt') so legacy/imported docs without createdAt are never silently hidden */
    const snap = await getDocs(query(collection(db, path), limit(500)));
    return snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          ...(omitRawTimestampFields(raw) as unknown as MediaAssetRecord),
          id: d.id,
          createdAtMs: timestampToMs(raw.createdAt),
          updatedAtMs: timestampToMs(raw.updatedAt),
        };
      })
      .sort(
        (a, b) =>
          (b.createdAtMs || b.updatedAtMs || 0) - (a.createdAtMs || a.updatedAtMs || 0)
      );
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function registerMediaAsset(
  actor: CmsActor,
  asset: Omit<MediaAssetRecord, 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  assertConfigured();
  const { id, ...rawRest } = asset;
  if (!isValidId(id)) throw new Error('Invalid media asset ID.');
  const clean = stripUndefinedDeep(rawRest as Record<string, unknown>);
  assertValid(validateMediaAssetRecord(clean), `media/${id}`);
  const path = `${COLLECTIONS.media}/${id}`;
  try {
    await setDoc(doc(db, COLLECTIONS.media, id), {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, {
      action: 'media_upload',
      entityType: 'media',
      entityId: id,
      summary: `Uploaded media asset "${asset.name}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteMediaRecord(actor: CmsActor, mediaId: string): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'deleteMediaRecord');
  const path = `${COLLECTIONS.media}/${mediaId}`;
  try {
    await deleteDoc(doc(db, COLLECTIONS.media, mediaId));
    await logActivity(actor, {
      action: 'media_delete',
      entityType: 'media',
      entityId: mediaId,
      summary: `Deleted media registry entry "${mediaId}".`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * Admins & Invites (super_admin management; self-read for own profile)
 * ============================================================================ */

export async function getAdminProfileByUid(uid: string): Promise<AdminUserRecord | null> {
  assertConfigured();
  if (!isValidId(uid)) return null;
  const path = `${COLLECTIONS.admins}/${uid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.admins, uid));
    if (!snap.exists()) return null;
    const raw = snap.data();
    return {
      uid: String(raw.uid || snap.id),
      email: String(raw.email || ''),
      displayName: String(raw.displayName || ''),
      role: raw.role as AdminRole,
      active: Boolean(raw.active),
      addedBy: typeof raw.addedBy === 'string' ? raw.addedBy : undefined,
      createdAtMs: timestampToMs(raw.createdAt),
      updatedAtMs: timestampToMs(raw.updatedAt),
    };
  } catch (err) {
    return handleFirestoreError(err, OperationType.GET, path);
  }
}

function mapAdminDoc(docId: string, raw: Record<string, unknown>): AdminUserRecord {
  return {
    uid: String(raw.uid || docId),
    email: String(raw.email || '').trim().toLowerCase(),
    displayName: String(raw.displayName || ''),
    role: (raw.role === 'super_admin' ? 'super_admin' : 'editor') as AdminRole,
    active: Boolean(raw.active),
    addedBy: typeof raw.addedBy === 'string' ? raw.addedBy : undefined,
    createdAtMs: timestampToMs(raw.createdAt),
    updatedAtMs: timestampToMs(raw.updatedAt),
  };
}

function mapAdminInviteDoc(docId: string, raw: Record<string, unknown>): AdminInviteRecord {
  const email = String(raw.email || docId || '').trim().toLowerCase();
  const expiresAtMs =
    typeof raw.expiresAtMs === 'number' && Number.isFinite(raw.expiresAtMs)
      ? raw.expiresAtMs
      : timestampToMs(raw.expiresAt);
  const acceptedAtMs = timestampToMs(raw.acceptedAt);
  const acceptedByUid =
    typeof raw.acceptedByUid === 'string' && raw.acceptedByUid.trim()
      ? raw.acceptedByUid.trim()
      : undefined;
  const rawStatus =
    typeof raw.status === 'string' ? raw.status.trim().toLowerCase() : undefined;
  const status =
    rawStatus === 'accepted' || acceptedByUid || acceptedAtMs > 0
      ? 'accepted'
      : rawStatus === 'pending' || rawStatus === 'expired' || rawStatus === 'revoked'
        ? rawStatus
        : undefined;

  /* Explicitly omit tokenHash so invitation secrets are never exposed to client state */
  return {
    id: docId,
    email,
    displayName: String(raw.displayName || email),
    role: (raw.role === 'super_admin' ? 'super_admin' : 'editor') as AdminRole,
    active: Boolean(raw.active),
    invitedBy: String(raw.invitedBy || ''),
    status,
    expiresAtMs: expiresAtMs > 0 ? expiresAtMs : undefined,
    acceptedByUid,
    acceptedAtMs: acceptedAtMs > 0 ? acceptedAtMs : undefined,
    emailDelivered: typeof raw.emailDelivered === 'boolean' ? raw.emailDelivered : undefined,
    createdAtMs: timestampToMs(raw.createdAt),
    updatedAtMs: timestampToMs(raw.updatedAt),
  };
}

export async function listAdmins(actor: CmsActor): Promise<AdminUserRecord[]> {
  assertConfigured();
  assertSuperAdmin(actor, 'listAdmins');
  const path = COLLECTIONS.admins;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => mapAdminDoc(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeAdmins(
  actor: CmsActor,
  onData: (items: AdminUserRecord[]) => void,
  onError: (err: unknown) => void
): () => void {
  assertConfigured();
  assertSuperAdmin(actor, 'subscribeAdmins');
  const q = query(collection(db, COLLECTIONS.admins), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapAdminDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      onError(err);
    }
  );
}

export async function listAdminInvites(actor: CmsActor): Promise<AdminInviteRecord[]> {
  assertConfigured();
  assertSuperAdmin(actor, 'listAdminInvites');
  const path = COLLECTIONS.adminInvites;
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => mapAdminInviteDoc(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    return handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeAdminInvites(
  actor: CmsActor,
  onData: (items: AdminInviteRecord[]) => void,
  onError: (err: unknown) => void
): () => void {
  assertConfigured();
  assertSuperAdmin(actor, 'subscribeAdminInvites');
  const q = query(collection(db, COLLECTIONS.adminInvites), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapAdminInviteDoc(d.id, d.data() as Record<string, unknown>)));
    },
    (err) => {
      onError(err);
    }
  );
}

export async function saveAdminInvite(
  actor: CmsActor,
  invite: Omit<AdminInviteRecord, 'createdAtMs' | 'updatedAtMs'>
): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'saveAdminInvite');
  const emailKey = invite.email.trim().toLowerCase();
  const payload = stripUndefinedDeep({
    ...invite,
    email: emailKey,
    invitedBy: actor.email,
  }) as Record<string, unknown>;
  assertValid(validateAdminInviteRecord(payload), `adminInvites/${emailKey}`);
  const path = `${COLLECTIONS.adminInvites}/${emailKey}`;
  try {
    const existing = await getDoc(doc(db, COLLECTIONS.adminInvites, emailKey));
    if (existing.exists()) {
      await updateDoc(doc(db, COLLECTIONS.adminInvites, emailKey), {
        displayName: payload.displayName,
        role: payload.role,
        active: payload.active,
        invitedBy: actor.email,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, COLLECTIONS.adminInvites, emailKey), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logActivity(actor, {
      action: 'invite',
      entityType: 'admin_invite',
      entityId: emailKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128),
      summary: `Invited administrator "${emailKey}" as ${String(payload.role)}.`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateAdminUser(
  actor: CmsActor,
  adminUid: string,
  updates: { displayName: string; role: AdminRole; active: boolean }
): Promise<void> {
  assertConfigured();
  assertSuperAdmin(actor, 'updateAdminUser');
  const path = `${COLLECTIONS.admins}/${adminUid}`;
  try {
    const snap = await getDoc(doc(db, COLLECTIONS.admins, adminUid));
    if (!snap.exists()) throw new Error('Administrator profile not found.');
    const existing = snap.data();
    const candidate = {
      uid: existing.uid,
      email: existing.email,
      displayName: updates.displayName,
      role: updates.role,
      active: updates.active,
      ...(existing.addedBy ? { addedBy: existing.addedBy } : {}),
    };
    assertValid(validateAdminUserRecord(candidate, adminUid), path);
    await updateDoc(doc(db, COLLECTIONS.admins, adminUid), {
      displayName: updates.displayName,
      role: updates.role,
      active: updates.active,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, {
      action: existing.active !== updates.active ? (updates.active ? 'activate' : 'deactivate') : 'role_change',
      entityType: 'admin',
      entityId: adminUid,
      summary: `Updated admin "${String(existing.email)}" (role=${updates.role}, active=${updates.active}).`,
    });
  } catch (err) {
    return handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
