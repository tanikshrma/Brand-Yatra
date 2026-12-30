import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type FieldValue,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  getOptimizedImageUrl,
  MAX_MEDIA_BYTES,
} from '../lib/cloudinary';
import { DEFAULT_SITE_CONFIG } from './defaults';
import type {
  AboutPageConfig,
  AdminInviteRecord,
  AdminRole,
  AdminUserRecord,
  CmsArticleRecord,
  CmsClientRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  GlobalSiteSettings,
  HomepageConfig,
  LeadRecord,
  LeadStatus,
  LegalBundleConfig,
  MediaAssetRecord,
  NavigationConfig,
  ProcessPageConfig,
  SeoConfig,
  SiteConfigBundle,
} from './types';

export type SiteConfigDocKey = keyof SiteConfigBundle;

export interface PublicCmsBundle {
  siteConfig: Partial<SiteConfigBundle>;
  services: CmsServiceRecord[] | null;
  projects: CmsProjectRecord[] | null;
  clients: CmsClientRecord[] | null;
  articles: CmsArticleRecord[] | null;
  migratedCount: number;
  publicReadDenied?: boolean;
}

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code: unknown }).code) : '';
  const msg = err instanceof Error ? err.message : String(err);
  return (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('PERMISSION_DENIED')
  );
}

const SITE_CONFIG_KEYS: SiteConfigDocKey[] = [
  'global',
  'homepage',
  'about',
  'process',
  'navigation',
  'seo',
  'legal',
];


function timestampToMs(value: unknown, fallback = Date.now()): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return fallback;
}

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
}

function sanitizeDocId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function ensurePair(
  pair: [string, string] | string[] | undefined,
  maxLen: number
): [string, string] {
  const first = clampString(pair?.[0] ?? '', maxLen);
  const second = clampString(pair?.[1] ?? '', maxLen);
  return [first, second];
}

function cleanArrayOfStrings(values: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(values)) return [];
  return values
    .map((v) => clampString(v, maxLen))
    .filter((v) => v.length > 0)
    .slice(0, maxItems);
}

/* ---------------------------------------------------------------------------
   Payload Builders (Aligned 100% with firestore.rules validation invariants)
   --------------------------------------------------------------------------- */

export function buildServiceWriteFields(
  input: CmsServiceRecord
): Record<string, unknown> {
  const slug = sanitizeSlug(input.slug || input.title);
  if (!slug) {
    throw new Error('A valid URL slug (letters, numbers, hyphens) is required.');
  }
  return {
    number: clampString(input.number || '01', 10) || '01',
    sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
    status: input.status === 'draft' ? 'draft' : 'published',
    title: clampString(input.title, 140) || 'Untitled Service',
    navigationLabel: clampString(input.navigationLabel || input.title, 80) || 'Service',
    eyebrow: clampString(input.eyebrow, 140),
    heroHeadlineLines: ensurePair(input.heroHeadlineLines, 140),
    highlightedHeadlineText: clampString(input.highlightedHeadlineText, 140),
    shortDescription:
      clampString(input.shortDescription, 600) || 'Service overview description.',
    heroImage: clampString(input.heroImage, 1000),
    heroImageAlt: clampString(input.heroImageAlt, 400),
    overviewEyebrow: clampString(input.overviewEyebrow, 140),
    overviewHeading: ensurePair(input.overviewHeading, 160),
    overviewDescription: cleanArrayOfStrings(input.overviewDescription, 12, 1200),
    overviewImage: clampString(input.overviewImage, 1000),
    overviewImageAlt: clampString(input.overviewImageAlt, 400),
    capabilitiesHeading: ensurePair(input.capabilitiesHeading, 160),
    capabilitiesIntro: clampString(input.capabilitiesIntro, 800),
    capabilities: Array.isArray(input.capabilities)
      ? input.capabilities.slice(0, 20).map((cap, idx) => ({
          number: clampString(cap.number || String(idx + 1).padStart(2, '0'), 10),
          title: clampString(cap.title, 160),
          description: clampString(cap.description, 800),
        }))
      : [],
    approachHeading: ensurePair(input.approachHeading, 160),
    approachIntro: clampString(input.approachIntro, 800),
    approach: Array.isArray(input.approach)
      ? input.approach.slice(0, 12).map((step, idx) => ({
          number: clampString(step.number || String(idx + 1).padStart(2, '0'), 10),
          title: clampString(step.title, 160),
          description: clampString(step.description, 800),
        }))
      : [],
    benefitsHeading: ensurePair(input.benefitsHeading, 160),
    benefitsIntro: clampString(input.benefitsIntro, 800),
    benefits: Array.isArray(input.benefits)
      ? input.benefits.slice(0, 12).map((b, idx) => ({
          number: clampString(b.number || String(idx + 1).padStart(2, '0'), 10),
          title: clampString(b.title, 160),
          description: clampString(b.description, 800),
        }))
      : [],
    faqs: Array.isArray(input.faqs)
      ? input.faqs.slice(0, 20).map((f) => ({
          question: clampString(f.question, 300),
          answer: clampString(f.answer, 1200),
        }))
      : [],
    ctaHeading: ensurePair(input.ctaHeading, 160),
    ctaDescription: clampString(input.ctaDescription, 800),
    ctaText: clampString(input.ctaText || 'Start a Project', 120) || 'Start a Project',
    seoTitle: clampString(input.seoTitle, 200),
    seoDescription: clampString(input.seoDescription, 400),
  };
}

