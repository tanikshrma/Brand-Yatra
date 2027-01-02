import type { Auth } from 'firebase/auth';
import {
  listAllArticles,
  listAllClients,
  listAllPages,
  listAllProjects,
  listAllServices,
  listAllSiteConfig,
  listAllTestimonials,
  listMediaAssets,
} from './repository';
import type { MediaAssetRecord, SiteConfigBundle } from './types';
import { fetchCloudinaryResources } from '../lib/cloudinary';
import { BRAND_IMAGES } from '../data/images';
import {
  DEFAULT_ARTICLES,
  DEFAULT_CLIENTS,
  DEFAULT_PROJECTS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from './defaults';

export type MediaSourceKind =
  | 'media_registry'
  | 'cloudinary'
  | 'firestore_cms'
  | 'public_assets';

export interface UnifiedMediaItem extends MediaAssetRecord {
  source: MediaSourceKind;
  sources: MediaSourceKind[];
  sourceLabel: string;
  usedIn: string[];
  isRegistryBacked: boolean;
}

export interface UnifiedMediaLibraryResult {
  items: UnifiedMediaItem[];
  warnings: string[];
  cloudinaryListed: boolean;
  counts: {
    total: number;
    mediaRegistry: number;
    cloudinary: number;
    firestoreCms: number;
    publicAssets: number;
  };
}

const IMAGE_EXT_REGEX = /\.(?:jpe?g|png|webp|avif|gif|svg)(?:$|[?#])/i;
const VIDEO_EXT_REGEX = /\.(?:mp4|webm)(?:$|[?#])/i;
const MEDIA_EXT_MIME: Record<string, { mime: string; resourceType: 'image' | 'video' | 'raw' }> = {
  jpg: { mime: 'image/jpeg', resourceType: 'image' },
  jpeg: { mime: 'image/jpeg', resourceType: 'image' },
  png: { mime: 'image/png', resourceType: 'image' },
  webp: { mime: 'image/webp', resourceType: 'image' },
  avif: { mime: 'image/avif', resourceType: 'image' },
  gif: { mime: 'image/gif', resourceType: 'image' },
  svg: { mime: 'image/svg+xml', resourceType: 'image' },
  mp4: { mime: 'video/mp4', resourceType: 'video' },
  webm: { mime: 'video/webm', resourceType: 'video' },
  pdf: { mime: 'application/pdf', resourceType: 'raw' },
};

const SOURCE_PRIORITY: Record<MediaSourceKind, number> = {
  media_registry: 4,
  cloudinary: 3,
  firestore_cms: 2,
  public_assets: 1,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function deepMergeWithDefaults<T>(defaults: T, override: unknown): T {
  if (!isPlainObject(defaults) || !isPlainObject(override)) {
    return (override !== undefined ? override : defaults) as T;
  }
  const result: Record<string, unknown> = { ...defaults };
  for (const [key, val] of Object.entries(override)) {
    if (val === undefined) continue;
    const baseVal = (defaults as Record<string, unknown>)[key];
    if (isPlainObject(baseVal) && isPlainObject(val)) {
      result[key] = deepMergeWithDefaults(baseVal, val);
    } else {
      result[key] = val;
    }
  }
  return result as T;
}

function resolveEffectiveSiteConfig(
  overrides: Partial<SiteConfigBundle> | undefined
): SiteConfigBundle {
  if (!overrides) return DEFAULT_SITE_CONFIG;
  return {
    global: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.global, overrides.global),
    homepage: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.homepage, overrides.homepage),
    about: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.about, overrides.about),
    process: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.process, overrides.process),
    navigation: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.navigation, overrides.navigation),
    seo: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.seo, overrides.seo),
    legal: deepMergeWithDefaults(DEFAULT_SITE_CONFIG.legal, overrides.legal),
  };
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function isLikelyMediaUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return false;

  const isLocal =
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('/brand/');
  const isCloudinary = /^https?:\/\/res\.cloudinary\.com\//i.test(trimmed);
  const isExternalHttp = /^https?:\/\//i.test(trimmed);

  if (isLocal) {
    return IMAGE_EXT_REGEX.test(trimmed) || VIDEO_EXT_REGEX.test(trimmed);
  }
  if (isCloudinary) {
    return true;
  }
  if (isExternalHttp) {
    return IMAGE_EXT_REGEX.test(trimmed) || VIDEO_EXT_REGEX.test(trimmed);
  }
  return false;
}

