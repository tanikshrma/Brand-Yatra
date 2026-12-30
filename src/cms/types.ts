import type { ArticleData } from '../data/articles';
import type { ClientRecord } from '../data/clients';
import type { PortfolioProject } from '../data/projects';
import type { ServicePageData } from '../data/services';
import type { HeroStat, NavItem, WhyBenefit } from '../data/site';

export type PublishStatus = 'draft' | 'published';
export type AdminRole = 'super_admin' | 'editor';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'archived';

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

export interface AdminInviteRecord {
  email: string;
  displayName: string;
  role: AdminRole;
  active: boolean;
  invitedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CmsServiceRecord extends ServicePageData {
  sortOrder: number;
  status: PublishStatus;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CmsProjectRecord extends PortfolioProject {
  sortOrder: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CmsClientRecord extends ClientRecord {
  sortOrder: number;
  status: PublishStatus;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface CmsArticleRecord extends ArticleData {
  sortOrder: number;
  featuredOnHome?: boolean;
  articleUpdatedAt?: string;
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
  cloudinaryPublicId: string;
  cloudinaryType: 'upload' | 'private' | 'authenticated';
  visibility: 'published' | 'draft';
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
