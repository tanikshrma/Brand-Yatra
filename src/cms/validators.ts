import {
  SITE_CONFIG_KEYS,
  type ActivityAction,
  type ActivityEntityType,
  type AdminRole,
  type ArticleStatus,
  type LeadStatus,
  type PublishStatus,
  type SiteConfigBundle,
  type SiteConfigKey,
} from './types.ts';

/**
 * Pure validation constants synchronized verbatim with `firebase-blueprint.json`
 * and `firestore.rules`. Zero Firebase SDK imports so both browser and Node tests
 * can run identical checks.
 */
export const ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ADMIN_ROLES: readonly AdminRole[] = ['super_admin', 'editor'];
export const PUBLISH_STATUSES: readonly PublishStatus[] = ['draft', 'published'];
export const ARTICLE_STATUSES: readonly ArticleStatus[] = ['draft', 'published', 'scheduled'];
export const LEAD_STATUSES: readonly LeadStatus[] = [
  'new',
  'contacted',
  'qualified',
  'closed',
  'archived',
];
export const COVER_PRESENTATIONS = ['artwork', 'website-scroll', 'logo-plate'] as const;
export const LOGO_FITS = ['compact', 'standard', 'wide'] as const;
export const CLOUDINARY_TYPES = ['upload', 'private', 'authenticated'] as const;
export const RESOURCE_TYPES = ['image', 'video', 'raw', 'auto'] as const;
export const ACTIVITY_ACTIONS: readonly ActivityAction[] = [
  'create',
  'update',
  'save_draft',
  'publish',
  'schedule',
  'unpublish',
  'delete',
  'invite',
  'role_change',
  'activate',
  'deactivate',
  'seed',
  'media_upload',
  'media_delete',
];
export const ACTIVITY_ENTITY_TYPES: readonly ActivityEntityType[] = [
  'site_config',
  'page',
  'service',
  'project',
  'article',
  'client',
  'testimonial',
  'lead',
  'media',
  'admin',
  'admin_invite',
  'system',
];

export const MAX_MEDIA_SIZE_BYTES = 52_428_800; // 50 MB (supports video + images)

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function isValidId(value: string): boolean {
  return typeof value === 'string' && value.length >= 1 && value.length <= 128 && ID_REGEX.test(value);
}

export function isValidSlug(value: string): boolean {
  return typeof value === 'string' && value.length >= 1 && value.length <= 128 && SLUG_REGEX.test(value);
}

export function isValidSiteConfigKey(value: string): value is SiteConfigKey {
  return (SITE_CONFIG_KEYS as readonly string[]).includes(value);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

function checkString(
  errors: string[],
  field: string,
  val: unknown,
  minLen: number,
  maxLen: number
): void {
  if (typeof val !== 'string') {
    errors.push(`${field} must be a string.`);
    return;
  }
  if (val.length < minLen || val.length > maxLen) {
    errors.push(`${field} length must be between ${minLen} and ${maxLen} (got ${val.length}).`);
  }
}

function checkOptionalString(
  errors: string[],
  field: string,
  val: unknown,
  maxLen: number
): void {
  if (val === undefined) return;
  if (typeof val !== 'string') {
    errors.push(`${field} must be a string if provided.`);
    return;
  }
  if (val.length > maxLen) {
    errors.push(`${field} length must be <= ${maxLen} (got ${val.length}).`);
  }
}

function checkArray(
  errors: string[],
  field: string,
  val: unknown,
  minLen: number,
  maxLen: number
): void {
  if (!Array.isArray(val)) {
    errors.push(`${field} must be an array.`);
    return;
  }
  if (val.length < minLen || val.length > maxLen) {
    errors.push(`${field} length must be between ${minLen} and ${maxLen} (got ${val.length}).`);
  }
}

function checkAllowedKeys(
  errors: string[],
  obj: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  entityName: string
): void {
  for (const key of required) {
    if (!(key in obj) || obj[key] === undefined) {
      errors.push(`${entityName}: missing required field "${key}".`);
    }
  }
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) {
      errors.push(`${entityName}: unexpected shadow field "${key}".`);
    }
  }
}

function toResult(errors: string[]): ValidationResult {
  return { valid: errors.length === 0, errors };
}

