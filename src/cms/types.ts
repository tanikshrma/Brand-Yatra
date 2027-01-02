import type { ArticleData } from '../data/articles';
import type { ClientRecord } from '../data/clients';
import type { PortfolioProject } from '../data/projects';
import type { ServicePageData } from '../data/services';
import type { HeroStat, NavItem, WhyBenefit } from '../data/site';

export type PublishStatus = 'draft' | 'published';
export type ArticleStatus = 'draft' | 'published' | 'scheduled';
export type AdminRole = 'super_admin' | 'editor';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'closed' | 'archived';

export interface AdminUserRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  addedBy?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AdminInviteStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

export interface AdminInviteRecord {
  id?: string;
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  invitedBy: string;
  status?: AdminInviteStatus;
  expiresAtMs?: number;
  acceptedByUid?: string;
  acceptedAtMs?: number;
  emailDelivered?: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CmsServiceRecord extends ServicePageData {
  sortOrder: number;
  status: PublishStatus;
  icon?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CmsProjectRecord extends PortfolioProject {
  sortOrder: number;
  liveUrl?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CmsClientRecord extends ClientRecord {
  sortOrder: number;
  status: PublishStatus;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CmsArticleRecord extends Omit<ArticleData, 'status'> {
  status: ArticleStatus;
  sortOrder: number;
  featuredOnHome?: boolean;
  tags?: string[];
  scheduledPublishAt?: string;
  articleUpdatedAt?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface TestimonialRecord {
  id: string;
  clientName: string;
  designation: string;
  company: string;
  quote: string;
  rating?: number;
  clientLogo?: string;
  featured: boolean;
  visible: boolean;
  sortOrder: number;
  status: PublishStatus;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface PageSectionRecord {
  id: string;
  type: string;
  label: string;
  enabled: boolean;
  order: number;
  content: Record<string, unknown>;
}

export interface PageRecord {
  slug: string;
  title: string;
  description: string;
  status: PublishStatus;
  sections: PageSectionRecord[];
  seoTitle: string;
  seoDescription: string;
  canonicalUrl?: string;
  ogImage?: string;
  updatedBy?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface HomepageSectionVisibility {
  hero: boolean;
  about: boolean;
  clients: boolean;
  services: boolean;
  featuredWork: boolean;
  process: boolean;
  whyBrandYatra: boolean;
  insights: boolean;
  cta: boolean;
  testimonials?: boolean;
}

export interface AnnouncementBarConfig {
  enabled: boolean;
  text: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export interface ProcessStageConfig {
  number: string;
  phase: string;
  title: string;
  description: string;
  icon: 'search' | 'compass' | 'pen' | 'trending';
}

export interface GlobalSiteSettings {
  brandName: string;
  tagline: string;
  headerCta: string;
  footerDescription: string;
  copyrightName: string;
  contact: {
    email: string;
    phone: string;
    location: string;
  };
  socials: Record<string, string>;
  announcementBar?: AnnouncementBarConfig;
}

export interface HomepageConfig {
  sectionVisibility: HomepageSectionVisibility;
  hero: {
    kicker: string;
    headlineLine1Highlight: string;
    headlineLine1Rest: string;
    headlineLine2Prefix: string;
    headlineLine2Highlight: string;
    headlineLine3: string;
    description: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
    secondaryCtaHref: string;
    imageDesktop: string;
    imageMobile: string;
    marqueeLabel: string;
    stats: HeroStat[];
  };
  about: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    description: string;
    image: string;
    imageAlt: string;
    ctaLabel: string;
    pillars: { title: string; text: string }[];
  };
  clients: {
    eyebrow: string;
    headingPrefix: string;
    headingMuted: string;
    intro: string;
  };
  servicesSection: {
    eyebrow: string;
    headingLine1: string;
    headingLine2Prefix: string;
    headingLine2Highlight: string;
    intro: string;
  };
  workSection: {
    eyebrow: string;
    headingLine1: string;
    headingLine2Prefix: string;
    headingLine2Highlight: string;
    ctaLabel: string;
  };
  processSection: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    intro: string;
    stages: ProcessStageConfig[];
  };
  whySection: {
    eyebrow: string;
    headingLine1: string;
    headingLine2Prefix: string;
    headingLine2Highlight: string;
    intro: string;
    image: string;
    imageAlt: string;
    benefits: WhyBenefit[];
  };
  insightsSection: {
    eyebrow: string;
    headingLine1: string;
    headingLine2: string;
    ctaLabel: string;
  };
  ctaSection: {
    headingLine1: string;
    headingLine2: string;
    description: string;
    primaryCtaLabel: string;
    secondaryCtaLabel: string;
  };
}

export interface AboutPageConfig {
  heroEyebrow: string;
  heroLines: [string, string, string];
  heroHighlightPhrase: string;
  heroDescription: string;
  heroImage: string;
  heroImageAlt: string;
  storyEyebrow: string;
  storyHeadingLines: [string, string];
  storyLead: string;
  storyImage: string;
  storyImageAlt: string;
  storyHighlights: { title: string; detail: string; icon: 'store' | 'budget' | 'trending' }[];
  philosophyEyebrow: string;
  philosophyHeadingLine1: string;
  philosophyHeadingLine2Prefix: string;
  philosophyHeadingLine2Highlight: string;
  philosophyIntro: string;
  beliefValues: { number: string; title: string; description: string }[];
  expertiseEyebrow: string;
  expertiseHeadingLines: [string, string];
  expertiseIntro: string;
  approachEyebrow: string;
  approachHeadingLines: [string, string];
  approachIntro: string;
  peopleEyebrow: string;
  peopleHeadingLines: [string, string];
  peopleIntro: string;
  peopleImage: string;
  peopleImageAlt: string;
  peopleCaptionLeft: string;
  peopleCaptionRight: string;
  commitmentHeadingLine1: string;
  commitmentHeadingLine2Prefix: string;
  commitmentHeadingLine2Highlight: string;
  commitmentCopy: string;
  ctaHeadingLines: [string, string];
  ctaCopy: string;
}

export interface ProcessPageConfig {
  heroEyebrow: string;
  heroLines: [string, string, string];
  heroDescription: string;
  phasesEyebrow: string;
  phasesHeadingLines: [string, string];
  phasesIntro: string;
  phases: {
    number: string;
    title: string;
    subtitle: string;
    summary: string;
    deliverables: string[];
  }[];
  standardsEyebrow: string;
  standardsHeadingLine1: string;
  standardsHeadingLine2Prefix: string;
  standardsHeadingLine2Highlight: string;
  standards: { number: string; title: string; description: string }[];
  ctaEyebrow: string;
  ctaHeadingLines: [string, string];
}

export interface NavigationConfig {
  headerItems: NavItem[];
  footerQuickLinks: { label: string; href: string }[];
}

export interface RouteSeoEntry {
  title: string;
  description: string;
  ogImage?: string;
  canonicalUrl?: string;
}

export interface SeoConfig {
  defaultOgImage: string;
  routes: Record<string, RouteSeoEntry>;
}

export interface LegalDocumentConfig {
  eyebrow: string;
  title: string;
  intro: string;
  sections: { heading: string; paragraphs: string[] }[];
}

export interface LegalBundleConfig {
  'privacy-policy': LegalDocumentConfig;
  terms: LegalDocumentConfig;
  'cookie-policy': LegalDocumentConfig;
}

export interface SiteConfigBundle {
  global: GlobalSiteSettings;
  homepage: HomepageConfig;
  about: AboutPageConfig;
  process: ProcessPageConfig;
  navigation: NavigationConfig;
  seo: SeoConfig;
  legal: LegalBundleConfig;
}

export type SiteConfigKey = keyof SiteConfigBundle;

export const SITE_CONFIG_KEYS: readonly SiteConfigKey[] = [
  'global',
  'homepage',
  'about',
  'process',
  'navigation',
  'seo',
  'legal',
] as const;

export interface SiteConfigDocument<K extends SiteConfigKey = SiteConfigKey> {
  docKey: K;
  payload: SiteConfigBundle[K];
  updatedBy?: string;
  updatedAtMs?: number;
}

export interface SiteConfigDraftDocument<K extends SiteConfigKey = SiteConfigKey> {
  docKey: K;
  payload: SiteConfigBundle[K];
  updatedBy: string;
  updatedAtMs?: number;
}

export interface PageDraftDocument {
  slug: string;
  title: string;
  description: string;
  sections: PageSectionRecord[];
  seoTitle: string;
  seoDescription: string;
  canonicalUrl?: string;
  ogImage?: string;
  updatedBy: string;
  updatedAtMs?: number;
}

export interface LeadRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  service: string;
  budget: string;
  projectDetails: string;
  privacyConsent: boolean;
  source: 'contact_page' | 'lets_talk_modal';
  status: LeadStatus;
  notes: string;
  emailDelivered: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface MediaAssetRecord {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  cloudinaryPublicId?: string;
  cloudinaryType?: 'upload' | 'private' | 'authenticated';
  resourceType?: 'image' | 'video' | 'raw' | 'auto';
  visibility?: 'published' | 'draft';
  altText: string;
  contentType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  format?: string;
  folder: string;
  uploadedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type ActivityAction =
  | 'create'
  | 'update'
  | 'save_draft'
  | 'publish'
  | 'schedule'
  | 'unpublish'
  | 'delete'
  | 'invite'
  | 'role_change'
  | 'activate'
  | 'deactivate'
  | 'seed'
  | 'media_upload'
  | 'media_delete';

export type ActivityEntityType =
  | 'site_config'
  | 'page'
  | 'service'
  | 'project'
  | 'article'
  | 'client'
  | 'testimonial'
  | 'lead'
  | 'media'
  | 'admin'
  | 'admin_invite'
  | 'system';

export interface ActivityLogRecord {
  id?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: ActivityAction;
  entityType: ActivityEntityType;
  entityId: string;
  summary: string;
  timestampMs?: number;
}

export interface SeedMetaRecord {
  seededAtMs: number;
  seededBy: string;
  version: number;
  counts: {
    siteConfig: number;
    pages: number;
    services: number;
    projects: number;
    articles: number;
    clients: number;
    testimonials: number;
  };
}