export function buildProjectWriteFields(
  input: CmsProjectRecord,
  isUpdate: boolean
): Record<string, unknown> {
  const slug = sanitizeSlug(input.slug || input.title);
  if (!slug) {
    throw new Error('A valid URL slug (letters, numbers, hyphens) is required.');
  }
  const categories = cleanArrayOfStrings(input.categories, 10, 80);
  const primaryCategory = clampString(input.category || categories[0] || 'Branding', 80);
  const normalizedCategories = categories.length ? categories : [primaryCategory];

  const payload: Record<string, unknown> = {
    number: clampString(input.number || '01', 10) || '01',
    sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
    status: input.status === 'draft' ? 'draft' : 'published',
    featured: Boolean(input.featured),
    title: clampString(input.title, 180) || 'Untitled Project',
    clientId: clampString(input.clientId, 128),
    clientName: clampString(input.clientName, 140) || 'Client',
    industry: clampString(input.industry, 140),
    category: primaryCategory,
    categories: normalizedCategories,
    services: cleanArrayOfStrings(input.services, 20, 120),
    description: clampString(input.description, 800),
    coverImage: clampString(input.coverImage, 1000),
    coverImageAlt: clampString(input.coverImageAlt, 400),
    coverPresentation:
      input.coverPresentation === 'website-scroll' ||
      input.coverPresentation === 'logo-plate'
        ? input.coverPresentation
        : 'artwork',
    gallery: Array.isArray(input.gallery)
      ? input.gallery.slice(0, 24).map((g) => ({
          src: clampString(g.src, 1000),
          alt: clampString(g.alt, 400),
          caption: clampString(g.caption, 280),
          layout:
            g.layout === 'split-left' || g.layout === 'split-right'
              ? g.layout
              : 'wide',
          ...(g.presentation ? { presentation: g.presentation } : {}),
          ...(g.browserLabel ? { browserLabel: clampString(g.browserLabel, 160) } : {}),
        }))
      : [],
    seoTitle: clampString(input.seoTitle, 200),
    seoDescription: clampString(input.seoDescription, 400),
  };

  if (typeof input.featuredOrder === 'number' && Number.isFinite(input.featuredOrder)) {
    payload.featuredOrder = input.featuredOrder;
  } else if (isUpdate) {
    payload.featuredOrder = deleteField();
  }

  const optionalStrings: Array<
    ['browserLabel' | 'year' | 'challenge', number]
  > = [
    ['browserLabel', 160],
    ['year', 20],
    ['challenge', 2000],
  ];
  for (const [key, maxLen] of optionalStrings) {
    const val = clampString(input[key], maxLen);
    if (val) {
      payload[key] = val;
    } else if (isUpdate) {
      payload[key] = deleteField();
    }
  }

  if (Array.isArray(input.overview) && input.overview.length > 0) {
    payload.overview = cleanArrayOfStrings(input.overview, 12, 1200);
  } else if (isUpdate) {
    payload.overview = deleteField();
  }

  if (Array.isArray(input.scopeOfWork) && input.scopeOfWork.length > 0) {
    payload.scopeOfWork = cleanArrayOfStrings(input.scopeOfWork, 24, 240);
  } else if (isUpdate) {
    payload.scopeOfWork = deleteField();
  }

  if (Array.isArray(input.creativeApproach) && input.creativeApproach.length > 0) {
    payload.creativeApproach = cleanArrayOfStrings(input.creativeApproach, 12, 2000);
  } else if (isUpdate) {
    payload.creativeApproach = deleteField();
  }

  if (Array.isArray(input.deliverables) && input.deliverables.length > 0) {
    payload.deliverables = cleanArrayOfStrings(input.deliverables, 24, 240);
  } else if (isUpdate) {
    payload.deliverables = deleteField();
  }

  if (Array.isArray(input.verifiedOutcomes) && input.verifiedOutcomes.length > 0) {
    payload.verifiedOutcomes = cleanArrayOfStrings(input.verifiedOutcomes, 16, 400);
  } else if (isUpdate) {
    payload.verifiedOutcomes = deleteField();
  }

  return payload;
}

export function buildClientWriteFields(
  input: CmsClientRecord,
  isUpdate: boolean
): Record<string, unknown> {
  const id = sanitizeDocId(input.id || input.name);
  if (!id) {
    throw new Error('Client ID is required.');
  }

  const payload: Record<string, unknown> = {
    name: clampString(input.name, 140) || 'Client',
    industry: clampString(input.industry, 140),
    logo: input.logo ? clampString(input.logo, 1000) : null,
    logoAlt: clampString(input.logoAlt, 300),
    verified: Boolean(input.verified),
    featured: Boolean(input.featured),
    sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
    status: input.status === 'draft' ? 'draft' : 'published',
  };

  if (
    input.logoFit === 'compact' ||
    input.logoFit === 'standard' ||
    input.logoFit === 'wide'
  ) {
    payload.logoFit = input.logoFit;
  } else if (isUpdate) {
    payload.logoFit = deleteField();
  }

  if (typeof input.adaptWhiteInkToDark === 'boolean') {
    payload.adaptWhiteInkToDark = input.adaptWhiteInkToDark;
  } else if (isUpdate) {
    payload.adaptWhiteInkToDark = deleteField();
  }

  const website = clampString(input.website, 400);
  if (website) {
    payload.website = website;
  } else if (isUpdate) {
    payload.website = deleteField();
  }

  return payload;
}