export function validateSiteConfigPayload<K extends SiteConfigKey>(
  docKey: string,
  payload: unknown,
  options?: { updatedBy?: string; requireUpdatedBy?: boolean }
): ValidationResult {
  const errors: string[] = [];
  if (!isValidSiteConfigKey(docKey)) {
    errors.push(`site_config: invalid docKey "${docKey}".`);
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    errors.push('site_config.payload must be a plain object.');
  } else {
    const keyCount = Object.keys(payload as Record<string, unknown>).length;
    if (keyCount > 40) {
      errors.push(`site_config.payload must have <= 40 top-level keys (got ${keyCount}).`);
    }
  }
  if (options?.requireUpdatedBy) {
    checkString(errors, 'updatedBy', options.updatedBy, 1, 180);
  } else {
    checkOptionalString(errors, 'updatedBy', options?.updatedBy, 180);
  }
  return toResult(errors);
}

export function validatePageRecord(data: Record<string, unknown>, pageId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'slug', 'title', 'description', 'status', 'sections',
      'seoTitle', 'seoDescription', 'canonicalUrl', 'ogImage',
      'updatedBy', 'createdAt', 'updatedAt',
    ],
    ['slug', 'title', 'description', 'status', 'sections', 'seoTitle', 'seoDescription'],
    'page'
  );
  if (!isValidSlug(pageId) || data.slug !== pageId) {
    errors.push(`page.slug ("${String(data.slug)}") must match document ID "${pageId}" and valid slug pattern.`);
  }
  checkString(errors, 'page.title', data.title, 1, 160);
  checkString(errors, 'page.description', data.description, 0, 600);
  if (!PUBLISH_STATUSES.includes(data.status as PublishStatus)) {
    errors.push(`page.status must be "draft" or "published".`);
  }
  checkArray(errors, 'page.sections', data.sections, 0, 40);
  checkString(errors, 'page.seoTitle', data.seoTitle, 0, 200);
  checkString(errors, 'page.seoDescription', data.seoDescription, 0, 400);
  checkOptionalString(errors, 'page.canonicalUrl', data.canonicalUrl, 500);
  checkOptionalString(errors, 'page.ogImage', data.ogImage, 1000);
  checkOptionalString(errors, 'page.updatedBy', data.updatedBy, 180);
  return toResult(errors);
}

export function validatePageDraft(data: Record<string, unknown>, pageId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'slug', 'title', 'description', 'sections',
      'seoTitle', 'seoDescription', 'canonicalUrl', 'ogImage',
      'updatedBy', 'updatedAt',
    ],
    ['slug', 'title', 'description', 'sections', 'seoTitle', 'seoDescription', 'updatedBy'],
    'pageDraft'
  );
  if (!isValidSlug(pageId) || data.slug !== pageId) {
    errors.push(`pageDraft.slug must match "${pageId}".`);
  }
  checkString(errors, 'pageDraft.title', data.title, 1, 160);
  checkString(errors, 'pageDraft.description', data.description, 0, 600);
  checkArray(errors, 'pageDraft.sections', data.sections, 0, 40);
  checkString(errors, 'pageDraft.seoTitle', data.seoTitle, 0, 200);
  checkString(errors, 'pageDraft.seoDescription', data.seoDescription, 0, 400);
  checkOptionalString(errors, 'pageDraft.canonicalUrl', data.canonicalUrl, 500);
  checkOptionalString(errors, 'pageDraft.ogImage', data.ogImage, 1000);
  checkString(errors, 'pageDraft.updatedBy', data.updatedBy, 1, 180);
  return toResult(errors);
}

