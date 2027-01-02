import {
  DEFAULT_ARTICLES,
  DEFAULT_CLIENTS,
  DEFAULT_PROJECTS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from './defaults.ts';
import {
  SITE_CONFIG_KEYS,
  type CmsArticleRecord,
  type CmsClientRecord,
  type CmsProjectRecord,
  type CmsServiceRecord,
  type PageRecord,
  type SiteConfigBundle,
  type SiteConfigKey,
} from './types.ts';
import {
  stripUndefinedDeep,
  validateArticleRecord,
  validateClientRecord,
  validatePageRecord,
  validateProjectRecord,
  validateServiceRecord,
  validateSiteConfigPayload,
  type ValidationResult,
} from './validators.ts';

export const SEED_VERSION = 1;

export interface SeedDocumentEntry {
  collection: string;
  id: string;
  path: string;
  data: Record<string, unknown>;
}

export interface SeedBundle {
  siteConfig: Array<{ key: SiteConfigKey; data: { docKey: SiteConfigKey; payload: SiteConfigBundle[SiteConfigKey] } }>;
  pages: PageRecord[];
  services: CmsServiceRecord[];
  projects: CmsProjectRecord[];
  articles: CmsArticleRecord[];
  clients: CmsClientRecord[];
  testimonials: []; // Intentionally empty — never seed fake testimonials!
}

/**
 * Pure, side-effect-free builder transforming existing static `src/data/*` records
 * into validated Firestore seed entries. Zero overwrites, zero fake testimonials.
 */
export function buildSeedBundle(): SeedBundle {
  const siteConfig = SITE_CONFIG_KEYS.map((key) => ({
    key,
    data: {
      docKey: key,
      payload: stripUndefinedDeep(DEFAULT_SITE_CONFIG[key]),
    },
  }));

  const pages: PageRecord[] = [
    {
      slug: 'about',
      title: 'About Brand Yatra',
      description: DEFAULT_SITE_CONFIG.about.heroDescription,
      status: 'published',
      seoTitle: DEFAULT_SITE_CONFIG.seo.routes['/about']?.title || 'About Us — Brand Yatra',
      seoDescription: DEFAULT_SITE_CONFIG.seo.routes['/about']?.description || '',
      ogImage: DEFAULT_SITE_CONFIG.seo.routes['/about']?.ogImage,
      sections: [
        { id: 'hero', type: 'about_hero', label: 'Hero', enabled: true, order: 1, content: {} },
        { id: 'story', type: 'about_story', label: 'Our Story', enabled: true, order: 2, content: {} },
        { id: 'philosophy', type: 'about_philosophy', label: 'Philosophy & Beliefs', enabled: true, order: 3, content: {} },
        { id: 'expertise', type: 'about_expertise', label: 'Our Expertise', enabled: true, order: 4, content: {} },
        { id: 'approach', type: 'about_approach', label: 'Our Approach', enabled: true, order: 5, content: {} },
        { id: 'people', type: 'about_people', label: 'Our People', enabled: true, order: 6, content: {} },
        { id: 'commitment', type: 'about_commitment', label: 'Commitment', enabled: true, order: 7, content: {} },
        { id: 'cta', type: 'about_cta', label: 'Call to Action', enabled: true, order: 8, content: {} },
      ],
    },
    {
      slug: 'process',
      title: 'Our Process',
      description: DEFAULT_SITE_CONFIG.process.heroDescription,
      status: 'published',
      seoTitle: DEFAULT_SITE_CONFIG.seo.routes['/process']?.title || 'Our Process — Brand Yatra',
      seoDescription: DEFAULT_SITE_CONFIG.seo.routes['/process']?.description || '',
      ogImage: DEFAULT_SITE_CONFIG.seo.routes['/process']?.ogImage,
      sections: [
        { id: 'hero', type: 'process_hero', label: 'Hero', enabled: true, order: 1, content: {} },
        { id: 'phases', type: 'process_phases', label: 'Four Stages', enabled: true, order: 2, content: {} },
        { id: 'standards', type: 'process_standards', label: 'Working Standards', enabled: true, order: 3, content: {} },
        { id: 'cta', type: 'process_cta', label: 'Call to Action', enabled: true, order: 4, content: {} },
      ],
    },
    {
      slug: 'contact',
      title: 'Contact Brand Yatra',
      description: 'Start a project conversation with Brand Yatra.',
      status: 'published',
      seoTitle: DEFAULT_SITE_CONFIG.seo.routes['/contact']?.title || 'Contact Us — Brand Yatra',
      seoDescription: DEFAULT_SITE_CONFIG.seo.routes['/contact']?.description || '',
      ogImage: DEFAULT_SITE_CONFIG.seo.routes['/contact']?.ogImage,
      sections: [
        { id: 'hero', type: 'contact_hero', label: 'Contact Hero', enabled: true, order: 1, content: {} },
        { id: 'form', type: 'contact_form', label: 'Inquiry Form', enabled: true, order: 2, content: {} },
        { id: 'info', type: 'contact_info', label: 'Contact Info', enabled: true, order: 3, content: {} },
        { id: 'faq', type: 'contact_faq', label: 'Contact FAQs', enabled: true, order: 4, content: {} },
      ],
    },
    {
      slug: 'privacy-policy',
      title: DEFAULT_SITE_CONFIG.legal['privacy-policy'].title,
      description: DEFAULT_SITE_CONFIG.legal['privacy-policy'].intro,
      status: 'published',
      seoTitle: DEFAULT_SITE_CONFIG.seo.routes['/privacy-policy']?.title || 'Privacy Policy | Brand Yatra',
      seoDescription: DEFAULT_SITE_CONFIG.seo.routes['/privacy-policy']?.description || '',
      sections: DEFAULT_SITE_CONFIG.legal['privacy-policy'].sections.map((s, idx) => ({
        id: `section-${idx + 1}`,
        type: 'legal_section',
        label: s.heading,
        enabled: true,
        order: idx + 1,
        content: { heading: s.heading, paragraphs: s.paragraphs },
      })),
    },
    {
      slug: 'terms',
      title: DEFAULT_SITE_CONFIG.legal.terms.title,
      description: DEFAULT_SITE_CONFIG.legal.terms.intro,
      status: 'published',
      seoTitle: DEFAULT_SITE_CONFIG.seo.routes['/terms']?.title || 'Terms & Conditions | Brand Yatra',
      seoDescription: DEFAULT_SITE_CONFIG.seo.routes['/terms']?.description || '',
      sections: DEFAULT_SITE_CONFIG.legal.terms.sections.map((s, idx) => ({
        id: `section-${idx + 1}`,
        type: 'legal_section',
        label: s.heading,
        enabled: true,
        order: idx + 1,
        content: { heading: s.heading, paragraphs: s.paragraphs },
      })),
    },
    {
      slug: 'cookie-policy',
      title: DEFAULT_SITE_CONFIG.legal['cookie-policy'].title,
      description: DEFAULT_SITE_CONFIG.legal['cookie-policy'].intro,
      status: 'published',
      seoTitle: DEFAULT_SITE_CONFIG.seo.routes['/cookie-policy']?.title || 'Cookie Policy | Brand Yatra',
      seoDescription: DEFAULT_SITE_CONFIG.seo.routes['/cookie-policy']?.description || '',
      sections: DEFAULT_SITE_CONFIG.legal['cookie-policy'].sections.map((s, idx) => ({
        id: `section-${idx + 1}`,
        type: 'legal_section',
        label: s.heading,
        enabled: true,
        order: idx + 1,
        content: { heading: s.heading, paragraphs: s.paragraphs },
      })),
    },
  ];

  return {
    siteConfig,
    pages: stripUndefinedDeep(pages),
    services: stripUndefinedDeep(DEFAULT_SERVICES),
    projects: stripUndefinedDeep(DEFAULT_PROJECTS),
    articles: stripUndefinedDeep(DEFAULT_ARTICLES),
    clients: stripUndefinedDeep(DEFAULT_CLIENTS),
    testimonials: [],
  };
}

export function flattenSeedBundle(bundle: SeedBundle): SeedDocumentEntry[] {
  const entries: SeedDocumentEntry[] = [];
  for (const item of bundle.siteConfig) {
    entries.push({
      collection: 'site_config',
      id: item.key,
      path: `site_config/${item.key}`,
      data: item.data as unknown as Record<string, unknown>,
    });
  }
  for (const page of bundle.pages) {
    entries.push({
      collection: 'pages',
      id: page.slug,
      path: `pages/${page.slug}`,
      data: page as unknown as Record<string, unknown>,
    });
  }
  for (const service of bundle.services) {
    entries.push({
      collection: 'services',
      id: service.slug,
      path: `services/${service.slug}`,
      data: service as unknown as Record<string, unknown>,
    });
  }
  for (const project of bundle.projects) {
    entries.push({
      collection: 'projects',
      id: project.slug,
      path: `projects/${project.slug}`,
      data: project as unknown as Record<string, unknown>,
    });
  }
  for (const article of bundle.articles) {
    entries.push({
      collection: 'articles',
      id: article.slug,
      path: `articles/${article.slug}`,
      data: article as unknown as Record<string, unknown>,
    });
  }
  for (const client of bundle.clients) {
    entries.push({
      collection: 'clients',
      id: client.id,
      path: `clients/${client.id}`,
      data: client as unknown as Record<string, unknown>,
    });
  }
  return entries;
}

export interface SeedValidationReport {
  valid: boolean;
  totalDocuments: number;
  counts: {
    siteConfig: number;
    pages: number;
    services: number;
    projects: number;
    articles: number;
    clients: number;
    testimonials: number;
  };
  invalidEntries: Array<{ path: string; errors: string[] }>;
}

export function validateSeedBundle(bundle: SeedBundle): SeedValidationReport {
  const invalidEntries: Array<{ path: string; errors: string[] }> = [];
  const record = (path: string, res: ValidationResult) => {
    if (!res.valid) invalidEntries.push({ path, errors: res.errors });
  };

  for (const sc of bundle.siteConfig) {
    record(`site_config/${sc.key}`, validateSiteConfigPayload(sc.key, sc.data.payload));
  }
  for (const page of bundle.pages) {
    record(`pages/${page.slug}`, validatePageRecord(page as unknown as Record<string, unknown>, page.slug));
  }
  for (const service of bundle.services) {
    record(`services/${service.slug}`, validateServiceRecord(service as unknown as Record<string, unknown>, service.slug));
  }
  for (const project of bundle.projects) {
    record(`projects/${project.slug}`, validateProjectRecord(project as unknown as Record<string, unknown>, project.slug));
  }
  for (const article of bundle.articles) {
    record(`articles/${article.slug}`, validateArticleRecord(article as unknown as Record<string, unknown>, article.slug));
  }
  for (const client of bundle.clients) {
    record(`clients/${client.id}`, validateClientRecord(client as unknown as Record<string, unknown>, client.id));
  }

  const counts = {
    siteConfig: bundle.siteConfig.length,
    pages: bundle.pages.length,
    services: bundle.services.length,
    projects: bundle.projects.length,
    articles: bundle.articles.length,
    clients: bundle.clients.length,
    testimonials: bundle.testimonials.length,
  };

  return {
    valid: invalidEntries.length === 0,
    totalDocuments:
      counts.siteConfig +
      counts.pages +
      counts.services +
      counts.projects +
      counts.articles +
      counts.clients +
      counts.testimonials,
    counts,
    invalidEntries,
  };
}

/**
 * Storage adapter interface so idempotent seeding can be thoroughly tested
 * in memory (zero production writes) AND executed safely against Firestore.
 */
export interface SeedStoreAdapter {
  exists: (collection: string, id: string) => Promise<boolean>;
  createIfAbsent: (collection: string, id: string, data: Record<string, unknown>) => Promise<void>;
  writeMeta: (meta: { seededBy: string; version: number; counts: SeedValidationReport['counts'] }) => Promise<void>;
  writeAuditLog: (summary: string) => Promise<void>;
}

export interface SeedRunResult {
  dryRun: boolean;
  totalPlanned: number;
  created: string[];
  skipped: string[];
  errors: Array<{ path: string; message: string }>;
  counts: SeedValidationReport['counts'];
}

/**
 * Strictly idempotent seed runner:
 * - Validates EVERY document BEFORE touching the store.
 * - Checks existence of EVERY document individually.
 * - NEVER overwrites an existing document (especially existing `site_config/*`).
 * - Supports `dryRun: true` to inspect exact planned creates vs skips.
 */
export async function executeIdempotentSeed(
  adapter: SeedStoreAdapter,
  options: { actorEmail: string; dryRun?: boolean }
): Promise<SeedRunResult> {
  const dryRun = options.dryRun !== false; // Safe default: dryRun unless explicitly false
  const bundle = buildSeedBundle();
  const validation = validateSeedBundle(bundle);
  if (!validation.valid) {
    throw new Error(
      `Seed bundle validation failed: ${validation.invalidEntries
        .map((e) => `${e.path}: ${e.errors.join('; ')}`)
        .join(' | ')}`
    );
  }

  const entries = flattenSeedBundle(bundle);
  const created: string[] = [];
  const skipped: string[] = [];
  const errors: Array<{ path: string; message: string }> = [];

  for (const entry of entries) {
    try {
      const alreadyExists = await adapter.exists(entry.collection, entry.id);
      if (alreadyExists) {
        skipped.push(entry.path);
        continue;
      }
      if (!dryRun) {
        await adapter.createIfAbsent(entry.collection, entry.id, entry.data);
      }
      created.push(entry.path);
    } catch (err) {
      errors.push({
        path: entry.path,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (!dryRun && errors.length === 0) {
    await adapter.writeMeta({
      seededBy: options.actorEmail,
      version: SEED_VERSION,
      counts: validation.counts,
    });
    await adapter.writeAuditLog(
      `Idempotent seed v${SEED_VERSION}: created ${created.length}, skipped ${skipped.length} existing documents.`
    );
  }

  return {
    dryRun,
    totalPlanned: entries.length,
    created,
    skipped,
    errors,
    counts: validation.counts,
  };
}