export function buildArticleWriteFields(
  input: CmsArticleRecord,
  isUpdate: boolean
): Record<string, unknown> {
  const slug = sanitizeSlug(input.slug || input.title);
  if (!slug) {
    throw new Error('A valid URL slug (letters, numbers, hyphens) is required.');
  }

  const intro = cleanArrayOfStrings(input.introduction, 12, 2000);
  const safeIntro = intro.length > 0 ? intro : [clampString(input.excerpt, 600) || 'Article summary.'];

  const payload: Record<string, unknown> = {
    title: clampString(input.title, 200) || 'Untitled Article',
    category: clampString(input.category, 80) || 'Brand Strategy',
    excerpt: clampString(input.excerpt, 600) || 'Article summary.',
    featuredImage: clampString(input.featuredImage, 1000),
    imageAlt: clampString(input.imageAlt, 400),
    status: input.status === 'draft' ? 'draft' : 'published',
    sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
    featured: Boolean(input.featured),
    featuredOnHome: Boolean(input.featuredOnHome),
    introduction: safeIntro,
    sections: Array.isArray(input.sections)
      ? input.sections.slice(0, 20).map((sec, idx) => ({
          id: clampString(sec.id || `section-${idx + 1}`, 120) || `section-${idx + 1}`,
          heading: clampString(sec.heading, 200),
          paragraphs: cleanArrayOfStrings(sec.paragraphs, 12, 2400),
          ...(sec.subheading ? { subheading: clampString(sec.subheading, 200) } : {}),
          ...(Array.isArray(sec.subParagraphs) && sec.subParagraphs.length > 0
            ? { subParagraphs: cleanArrayOfStrings(sec.subParagraphs, 12, 2400) }
            : {}),
          ...(Array.isArray(sec.keyPoints) && sec.keyPoints.length > 0
            ? { keyPoints: cleanArrayOfStrings(sec.keyPoints, 16, 400) }
            : {}),
        }))
      : [],
    seoTitle: clampString(input.seoTitle, 200),
    seoDescription: clampString(input.seoDescription, 400),
  };

  if (input.author && input.author.name) {
    payload.author = {
      name: clampString(input.author.name, 120),
      ...(input.author.role ? { role: clampString(input.author.role, 120) } : {}),
    };
  } else if (isUpdate) {
    payload.author = deleteField();
  }

  const publishedAt = clampString(input.publishedAt, 60);
  if (publishedAt) {
    payload.publishedAt = publishedAt;
  } else if (isUpdate) {
    payload.publishedAt = deleteField();
  }

  const articleUpdatedAt = clampString(input.articleUpdatedAt, 60);
  if (articleUpdatedAt) {
    payload.articleUpdatedAt = articleUpdatedAt;
  } else if (isUpdate) {
    payload.articleUpdatedAt = deleteField();
  }

  if (Array.isArray(input.internalLinks) && input.internalLinks.length > 0) {
    payload.internalLinks = input.internalLinks.slice(0, 10).map((l) => ({
      label: clampString(l.label, 120),
      href: clampString(l.href, 240),
      description: clampString(l.description, 320),
    }));
  } else if (isUpdate) {
    payload.internalLinks = deleteField();
  }

  return payload;
}

/* ---------------------------------------------------------------------------
   Public Reads (Bounded queries — Published Only)
   --------------------------------------------------------------------------- */