export function validateServiceRecord(data: Record<string, unknown>, serviceId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'slug', 'number', 'sortOrder', 'status', 'icon', 'title', 'navigationLabel',
      'eyebrow', 'heroHeadlineLines', 'highlightedHeadlineText', 'shortDescription',
      'heroImage', 'heroImageAlt', 'overviewEyebrow', 'overviewHeading',
      'overviewDescription', 'overviewImage', 'overviewImageAlt',
      'capabilitiesHeading', 'capabilitiesIntro', 'capabilities',
      'approachHeading', 'approachIntro', 'approach',
      'benefitsHeading', 'benefitsIntro', 'benefits',
      'faqs', 'ctaHeading', 'ctaDescription', 'ctaText',
      'seoTitle', 'seoDescription', 'createdAt', 'updatedAt',
    ],
    [
      'slug', 'number', 'sortOrder', 'status', 'title', 'navigationLabel',
      'eyebrow', 'heroHeadlineLines', 'highlightedHeadlineText', 'shortDescription',
      'heroImage', 'heroImageAlt', 'overviewEyebrow', 'overviewHeading',
      'overviewDescription', 'overviewImage', 'overviewImageAlt',
      'capabilitiesHeading', 'capabilitiesIntro', 'capabilities',
      'approachHeading', 'approachIntro', 'approach',
      'benefitsHeading', 'benefitsIntro', 'benefits',
      'faqs', 'ctaHeading', 'ctaDescription', 'ctaText',
      'seoTitle', 'seoDescription',
    ],
    'service'
  );
  if (!isValidSlug(serviceId) || data.slug !== serviceId) {
    errors.push(`service.slug ("${String(data.slug)}") must match "${serviceId}".`);
  }
  checkString(errors, 'service.number', data.number, 1, 10);
  if (typeof data.sortOrder !== 'number') errors.push('service.sortOrder must be a number.');
  if (!PUBLISH_STATUSES.includes(data.status as PublishStatus)) errors.push('service.status invalid.');
  checkOptionalString(errors, 'service.icon', data.icon, 80);
  checkString(errors, 'service.title', data.title, 1, 140);
  checkString(errors, 'service.navigationLabel', data.navigationLabel, 1, 80);
  checkString(errors, 'service.eyebrow', data.eyebrow, 0, 140);
  checkArray(errors, 'service.heroHeadlineLines', data.heroHeadlineLines, 2, 2);
  checkString(errors, 'service.highlightedHeadlineText', data.highlightedHeadlineText, 0, 140);
  checkString(errors, 'service.shortDescription', data.shortDescription, 1, 600);
  checkString(errors, 'service.heroImage', data.heroImage, 0, 1000);
  checkString(errors, 'service.heroImageAlt', data.heroImageAlt, 0, 400);
  checkString(errors, 'service.overviewEyebrow', data.overviewEyebrow, 0, 140);
  checkArray(errors, 'service.overviewHeading', data.overviewHeading, 2, 2);
  checkArray(errors, 'service.overviewDescription', data.overviewDescription, 0, 12);
  checkString(errors, 'service.overviewImage', data.overviewImage, 0, 1000);
  checkString(errors, 'service.overviewImageAlt', data.overviewImageAlt, 0, 400);
  checkArray(errors, 'service.capabilitiesHeading', data.capabilitiesHeading, 2, 2);
  checkString(errors, 'service.capabilitiesIntro', data.capabilitiesIntro, 0, 800);
  checkArray(errors, 'service.capabilities', data.capabilities, 0, 20);
  checkArray(errors, 'service.approachHeading', data.approachHeading, 2, 2);
  checkString(errors, 'service.approachIntro', data.approachIntro, 0, 800);
  checkArray(errors, 'service.approach', data.approach, 0, 12);
  checkArray(errors, 'service.benefitsHeading', data.benefitsHeading, 2, 2);
  checkString(errors, 'service.benefitsIntro', data.benefitsIntro, 0, 800);
  checkArray(errors, 'service.benefits', data.benefits, 0, 12);
  checkArray(errors, 'service.faqs', data.faqs, 0, 20);
  checkArray(errors, 'service.ctaHeading', data.ctaHeading, 2, 2);
  checkString(errors, 'service.ctaDescription', data.ctaDescription, 0, 800);
  checkString(errors, 'service.ctaText', data.ctaText, 1, 120);
  checkString(errors, 'service.seoTitle', data.seoTitle, 0, 200);
  checkString(errors, 'service.seoDescription', data.seoDescription, 0, 400);
  return toResult(errors);
}

