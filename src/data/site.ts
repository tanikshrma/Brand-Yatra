export interface NavItem {
  label: string;
  href: string;
  hasDropdown?: boolean;
}

export interface HeroStat {
  id: string;
  numericValue: number;
  decimals?: number;
  suffix: string;
  label: string;
}

export interface ServiceItem {
  id: string;
  number: string;
  title: string;
  tagline: string;
  description: string;
  serviceTags: string[];
  ctaLabel: string;
  image: string;
  imageAlt: string;
  iconType: 'branding' | 'marketing' | 'web' | 'studio';
}

export interface ProcessStep {
  number: string;
  title: string;
  description: string;
}

export interface WhyBenefit {
  id: string;
  number: string;
  title: string;
  description: string;
  iconType: 'budget' | 'all-in-one' | 'direct' | 'leads';
}

export interface InsightArticle {
  id: string;
  slug: string;
  number: string;
  category: string;
  readTime: string;
  title: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  paragraphs: string[];
  takeaways: string[];
}

export const SITE_CONFIG = {
  brandName: 'Brand Yatra',
  tagline: 'Think Bold. Create Better. Grow Further.',
  headerCta: "Let's Talk Business",
  footerDescription:
    'Practical branding, websites and digital marketing built for startups and growing brands.',
  // Editable contact details configuration — populate verified phone/location/socials when available
  contact: {
    email: 'hello@brandyatra.com',
    phone: '',
    location: '',
  },
  socials: {
    instagram: '',
    linkedin: '',
    youtube: '',
    behance: '',
  } as Record<string, string>,
  footerQuickLinks: [
    { label: 'Home', href: '/' },
    { label: 'About Us', href: '/about' },
    { label: 'Our Work', href: '/work' },
    { label: 'Our Process', href: '/process' },
    { label: 'Insights', href: '/insights' },
    { label: 'Contact Us', href: '/contact' },
  ],
};

export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Services', href: '#services', hasDropdown: true },
  { label: 'Work', href: '/work' },
  { label: 'Process', href: '/process' },
  { label: 'Insights', href: '/insights' },
  { label: 'Contact', href: '/contact' },
];

export const HERO_STATS: HeroStat[] = [
  {
    id: 'projects',
    numericValue: 250,
    decimals: 0,
    suffix: '+',
    label: 'Projects Delivered',
  },
  {
    id: 'brands',
    numericValue: 80,
    decimals: 0,
    suffix: '+',
    label: 'Growing Businesses',
  },
  {
    id: 'experience',
    numericValue: 10,
    decimals: 0,
    suffix: '+',
    label: 'Years Experience',
  },
  {
    id: 'satisfaction',
    numericValue: 4.9,
    decimals: 1,
    suffix: '★',
    label: 'Client Rating',
  },
];

export const SERVICES_DATA: ServiceItem[] = [
  {
    id: 'branding-identity',
    number: '01',
    title: 'Branding & Identity',
    tagline: 'Look credible from day one.',
    description:
      'Logos, packaging and brand kits that make your business look unmistakable.',
    serviceTags: [
      'Logo Design',
      'Visual Identity',
      'Packaging Design',
      'Brand Guidelines',
    ],
    ctaLabel: 'Explore Branding',
    image: '/images/services/branding-identity-craft.jpg',
    imageAlt:
      'Blind-debossed stationery, packaging box and brand color swatches on travertine stone',
    iconType: 'branding',
  },
  {
    id: 'digital-marketing',
    number: '02',
    title: 'Digital Marketing',
    tagline: 'Bring steady customer inquiries.',
    description:
      'Local SEO, Google Ads and Meta Ads built to turn searches into real leads.',
    serviceTags: [
      'Local SEO',
      'Google Ads',
      'Meta Ads',
      'Social Media',
      'Lead Generation',
    ],
    ctaLabel: 'Explore Marketing',
    image: '/images/services/lead-generation-funnel.jpg',
    imageAlt: 'Digital marketing campaign strategy table and funnel planning workspace',
    iconType: 'marketing',
  },
  {
    id: 'website-development',
    number: '03',
    title: 'Website Development',
    tagline: 'Websites built to convert.',
    description:
      'Fast, mobile-ready business websites designed to turn visitors into calls and orders.',
    serviceTags: [
      'Business Websites',
      'E-commerce',
      'UI/UX Design',
      'Landing Pages',
    ],
    ctaLabel: 'Explore Websites',
    image: '/images/services/web-development-workstation.jpg',
    imageAlt: 'Responsive editorial business website displayed on a studio workstation',
    iconType: 'web',
  },
  {
    id: 'creative-studio',
    number: '04',
    title: 'Creative Studio',
    tagline: 'Visuals people stop for.',
    description:
      'Reels, graphics and ad creatives that earn daily attention for your business.',
    serviceTags: [
      'Social Media Creatives',
      'Graphic Design',
      'Reels & Video',
      'Ad Creatives',
    ],
    ctaLabel: 'Explore Creative Studio',
    image: '/images/services/video-motion-studio.jpg',
    imageAlt: 'Cinema camera rig and studio key lighting on a dark production set',
    iconType: 'studio',
  },
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    number: '01',
    title: 'Discover',
    description:
      'We learn your business, local market and what kind of customers you want.',
  },
  {
    number: '02',
    title: 'Strategize',
    description:
      'We create a clear, budget-smart action plan—no fluff, just what works.',
  },
  {
    number: '03',
    title: 'Create',
    description:
      'We design your brand, website and campaigns ready to attract real buyers.',
  },
  {
    number: '04',
    title: 'Grow',
    description:
      'We launch, track real inquiries and optimize continuously for steady growth.',
  },
];