export async function fetchPublicCmsContent(): Promise<PublicCmsBundle> {
  if (!isFirebaseConfigured) {
    return {
      siteConfig: {},
      services: null,
      projects: null,
      clients: null,
      articles: null,
      migratedCount: 0,
    };
  }

  const siteConfig: Partial<SiteConfigBundle> = {};
  let migratedCount = 0;

  try {
    const configSnaps = await Promise.all(
      SITE_CONFIG_KEYS.map((key) =>
        getDoc(doc(db, 'site_config', key)).catch((err) => {
          throw { key, err };
        })
      )
    );
    configSnaps.forEach((snap) => {
      if (!snap.exists()) return;
      const key = snap.id as SiteConfigDocKey;
      const data = snap.data() as { payload?: SiteConfigBundle[SiteConfigDocKey] };
      if (data?.payload) {
        (siteConfig as Record<string, unknown>)[key] = data.payload;
        migratedCount += 1;
      }
    });
  } catch (wrapped) {
    const isWrapped =
      wrapped && typeof wrapped === 'object' && 'err' in wrapped && 'key' in wrapped;
    const err = isWrapped ? (wrapped as { err: unknown }).err : wrapped;
    const key = isWrapped ? (wrapped as { key: string }).key : '';
    if (isPermissionDeniedError(err)) {
      return {
        siteConfig: {},
        services: null,
        projects: null,
        clients: null,
        articles: null,
        migratedCount: 0,
        publicReadDenied: true,
      };
    }
    handleFirestoreError(
      err,
      OperationType.GET,
      key ? `site_config/${key}` : 'site_config'
    );
  }

  let services: CmsServiceRecord[] | null = null;
  try {
    const snaps = await getDocs(
      query(
        collection(db, 'services'),
        where('status', '==', 'published'),
        limit(50)
      )
    );
    if (!snaps.empty) {
      migratedCount += 1;
      services = snaps.docs
        .map((d) => {
          const data = d.data() as CmsServiceRecord & {
            createdAt?: unknown;
            updatedAt?: unknown;
          };
          return {
            ...data,
            slug: d.id,
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        })
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        siteConfig,
        services: null,
        projects: null,
        clients: null,
        articles: null,
        migratedCount,
        publicReadDenied: true,
      };
    }
    handleFirestoreError(err, OperationType.LIST, 'services');
  }

  let projects: CmsProjectRecord[] | null = null;
  try {
    const snaps = await getDocs(
      query(
        collection(db, 'projects'),
        where('status', '==', 'published'),
        limit(100)
      )
    );
    if (!snaps.empty) {
      migratedCount += 1;
      projects = snaps.docs
        .map((d) => {
          const data = d.data() as CmsProjectRecord & {
            createdAt?: unknown;
            updatedAt?: unknown;
          };
          return {
            ...data,
            slug: d.id,
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        })
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        siteConfig,
        services,
        projects: null,
        clients: null,
        articles: null,
        migratedCount,
        publicReadDenied: true,
      };
    }
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }

  let clients: CmsClientRecord[] | null = null;
  try {
    const snaps = await getDocs(
      query(
        collection(db, 'clients'),
        where('status', '==', 'published'),
        limit(100)
      )
    );
    if (!snaps.empty) {
      migratedCount += 1;
      clients = snaps.docs
        .map((d) => {
          const data = d.data() as CmsClientRecord & {
            createdAt?: unknown;
            updatedAt?: unknown;
          };
          return {
            ...data,
            id: d.id,
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        })
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        siteConfig,
        services,
        projects,
        clients: null,
        articles: null,
        migratedCount,
        publicReadDenied: true,
      };
    }
    handleFirestoreError(err, OperationType.LIST, 'clients');
  }

  let articles: CmsArticleRecord[] | null = null;
  try {
    const snaps = await getDocs(
      query(
        collection(db, 'articles'),
        where('status', '==', 'published'),
        limit(100)
      )
    );
    if (!snaps.empty) {
      migratedCount += 1;
      articles = snaps.docs
        .map((d) => {
          const data = d.data() as CmsArticleRecord & {
            createdAt?: unknown;
            updatedAt?: unknown;
          };
          return {
            ...data,
            slug: d.id,
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        })
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return {
        siteConfig,
        services,
        projects,
        clients,
        articles: null,
        migratedCount,
        publicReadDenied: true,
      };
    }
    handleFirestoreError(err, OperationType.LIST, 'articles');
  }

  return {
    siteConfig,
    services,
    projects,
    clients,
    articles,
    migratedCount,
  };
}

/* ---------------------------------------------------------------------------
   Admin Identity & RBAC Verification / Invite Activation
   --------------------------------------------------------------------------- */

export async function resolveOrActivateAdminProfile(params: {
  uid: string;
  email: string;
  displayName: string | null;
  emailVerified: boolean;
}): Promise<AdminUserRecord | null> {
  if (!isFirebaseConfigured || !params.emailVerified || !params.email) {
    return null;
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const adminDocRef = doc(db, 'admins', params.uid);

  try {
    const existingSnap = await getDoc(adminDocRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data();
      if (!data.active) return null;
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        role: data.role as AdminRole,
        active: Boolean(data.active),
        addedBy: data.addedBy,
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `admins/${params.uid}`);
  }

  /* Check pre-authorized invite keyed by verified email */
  const inviteRef = doc(db, 'adminInvites', normalizedEmail);
  try {
    const inviteSnap = await getDoc(inviteRef);
    if (!inviteSnap.exists()) {
      return null;
    }
    const invite = inviteSnap.data();
    if (!invite.active) {
      return null;
    }

    const displayName =
      clampString(params.displayName || invite.displayName || normalizedEmail, 120) ||
      normalizedEmail;
    const role: AdminRole = invite.role === 'super_admin' ? 'super_admin' : 'editor';

    await setDoc(adminDocRef, {
      uid: params.uid,
      email: normalizedEmail,
      displayName,
      role,
      active: true,
      addedBy: clampString(invite.invitedBy || 'admin_invite', 180),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: params.uid,
      email: normalizedEmail,
      displayName,
      role,
      active: true,
      addedBy: invite.invitedBy,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    /* Non-invited users may get permission-denied reading adminInvites; return null cleanly */
    if (
      err instanceof Error &&
      (err.message.includes('Missing or insufficient permissions') ||
        err.message.includes('PERMISSION_DENIED'))
    ) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, `adminInvites/${normalizedEmail}`);
  }
}

/* ---------------------------------------------------------------------------
   Site Config (Global, Homepage, About, Process, Navigation, SEO, Legal)
   --------------------------------------------------------------------------- */

export async function saveSiteConfigDoc<K extends SiteConfigDocKey>(
  docKey: K,
  payload: SiteConfigBundle[K],
  updatedByEmail: string
): Promise<void> {
  const ref = doc(db, 'site_config', docKey);
  try {
    const existing = await getDoc(ref);
    const cleanUpdater = clampString(updatedByEmail, 180);
    if (existing.exists()) {
      await updateDoc(ref, {
        payload,
        updatedBy: cleanUpdater,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        docKey,
        payload,
        updatedBy: cleanUpdater,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `site_config/${docKey}`);
  }
}

/* ---------------------------------------------------------------------------
   Services CRUD (Draft + Published)
   --------------------------------------------------------------------------- */

export async function listAllServices(): Promise<CmsServiceRecord[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'services'), limit(100)));
    return snaps.docs
      .map((d) => {
        const data = d.data() as CmsServiceRecord & {
          createdAt?: unknown;
          updatedAt?: unknown;
        };
        return {
          ...data,
          slug: d.id,
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'services');
  }
}

export async function saveService(service: CmsServiceRecord): Promise<void> {
  const slug = sanitizeSlug(service.slug || service.title);
  const ref = doc(db, 'services', slug);
  const fields = buildServiceWriteFields({ ...service, slug });

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        slug,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `services/${slug}`);
  }
}

export async function deleteService(slug: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'services', slug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `services/${slug}`);
  }
}

export async function reorderServices(ordered: CmsServiceRecord[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    ordered.forEach((item, idx) => {
      const nextNum = String(idx + 1).padStart(2, '0');
      batch.update(doc(db, 'services', item.slug), {
        sortOrder: idx,
        number: nextNum,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'services/reorder');
  }
}

/* ---------------------------------------------------------------------------
   Projects CRUD
   --------------------------------------------------------------------------- */

export async function listAllProjects(): Promise<CmsProjectRecord[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'projects'), limit(150)));
    return snaps.docs
      .map((d) => {
        const data = d.data() as CmsProjectRecord & {
          createdAt?: unknown;
          updatedAt?: unknown;
        };
        return {
          ...data,
          slug: d.id,
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'projects');
  }
}

export async function saveProject(project: CmsProjectRecord): Promise<void> {
  const slug = sanitizeSlug(project.slug || project.title);
  const ref = doc(db, 'projects', slug);

  try {
    const snap = await getDoc(ref);
    const isUpdate = snap.exists();
    const fields = buildProjectWriteFields({ ...project, slug }, isUpdate);

    if (isUpdate) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        slug,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `projects/${slug}`);
  }
}

export async function deleteProject(slug: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', slug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${slug}`);
  }
}