export function validateProjectRecord(data: Record<string, unknown>, projectId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'slug', 'number', 'sortOrder', 'status', 'featured', 'featuredOrder',
      'title', 'clientId', 'clientName', 'industry', 'category', 'categories',
      'services', 'description', 'liveUrl', 'coverImage', 'coverImageAlt',
      'coverPresentation', 'browserLabel', 'gallery', 'year', 'overview',
      'challenge', 'scopeOfWork', 'creativeApproach', 'deliverables',
      'verifiedOutcomes', 'seoTitle', 'seoDescription', 'createdAt', 'updatedAt',
    ],
    [
      'slug', 'number', 'sortOrder', 'status', 'featured', 'title',
      'clientId', 'clientName', 'industry', 'category', 'categories',
      'services', 'description', 'coverImage', 'coverImageAlt',
      'coverPresentation', 'gallery', 'seoTitle', 'seoDescription',
    ],
    'project'
  );
  if (!isValidSlug(projectId) || data.slug !== projectId) {
    errors.push(`project.slug ("${String(data.slug)}") must match "${projectId}".`);
  }
  checkString(errors, 'project.number', data.number, 1, 10);
  if (typeof data.sortOrder !== 'number') errors.push('project.sortOrder must be a number.');
  if (!PUBLISH_STATUSES.includes(data.status as PublishStatus)) errors.push('project.status invalid.');
  if (typeof data.featured !== 'boolean') errors.push('project.featured must be boolean.');
  if (data.featuredOrder !== undefined && typeof data.featuredOrder !== 'number') {
    errors.push('project.featuredOrder must be a number.');
  }
  checkString(errors, 'project.title', data.title, 1, 180);
  checkString(errors, 'project.clientId', data.clientId, 0, 128);
  checkString(errors, 'project.clientName', data.clientName, 1, 140);
  checkString(errors, 'project.industry', data.industry, 0, 140);
  checkString(errors, 'project.category', data.category, 1, 80);
  checkArray(errors, 'project.categories', data.categories, 1, 10);
  checkArray(errors, 'project.services', data.services, 0, 20);
  checkString(errors, 'project.description', data.description, 0, 800);
  checkOptionalString(errors, 'project.liveUrl', data.liveUrl, 500);
  checkString(errors, 'project.coverImage', data.coverImage, 0, 1000);
  checkString(errors, 'project.coverImageAlt', data.coverImageAlt, 0, 400);
  if (!(COVER_PRESENTATIONS as readonly string[]).includes(String(data.coverPresentation))) {
    errors.push('project.coverPresentation invalid.');
  }
  checkOptionalString(errors, 'project.browserLabel', data.browserLabel, 160);
  checkArray(errors, 'project.gallery', data.gallery, 0, 24);
  checkOptionalString(errors, 'project.year', data.year, 20);
  if (data.overview !== undefined) checkArray(errors, 'project.overview', data.overview, 0, 12);
  checkOptionalString(errors, 'project.challenge', data.challenge, 2000);
  if (data.scopeOfWork !== undefined) checkArray(errors, 'project.scopeOfWork', data.scopeOfWork, 0, 24);
  if (data.creativeApproach !== undefined) checkArray(errors, 'project.creativeApproach', data.creativeApproach, 0, 12);
  if (data.deliverables !== undefined) checkArray(errors, 'project.deliverables', data.deliverables, 0, 24);
  if (data.verifiedOutcomes !== undefined) checkArray(errors, 'project.verifiedOutcomes', data.verifiedOutcomes, 0, 16);
  checkString(errors, 'project.seoTitle', data.seoTitle, 0, 200);
  checkString(errors, 'project.seoDescription', data.seoDescription, 0, 400);
  return toResult(errors);
}

export function validateClientRecord(data: Record<string, unknown>, clientId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'id', 'name', 'industry', 'logo', 'logoAlt', 'logoFit',
      'adaptWhiteInkToDark', 'website', 'verified', 'featured',
      'sortOrder', 'status', 'createdAt', 'updatedAt',
    ],
    ['id', 'name', 'industry', 'logoAlt', 'verified', 'featured', 'sortOrder', 'status'],
    'client'
  );
  if (!isValidId(clientId) || data.id !== clientId) {
    errors.push(`client.id ("${String(data.id)}") must match "${clientId}".`);
  }
  checkString(errors, 'client.name', data.name, 1, 140);
  checkString(errors, 'client.industry', data.industry, 0, 140);
  if (data.logo !== undefined && data.logo !== null) {
    checkString(errors, 'client.logo', data.logo, 0, 1000);
  }
  checkString(errors, 'client.logoAlt', data.logoAlt, 0, 300);
  if (data.logoFit !== undefined && !(LOGO_FITS as readonly string[]).includes(String(data.logoFit))) {
    errors.push('client.logoFit invalid.');
  }
  if (data.adaptWhiteInkToDark !== undefined && typeof data.adaptWhiteInkToDark !== 'boolean') {
    errors.push('client.adaptWhiteInkToDark must be boolean.');
  }
  checkOptionalString(errors, 'client.website', data.website, 400);
  if (typeof data.verified !== 'boolean') errors.push('client.verified must be boolean.');
  if (typeof data.featured !== 'boolean') errors.push('client.featured must be boolean.');
  if (typeof data.sortOrder !== 'number') errors.push('client.sortOrder must be a number.');
  if (!PUBLISH_STATUSES.includes(data.status as PublishStatus)) errors.push('client.status invalid.');
  return toResult(errors);
}