export function canonicalMediaKey(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('/')) {
    const cleanPath = trimmed.split('#')[0].split('?')[0];
    return `local:${safeDecode(cleanPath).replace(/\/+/g, '/').toLowerCase()}`;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const decodedPath = safeDecode(parsed.pathname).replace(/\/+/g, '/');
    if (host === 'res.cloudinary.com') {
      /* Strip version segment (/v1234567890/) so identical assets with different versions deduplicate */
      const normalizedPath = decodedPath.replace(/\/v\d+\//, '/').toLowerCase();
      return `cld:${host}${normalizedPath}`;
    }
    return `ext:${parsed.protocol}//${host}${decodedPath}${parsed.search}`.toLowerCase();
  } catch {
    return `raw:${safeDecode(trimmed).toLowerCase()}`;
  }
}

function inferFilenameFromUrl(url: string): string {
  const clean = url.split('#')[0].split('?')[0];
  const lastSegment = clean.slice(clean.lastIndexOf('/') + 1);
  const decoded = safeDecode(lastSegment).trim();
  return (decoded || 'image-asset').slice(0, 160);
}

function inferFormatAndMime(url: string): {
  format: string;
  contentType: string;
  resourceType: 'image' | 'video' | 'raw';
} {
  const clean = url.split('#')[0].split('?')[0];
  const dotIdx = clean.lastIndexOf('.');
  const ext = dotIdx >= 0 ? clean.slice(dotIdx + 1).toLowerCase() : '';
  const match = MEDIA_EXT_MIME[ext];
  if (match) {
    return { format: ext, contentType: match.mime, resourceType: match.resourceType };
  }
  if (/\/video\/upload\//i.test(url) || VIDEO_EXT_REGEX.test(url)) {
    return { format: 'mp4', contentType: 'video/mp4', resourceType: 'video' };
  }
  if (/\/raw\/upload\//i.test(url)) {
    return { format: ext || 'bin', contentType: 'application/octet-stream', resourceType: 'raw' };
  }
  return { format: ext || '', contentType: 'image/jpeg', resourceType: 'image' };
}