export async function reorderProjects(ordered: CmsProjectRecord[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    ordered.forEach((item, idx) => {
      batch.update(doc(db, 'projects', item.slug), {
        sortOrder: idx,
        number: String(idx + 1).padStart(2, '0'),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'projects/reorder');
  }
}

/* ---------------------------------------------------------------------------
   Clients CRUD
   --------------------------------------------------------------------------- */

export async function listAllClients(): Promise<CmsClientRecord[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'clients'), limit(150)));
    return snaps.docs
      .map((d) => {
        const data = d.data() as CmsClientRecord & {
          createdAt?: unknown;
          updatedAt?: unknown;
        };
        return {
          ...data,
          id: d.id,
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clients');
  }
}

export async function saveClient(client: CmsClientRecord): Promise<void> {
  const id = sanitizeDocId(client.id || client.name);
  const ref = doc(db, 'clients', id);

  try {
    const snap = await getDoc(ref);
    const isUpdate = snap.exists();
    const fields = buildClientWriteFields({ ...client, id }, isUpdate);

    if (isUpdate) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `clients/${id}`);
  }
}

export async function deleteClient(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'clients', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `clients/${id}`);
  }
}

export async function reorderClients(ordered: CmsClientRecord[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    ordered.forEach((item, idx) => {
      batch.update(doc(db, 'clients', item.id), {
        sortOrder: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'clients/reorder');
  }
}

/* ---------------------------------------------------------------------------
   Articles / Insights CRUD
   --------------------------------------------------------------------------- */

export async function listAllArticles(): Promise<CmsArticleRecord[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'articles'), limit(150)));
    return snaps.docs
      .map((d) => {
        const data = d.data() as CmsArticleRecord & {
          createdAt?: unknown;
          updatedAt?: unknown;
        };
        return {
          ...data,
          slug: d.id,
          createdAtMs: timestampToMs(data.createdAt),
          updatedAtMs: timestampToMs(data.updatedAt),
        };
      })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'articles');
  }
}

export async function saveArticle(article: CmsArticleRecord): Promise<void> {
  const slug = sanitizeSlug(article.slug || article.title);
  const ref = doc(db, 'articles', slug);

  try {
    const snap = await getDoc(ref);
    const isUpdate = snap.exists();
    const fields = buildArticleWriteFields({ ...article, slug }, isUpdate);

    if (isUpdate) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        slug,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `articles/${slug}`);
  }
}

export async function deleteArticle(slug: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'articles', slug));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `articles/${slug}`);
  }
}

export async function reorderArticles(ordered: CmsArticleRecord[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    ordered.forEach((item, idx) => {
      batch.update(doc(db, 'articles', item.slug), {
        sortOrder: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'articles/reorder');
  }
}

/* ---------------------------------------------------------------------------
   Leads Management (Write-Only Public Create + Admin Read/Update/Delete)
   --------------------------------------------------------------------------- */

export async function createPublicLead(input: {
  fullName: string;
  email: string;
  phone: string;
  company: string;
  service: string;
  budget: string;
  projectDetails: string;
  source: 'contact_page' | 'lets_talk_modal';
  emailDelivered: boolean;
}): Promise<string> {
  const leadId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? `lead-${crypto.randomUUID()}`
      : `lead-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

  try {
    await setDoc(doc(db, 'leads', leadId), {
      fullName: clampString(input.fullName, 120),
      email: clampString(input.email, 160).toLowerCase(),
      phone: clampString(input.phone, 30),
      company: clampString(input.company, 120),
      service: clampString(input.service, 80),
      budget: clampString(input.budget, 80),
      projectDetails: clampString(input.projectDetails, 4000),
      privacyConsent: true,
      source: input.source,
      status: 'new',
      notes: '',
      emailDelivered: Boolean(input.emailDelivered),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return leadId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `leads/${leadId}`);
  }
}

export async function listLeads(): Promise<LeadRecord[]> {
  try {
    const snaps = await getDocs(
      query(collection(db, 'leads'), orderBy('createdAt', 'desc'), limit(200))
    );
    return snaps.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        fullName: data.fullName || '',
        email: data.email || '',
        phone: data.phone || '',
        company: data.company || '',
        service: data.service || '',
        budget: data.budget || '',
        projectDetails: data.projectDetails || '',
        privacyConsent: Boolean(data.privacyConsent),
        source:
          data.source === 'lets_talk_modal' ? 'lets_talk_modal' : 'contact_page',
        status: (data.status as LeadStatus) || 'new',
        notes: data.notes || '',
        emailDelivered: Boolean(data.emailDelivered),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'leads');
  }
}

export async function updateLead(
  leadId: string,
  patch: { status?: LeadStatus; notes?: string }
): Promise<void> {
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.status) {
    updatePayload.status = patch.status;
  }
  if (typeof patch.notes === 'string') {
    updatePayload.notes = clampString(patch.notes, 4000);
  }
  try {
    await updateDoc(doc(db, 'leads', leadId), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
  }
}

export async function deleteLead(leadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `leads/${leadId}`);
  }
}

export function exportLeadsToCsv(leads: LeadRecord[]): void {
  const escapeCell = (val: unknown) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const headers = [
    'ID',
    'Date',
    'Full Name',
    'Email',
    'Phone',
    'Company',
    'Service',
    'Budget',
    'Source',
    'Status',
    'Email Delivered',
    'Notes',
    'Project Details',
  ];
  const rows = leads.map((lead) =>
    [
      lead.id,
      new Date(lead.createdAtMs).toISOString(),
      lead.fullName,
      lead.email,
      lead.phone,
      lead.company,
      lead.service,
      lead.budget,
      lead.source,
      lead.status,
      lead.emailDelivered ? 'Yes' : 'No',
      lead.notes,
      lead.projectDetails,
    ]
      .map(escapeCell)
      .join(',')
  );

  const csvContent = [headers.map(escapeCell).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `brand-yatra-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/* ---------------------------------------------------------------------------
   Media Library (Cloudinary Signed Uploads + Firestore Metadata)
   --------------------------------------------------------------------------- */

export function validateMediaFile(file: File): string | null {
  if (!ALLOWED_MEDIA_MIME_TYPES.has(file.type)) {
    return 'Unsupported file type. Please upload WebP, JPEG, PNG, AVIF, GIF, or SVG images only.';
  }
  if (file.size <= 0 || file.size > MAX_MEDIA_BYTES) {
    return 'File size must be between 1 byte and 10 MB.';
  }
  return null;
}

export async function fetchCloudinaryStatus(): Promise<{
  provider: string;
  configured: boolean;
  missingVars: string[];
  maxBytes: number;
  allowedFormats: string[];
}> {
  try {
    const res = await fetch('/api/media/status');
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as {
      provider: string;
      configured: boolean;
      missingVars: string[];
      maxBytes: number;
      allowedFormats: string[];
    };
  } catch {
    return {
      provider: 'cloudinary',
      configured: false,
      missingVars: [
        'CLOUDINARY_CLOUD_NAME',
        'CLOUDINARY_API_KEY',
        'CLOUDINARY_API_SECRET',
      ],
      maxBytes: MAX_MEDIA_BYTES,
      allowedFormats: ['webp', 'jpg', 'jpeg', 'png', 'svg', 'avif', 'gif'],
    };
  }
}

interface CloudinarySignResponse {
  ok: boolean;
  message?: string;
  cloudName: string;
  apiKey: string;
  signature: string;
  timestamp: number;
  folder?: string;
  publicId: string;
  type: 'upload' | 'private';
  overwrite?: string;
  invalidate?: string;
  allowedFormats: string;
  uploadUrl: string;
  visibility: 'published' | 'draft';
}

interface CloudinaryUploadResult {
  public_id: string;
  secure_url: string;
  version: number;
  format: string;
  width?: number;
  height?: number;
  bytes: number;
  type?: 'upload' | 'private' | 'authenticated';
}

function uploadFileToCloudinaryWithProgress(
  file: File,
  signed: CloudinarySignResponse,
  onProgress?: (percent: number) => void
): Promise<CloudinaryUploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', signed.apiKey);
    formData.append('timestamp', String(signed.timestamp));
    formData.append('signature', signed.signature);
    formData.append('allowed_formats', signed.allowedFormats);
    formData.append('type', signed.type);
    if (signed.folder) {
      formData.append('folder', signed.folder);
    }
    if (signed.publicId) {
      formData.append('public_id', signed.publicId);
    }
    if (signed.overwrite) {
      formData.append('overwrite', signed.overwrite);
    }
    if (signed.invalidate) {
      formData.append('invalidate', signed.invalidate);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onerror = () => reject(new Error('Network error while uploading image to Cloudinary.'));
    xhr.onabort = () => reject(new Error('Upload canceled.'));
    xhr.onload = () => {
      let json: (CloudinaryUploadResult & { error?: { message?: string } }) | null = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = null;
      }
      if (xhr.status < 200 || xhr.status >= 300 || !json?.public_id) {
        reject(
          new Error(
            json?.error?.message || `Cloudinary upload failed (HTTP ${xhr.status}).`
          )
        );
        return;
      }
      onProgress?.(100);
      resolve(json);
    };

    xhr.open('POST', signed.uploadUrl, true);
    xhr.send(formData);
  });
}

async function getAdminAuthHeader(): Promise<string> {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) {
    throw new Error('Administrator authentication required. Please sign in again.');
  }
  return `Bearer ${token}`;
}