export function validateTestimonialRecord(data: Record<string, unknown>, testimonialId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'id', 'clientName', 'designation', 'company', 'quote', 'rating',
      'clientLogo', 'featured', 'visible', 'sortOrder', 'status',
      'createdAt', 'updatedAt',
    ],
    ['id', 'clientName', 'designation', 'company', 'quote', 'featured', 'visible', 'sortOrder', 'status'],
    'testimonial'
  );
  if (!isValidId(testimonialId) || data.id !== testimonialId) {
    errors.push(`testimonial.id must match "${testimonialId}".`);
  }
  checkString(errors, 'testimonial.clientName', data.clientName, 1, 120);
  checkString(errors, 'testimonial.designation', data.designation, 0, 120);
  checkString(errors, 'testimonial.company', data.company, 1, 140);
  checkString(errors, 'testimonial.quote', data.quote, 10, 1500);
  if (data.rating !== undefined && (typeof data.rating !== 'number' || data.rating < 1 || data.rating > 5)) {
    errors.push('testimonial.rating must be a number between 1 and 5.');
  }
  checkOptionalString(errors, 'testimonial.clientLogo', data.clientLogo, 1000);
  if (typeof data.featured !== 'boolean') errors.push('testimonial.featured must be boolean.');
  if (typeof data.visible !== 'boolean') errors.push('testimonial.visible must be boolean.');
  if (typeof data.sortOrder !== 'number') errors.push('testimonial.sortOrder must be a number.');
  if (!PUBLISH_STATUSES.includes(data.status as PublishStatus)) errors.push('testimonial.status invalid.');
  return toResult(errors);
}

export function validateArticleRecord(data: Record<string, unknown>, articleId: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'slug', 'title', 'category', 'excerpt', 'featuredImage', 'imageAlt',
      'author', 'publishedAt', 'articleUpdatedAt', 'scheduledPublishAt',
      'tags', 'featured', 'featuredOnHome', 'status', 'sortOrder',
      'introduction', 'sections', 'internalLinks', 'seoTitle',
      'seoDescription', 'createdAt', 'updatedAt',
    ],
    [
      'slug', 'title', 'category', 'excerpt', 'featuredImage', 'imageAlt',
      'status', 'sortOrder', 'introduction', 'sections', 'seoTitle', 'seoDescription',
    ],
    'article'
  );
  if (!isValidSlug(articleId) || data.slug !== articleId) {
    errors.push(`article.slug ("${String(data.slug)}") must match "${articleId}".`);
  }
  checkString(errors, 'article.title', data.title, 1, 200);
  checkString(errors, 'article.category', data.category, 1, 80);
  checkString(errors, 'article.excerpt', data.excerpt, 1, 600);
  checkString(errors, 'article.featuredImage', data.featuredImage, 0, 1000);
  checkString(errors, 'article.imageAlt', data.imageAlt, 0, 400);
  checkOptionalString(errors, 'article.publishedAt', data.publishedAt, 60);
  checkOptionalString(errors, 'article.articleUpdatedAt', data.articleUpdatedAt, 60);
  checkOptionalString(errors, 'article.scheduledPublishAt', data.scheduledPublishAt, 60);
  if (data.status === 'scheduled' && !data.scheduledPublishAt) {
    errors.push('article.scheduledPublishAt is required when status is "scheduled".');
  }
  if (data.tags !== undefined) {
    checkArray(errors, 'article.tags', data.tags, 0, 15);
    if (Array.isArray(data.tags) && data.tags.some((t) => typeof t !== 'string' || t.length > 50)) {
      errors.push('article.tags elements must be strings <= 50 chars.');
    }
  }
  if (data.featured !== undefined && typeof data.featured !== 'boolean') errors.push('article.featured must be boolean.');
  if (data.featuredOnHome !== undefined && typeof data.featuredOnHome !== 'boolean') errors.push('article.featuredOnHome must be boolean.');
  if (!ARTICLE_STATUSES.includes(data.status as ArticleStatus)) errors.push('article.status invalid.');
  if (typeof data.sortOrder !== 'number') errors.push('article.sortOrder must be a number.');
  checkArray(errors, 'article.introduction', data.introduction, data.status === 'draft' ? 0 : 1, 12);
  if (Array.isArray(data.introduction) && data.introduction.length > 0) {
    if (typeof data.introduction[0] !== 'string' || data.introduction[0].length > 2000) {
      errors.push('article.introduction[0] must be a string <= 2000 chars.');
    }
  }
  checkArray(errors, 'article.sections', data.sections, 0, 20);
  if (data.internalLinks !== undefined) checkArray(errors, 'article.internalLinks', data.internalLinks, 0, 10);
  checkString(errors, 'article.seoTitle', data.seoTitle, 0, 200);
  checkString(errors, 'article.seoDescription', data.seoDescription, 0, 400);
  return toResult(errors);
}

