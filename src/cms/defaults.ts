import { ARTICLES_DATA } from '../data/articles.ts';
import { CLIENTS_DATA } from '../data/clients.ts';
import { BRAND_IMAGES } from '../data/images.ts';
import { PROJECTS_DATA } from '../data/projects.ts';
import { SERVICES_LIST } from '../data/services.ts';
import {
  HERO_STATS,
  INSIGHTS_ARTICLES,
  NAV_ITEMS,
  SITE_CONFIG,
  WHY_BENEFITS,
} from '../data/site.ts';
import type {
  CmsArticleRecord,
  CmsClientRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  SiteConfigBundle,
} from './types.ts';

export const DEFAULT_SITE_CONFIG: SiteConfigBundle = {
  global: {
    brandName: SITE_CONFIG.brandName,
    tagline: SITE_CONFIG.tagline,
    headerCta: SITE_CONFIG.headerCta,
    footerDescription: SITE_CONFIG.footerDescription,
    copyrightName: SITE_CONFIG.brandName,
    contact: { ...SITE_CONFIG.contact },
    socials: { ...SITE_CONFIG.socials },
  },
  homepage: {
    sectionVisibility: {
      hero: true,
      about: true,
      clients: true,
      services: true,
      featuredWork: true,
      process: true,
      whyBrandYatra: true,
      insights: true,
      cta: true,
    },
    hero: {
      kicker: 'BRAND YATRA — DIGITAL GROWTH FOR STARTUPS & BRANDS',
      headlineLine1Highlight: 'YOUR',
      headlineLine1Rest: 'BRAND.',
      headlineLine2Prefix: 'OUR',
      headlineLine2Highlight: 'STRATEGY.',
      headlineLine3: 'LIMITLESS POSSIBILITIES.',
      description:
        'Practical branding, websites and digital marketing built to help startups and growing brands stand out, earn trust and win customers.',
      primaryCtaLabel: 'Start a Project',
      secondaryCtaLabel: 'Explore Selected Work',
      secondaryCtaHref: '/work',
      imageDesktop: BRAND_IMAGES.home.heroWide,
      imageMobile: BRAND_IMAGES.home.heroMobile,
      marqueeLabel: 'TRUSTED BY GROWING BRANDS',
      stats: HERO_STATS.map((item) => ({ ...item })),
    },
    about: {
      eyebrow: 'WHO WE ARE',
      headingLine1: 'Growing brands deserve',
      headingLine2: 'big-brand presence.',
      description:
        'We help startups and local businesses look sharp online, build customer trust and turn attention into steady inquiries.',
      image: BRAND_IMAGES.home.aboutStudio,
      imageAlt:
        'Brand Yatra modern creative agency studio with black-framed glass partitions and travertine meeting table',
      ctaLabel: 'Discover Our Story',
      pillars: [
        {
          title: 'Made for Startups & Founders',
          text: 'Tailored for startups, shops, clinics, cafes and service founders.',
        },
        {
          title: 'Practical, Honest Pricing',
          text: 'Focused deliverables without bloated agency retainers.',
        },
        {
          title: 'Built for Real Inquiries',
          text: 'Design and marketing that drive calls, visits and sales.',
        },
      ],
    },
    clients: {
      eyebrow: 'TRUSTED PARTNERSHIPS',
      headingPrefix: "Brands we've",
      headingMuted: 'worked with.',
      intro:
        'From neighborhood cafes and bespoke ateliers to healthcare clinics and industrial manufacturers—we help ambitious brands look sharper and grow faster.',
    },
    servicesSection: {
      eyebrow: 'WHAT WE DO',
      headingLine1: 'Everything your business needs.',
      headingLine2Prefix: 'All under',
      headingLine2Highlight: 'one roof.',
      intro:
        'Clear, results-focused services tailored for startups and ambitious brands—from brand identity and web builds to performance marketing.',
    },
    workSection: {
      eyebrow: 'SELECTED WORK',
      headingLine1: 'Ideas made visible.',
      headingLine2Prefix: 'Creativity made',
      headingLine2Highlight: 'impactful.',
      ctaLabel: 'View All Projects',
    },
    processSection: {
      eyebrow: 'HOW WE WORK',
      headingLine1: 'FROM IDEAS TO IMPACT.',
      headingLine2: 'EVERY STEP MATTERS.',
      intro:
        'A clear four-stage workflow designed for busy founders—so you always know what happens next, what you receive and how it drives growth.',
      stages: [
        {
          number: '01',
          phase: 'Audit & Clarity',
          title: 'DISCOVER',
          description:
            'We learn your business, local market and the exact customers you want to attract before making a single design decision.',
          icon: 'search',
        },
        {
          number: '02',
          phase: 'Roadmap & Scope',
          title: 'STRATEGIZE',
          description:
            'We turn insights into a practical, budget-smart plan—focused strictly on channels and deliverables that bring results.',
          icon: 'compass',
        },
        {
          number: '03',
          phase: 'Design & Build',
          title: 'CREATE',
          description:
            'We craft your brand identity, website and campaign creatives so your business looks unmistakable and earns instant trust.',
          icon: 'pen',
        },
        {
          number: '04',
          phase: 'Launch & Scale',
          title: 'GROW',
          description:
            'We launch smoothly, track real inquiries and refine campaigns continuously to build steady, compounding business growth.',
          icon: 'trending',
        },
      ],
    },
    whySection: {
      eyebrow: 'WHY BRAND YATRA',
      headingLine1: 'Built for founders.',
      headingLine2Prefix: 'Made for',
      headingLine2Highlight: 'real growth.',
      intro: 'No confusing agency jargon—just clear work that helps your business grow.',
      image: BRAND_IMAGES.home.advantageStudioChair,
      imageAlt:
        'Modern creative studio bathed in natural sunlight featuring a sculptural yellow armchair',
      benefits: WHY_BENEFITS.map((item) => ({ ...item })),
    },
    insightsSection: {
      eyebrow: 'INSIGHTS & GUIDES',
      headingLine1: 'Simple guides.',
      headingLine2: 'Smarter business growth.',
      ctaLabel: 'Explore All Insights',
    },
    ctaSection: {
      headingLine1: 'READY TO GROW',
      headingLine2: 'YOUR BUSINESS?',
      description:
        "Need a website, stronger brand identity or more local leads? Tell us your goals and we'll share a practical plan.",
      primaryCtaLabel: 'Start Your Project',
      secondaryCtaLabel: 'About Brand Yatra',
    },
  },
  about: {
    heroEyebrow: 'ABOUT BRAND YATRA',
    heroLines: ["WE DON'T JUST", 'BUILD BRANDS.', 'WE BUILD'],
    heroHighlightPhrase: "WHAT'S NEXT.",
    heroDescription:
      'Practical branding, websites and digital marketing built for startups and growing brands ready to stand out.',
    heroImage: '/images/home/about-glass-studio.jpg',
    heroImageAlt:
      'Brand Yatra contemporary creative studio interior with black-framed glass partitions and travertine meeting table',
    storyEyebrow: 'OUR STORY',
    storyHeadingLines: ['Every great journey', 'begins with an idea.'],
    storyLead:
      'Startups and growing brands deserve the same sharp design and smart marketing as big names — without agency jargon or inflated budgets.',
    storyImage: '/images/services/graphic-design-editorial.jpg',
    storyImageAlt:
      'Creative director studio desk with layout proportion sketchbook, scale ruler and tactile brand color swatches',
    storyHighlights: [
      {
        title: 'Built for startups & local brands',
        detail: 'Startups, shops, cafes, clinics and growing service founders.',
        icon: 'store',
      },
      {
        title: 'Clear, honest budgets',
        detail: 'Practical packages without enterprise retainers or hidden fees.',
        icon: 'budget',
      },
      {
        title: 'Focused on real results',
        detail: 'More calls, inquiries and customers — not just pretty slides.',
        icon: 'trending',
      },
    ],
    philosophyEyebrow: 'OUR PHILOSOPHY',
    philosophyHeadingLine1: 'Good design gets attention.',
    philosophyHeadingLine2Prefix: 'Great thinking',
    philosophyHeadingLine2Highlight: 'creates impact.',
    philosophyIntro:
      'Every rupee and every design choice should help your business attract better customers.',
    beliefValues: [
      {
        number: '01',
        title: 'Think Strategically',
        description:
          'Start with your business goals, local market and real customer needs.',
      },
      {
        number: '02',
        title: 'Create With Purpose',
        description: 'Clean design and clear messaging that makes people trust you fast.',
      },
      {
        number: '03',
        title: 'Build For People',
        description:
          'Simple, mobile-friendly websites and ads built for everyday customers.',
      },
      {
        number: '04',
        title: 'Grow Together',
        description:
          'Direct communication, honest updates and long-term business support.',
      },
    ],
    expertiseEyebrow: 'OUR EXPERTISE',
    expertiseHeadingLines: ['One creative partner.', 'Every digital possibility.'],
    expertiseIntro:
      'Everything your business needs online — handled smoothly under one roof.',
    approachEyebrow: 'OUR APPROACH',
    approachHeadingLines: ['From the first conversation', 'to the final detail.'],
    approachIntro: 'A simple, step-by-step workflow built for busy founders who want clarity.',
    peopleEyebrow: 'OUR PEOPLE',
    peopleHeadingLines: ['Different minds.', 'One shared ambition.'],
    peopleIntro:
      'You work directly with the designers, developers and marketers building your brand — no layers, no delays.',
    peopleImage: '/images/about/team-creative-collaboration.jpg',
    peopleImageAlt: 'Inside the Brand Yatra creative studio environment',
    peopleCaptionLeft:
      'Brand Yatra Creative Studio — Strategists, Designers, Technologists & Storytellers',
    peopleCaptionRight: 'Inside Our Studio',
    commitmentHeadingLine1: 'We believe every brand',
    commitmentHeadingLine2Prefix: 'deserves to be',
    commitmentHeadingLine2Highlight: 'remarkable.',
    commitmentCopy:
      'Starting fresh or scaling your local business online — we help you look credible and win customers.',
    ctaHeadingLines: ['READY TO GROW', 'YOUR BUSINESS?'],
    ctaCopy:
      "Tell us what you need — logo, website or leads — and we'll share a clear, practical plan.",
  },
  process: {
    heroEyebrow: 'HOW WE WORK',
    heroLines: ['CLEAR THINKING.', 'DISCIPLINED CRAFT.', 'MEASURABLE GROWTH.'],
    heroDescription:
      'A simple four-step process built for busy founders — clear milestones, zero agency confusion.',
    phasesEyebrow: 'FOUR STAGES OF EXECUTION',
    phasesHeadingLines: ['From first conversation', 'to lasting momentum.'],
    phasesIntro:
      'Start with a single service or a complete launch — every step stays simple, transparent and focused on growth.',
    phases: [
      {
        number: '01',
        title: 'Discover',
        subtitle: 'Your business, customers & goals',
        summary:
          'A quick discovery call to understand your offer, local audience, budget and what matters most right now.',
        deliverables: [
          '1-on-1 founder discovery call',
          'Audience & local competitor check',
          'Website & social channel audit',
          'Clear scope, timeline & pricing',
        ],
      },
      {
        number: '02',
        title: 'Strategize',
        subtitle: 'Simple roadmap, zero guesswork',
        summary:
          'We pick the right brand direction, website pages and ad channels so every rupee goes where it counts.',
        deliverables: [
          'Brand messaging & positioning',
          'Clean website page plan',
          'SEO, Google Ads & Meta Ads plan',
          'Lead & call tracking setup',
        ],
      },
      {
        number: '03',
        title: 'Create',
        subtitle: 'Design, build & launch cleanly',
        summary:
          'We craft your logo, mobile-ready website and ad creatives with fast feedback rounds and zero delays.',
        deliverables: [
          'Logo, brand kit & social templates',
          'Fast, mobile-friendly website',
          'Ad creatives, copy & short reels',
          'Full mobile & speed testing',
        ],
      },
      {
        number: '04',
        title: 'Grow',
        subtitle: 'Track leads & keep improving',
        summary:
          'After launch, we track calls, WhatsApp clicks and form leads — refining campaigns for steady growth.',
        deliverables: [
          'Smooth launch & handover',
          'Verified lead & call tracking',
          'Weekly ad & landing page tweaks',
          'Simple monthly growth reports',
        ],
      },
    ],
    standardsEyebrow: 'WORKING TOGETHER',
    standardsHeadingLine1: 'Built for clarity, speed',
    standardsHeadingLine2Prefix: 'and',
    standardsHeadingLine2Highlight: 'accountability.',
    standards: [
      {
        number: '01',
        title: 'Direct Founder Communication',
        description:
          'Talk directly with the team doing the work — quick replies, plain language and zero agency runaround.',
      },
      {
        number: '02',
        title: 'Clear Milestones & Budgets',
        description:
          'Upfront pricing, clear weekly checkpoints and realistic timelines so you always know what comes next.',
      },
      {
        number: '03',
        title: 'Everything Under One Roof',
        description:
          'Branding, website, social media and ads work together cleanly — no juggling three different freelancers.',
      },
    ],
    ctaEyebrow: 'START YOUR JOURNEY',
    ctaHeadingLines: ['READY TO PUT A CLEAR', 'PROCESS IN MOTION?'],
  },
  navigation: {
    headerItems: NAV_ITEMS.map((item) => ({ ...item })),
    footerQuickLinks: SITE_CONFIG.footerQuickLinks.map((link) => ({ ...link })),
  },
  seo: {
    defaultOgImage: BRAND_IMAGES.home.heroWide,
    routes: {
      '/': {
        title: 'Brand Yatra — Creative Digital Marketing Agency',
        description:
          'Brand Yatra helps startups and growing businesses scale online with practical branding, fast websites, local SEO, social media and lead generation.',
        ogImage: BRAND_IMAGES.home.heroWide,
      },
      '/about': {
        title: 'About Us — Brand Yatra | Creative Digital Marketing Agency',
        description:
          'Meet Brand Yatra — a dedicated branding, web development and digital marketing partner built for startups and growing brands.',
        ogImage: BRAND_IMAGES.about.studioInterior,
      },
      '/work': {
        title: 'Selected Work & Portfolio — Brand Yatra | Creative Digital Agency',
        description:
          'Explore Brand Yatra’s work across branding, websites, digital marketing and creative studio support for startups and growing brands.',
        ogImage: BRAND_IMAGES.home.heroWide,
      },
      '/process': {
        title: 'Our Process — Discover, Strategize, Create & Grow | Brand Yatra',
        description:
          'A simple four-step process—Discover, Strategize, Create and Grow—designed for busy founders and growing teams.',
        ogImage: BRAND_IMAGES.home.heroWide,
      },
      '/insights': {
        title: 'Insights & Journal — Brand Yatra | Startup & Brand Growth Guides',
        description:
          'Simple, practical guides from Brand Yatra on branding, websites, local SEO, social media and paid ads for startups and growing brands.',
        ogImage: '/images/services/graphic-design-editorial.jpg',
      },
      '/contact': {
        title: 'Contact Us — Start a Project | Brand Yatra',
        description:
          'Talk to Brand Yatra about branding, a business website, SEO, Google Ads or social media tailored to your budget.',
        ogImage: BRAND_IMAGES.contact.heroWide,
      },
      '/privacy-policy': {
        title: 'Privacy Policy | Brand Yatra',
        description:
          'Read how Brand Yatra collects, protects and handles project inquiry and contact information.',
      },
      '/terms': {
        title: 'Terms & Conditions | Brand Yatra',
        description:
          'Review the Terms & Conditions governing use of the Brand Yatra website and published creative materials.',
      },
      '/cookie-policy': {
        title: 'Cookie Policy | Brand Yatra',
        description:
          'Learn how Brand Yatra uses minimal technical browser storage for reliable website operation.',
      },
    },
  },
  legal: {
    'privacy-policy': {
      eyebrow: 'LEGAL · PRIVACY POLICY',
      title: 'Privacy Policy',
      intro:
        'Brand Yatra respects your privacy and is committed to handling personal and business contact details transparently and responsibly.',
      sections: [
        {
          heading: '1. Information We Collect',
          paragraphs: [
            'When you submit a project inquiry through our Contact page, we collect the information you voluntarily provide: your full name, email address, optional phone number, optional company or brand name, selected service interest, optional budget range and project details.',
            'Basic technical request metadata (such as IP address) is processed momentarily on our server strictly to prevent automated spam and enforce rate limits.',
          ],
        },
        {
          heading: '2. How We Use Your Information',
          paragraphs: [
            'We use submitted inquiry details solely to review your project requirements, respond to your questions, prepare scope recommendations and communicate with you regarding potential collaboration.',
            'Brand Yatra does not sell, rent or trade personal information to third-party marketers or data brokers.',
          ],
        },
        {
          heading: '3. Email Delivery & Data Security',
          paragraphs: [
            'Project inquiries are validated on our server and transmitted over encrypted HTTPS connections to our configured business inbox via our transactional email provider.',
            'Access to inquiry correspondence is restricted to authorized Brand Yatra team members involved in client communication and project scoping.',
          ],
        },
        {
          heading: '4. Your Rights & Contact',
          paragraphs: [
            `You may request access to, correction of, or deletion of any inquiry details you have shared with us at any time by contacting ${SITE_CONFIG.contact.email}.`,
          ],
        },
      ],
    },
    terms: {
      eyebrow: 'LEGAL · TERMS OF USE',
      title: 'Terms & Conditions',
      intro:
        'These Terms & Conditions govern your access to and use of the Brand Yatra website and its published creative, editorial and service materials.',
      sections: [
        {
          heading: '1. Website Content & Intellectual Property',
          paragraphs: [
            'All text, brand marks, visual design systems, case study documentation and editorial articles published on this website are owned by Brand Yatra or used with permission of respective partner brands.',
            'You may view and share links to public pages for informational purposes, but you may not copy, republish or commercially redistribute website assets without prior written consent.',
          ],
        },
        {
          heading: '2. Project Inquiries & Proposals',
          paragraphs: [
            'Submitting an inquiry through this website does not establish a formal agency-client engagement. Project scopes, deliverables, timelines and commercial terms take effect only upon execution of a mutually agreed written proposal or service agreement.',
          ],
        },
        {
          heading: '3. Accuracy & External Links',
          paragraphs: [
            'We strive to keep all service descriptions and editorial articles accurate and helpful. Any links to external platforms are provided for convenience; Brand Yatra is not responsible for the content or privacy practices of external websites.',
          ],
        },
      ],
    },
    'cookie-policy': {
      eyebrow: 'LEGAL · COOKIE POLICY',
      title: 'Cookie Policy',
      intro:
        'Brand Yatra keeps browser storage minimal and focused on smooth website operation.',
      sections: [
        {
          heading: '1. Essential Technical Operation',
          paragraphs: [
            'Our website uses minimal technical browser features strictly necessary to deliver responsive layouts, remember accessibility preferences (such as reduced-motion settings) and protect inquiry forms against automated abuse.',
          ],
        },
        {
          heading: '2. Managing Browser Preferences',
          paragraphs: [
            'Most web browsers allow you to review, block or clear site storage and cookies through your browser privacy settings at any time.',
            `If you have questions about our privacy or cookie practices, please contact us at ${SITE_CONFIG.contact.email}.`,
          ],
        },
      ],
    },
  },
};

export const DEFAULT_SERVICES: CmsServiceRecord[] = SERVICES_LIST.map((service, index) => ({
  ...service,
  sortOrder: index + 1,
  status: 'published',
}));

export const DEFAULT_PROJECTS: CmsProjectRecord[] = PROJECTS_DATA.map((project, index) => ({
  ...project,
  sortOrder: index + 1,
}));

export const DEFAULT_CLIENTS: CmsClientRecord[] = CLIENTS_DATA.map((client, index) => ({
  ...client,
  sortOrder: index + 1,
  status: client.verified ? 'published' : 'draft',
}));

const homeInsightSlugs = new Set(INSIGHTS_ARTICLES.map((item) => item.slug));

export const DEFAULT_ARTICLES: CmsArticleRecord[] = ARTICLES_DATA.map((article, index) => ({
  ...article,
  sortOrder: index + 1,
  featuredOnHome: homeInsightSlugs.has(article.slug),
}));