export async function listMediaAssets(): Promise<MediaAssetRecord[]> {
  try {
    const snaps = await getDocs(
      query(collection(db, 'media'), orderBy('createdAt', 'desc'), limit(200))
    );
    return snaps.docs.map((d) => {
      const data = d.data();
      const cloudinaryPublicId =
        typeof data.cloudinaryPublicId === 'string' && data.cloudinaryPublicId
          ? data.cloudinaryPublicId
          : typeof data.storagePath === 'string'
            ? data.storagePath
            : '';
      const cloudinaryType: MediaAssetRecord['cloudinaryType'] =
        data.cloudinaryType === 'private' || data.cloudinaryType === 'authenticated'
          ? data.cloudinaryType
          : 'upload';
      const visibility: MediaAssetRecord['visibility'] =
        data.visibility === 'draft' || cloudinaryType !== 'upload'
          ? 'draft'
          : 'published';
      return {
        id: d.id,
        name: data.name || '',
        url: data.url || '',
        storagePath: data.storagePath || cloudinaryPublicId,
        cloudinaryPublicId,
        cloudinaryType,
        visibility,
        altText: data.altText || '',
        contentType: data.contentType || '',
        sizeBytes: Number(data.sizeBytes) || 0,
        ...(typeof data.width === 'number' ? { width: data.width } : {}),
        ...(typeof data.height === 'number' ? { height: data.height } : {}),
        ...(typeof data.format === 'string' ? { format: data.format } : {}),
        folder: data.folder || 'general',
        uploadedBy: data.uploadedBy || '',
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'media');
  }
}

export async function uploadMediaAsset(params: {
  file: File;
  altText: string;
  folder: string;
  visibility?: 'published' | 'draft';
  uploadedBy: string;
  onProgress?: (percent: number) => void;
}): Promise<MediaAssetRecord> {
  const errMsg = validateMediaFile(params.file);
  if (errMsg) {
    throw new Error(errMsg);
  }

  const safeFolder = sanitizeSlug(params.folder || 'general') || 'general';
  const visibility: 'published' | 'draft' =
    params.visibility === 'draft' ? 'draft' : 'published';
  const authHeader = await getAdminAuthHeader();

  const signRes = await fetch('/api/media/sign', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      folder: safeFolder,
      fileName: params.file.name,
      visibility,
    }),
  });

  const signed = (await signRes.json().catch(() => null)) as CloudinarySignResponse | null;
  if (!signRes.ok || !signed?.ok) {
    throw new Error(
      signed?.message || `Unable to authorize Cloudinary upload (HTTP ${signRes.status}).`
    );
  }

  const uploaded = await uploadFileToCloudinaryWithProgress(
    params.file,
    signed,
    params.onProgress
  );

  let finalUrl = uploaded.secure_url;
  if (visibility === 'published') {
    finalUrl = getOptimizedImageUrl(uploaded.secure_url, {
      format: 'auto',
      quality: 'auto',
    });
  } else {
    const urlRes = await fetch('/api/media/signed-url', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        publicId: uploaded.public_id,
        type: 'private',
        format: uploaded.format,
        version: uploaded.version,
      }),
    });
    const urlPayload = (await urlRes.json().catch(() => null)) as {
      ok?: boolean;
      url?: string;
    } | null;
    if (urlRes.ok && urlPayload?.ok && urlPayload.url) {
      finalUrl = urlPayload.url;
    }
  }

  const assetId = `media-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const recordData: Record<string, unknown> = {
    name: clampString(params.file.name, 160),
    url: clampString(finalUrl, 1000),
    storagePath: clampString(uploaded.public_id, 500),
    cloudinaryPublicId: clampString(uploaded.public_id, 500),
    cloudinaryType: visibility === 'draft' ? 'private' : 'upload',
    visibility,
    altText: clampString(params.altText, 400),
    contentType: clampString(params.file.type, 80) || 'image/webp',
    sizeBytes: uploaded.bytes || params.file.size,
    folder: safeFolder,
    uploadedBy: clampString(params.uploadedBy, 180) || 'admin',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof uploaded.width === 'number' && uploaded.width > 0) {
    recordData.width = uploaded.width;
  }
  if (typeof uploaded.height === 'number' && uploaded.height > 0) {
    recordData.height = uploaded.height;
  }
  if (uploaded.format) {
    recordData.format = clampString(uploaded.format, 20);
  }

  try {
    await setDoc(doc(db, 'media', assetId), recordData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `media/${assetId}`);
  }

  return {
    id: assetId,
    name: String(recordData.name),
    url: String(recordData.url),
    storagePath: String(recordData.storagePath),
    cloudinaryPublicId: String(recordData.cloudinaryPublicId),
    cloudinaryType: visibility === 'draft' ? 'private' : 'upload',
    visibility,
    altText: String(recordData.altText),
    contentType: String(recordData.contentType),
    sizeBytes: Number(recordData.sizeBytes),
    ...(typeof uploaded.width === 'number' ? { width: uploaded.width } : {}),
    ...(typeof uploaded.height === 'number' ? { height: uploaded.height } : {}),
    ...(uploaded.format ? { format: uploaded.format } : {}),
    folder: safeFolder,
    uploadedBy: String(recordData.uploadedBy),
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function replaceMediaAssetFile(params: {
  asset: MediaAssetRecord;
  file: File;
  onProgress?: (percent: number) => void;
}): Promise<string> {
  const errMsg = validateMediaFile(params.file);
  if (errMsg) {
    throw new Error(errMsg);
  }

  const authHeader = await getAdminAuthHeader();
  const signRes = await fetch('/api/media/sign', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      folder: params.asset.folder,
      publicId: params.asset.cloudinaryPublicId || params.asset.storagePath,
      visibility: params.asset.visibility,
      overwrite: true,
    }),
  });
  const signed = (await signRes.json().catch(() => null)) as CloudinarySignResponse | null;
  if (!signRes.ok || !signed?.ok) {
    throw new Error(
      signed?.message || `Unable to authorize replacement upload (HTTP ${signRes.status}).`
    );
  }

  const uploaded = await uploadFileToCloudinaryWithProgress(
    params.file,
    signed,
    params.onProgress
  );

  let nextUrl =
    params.asset.visibility === 'published'
      ? getOptimizedImageUrl(uploaded.secure_url, {
          format: 'auto',
          quality: 'auto',
        })
      : uploaded.secure_url;

  if (params.asset.visibility === 'draft') {
    const urlRes = await fetch('/api/media/signed-url', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        publicId: uploaded.public_id,
        type: 'private',
        format: uploaded.format,
        version: uploaded.version,
      }),
    });
    const urlPayload = (await urlRes.json().catch(() => null)) as {
      ok?: boolean;
      url?: string;
    } | null;
    if (urlRes.ok && urlPayload?.ok && urlPayload.url) {
      nextUrl = urlPayload.url;
    }
  }

  try {
    const patch: Record<string, unknown> = {
      name: clampString(params.file.name, 160),
      url: clampString(nextUrl, 1000),
      contentType: clampString(params.file.type, 80) || 'image/webp',
      sizeBytes: uploaded.bytes || params.file.size,
      updatedAt: serverTimestamp(),
    };
    if (typeof uploaded.width === 'number' && uploaded.width > 0) {
      patch.width = uploaded.width;
    }
    if (typeof uploaded.height === 'number' && uploaded.height > 0) {
      patch.height = uploaded.height;
    }
    if (uploaded.format) {
      patch.format = clampString(uploaded.format, 20);
    }
    await updateDoc(doc(db, 'media', params.asset.id), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `media/${params.asset.id}`);
  }

  return nextUrl;
}

export async function updateMediaVisibility(params: {
  asset: MediaAssetRecord;
  toVisibility: 'published' | 'draft';
}): Promise<MediaAssetRecord> {
  const authHeader = await getAdminAuthHeader();
  const res = await fetch('/api/media/visibility', {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      publicId: params.asset.cloudinaryPublicId || params.asset.storagePath,
      fromType: params.asset.cloudinaryType,
      toVisibility: params.toVisibility,
      folder: params.asset.folder,
      format: params.asset.format || '',
    }),
  });
  const payload = (await res.json().catch(() => null)) as {
    ok?: boolean;
    message?: string;
    publicId?: string;
    type?: 'upload' | 'private';
    visibility?: 'published' | 'draft';
    url?: string;
    format?: string;
  } | null;

  if (!res.ok || !payload?.ok || !payload.publicId || !payload.url) {
    throw new Error(
      payload?.message || `Failed to update media visibility (HTTP ${res.status}).`
    );
  }

  const nextType = payload.type === 'private' ? 'private' : 'upload';
  const nextVisibility = payload.visibility === 'draft' ? 'draft' : 'published';

  try {
    await updateDoc(doc(db, 'media', params.asset.id), {
      url: clampString(payload.url, 1000),
      storagePath: clampString(payload.publicId, 500),
      cloudinaryPublicId: clampString(payload.publicId, 500),
      cloudinaryType: nextType,
      visibility: nextVisibility,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `media/${params.asset.id}`);
  }

  return {
    ...params.asset,
    url: payload.url,
    storagePath: payload.publicId,
    cloudinaryPublicId: payload.publicId,
    cloudinaryType: nextType,
    visibility: nextVisibility,
    updatedAtMs: Date.now(),
  };
}

export async function updateMediaAssetMeta(
  mediaId: string,
  patch: { altText: string; folder: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'media', mediaId), {
      altText: clampString(patch.altText, 400),
      folder: sanitizeSlug(patch.folder || 'general') || 'general',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `media/${mediaId}`);
  }
}

export function findMediaReferences(
  assetUrl: string,
  snapshot: {
    siteConfig: SiteConfigBundle;
    services: CmsServiceRecord[];
    projects: CmsProjectRecord[];
    clients: CmsClientRecord[];
    articles: CmsArticleRecord[];
  }
): string[] {
  const references: string[] = [];
  if (!assetUrl) return references;

  const siteJson = JSON.stringify(snapshot.siteConfig);
  if (siteJson.includes(assetUrl)) {
    references.push('Website / Homepage / About / SEO Settings');
  }

  for (const s of snapshot.services) {
    if (s.heroImage === assetUrl || s.overviewImage === assetUrl) {
      references.push(`Service: ${s.title}`);
    }
  }

  for (const p of snapshot.projects) {
    const inGallery = p.gallery.some((g) => g.src === assetUrl);
    if (p.coverImage === assetUrl || inGallery) {
      references.push(`Project: ${p.title}`);
    }
  }

  for (const c of snapshot.clients) {
    if (c.logo === assetUrl) {
      references.push(`Client: ${c.name}`);
    }
  }

  for (const a of snapshot.articles) {
    if (a.featuredImage === assetUrl) {
      references.push(`Article: ${a.title}`);
    }
  }

  return references;
}

export async function deleteMediaAsset(
  asset: MediaAssetRecord,
  activeReferences: string[]
): Promise<void> {
  if (activeReferences.length > 0) {
    throw new Error(
      `Cannot delete asset while it is still used by: ${activeReferences.join(', ')}.`
    );
  }

  const publicId = asset.cloudinaryPublicId || asset.storagePath;
  if (publicId && publicId.startsWith('brand-yatra/')) {
    const authHeader = await getAdminAuthHeader();
    const res = await fetch('/api/media/delete', {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        publicId,
        type: asset.cloudinaryType || 'upload',
      }),
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new Error(
        payload?.message ||
          `Failed to delete asset from Cloudinary (HTTP ${res.status}).`
      );
    }
  }

  try {
    await deleteDoc(doc(db, 'media', asset.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `media/${asset.id}`);
  }
}

/* ---------------------------------------------------------------------------
   Admin Users & Invites Management (Super Admin Only for mutations)
   --------------------------------------------------------------------------- */

export async function syncAdminClaimsOnServer(
  idToken: string,
  targetUid?: string
): Promise<{ ok: boolean; message: string; code?: string }> {
  try {
    const res = await fetch('/api/admin/claims', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(targetUid ? { uid: targetUid } : {}),
    });
    const payload = (await res.json().catch(() => null)) as {
      ok?: boolean;
      message?: string;
      code?: string;
    } | null;
    if (!res.ok || !payload?.ok) {
      return {
        ok: false,
        code: payload?.code,
        message:
          payload?.message ||
          `Failed to sync custom claims (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      message: payload.message || 'Custom claims synced.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Unable to reach /api/admin/claims.',
    };
  }
}