export function validateLeadRecord(data: Record<string, unknown>): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'fullName', 'email', 'phone', 'company', 'service', 'budget',
      'projectDetails', 'privacyConsent', 'source', 'status', 'notes',
      'emailDelivered', 'createdAt', 'updatedAt',
    ],
    [
      'fullName', 'email', 'phone', 'company', 'service', 'budget',
      'projectDetails', 'privacyConsent', 'source', 'status', 'notes',
      'emailDelivered',
    ],
    'lead'
  );
  checkString(errors, 'lead.fullName', data.fullName, 2, 120);
  checkString(errors, 'lead.email', data.email, 5, 160);
  if (typeof data.email === 'string' && !EMAIL_REGEX.test(data.email)) {
    errors.push('lead.email must be a valid email address.');
  }
  checkString(errors, 'lead.phone', data.phone, 0, 30);
  checkString(errors, 'lead.company', data.company, 0, 120);
  checkString(errors, 'lead.service', data.service, 2, 80);
  checkString(errors, 'lead.budget', data.budget, 0, 80);
  checkString(errors, 'lead.projectDetails', data.projectDetails, 15, 4000);
  if (data.privacyConsent !== true) errors.push('lead.privacyConsent must be true.');
  if (data.source !== 'contact_page' && data.source !== 'lets_talk_modal') {
    errors.push('lead.source invalid.');
  }
  if (!LEAD_STATUSES.includes(data.status as LeadStatus)) errors.push('lead.status invalid.');
  checkString(errors, 'lead.notes', data.notes, 0, 4000);
  if (typeof data.emailDelivered !== 'boolean') errors.push('lead.emailDelivered must be boolean.');
  return toResult(errors);
}

export function validateMediaAssetRecord(data: Record<string, unknown>): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    [
      'name', 'url', 'storagePath', 'cloudinaryPublicId', 'cloudinaryType',
      'resourceType', 'visibility', 'altText', 'contentType', 'sizeBytes',
      'width', 'height', 'format', 'folder', 'uploadedBy', 'createdAt', 'updatedAt',
    ],
    ['name', 'url', 'storagePath', 'altText', 'contentType', 'sizeBytes', 'folder', 'uploadedBy'],
    'media'
  );
  checkString(errors, 'media.name', data.name, 1, 160);
  checkString(errors, 'media.url', data.url, 1, 1000);
  checkString(errors, 'media.storagePath', data.storagePath, 1, 500);
  checkOptionalString(errors, 'media.cloudinaryPublicId', data.cloudinaryPublicId, 500);
  if (data.cloudinaryType !== undefined && !(CLOUDINARY_TYPES as readonly string[]).includes(String(data.cloudinaryType))) {
    errors.push('media.cloudinaryType invalid.');
  }
  if (data.resourceType !== undefined && !(RESOURCE_TYPES as readonly string[]).includes(String(data.resourceType))) {
    errors.push('media.resourceType invalid.');
  }
  if (data.visibility !== undefined && !PUBLISH_STATUSES.includes(data.visibility as PublishStatus)) {
    errors.push('media.visibility invalid.');
  }
  checkString(errors, 'media.altText', data.altText, 0, 400);
  checkString(errors, 'media.contentType', data.contentType, 1, 80);
  if (typeof data.sizeBytes !== 'number' || data.sizeBytes <= 0 || data.sizeBytes > MAX_MEDIA_SIZE_BYTES) {
    errors.push(`media.sizeBytes must be between 1 and ${MAX_MEDIA_SIZE_BYTES}.`);
  }
  if (data.width !== undefined && (typeof data.width !== 'number' || data.width <= 0 || data.width > 20000)) {
    errors.push('media.width must be between 1 and 20000.');
  }
  if (data.height !== undefined && (typeof data.height !== 'number' || data.height <= 0 || data.height > 20000)) {
    errors.push('media.height must be between 1 and 20000.');
  }
  checkOptionalString(errors, 'media.format', data.format, 20);
  checkString(errors, 'media.folder', data.folder, 1, 80);
  checkString(errors, 'media.uploadedBy', data.uploadedBy, 1, 180);
  return toResult(errors);
}