export const WHY_BENEFITS: WhyBenefit[] = [
  {
    id: 'budget',
    number: '01',
    title: 'Startup-friendly budgets',
    description:
      'Clear pricing and practical scopes—no bloated retainers or surprise fees.',
    iconType: 'budget',
  },
  {
    id: 'all-in-one',
    number: '02',
    title: 'Everything under one roof',
    description:
      'Branding, website, social media and ads handled smoothly by one team.',
    iconType: 'all-in-one',
  },
  {
    id: 'direct',
    number: '03',
    title: 'Clear, jargon-free support',
    description:
      'Direct communication, simple updates and quick turnaround times.',
    iconType: 'direct',
  },
  {
    id: 'leads',
    number: '04',
    title: 'Focused on real customers',
    description:
      'Work designed to earn trust, calls and qualified business inquiries.',
    iconType: 'leads',
  },
];

export const INSIGHTS_ARTICLES: InsightArticle[] = [
  {
    id: 'strong-brand-identity-essential',
    slug: 'why-a-strong-brand-identity-matters-more-than-ever',
    number: '01',
    category: 'BRANDING',
    readTime: '5 MIN READ',
    title: 'Why a Strong Brand Identity Matters for Startups',
    excerpt:
      'How a clean logo, consistent colors and clear messaging help new brands earn instant trust.',
    image: '/images/services/graphic-design-editorial.jpg',
    imageAlt:
      'Creative director sketchbook, scale ruler and tactile brand color swatches on travertine',
    paragraphs: [
      'Discover how thoughtful branding builds recognition, trust and repeat customer relationships for startups and growing brands.',
    ],
    takeaways: [
      'Keep your visual identity consistent across signage, packaging, social media and your website.',
    ],
  },
  {
    id: 'performance-marketing-grow-smarter',
    slug: 'building-a-digital-marketing-strategy-that-actually-makes-sense',
    number: '02',
    category: 'DIGITAL MARKETING',
    readTime: '6 MIN READ',
    title: 'A Simple Digital Marketing Plan for Lean Budgets',
    excerpt:
      'How to pick the right channels first so every rupee spent brings real customer inquiries.',
    image: '/images/about/team-creative-collaboration.jpg',
    imageAlt:
      'Strategists and designers collaborating over campaign layouts at an oak studio table',
    paragraphs: [
      'Learn how to focus limited marketing budgets on high-intent channels like Google Search, Meta Ads and local visibility.',
    ],
    takeaways: [
      'Start with one clear offer and track real calls, WhatsApp inquiries or form leads.',
    ],
  },
  {
    id: 'high-converting-business-website',
    slug: 'seo-fundamentals-every-growing-business-should-understand',
    number: '03',
    category: 'SEO',
    readTime: '6 MIN READ',
    title: 'SEO Basics Every Startup Founder Should Know',
    excerpt:
      'Practical steps to help local and online customers find your business first on Google.',
    image: '/images/services/seo-search-architecture.jpg',
    imageAlt:
      'Studio laptop displaying site architecture and organic visibility curve',
    paragraphs: [
      'Understand simple on-page and local SEO foundations that bring free, consistent traffic to your website.',
    ],
    takeaways: [
      'Match page headings and service pages to what your local customers actually search.',
    ],
  },
];