export async function listAdmins(): Promise<AdminUserRecord[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'admins'), limit(100)));
    return snaps.docs.map((d) => {
      const data = d.data();
      return {
        uid: data.uid || d.id,
        email: data.email || '',
        displayName: data.displayName || '',
        role: (data.role as AdminRole) || 'editor',
        active: Boolean(data.active),
        addedBy: data.addedBy,
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

export async function listAdminInvites(): Promise<AdminInviteRecord[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'adminInvites'), limit(100)));
    return snaps.docs.map((d) => {
      const data = d.data();
      return {
        email: data.email || d.id,
        displayName: data.displayName || '',
        role: (data.role as AdminRole) || 'editor',
        active: Boolean(data.active),
        invitedBy: data.invitedBy || '',
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'adminInvites');
  }
}

export async function upsertAdminInvite(params: {
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  invitedBy: string;
}): Promise<void> {
  const email = params.email.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new Error('Please enter a valid admin email address.');
  }

  const ref = doc(db, 'adminInvites', email);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: clampString(params.displayName || email, 120),
        role: params.role === 'super_admin' ? 'super_admin' : 'editor',
        active: Boolean(params.active),
        invitedBy: clampString(params.invitedBy, 180),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email,
        displayName: clampString(params.displayName || email, 120),
        role: params.role === 'super_admin' ? 'super_admin' : 'editor',
        active: Boolean(params.active),
        invitedBy: clampString(params.invitedBy, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `adminInvites/${email}`);
  }
}

export async function deleteAdminInvite(email: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'adminInvites', email.toLowerCase()));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `adminInvites/${email}`);
  }
}

export async function updateAdminUser(
  uid: string,
  patch: { role?: AdminRole; active?: boolean; displayName?: string }
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.role) payload.role = patch.role;
  if (typeof patch.active === 'boolean') payload.active = patch.active;
  if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
    payload.displayName = clampString(patch.displayName, 120);
  }
  try {
    await updateDoc(doc(db, 'admins', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `admins/${uid}`);
  }
}

export async function deleteAdminUser(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'admins', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${uid}`);
  }
}

export type {
  GlobalSiteSettings,
  HomepageConfig,
  AboutPageConfig,
  ProcessPageConfig,
  NavigationConfig,
  SeoConfig,
  LegalBundleConfig,
};