export function validateAdminUserRecord(data: Record<string, unknown>, adminUid: string): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    ['uid', 'email', 'displayName', 'role', 'active', 'addedBy', 'createdAt', 'updatedAt'],
    ['uid', 'email', 'displayName', 'role', 'active'],
    'admin'
  );
  if (!isValidId(adminUid) || data.uid !== adminUid) errors.push('admin.uid must match document ID.');
  checkString(errors, 'admin.email', data.email, 5, 180);
  checkString(errors, 'admin.displayName', data.displayName, 1, 120);
  if (!ADMIN_ROLES.includes(data.role as AdminRole)) errors.push('admin.role invalid.');
  if (typeof data.active !== 'boolean') errors.push('admin.active must be boolean.');
  checkOptionalString(errors, 'admin.addedBy', data.addedBy, 180);
  return toResult(errors);
}

export function validateAdminInviteRecord(data: Record<string, unknown>): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    ['email', 'displayName', 'role', 'active', 'invitedBy', 'createdAt', 'updatedAt'],
    ['email', 'displayName', 'role', 'active', 'invitedBy'],
    'adminInvite'
  );
  checkString(errors, 'adminInvite.email', data.email, 5, 180);
  checkString(errors, 'adminInvite.displayName', data.displayName, 1, 120);
  if (!ADMIN_ROLES.includes(data.role as AdminRole)) errors.push('adminInvite.role invalid.');
  if (typeof data.active !== 'boolean') errors.push('adminInvite.active must be boolean.');
  checkString(errors, 'adminInvite.invitedBy', data.invitedBy, 3, 180);
  return toResult(errors);
}

export function validateActivityLogRecord(
  data: Record<string, unknown>,
  callerUid: string,
  callerRole: AdminRole
): ValidationResult {
  const errors: string[] = [];
  checkAllowedKeys(
    errors,
    data,
    ['actorUid', 'actorEmail', 'actorRole', 'action', 'entityType', 'entityId', 'summary', 'timestamp'],
    ['actorUid', 'actorEmail', 'actorRole', 'action', 'entityType', 'entityId', 'summary'],
    'activityLog'
  );
  if (data.actorUid !== callerUid) errors.push('activityLog.actorUid must match caller UID.');
  checkString(errors, 'activityLog.actorEmail', data.actorEmail, 5, 180);
  if (!ADMIN_ROLES.includes(data.actorRole as AdminRole)) errors.push('activityLog.actorRole invalid.');
  if (data.actorRole === 'super_admin' && callerRole !== 'super_admin') {
    errors.push('activityLog: editor cannot spoof super_admin actorRole.');
  }
  if (!ACTIVITY_ACTIONS.includes(data.action as ActivityAction)) errors.push('activityLog.action invalid.');
  if (!ACTIVITY_ENTITY_TYPES.includes(data.entityType as ActivityEntityType)) errors.push('activityLog.entityType invalid.');
  checkString(errors, 'activityLog.entityId', data.entityId, 1, 128);
  checkString(errors, 'activityLog.summary', data.summary, 1, 400);
  return toResult(errors);
}

export function assertValid(result: ValidationResult, label: string): void {
  if (!result.valid) {
    throw new Error(`Invalid ${label}: ${result.errors.join(' ')}`);
  }
}

export type PartialSiteConfigMap = Partial<{ [K in SiteConfigKey]: SiteConfigBundle[K] }>;