function inferFolderFromUrl(url: string, fallback: string): string {
  if (url.startsWith('/')) {
    const clean = url.split('#')[0].split('?')[0];
    const dir = clean.slice(0, clean.lastIndexOf('/')).replace(/^\/+/, '');
    return dir ? `public/${dir}` : fallback;
  }
  try {
    const parsed = new URL(url);
    if (parsed.hostname.toLowerCase() === 'res.cloudinary.com') {
      const marker = '/upload/';
      const idx = parsed.pathname.indexOf(marker);
      if (idx >= 0) {
        const after = parsed.pathname.slice(idx + marker.length).replace(/^v\d+\//, '');
        const slash = after.lastIndexOf('/');
        if (slash > 0) return after.slice(0, slash);
      }
      return 'cloudinary';
    }
    return parsed.hostname.toLowerCase();
  } catch {
    return fallback;
  }
}

function makeStableSyntheticId(prefix: string, key: string): string {
  let hash = 5381;
  for (let i = 0; i < key.length; i += 1) {
    hash = ((hash << 5) + hash + key.charCodeAt(i)) >>> 0;
  }
  return `${prefix}-${hash.toString(36)}`;
}

function formatSourceLabel(sources: MediaSourceKind[], url: string, usedIn: string[]): string {
  if (sources.includes('cloudinary') || /^https?:\/\/res\.cloudinary\.com\//i.test(url)) {
    return 'Cloudinary';
  }
  if (sources.includes('media_registry')) return 'Media Registry';
  if (usedIn.length > 0) return usedIn[0].split(':')[0];
  if (sources.includes('firestore_cms')) return 'CMS Records';
  return 'Public Assets';
}

function scanObjectForMediaUrls(
  value: unknown,
  onFound: (url: string, altHint?: string) => void,
  depth = 0
): void {
  if (depth > 8 || value == null) return;
  if (typeof value === 'string') {
    if (isLikelyMediaUrl(value)) {
      onFound(value.trim());
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      scanObjectForMediaUrls(item, onFound, depth + 1);
    }
    return;
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const altHint =
      typeof obj.alt === 'string'
        ? obj.alt
        : typeof obj.altText === 'string'
          ? obj.altText
          : typeof obj.imageAlt === 'string'
            ? obj.imageAlt
            : typeof obj.logoAlt === 'string'
              ? obj.logoAlt
              : undefined;
    for (const v of Object.values(obj)) {
      if (typeof v === 'string' && isLikelyMediaUrl(v)) {
        onFound(v.trim(), altHint);
      } else if (v && typeof v === 'object') {
        scanObjectForMediaUrls(v, onFound, depth + 1);
      }
    }
  }
}

export async function loadUnifiedMediaLibrary(params: {
  auth: Auth | null;
  onlyUsed?: boolean;
}): Promise<UnifiedMediaLibraryResult> {
  const onlyUsed = params.onlyUsed !== false;
  const warnings: string[] = [];
  const merged = new Map<string, UnifiedMediaItem>();

  const registerItem = (
    incoming: {
      id: string;
      name: string;
      url: string;
      storagePath: string;
      cloudinaryPublicId?: string;
      cloudinaryType?: 'upload' | 'private' | 'authenticated';
      resourceType?: 'image' | 'video' | 'raw' | 'auto';
      visibility?: 'published' | 'draft';
      altText?: string;
      contentType?: string;
      sizeBytes?: number;
      width?: number;
      height?: number;
      format?: string;
      folder?: string;
      uploadedBy?: string;
      createdAtMs?: number;
      updatedAtMs?: number;
      source: MediaSourceKind;
      usedIn?: string;
      isRegistryBacked?: boolean;
    },
    options?: { enrichOnly?: boolean }
  ) => {
    const rawUrl = (incoming.url || '').trim();
    if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('javascript:')) return;
    const key = canonicalMediaKey(rawUrl);
    if (!key) return;

    const existing = merged.get(key);
    const inferred = inferFormatAndMime(rawUrl);
    const usedInLabel = incoming.usedIn?.trim();

    if (!existing) {
      if (options?.enrichOnly) return;
      const sources: MediaSourceKind[] = [incoming.source];
      const usedIn = usedInLabel ? [usedInLabel] : [];
      merged.set(key, {
        id: incoming.id,
        name: incoming.name || inferFilenameFromUrl(rawUrl),
        url: rawUrl,
        storagePath: incoming.storagePath || rawUrl,
        cloudinaryPublicId: incoming.cloudinaryPublicId,
        cloudinaryType: incoming.cloudinaryType,
        resourceType: incoming.resourceType || inferred.resourceType,
        visibility: incoming.visibility || 'published',
        altText: incoming.altText || '',
        contentType: incoming.contentType || inferred.contentType,
        sizeBytes: incoming.sizeBytes ?? 0,
        width: incoming.width,
        height: incoming.height,
        format: incoming.format || inferred.format,
        folder: incoming.folder || inferFolderFromUrl(rawUrl, 'website'),
        uploadedBy: incoming.uploadedBy || 'website',
        createdAtMs: incoming.createdAtMs || 0,
        updatedAtMs: incoming.updatedAtMs || 0,
        source: incoming.source,
        sources,
        sourceLabel: formatSourceLabel(sources, rawUrl, usedIn),
        usedIn,
        isRegistryBacked: Boolean(incoming.isRegistryBacked),
      });
      return;
    }

    if (!existing.sources.includes(incoming.source)) {
      existing.sources.push(incoming.source);
    }
    if (usedInLabel && !existing.usedIn.includes(usedInLabel)) {
      existing.usedIn.push(usedInLabel);
    }

    const incomingWins = SOURCE_PRIORITY[incoming.source] > SOURCE_PRIORITY[existing.source];
    if (incomingWins) {
      existing.id = incoming.id;
      existing.source = incoming.source;
      existing.isRegistryBacked = Boolean(incoming.isRegistryBacked || existing.isRegistryBacked);
      if (incoming.name) existing.name = incoming.name;
      if (incoming.url) existing.url = incoming.url;
      if (incoming.storagePath) existing.storagePath = incoming.storagePath;
      if (incoming.visibility) existing.visibility = incoming.visibility;
      if (incoming.uploadedBy) existing.uploadedBy = incoming.uploadedBy;
      if (incoming.folder) existing.folder = incoming.folder;
      if (incoming.contentType) existing.contentType = incoming.contentType;
      if (incoming.resourceType) existing.resourceType = incoming.resourceType;
      if (incoming.altText) existing.altText = incoming.altText;
    } else {
      if (!existing.altText && incoming.altText) existing.altText = incoming.altText;
      if (!existing.folder && incoming.folder) existing.folder = incoming.folder;
    }

    /* Enrich technical metadata from whichever source provides real values */
    if (!existing.cloudinaryPublicId && incoming.cloudinaryPublicId) {
      existing.cloudinaryPublicId = incoming.cloudinaryPublicId;
    }
    if (!existing.cloudinaryType && incoming.cloudinaryType) {
      existing.cloudinaryType = incoming.cloudinaryType;
    }
    if (
      (!existing.sizeBytes || existing.sizeBytes <= 0) &&
      incoming.sizeBytes &&
      incoming.sizeBytes > 0
    ) {
      existing.sizeBytes = incoming.sizeBytes;
    }
    if (!existing.width && incoming.width) existing.width = incoming.width;
    if (!existing.height && incoming.height) existing.height = incoming.height;
    if (!existing.format && incoming.format) existing.format = incoming.format;
    if (!existing.createdAtMs && incoming.createdAtMs) existing.createdAtMs = incoming.createdAtMs;
    if (!existing.updatedAtMs && incoming.updatedAtMs) existing.updatedAtMs = incoming.updatedAtMs;
    if (incoming.isRegistryBacked) existing.isRegistryBacked = true;

    existing.sourceLabel = formatSourceLabel(existing.sources, existing.url, existing.usedIn);
  };

  /* Fetch all independent sources concurrently (always fresh from Firestore — zero stale cache) */
  const [
    registryRes,
    cloudinaryRes,
    projectsRes,
    clientsRes,
    servicesRes,
    articlesRes,
    testimonialsRes,
    pagesRes,
    siteConfigRes,
  ] = await Promise.allSettled([
    listMediaAssets(),
    fetchCloudinaryResources(params.auth),
    listAllProjects(),
    listAllClients(),
    listAllServices(),
    listAllArticles(),
    listAllTestimonials(),
    listAllPages(),
    listAllSiteConfig(),
  ]);

  const registerActiveUrl = (
    url: unknown,
    usedIn: string,
    source: MediaSourceKind,
    altText?: string
  ) => {
    if (!isLikelyMediaUrl(url)) return;
    const trimmed = url.trim();
    const key = canonicalMediaKey(trimmed);
    const inferred = inferFormatAndMime(trimmed);
    registerItem({
      id: makeStableSyntheticId(source === 'firestore_cms' ? 'cms' : 'pub', key),
      name: inferFilenameFromUrl(trimmed),
      url: trimmed,
      storagePath: trimmed,
      resourceType: inferred.resourceType,
      visibility: 'published',
      altText: (altText || '').trim(),
      contentType: inferred.contentType,
      sizeBytes: 0,
      format: inferred.format,
      folder: inferFolderFromUrl(trimmed, 'website'),
      uploadedBy: source === 'firestore_cms' ? 'cms' : 'website',
      source,
      usedIn,
      isRegistryBacked: false,
    });
  };

  /* 1. Projects — published only (mirrors CmsContext.tsx live rendering rule) */
  if (projectsRes.status === 'fulfilled') {
    const publishedProjects = projectsRes.value.filter((p) => p.status === 'published');
    const liveProjects =
      publishedProjects.length > 0 ? publishedProjects : DEFAULT_PROJECTS.filter((p) => p.status === 'published');
    const src: MediaSourceKind = publishedProjects.length > 0 ? 'firestore_cms' : 'public_assets';
    for (const p of liveProjects) {
      const refLabel = `Projects: ${p.title || p.slug}`;
      registerActiveUrl(p.coverImage, refLabel, src, p.coverImageAlt || p.title);
      if (Array.isArray(p.gallery)) {
        for (const g of p.gallery) {
          registerActiveUrl(g?.src, refLabel, src, g?.alt || p.title);
        }
      }
    }
  } else {
    warnings.push('Could not read Projects from Firestore.');
    for (const p of DEFAULT_PROJECTS.filter((item) => item.status === 'published')) {
      const refLabel = `Projects: ${p.title || p.slug}`;
      registerActiveUrl(p.coverImage, refLabel, 'public_assets', p.coverImageAlt || p.title);
      for (const g of p.gallery || []) {
        registerActiveUrl(g?.src, refLabel, 'public_assets', g?.alt || p.title);
      }
    }
  }

  /* 2. Clients — published & verified only (matches SelectedClients + Hero marquee) */
  if (clientsRes.status === 'fulfilled') {
    const publishedClients = clientsRes.value.filter(
      (c) => c.status === 'published' && c.verified === true
    );
    const liveClients =
      publishedClients.length > 0
        ? publishedClients
        : DEFAULT_CLIENTS.filter((c) => c.status === 'published' && c.verified === true);
    const src: MediaSourceKind = publishedClients.length > 0 ? 'firestore_cms' : 'public_assets';
    for (const c of liveClients) {
      if (c.logo) {
        registerActiveUrl(c.logo, `Clients: ${c.name || c.id}`, src, c.logoAlt || c.name);
      }
    }
  } else {
    warnings.push('Could not read Clients from Firestore.');
    for (const c of DEFAULT_CLIENTS.filter((item) => item.status === 'published' && item.verified === true)) {
      if (c.logo) {
        registerActiveUrl(c.logo, `Clients: ${c.name || c.id}`, 'public_assets', c.logoAlt || c.name);
      }
    }
  }

  /* 3. Services — published only */
  if (servicesRes.status === 'fulfilled') {
    const publishedServices = servicesRes.value.filter((s) => s.status === 'published');
    const liveServices =
      publishedServices.length > 0
        ? publishedServices
        : DEFAULT_SERVICES.filter((s) => s.status === 'published');
    const src: MediaSourceKind = publishedServices.length > 0 ? 'firestore_cms' : 'public_assets';
    for (const s of liveServices) {
      const refLabel = `Services: ${s.title || s.slug}`;
      registerActiveUrl(s.heroImage, refLabel, src, s.heroImageAlt || s.title);
      registerActiveUrl(s.overviewImage, refLabel, src, s.overviewImageAlt || s.title);
    }
  } else {
    warnings.push('Could not read Services from Firestore.');
    for (const s of DEFAULT_SERVICES.filter((item) => item.status === 'published')) {
      const refLabel = `Services: ${s.title || s.slug}`;
      registerActiveUrl(s.heroImage, refLabel, 'public_assets', s.heroImageAlt || s.title);
      registerActiveUrl(s.overviewImage, refLabel, 'public_assets', s.overviewImageAlt || s.title);
    }
  }

  /* 4. Articles — published only */
  if (articlesRes.status === 'fulfilled') {
    const publishedArticles = articlesRes.value.filter((a) => a.status === 'published');
    const liveArticles =
      publishedArticles.length > 0
        ? publishedArticles
        : DEFAULT_ARTICLES.filter((a) => a.status === 'published');
    const src: MediaSourceKind = publishedArticles.length > 0 ? 'firestore_cms' : 'public_assets';
    for (const a of liveArticles) {
      const refLabel = `Articles: ${a.title || a.slug}`;
      registerActiveUrl(a.featuredImage, refLabel, src, a.imageAlt || a.title);
      scanObjectForMediaUrls(a.sections, (u, alt) => registerActiveUrl(u, refLabel, src, alt || a.title));
      scanObjectForMediaUrls(a.author, (u, alt) => registerActiveUrl(u, refLabel, src, alt || a.title));
    }
  } else {
    warnings.push('Could not read Articles from Firestore.');
    for (const a of DEFAULT_ARTICLES.filter((item) => item.status === 'published')) {
      registerActiveUrl(a.featuredImage, `Articles: ${a.title || a.slug}`, 'public_assets', a.imageAlt || a.title);
    }
  }

  /* 5. Testimonials — published & visible only (no static fallback in CmsContext) */
  if (testimonialsRes.status === 'fulfilled') {
    for (const t of testimonialsRes.value) {
      if (t.status === 'published' && t.visible === true && t.clientLogo) {
        registerActiveUrl(
          t.clientLogo,
          `Testimonials: ${t.company || t.clientName}`,
          'firestore_cms',
          `${t.company || t.clientName} logo`
        );
      }
    }
  } else {
    warnings.push('Could not read Testimonials from Firestore.');
  }

  /* 6. Pages — published only, enabled sections only */
  if (pagesRes.status === 'fulfilled') {
    for (const pg of pagesRes.value) {
      if (pg.status !== 'published') continue;
      const refLabel = `Pages: ${pg.title || pg.slug}`;
      registerActiveUrl(pg.ogImage, refLabel, 'firestore_cms', pg.title);
      const activeSections = Array.isArray(pg.sections)
        ? pg.sections.filter((sec) => sec && sec.enabled !== false)
        : [];
      scanObjectForMediaUrls(activeSections, (u, alt) =>
        registerActiveUrl(u, refLabel, 'firestore_cms', alt || pg.title)
      );
    }
  } else {
    warnings.push('Could not read Pages from Firestore.');
  }

  /* 7. Effective Site Config (merged exactly like CmsContext.tsx: defaults + Firestore overrides) */
  const siteConfigOverrides = siteConfigRes.status === 'fulfilled' ? siteConfigRes.value : undefined;
  if (siteConfigRes.status !== 'fulfilled') {
    warnings.push('Could not read Site Config from Firestore.');
  }
  const effectiveConfig = resolveEffectiveSiteConfig(siteConfigOverrides);
  const hasHomepageOverride = Boolean(siteConfigOverrides?.homepage);
  const hasAboutOverride = Boolean(siteConfigOverrides?.about);
  const hasSeoOverride = Boolean(siteConfigOverrides?.seo);

  const homepageSrc: MediaSourceKind = hasHomepageOverride ? 'firestore_cms' : 'public_assets';
  registerActiveUrl(effectiveConfig.homepage.hero?.imageDesktop, 'Pages: Homepage', homepageSrc, 'Hero image');
  registerActiveUrl(
    effectiveConfig.homepage.about?.image,
    'Pages: Homepage',
    homepageSrc,
    effectiveConfig.homepage.about?.imageAlt
  );
  registerActiveUrl(
    effectiveConfig.homepage.whySection?.image,
    'Pages: Homepage',
    homepageSrc,
    effectiveConfig.homepage.whySection?.imageAlt
  );

  const aboutSrc: MediaSourceKind = hasAboutOverride ? 'firestore_cms' : 'public_assets';
  registerActiveUrl(
    effectiveConfig.about.heroImage,
    'Pages: About',
    aboutSrc,
    effectiveConfig.about.heroImageAlt
  );
  registerActiveUrl(
    effectiveConfig.about.storyImage,
    'Pages: About',
    aboutSrc,
    effectiveConfig.about.storyImageAlt
  );
  registerActiveUrl(
    effectiveConfig.about.peopleImage,
    'Pages: About',
    aboutSrc,
    effectiveConfig.about.peopleImageAlt
  );

  const seoSrc: MediaSourceKind = hasSeoOverride ? 'firestore_cms' : 'public_assets';
  registerActiveUrl(effectiveConfig.seo.defaultOgImage, 'Pages: SEO', seoSrc, 'Default Open Graph image');
  if (effectiveConfig.seo.routes && typeof effectiveConfig.seo.routes === 'object') {
    for (const [routePath, entry] of Object.entries(effectiveConfig.seo.routes)) {
      registerActiveUrl(entry?.ogImage, `Pages: SEO (${routePath})`, seoSrc, entry?.title);
    }
  }
  scanObjectForMediaUrls(effectiveConfig.global, (u, alt) =>
    registerActiveUrl(u, 'Pages: Global', siteConfigOverrides?.global ? 'firestore_cms' : 'public_assets', alt)
  );
  scanObjectForMediaUrls(effectiveConfig.navigation, (u, alt) =>
    registerActiveUrl(
      u,
      'Pages: Navigation',
      siteConfigOverrides?.navigation ? 'firestore_cms' : 'public_assets',
      alt
    )
  );

  /* 8. Static brand & contact page visuals actively rendered by React components and index.html */
  registerActiveUrl(BRAND_IMAGES.logo.wordmarkWhite, 'Brand Logo', 'public_assets', 'Brand Yatra wordmark white');
  registerActiveUrl(BRAND_IMAGES.logo.wordmarkBlack, 'Brand Logo', 'public_assets', 'Brand Yatra wordmark black');
  registerActiveUrl(BRAND_IMAGES.logo.markWhite, 'Brand Logo', 'public_assets', 'Brand Yatra mark white');
  registerActiveUrl('/brand/logo-mark-colored.png', 'Brand Logo', 'public_assets', 'Brand Yatra favicon');
  registerActiveUrl(BRAND_IMAGES.contact.heroWide, 'Pages: Contact', 'public_assets', 'Contact studio architectural view');
  registerActiveUrl(BRAND_IMAGES.contact.heroMobile, 'Pages: Contact', 'public_assets', 'Contact studio mobile view');

  /* 9. Enrich active entries (and include unassigned entries ONLY when onlyUsed === false, e.g. MediaPickerModal) */
  if (registryRes.status === 'fulfilled') {
    for (const item of registryRes.value) {
      registerItem(
        {
          ...item,
          source: 'media_registry',
          isRegistryBacked: true,
        },
        { enrichOnly: onlyUsed }
      );
    }
  } else {
    warnings.push('Could not read Firestore media registry.');
  }

  let cloudinaryListed = false;
  if (cloudinaryRes.status === 'fulfilled') {
    cloudinaryListed = cloudinaryRes.value.configured;
    if (cloudinaryRes.value.warnings?.length) {
      warnings.push(...cloudinaryRes.value.warnings.map((w) => `Cloudinary: ${w}`));
    }
    for (const r of cloudinaryRes.value.resources) {
      const key = canonicalMediaKey(r.secureUrl);
      registerItem(
        {
          id: makeStableSyntheticId('cld', r.publicId || key),
          name: r.filename,
          url: r.secureUrl,
          storagePath: r.publicId,
          cloudinaryPublicId: r.publicId,
          cloudinaryType: r.uploadType,
          resourceType: r.resourceType,
          visibility:
            r.uploadType === 'authenticated' || r.uploadType === 'private' ? 'draft' : 'published',
          altText: r.filename.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '),
          contentType: r.contentType,
          sizeBytes: r.bytes,
          width: r.width,
          height: r.height,
          format: r.format,
          folder: r.folder,
          uploadedBy: 'cloudinary',
          createdAtMs: r.createdAtMs,
          updatedAtMs: r.createdAtMs,
          source: 'cloudinary',
          isRegistryBacked: false,
        },
        { enrichOnly: onlyUsed }
      );
    }
  } else if (!onlyUsed) {
    warnings.push('Could not list existing Cloudinary assets right now.');
  }

  const publicManifest =
    typeof __PUBLIC_MEDIA_ASSETS__ !== 'undefined' && Array.isArray(__PUBLIC_MEDIA_ASSETS__)
      ? __PUBLIC_MEDIA_ASSETS__
      : [];

  for (const file of publicManifest) {
    const key = canonicalMediaKey(file.url);
    registerItem(
      {
        id: makeStableSyntheticId('pub', key),
        name: file.name,
        url: file.url,
        storagePath: file.url,
        resourceType: file.resourceType,
        visibility: 'published',
        altText: file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' '),
        contentType: file.contentType,
        sizeBytes: file.sizeBytes,
        format: file.format,
        folder: file.folder,
        uploadedBy: 'website',
        source: 'public_assets',
        isRegistryBacked: false,
      },
      { enrichOnly: onlyUsed }
    );
  }

  /* Final safety filter: when onlyUsed === true, strictly guarantee every returned item has active website usage */
  const filteredValues = onlyUsed
    ? Array.from(merged.values()).filter((item) => item.usedIn.length > 0)
    : Array.from(merged.values());

  const items = filteredValues.sort((a, b) => {
    const prioDiff = SOURCE_PRIORITY[b.source] - SOURCE_PRIORITY[a.source];
    if (prioDiff !== 0) return prioDiff;
    const dateDiff = (b.createdAtMs || b.updatedAtMs || 0) - (a.createdAtMs || a.updatedAtMs || 0);
    if (dateDiff !== 0) return dateDiff;
    return a.name.localeCompare(b.name);
  });

  const counts = {
    total: items.length,
    mediaRegistry: items.filter((i) => i.sources.includes('media_registry')).length,
    cloudinary: items.filter(
      (i) => i.sources.includes('cloudinary') || /^https?:\/\/res\.cloudinary\.com\//i.test(i.url)
    ).length,
    firestoreCms: items.filter((i) => i.sources.includes('firestore_cms')).length,
    publicAssets: items.filter((i) => i.sources.includes('public_assets')).length,
  };

  return {
    items,
    warnings,
    cloudinaryListed,
    counts,
  };
}
