import { type ClientRecord, getClientById } from './clients.ts';

export type PortfolioCategory =
  | 'Branding'
  | 'Web Development'
  | 'Digital Marketing'
  | 'Social Media'
  | 'Creative Studio';

export type PortfolioFilterCategory = 'All Work' | PortfolioCategory;

export type ProjectStatus = 'draft' | 'published';

export type CoverPresentation = 'artwork' | 'website-scroll' | 'logo-plate';

export interface ProjectVisualItem {
  src: string;
  alt: string;
  caption: string;
  layout: 'wide' | 'split-left' | 'split-right';
  /** Controls how the gallery item is framed: full-bleed 3:2 artwork or scrollable full-page website capture */
  presentation?: 'artwork' | 'website-full';
  /** Optional label displayed in the browser bar for full-page website previews */
  browserLabel?: string;
}

export interface PortfolioProject {
  slug: string;
  number: string;
  title: string;
  /** Matches `id` in `src/data/clients.ts` when linked to a Selected Clients logo */
  clientId: string;
  /** Display client name */
  clientName: string;
  /** Client industry */
  industry: string;
  /** Primary portfolio discipline */
  category: PortfolioCategory;
  /** Disciplines matching services delivered for /work filtering */
  categories: PortfolioCategory[];
  /** Services delivered on this engagement */
  services: string[];
  /** Short editorial project summary */
  description: string;
  /** Primary real work image */
  coverImage: string;
  coverImageAlt: string;
  /** Visual presentation mode for the cover frame */
  coverPresentation: CoverPresentation;
  /** Optional header label shown in browser chrome for website showcases */
  browserLabel?: string;
  /** Case study gallery imagery */
  gallery: ProjectVisualItem[];
  /** Only 'published' records appear publicly on Homepage, /work, /work/[slug], and /sitemap.xml */
  status: ProjectStatus;
  /** Controls visibility in the Homepage Featured Work section (4 projects max) */
  featured: boolean;
  /** Optional explicit sort priority for Homepage Featured Work (lower renders first) */
  featuredOrder?: number;
  /** Optional verified year — omitted unless explicitly confirmed */
  year?: string;
  /** Editorial case study narrative sections */
  overview?: string[];
  challenge?: string;
  scopeOfWork?: string[];
  creativeApproach?: string[];
  deliverables?: string[];
  /** Optional verified outcomes — only displayed when confirmed; never fabricated */
  verifiedOutcomes?: string[];
  seoTitle: string;
  seoDescription: string;
}

export const PORTFOLIO_FILTERS: PortfolioFilterCategory[] = [
  'All Work',
  'Branding',
  'Web Development',
  'Digital Marketing',
  'Social Media',
  'Creative Studio',
];

/**
 * Centralized Brand Yatra Real Portfolio Work Dataset
 *
 * Built exclusively from real Brand Yatra client work visuals under `/public/assets/brandyatra/`.
 * Every title, discipline, visual description and deliverable reflects the actual work created.
 */
export const PROJECTS_DATA: PortfolioProject[] = [
  /* =========================================================================
     01 — CAFE ZOYA | BRAND IDENTITY (Featured on Homepage — Lead)
     ========================================================================= */
  {
    slug: 'cafe-zoya',
    number: '01',
    title: 'Cafe Zoya — Brand Identity',
    clientId: 'cafe-zoya',
    clientName: 'Cafe Zoya',
    industry: 'Specialty Cafe & Hospitality',
    category: 'Branding',
    categories: ['Branding', 'Creative Studio'],
    services: ['Brand Identity', 'Typography & Color System', 'In-Cafe Branding'],
    description:
      'Playful coffee-cup mascot identity, warm earth-and-blush palette, custom MOCHICA and Kenarose typography pairing, and physical cafe signage for Cafe Zoya.',
    coverImage: '/assets/brandyatra/Zoya-cafe-branding.webp',
    coverImageAlt:
      'Cafe Zoya brand identity board displaying logo lockups, color palette, MOCHICA and Kenarose fonts, and cafe interior wall signage',
    coverPresentation: 'artwork',
    gallery: [
      {
        src: '/assets/brandyatra/Zoya-cafe-branding.webp',
        alt: 'Cafe Zoya complete brand identity sheet with coffee brown, charcoal, sage olive and blush pink palette',
        caption:
          'Core identity system uniting the coffee-cup mascot mark, MOCHICA display type, Kenarose script, color swatches and in-cafe signage.',
        layout: 'split-left',
        presentation: 'artwork',
      },
      {
        src: '/assets/brandyatra/Zoya-cafe-social%20media.webp',
        alt: 'Cafe Zoya social media extension translating the brand identity onto Instagram',
        caption:
          'Seamless rollout of the olive-green checkered motif, mascot artwork and menu photography across Cafe Zoya’s Instagram grid.',
        layout: 'split-right',
        presentation: 'artwork',
      },
    ],
    status: 'published',
    featured: true,
    featuredOrder: 2,
    overview: [
      'Cafe Zoya ("Cafe & delicious things...") set out to create an inviting neighborhood coffee spot with a warm, approachable personality that guests recognize the moment they walk through the door.',
      'Brand Yatra designed a complete visual identity built around an expressive steaming coffee-cup mascot, paired with earthy coffee brown, charcoal, sage olive and pastel blush tones that work effortlessly across wall signage, print collateral and digital menus.',
    ],
    challenge:
      'Craft a friendly, high-recall cafe identity that feels fresh and playful on Instagram while holding strong physical presence inside the cafe interior.',
    scopeOfWork: [
      'Mascot Logomark & Secondary Lockups',
      'Four-Tone Brand Color Architecture',
      'MOCHICA & Kenarose Typography Pairing',
      'In-Cafe Wall Signage & Brand Guidelines',
    ],
    creativeApproach: [
      'We paired the bold, retro-warm curves of MOCHICA with the delicate handwritten elegance of Kenarose so headlines feel joyful while sub-lines ("Cafe & delicious things...") stay intimate and personal.',
      'Color lockups were tested across dark charcoal, warm cream, olive green and soft pink backgrounds to ensure the mascot and wordmark stay crisp on signage, cups and social posts alike.',
    ],
    deliverables: [
      'Primary & Secondary Logo Lockups',
      'Color Palette & Typography Guidelines',
      'Cafe Interior Signage Applications',
      'Digital & Print Brand Identity Sheet',
    ],
    seoTitle: 'Cafe Zoya Brand Identity Case Study | Brand Yatra',
    seoDescription:
      'Explore Brand Yatra’s brand identity design for Cafe Zoya featuring mascot lockups, MOCHICA & Kenarose typography, color system and cafe signage.',
  },

  /* =========================================================================
     02 — CARDINAL SEA VILLA GOA | LUXURY HOSPITALITY WEBSITE (Featured)
     ========================================================================= */
  {
    slug: 'cardinal-sea-villa-goa',
    number: '02',
    title: 'Cardinal Sea Villa Goa',
    clientId: 'cardinal-sea-villa-goa',
    clientName: 'Cardinal Sea Villa Goa',
    industry: 'Luxury Hospitality & Villa Stays',
    category: 'Web Development',
    categories: ['Web Development', 'Branding'],
    services: ['Hospitality Website Design', 'Direct Booking UX', 'Editorial Copy & Layout'],
    description:
      'Editorial direct-booking website for a private hilltop sea-view villa in Nerul, North Goa—highlighting panoramic Arabian Sea vistas, four suites and poolside living.',
    coverImage: '/assets/brandyatra/Cardinal-Website.webp',
    coverImageAlt:
      'Cardinal Sea Villa Goa luxury hospitality website showing Above the Noise Beyond the Crowd hero and hilltop sea views',
    coverPresentation: 'website-scroll',
    browserLabel: 'CARDINAL SEA VILLA GOA · HOSPITALITY WEBSITE',
    gallery: [
      {
        src: '/assets/brandyatra/Cardinal-Website.webp',
        alt: 'Full-page website design for Cardinal Sea Villa Goa showcasing location, suites, private pool and direct reservation inquiry',
        caption:
          'Full desktop web experience for Cardinal Sea Villa Goa: hilltop positioning, 4 suite previews, private 22×15 ft pool showcase and live reservation inquiry.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'CARDINAL SEA VILLA GOA · FULL WEBSITE PREVIEW',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'Perched on a quiet hilltop in Nerul just minutes from Candolim Beach, Cardinal Sea Villa Goa offers rare serenity alongside quick access to North Goa’s coast and dining.',
      'Brand Yatra designed an editorial hospitality website in deep midnight navy, warm sand and gold that captures the calm hilltop atmosphere and guides travelers straight toward checking dates and booking their stay.',
    ],
    challenge:
      'Position a private 4-bedroom North Goa villa as an exclusive hilltop sanctuary while making room exploration, location clarity and direct reservation inquiries effortless.',
    scopeOfWork: [
      'Hospitality Website UI & Visual Direction',
      'Location Storytelling & Hilltop Highlighting',
      '4-Bedroom Suite Gallery & Amenities Architecture',
      'Direct Reservation Inquiry & Live Availability Section',
    ],
    creativeApproach: [
      'We structured the page like a luxury travel story: opening with "Above the Noise. Beyond the Crowd.", contrasting Candolim’s energy with Nerul’s serenity, and showcasing panoramic Arabian Sea views before introducing each suite.',
      'Every suite card (Sex on the Beach, Feeling Tip’Sea, Bikinis & Martinis and Tequila Sunrise) and the illuminated 22×15 ft private pool lead naturally into the "Book Your Sanctuary" inquiry and calendar block.',
    ],
    deliverables: [
      'Custom Responsive Hospitality Website',
      'Editorial Suite & Lifestyle Showcase Layouts',
      'Direct Inquiry Form & Live Availability Integration Layout',
      'Luxury Navy, Cream & Gold Digital Design System',
    ],
    seoTitle: 'Cardinal Sea Villa Goa — Luxury Hospitality Website | Brand Yatra',
    seoDescription:
      'See how Brand Yatra designed Cardinal Sea Villa Goa’s direct-booking hospitality website highlighting hilltop sea views, suites and poolside living.',
  },

  /* =========================================================================
     03 — YUKTI HERBS | PRODUCT PACKAGING (Featured)
     ========================================================================= */
  {
    slug: 'yukti-herbs-packaging',
    number: '03',
    title: 'Yukti Herbs — Product Packaging',
    clientId: 'yukti-herbs',
    clientName: 'Yukti Herbs',
    industry: 'Ayurveda & Natural Wellness',
    category: 'Branding',
    categories: ['Branding', 'Creative Studio'],
    services: ['Packaging Label System', 'Botanical Product Styling', 'Brand Presentation'],
    description:
      'Clean Ayurvedic supplement bottle label architecture and sunlit botanical product photography across Yukti Herbs’ wellness formulations.',
    coverImage: '/assets/brandyatra/yukti-hurbs-packaging.webp',
    coverImageAlt:
      'Yukti Herbs Ayurvedic supplement bottles including Livo Revivor, Curcumin, Ano Savior, Chitrakadi Vati, Arjuna and Brahmi arranged on stone pedestals with fresh herbs',
    coverPresentation: 'artwork',
    gallery: [
      {
        src: '/assets/brandyatra/yukti-hurbs-packaging.webp',
        alt: 'Yukti Herbs white Ayurvedic supplement bottle family photographed with natural stone and green foliage',
        caption:
          'Unified bottle label system across Livo Revivor, Curcumin (Haridra), Ano Savior, Chitrakadi Vati, Arogyavardhini Vati, Arjuna and Brahmi.',
        layout: 'split-left',
        presentation: 'artwork',
      },
      {
        src: '/assets/brandyatra/Yukti-hurbs-Website.webp',
        alt: 'Yukti Herbs e-commerce and Ayurveda hospital website carrying the same wellness visual language',
        caption:
          'The same clean, clinical-meets-botanical identity carried directly into Yukti Herbs’ digital storefront.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'YUKTI HERBS · WEBSITE ROLLOUT',
      },
    ],
    status: 'published',
    featured: true,
    featuredOrder: 3,
    overview: [
      'Yukti Herbs ("Ingenious by nature") offers a broad range of classical and proprietary Ayurvedic formulations—from Livo Revivor and Curcumin (Haridra) to Chitrakadi Vati, Arjuna and Brahmi.',
      'Brand Yatra shaped a cohesive bottle packaging presentation and sunlit botanical art direction that gives every formulation clinical clarity while celebrating pure natural ingredients.',
    ],
    challenge:
      'Create a recognizable, trustworthy packaging look that differentiates dozens of Ayurvedic supplements cleanly on retail shelves and e-commerce product pages.',
    scopeOfWork: [
      'Ayurvedic Supplement Label Architecture',
      'Product Line Color Coding & Legibility System',
      'Botanical Hero Product Photography Direction',
      'E-Commerce & Campaign Visual Assets',
    ],
    creativeApproach: [
      'Crisp white cylindrical containers paired with clean brand crests, clear formulation names and color-coded accent bands make each supplement easy to identify at a glance.',
      'Natural stone surfaces, fresh green herbs and soft daylight photography reinforce Yukti Herbs’ authentic Ayurvedic roots without cluttered ornamental graphics.',
    ],
    deliverables: [
      'Multi-SKU Supplement Label System',
      'Hero Botanical Product Photography Suite',
      'Brand Tagline & Shelf Presentation Guidelines',
      'Storefront & Campaign Product Visuals',
    ],
    seoTitle: 'Yukti Herbs Product Packaging & Art Direction | Brand Yatra',
    seoDescription:
      'Discover Brand Yatra’s Ayurvedic supplement bottle packaging system and botanical product photography for Yukti Herbs.',
  },

  /* =========================================================================
     04 — TAILORED BY PANKAJ | SOCIAL MEDIA CAMPAIGN (Featured)
     ========================================================================= */
  {
    slug: 'tailored-by-pankaj-social',
    number: '04',
    title: 'Tailored By Pankaj — Social Media',
    clientId: 'tailored-by-pankaj',
    clientName: 'Tailored By Pankaj',
    industry: 'Bespoke Menswear & Tailoring',
    category: 'Social Media',
    categories: ['Social Media', 'Creative Studio'],
    services: ['Festive Story Campaigns', 'Concept Art Direction', 'Social Media Creatives'],
    description:
      'Witty, craft-led festive Instagram Stories for @pankajtailoring—reimagining Indian occasions through sewing machines, tailor scissors, thread spools and needlework.',
    coverImage: '/assets/brandyatra/pankaj%20tailor%20social%20media.webp',
    coverImageAlt:
      'Tailored By Pankaj Instagram Stories showcase featuring Maha Shivratri sewing machine, Friendship Day scissors, Independence Day tricolor thread spools and Vishwakarma Day button craft',
    coverPresentation: 'artwork',
    gallery: [
      {
        src: '/assets/brandyatra/pankaj%20tailor%20social%20media.webp',
        alt: 'Four bespoke tailoring-themed festive Instagram Stories created for @pankajtailoring',
        caption:
          'Seasonal Instagram Story series for @pankajtailoring: Maha Shivratri, Friendship Day, Independence Day and Vishwakarma Day—each grounded in tailoring tools.',
        layout: 'split-left',
        presentation: 'artwork',
      },
      {
        src: '/assets/brandyatra/Pankaj-Tailor-website.webp',
        alt: 'Pankaj Tailor bespoke menswear website extending the brand story online',
        caption:
          'Digital destination connecting social followers directly to Pankaj Tailor’s bespoke menswear consultations at Elante Mall, Chandigarh.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'PANKAJ TAILOR · BESPOKE MENSWEAR WEBSITE',
      },
    ],
    status: 'published',
    featured: true,
    featuredOrder: 4,
    overview: [
      'Most festive brand posts rely on generic greeting templates that audiences tap right past. For Tailored By Pankaj (@pankajtailoring), every single story needed to celebrate the art of bespoke tailoring.',
      'Brand Yatra conceptualized a signature series of minimal visual puns and craft-driven Instagram Stories—turning everyday tailoring tools into memorable festive storytelling.',
    ],
    challenge:
      'Keep Tailored By Pankaj top-of-mind year-round on Instagram through festive creatives that feel uniquely ownable to a bespoke menswear atelier.',
    scopeOfWork: [
      'Monthly Festive & Moment-Marketing Concepts',
      'Custom Visual Metaphors Using Tailoring Tools',
      'Instagram Story & Feed Creative Production',
      'Consistent @pankajtailoring Handle & Logo Framing',
    ],
    creativeApproach: [
      'Every greeting starts with a tool from the tailor’s table: a sewing machine stitching Lord Shiva’s trident for Maha Shivratri, scissors paired with a smiling yellow measuring tape for Friendship Day, saffron-white-green thread spools for Independence Day, and button-and-needle craftsmanship for Vishwakarma Day.',
      'Clean typography and uncluttered vertical framing make each story immediately readable and shareable on mobile screens.',
    ],
    deliverables: [
      'Festive Instagram Story Series (@pankajtailoring)',
      'Concept-Driven Tailoring Visual Templates',
      'Consistent Handle & Mark Placement System',
      'Year-Round Occasion Creative Direction',
    ],
    seoTitle: 'Tailored By Pankaj — Social Media Campaign | Brand Yatra',
    seoDescription:
      'Explore Brand Yatra’s craft-driven festive Instagram Stories and visual storytelling for Tailored By Pankaj (@pankajtailoring).',
  },

  /* =========================================================================
     05 — ELEKTRON INDIA | INDUSTRIAL E-COMMERCE WEBSITE
     ========================================================================= */
  {
    slug: 'elektron',
    number: '05',
    title: 'ELEKTRON India — E-Commerce Website',
    clientId: 'elektron',
    clientName: 'ELEKTRON',
    industry: 'Automotive & Industrial Battery Equipment',
    category: 'Web Development',
    categories: ['Web Development', 'Digital Marketing'],
    services: ['Industrial E-Commerce Website', 'Product Catalogue UX', 'Brochure & Search Integration'],
    description:
      'Structured B2B and D2C e-commerce platform for ELEKTRON India—showcasing multi-battery chargers, load testers and auto-electrical test benches with transparent pricing.',
    coverImage: '/assets/brandyatra/elektron-website.webp',
    coverImageAlt:
      'ELEKTRON India automotive and industrial battery charger e-commerce website featuring product categories, trending models and corporate overview',
    coverPresentation: 'website-scroll',
    browserLabel: 'ELEKTRON INDIA · INDUSTRIAL E-COMMERCE',
    gallery: [
      {
        src: '/assets/brandyatra/elektron-website.webp',
        alt: 'Full-page e-commerce website design for ELEKTRON India showing category grid, MX-series battery chargers, About section and testimonials',
        caption:
          'Complete ELEKTRON India web storefront: top search bar, downloadable brochure, 5 product categories, Trending Products with cart controls and customer testimonials.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'ELEKTRON INDIA · FULL WEBSITE PREVIEW',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'Established in 2016, ELEKTRON India manufactures and exports automotive, 2-wheeler and industrial battery charging and testing equipment supplied to workshops, transport corporations and defense units nationwide.',
      'Brand Yatra designed a clear, industrial blue-and-white e-commerce experience that organizes technical equipment categories cleanly while enabling direct online ordering and brochure downloads.',
    ],
    challenge:
      'Transform a technical industrial equipment catalog into a modern, approachable online store where workshop owners, fleet buyers and distributors can compare models and order with confidence.',
    scopeOfWork: [
      'E-Commerce Storefront & Category Architecture',
      'Header Product Search & Brochure Download UX',
      'Model Cards With Ratings, Pricing & Cart Actions',
      'Corporate Trust Sections & Nationwide Testimonials',
    ],
    creativeApproach: [
      'We led immediately with live search, a one-click brochure download and visual category cards—Multi Battery Chargers, 2Wheeler Battery Chargers, Fast Battery Chargers, Battery Load Testers and Auto Electrical Test Bench.',
      'Trending Product cards highlight flagship micro-controller models (MODEL PBT 7, Model MX10+, Model MX20+, Model MX50+) with crisp photography, transparent INR pricing and direct Add to Cart buttons.',
    ],
    deliverables: [
      'Responsive Industrial E-Commerce Website',
      'Category & Product Card UI System',
      'Corporate Capabilities & Why Choose Us Layouts',
      'Direct Cart, Search & Brochure Download Flow',
    ],
    seoTitle: 'ELEKTRON India — Industrial E-Commerce Website | Brand Yatra',
    seoDescription:
      'See how Brand Yatra built ELEKTRON India’s industrial battery charger e-commerce website, category UX and product catalogue.',
  },

  /* =========================================================================
     06 — CAFE ZOYA | SOCIAL MEDIA CONTENT
     ========================================================================= */
  {
    slug: 'cafe-zoya-social-media',
    number: '06',
    title: 'Cafe Zoya — Social Media',
    clientId: 'cafe-zoya',
    clientName: 'Cafe Zoya',
    industry: 'Specialty Cafe & Hospitality',
    category: 'Social Media',
    categories: ['Social Media', 'Digital Marketing', 'Creative Studio'],
    services: ['Instagram Grid Art Direction', 'Menu & Promo Creatives', 'Launch Announcements'],
    description:
      'Cohesive Instagram grid system for Cafe Zoya combining olive-green checkered borders, iced coffee summer promos, food photography and mascot launch posts.',
    coverImage: '/assets/brandyatra/Zoya-cafe-social%20media.webp',
    coverImageAlt:
      'Cafe Zoya Instagram social media feed and promotional graphics featuring iced coffee, pizza, fries and We Are Open mascot announcement',
    coverPresentation: 'artwork',
    gallery: [
      {
        src: '/assets/brandyatra/Zoya-cafe-social%20media.webp',
        alt: 'Cafe Zoya Instagram grid showcasing checkered frames, seasonal coffee treats and pizza graphics',
        caption:
          'Coordinated Instagram grid mixing latte and fries photography with playful illustrated menu posts ("HAVE A SLICE DAY!", "YOUR CHILLED SUMMER TREAT IS HERE").',
        layout: 'split-left',
        presentation: 'artwork',
      },
      {
        src: '/assets/brandyatra/Zoya-cafe-branding.webp',
        alt: 'Cafe Zoya foundational brand identity guidelines powering the social feed',
        caption:
          'Grounded directly in Cafe Zoya’s MOCHICA & Kenarose identity board so every grid tile reinforces brand recognition.',
        layout: 'split-right',
        presentation: 'artwork',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'To turn Cafe Zoya’s brand identity into daily local footfall, its Instagram presence needed a feed that felt both appetizing and unmistakably cohesive at first scroll.',
      'Brand Yatra built a recurring grid system weaving warm coffee and food photography together with signature olive-green checkered borders, seasonal drink callouts and playful mascot announcements.',
    ],
    challenge:
      'Keep frequent menu highlights, launch updates and seasonal drink offers visually consistent while feeling warm and spontaneous rather than overly corporate.',
    scopeOfWork: [
      'Instagram Grid Rhythm & Visual Direction',
      'Seasonal Beverage & Food Promo Graphics',
      'Cafe Launch & "We Are Open!" Announcement Posts',
      'Checkered Framing & Mascot Graphic Templates',
    ],
    creativeApproach: [
      'We alternated candid cafe photography (latte pours, loaded fries, iced beverages) with illustrated graphic tiles ("HAVE A SLICE DAY!", "YOUR CHILLED SUMMER TREAT IS HERE", "WE ARE OPEN!") framed in Cafe Zoya’s olive-green checkerboard.',
      'Every post uses the brand’s exact coffee-brown, cream, sage and blush palette so the grid reads as a unified hospitality story.',
    ],
    deliverables: [
      'Instagram Feed Grid System',
      'Seasonal & Menu Promo Creative Templates',
      'Mascot Launch & Opening Announcements',
      'Consistent Typography & Frame Overlay Kit',
    ],
    seoTitle: 'Cafe Zoya — Social Media & Instagram Grid | Brand Yatra',
    seoDescription:
      'Explore Brand Yatra’s Instagram grid design, seasonal drink creatives and cafe launch posts for Cafe Zoya.',
  },

  /* =========================================================================
     07 — YUKTI HERBS | AYURVEDA HOSPITAL & WELLNESS WEBSITE
     ========================================================================= */
  {
    slug: 'yukti-herbs',
    number: '07',
    title: 'Yukti Herbs — Healthcare & Wellness Website',
    clientId: 'yukti-herbs',
    clientName: 'Yukti Herbs',
    industry: 'Ayurveda Hospital & Wellness E-Commerce',
    category: 'Web Development',
    categories: ['Web Development', 'Digital Marketing'],
    services: ['Hospital & E-Commerce Website', 'Patient Journey UX', 'Trust & SEO Architecture'],
    description:
      'Dual-purpose digital platform for Yukti Herbs in Mohali—uniting NABH-accredited Ayurveda hospital consultations, clinical specialties and a Best Sellers wellness store.',
    coverImage: '/assets/brandyatra/Yukti-hurbs-Website.webp',
    coverImageAlt:
      'Yukti Herbs Ayurveda hospital and wellness e-commerce website featuring consultation booking, doctor team, 10 disorder specialties and best-selling Ayurvedic products',
    coverPresentation: 'website-scroll',
    browserLabel: 'YUKTI HERBS · HOSPITAL & E-COMMERCE',
    gallery: [
      {
        src: '/assets/brandyatra/Yukti-hurbs-Website.webp',
        alt: 'Full-page website capture for Yukti Herbs showing consultation pathways, clinical expertise grid, 3-step treatment journey, Best Sellers and certifications',
        caption:
          'Complete Yukti Herbs digital platform combining hospital appointment pathways, 10 specialized disorder areas, GMP/ISO/FDA certifications and Ayurvedic e-commerce.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'YUKTI HERBS · FULL WEBSITE PREVIEW',
      },
      {
        src: '/assets/brandyatra/yukti-hurbs-packaging.webp',
        alt: 'Yukti Herbs supplement bottle packaging featured across the digital storefront',
        caption:
          'Product packaging photography integrated seamlessly into Yukti Herbs’ Best Sellers storefront.',
        layout: 'split-left',
        presentation: 'artwork',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'Yukti Herbs operates both an NABH-accredited Ayurveda & Panchakarma Hospital in Mohali and a trusted range of Ayurvedic wellness formulations. Their website needed to serve patients booking clinical care and shoppers ordering formulations with equal clarity.',
      'Brand Yatra structured a calm, authoritative web platform bringing consultation booking, doctor profiles, disease-specific expertise and Best Sellers e-commerce under one unified experience.',
    ],
    challenge:
      'Balance clinical hospital credibility with direct-to-consumer supplement shopping without overwhelming first-time patients or online buyers.',
    scopeOfWork: [
      'Dual Hospital & Wellness Storefront Architecture',
      'Four Quick-Action Patient Pathways Above the Fold',
      '10-Specialty Clinical Expertise & Panchakarma Sections',
      'Best Sellers Storefront, Certifications & FAQ Structure',
    ],
    creativeApproach: [
      'Right below the "Premium Wellness Range for You" hero banner, four clear action tiles—Book Consultation, Our Doctors, Our Hospital and Buy Products—route every visitor straight to their intent.',
      'Clinical trust is reinforced step by step through the doctor team section, a 10-disorder expertise grid, a 3-step treatment journey, GMP/ISO/FDA/Non-GMO badges, patient reviews and structured FAQs.',
    ],
    deliverables: [
      'Responsive Hospital & E-Commerce Website Design',
      'Clinical Expertise & Treatment Journey Layouts',
      'Best Sellers Product Cards (Rac Out, Pitta Balance, Gut Heal, Perfect Digester)',
      'Certifications, Reviews & FAQ Content Architecture',
    ],
    seoTitle: 'Yukti Herbs — Ayurveda Hospital & E-Commerce Website | Brand Yatra',
    seoDescription:
      'Discover how Brand Yatra designed Yukti Herbs’ NABH-accredited Ayurveda hospital and wellness e-commerce platform in Mohali.',
  },

  /* =========================================================================
     08 — PANKAJ TAILOR | BESPOKE MENSWEAR WEBSITE
     ========================================================================= */
  {
    slug: 'tailored-by-pankaj',
    number: '08',
    title: 'Pankaj Tailor — Bespoke Menswear Website',
    clientId: 'tailored-by-pankaj',
    clientName: 'Pankaj Tailor',
    industry: 'Bespoke Menswear & Groomwear',
    category: 'Web Development',
    categories: ['Web Development', 'Branding'],
    services: ['Fashion Website Design', 'Consultation Booking UX', 'Collection Showcase'],
    description:
      'Editorial menswear and groomwear website for Pankaj Tailor at Elante Mall, Chandigarh—spotlighting bespoke tailoring categories, stitched masterpieces and consultation booking.',
    coverImage: '/assets/brandyatra/Pankaj-Tailor-website.webp',
    coverImageAlt:
      'Pankaj Tailor bespoke menswear website featuring blush editorial hero, Men’s Tailoring Specialists services, Latest Designs lookbook and Elante Mall Chandigarh contact section',
    coverPresentation: 'website-scroll',
    browserLabel: 'PANKAJ TAILOR · BESPOKE MENSWEAR WEBSITE',
    gallery: [
      {
        src: '/assets/brandyatra/Pankaj-Tailor-website.webp',
        alt: 'Full-page website design for Pankaj Tailor showcasing groomwear hero, tailoring services, testimonials, Latest Designs and Elante Mall map',
        caption:
          'Complete Pankaj Tailor web experience: consultation-first hero, Men’s Tailoring Specialists grid, Latest Designs gallery and Elante Mall Chandigarh location section.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'PANKAJ TAILOR · FULL WEBSITE PREVIEW',
      },
      {
        src: '/assets/brandyatra/pankaj%20tailor%20social%20media.webp',
        alt: 'Tailored By Pankaj festive Instagram Stories supporting the brand online',
        caption:
          'Complementary social media storytelling created for @pankajtailoring.',
        layout: 'split-left',
        presentation: 'artwork',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'Located at Elante Mall, Chandigarh, Pankaj Tailor specializes in custom-stitched menswear spanning formal suiting, tuxedos, ethnic groomwear and tailored casuals.',
      'Brand Yatra designed a refined blush-rose and magenta fashion website that presents their bespoke craftsmanship like a couture house while keeping consultation booking front and center.',
    ],
    challenge:
      'Elevate a bespoke tailoring brand online with editorial sophistication while making service categories and Chandigarh store appointments effortless to access.',
    scopeOfWork: [
      'Editorial Menswear Website Design',
      'Four-Pillar Tailoring Services Showcase',
      'Latest Stitched Masterpieces Lookbook Section',
      'Elante Mall Consultation & Map Integration',
    ],
    creativeApproach: [
      'Soft blush backgrounds paired with rich magenta accents allow intricate ethnic embroidery, structured tuxedos and wedding sherwanis to stand out effortlessly.',
      'Clear navigation guides visitors from the "Crafting Confidence, One Stitch at a Time" story through Formal Wear, Suits & Tuxedos, Ethnic Wear and Casual Wear, closing with client testimonials and a direct Elante Mall appointment form.',
    ],
    deliverables: [
      'Responsive Bespoke Menswear Website',
      'Tailoring Category & Lookbook Grid Layouts',
      'Client Testimonials & Why Choose Us Sections',
      'Store Map & Consultation Inquiry Form',
    ],
    seoTitle: 'Pankaj Tailor — Bespoke Menswear Website | Brand Yatra',
    seoDescription:
      'Explore Brand Yatra’s editorial website design for Pankaj Tailor in Chandigarh showcasing bespoke menswear, groomwear and consultation booking.',
  },

  /* =========================================================================
     09 — DHODY AND COMPANY | REAL ESTATE PORTAL
     ========================================================================= */
  {
    slug: 'dhody-and-company',
    number: '09',
    title: 'Dhody and Company — Real Estate Portal',
    clientId: 'dhody-and-company',
    clientName: 'Dhody and Company',
    industry: 'Real Estate, Architecture & Construction',
    category: 'Web Development',
    categories: ['Web Development', 'Digital Marketing'],
    services: ['Real Estate Website & Search UX', 'Property Listing System', 'Lead & WhatsApp Funnels'],
    description:
      'Comprehensive Tri-City real estate and turnkey construction platform for Dhody and Company—featuring live property search, curated listings, valuations and Dhody Digest insights.',
    coverImage: '/assets/brandyatra/Dhody-website.webp',
    coverImageAlt:
      'Dhody and Company real estate website featuring skyline property search hero, Chandigarh Mohali Zirakpur explorer, Featured Properties and property listings',
    coverPresentation: 'website-scroll',
    browserLabel: 'DHODY AND COMPANY · REAL ESTATE PORTAL',
    gallery: [
      {
        src: '/assets/brandyatra/Dhody-website.webp',
        alt: 'Full-page real estate website for Dhody and Company showing live search bar, Tri-City locations, Purchase Build Sell services, listings, valuation CTA and FAQs',
        caption:
          'Complete Dhody and Company web portal covering Chandigarh, Mohali and Zirakpur brokerage, turnkey construction, live search filters, WhatsApp visit booking and Dhody Digest.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'DHODY AND COMPANY · FULL WEBSITE PREVIEW',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'Dhody and Company delivers end-to-end real estate brokerage, property valuation, architectural design and turnkey construction across Mohali, Chandigarh, Panchkula and Zirakpur.',
      'Brand Yatra designed a clean, high-utility real estate portal that pairs immediate property search with curated visual categories, verified listing cards and instant WhatsApp site-visit scheduling.',
    ],
    challenge:
      'Unify brokerage listings (plots, villas, commercial spaces, vacation homes) alongside architectural and turnkey construction services in one clear, trustworthy experience.',
    scopeOfWork: [
      'Property Search Hero (Budget, City & Property Type)',
      'Tri-City Regional Explorer (Chandigarh, Mohali, Zirakpur)',
      'Featured Property Categories & Curated Listing Cards',
      'Valuation Banner, WhatsApp Scheduling, Editorial Digest & FAQs',
    ],
    creativeApproach: [
      'We opened with a monochrome architectural skyline and focused search bar ("FIND YOUR DREAM PROPERTY TODAY") so high-intent buyers can filter by budget, city and property type immediately.',
      'Below the fold, clean bento property categories, Purchase / Build / Sell service cards, highlighted listings (Kasauli villas, Mohali commercial showrooms, Sector 105 plots), a 3-step process and comprehensive RERA/construction FAQs build deep buyer confidence.',
    ],
    deliverables: [
      'Responsive Real Estate Portal & Search UI',
      'Regional & Category Property Discovery Modules',
      'Property Valuation & WhatsApp Visit Lead Flows',
      'Dhody Digest Blog & Client Support FAQ System',
    ],
    seoTitle: 'Dhody and Company — Tri-City Real Estate Website | Brand Yatra',
    seoDescription:
      'See how Brand Yatra designed Dhody and Company’s Tri-City real estate portal featuring property search, curated listings, valuations and turnkey construction services.',
  },

  /* =========================================================================
     10 — NPB & LEGAL ASSOCIATES | LAW FIRM WEBSITE
     ========================================================================= */
  {
    slug: 'npb-legal-associates',
    number: '10',
    title: 'NPB & Legal Associates — Law Firm Website',
    clientId: 'npb-legal-associates',
    clientName: 'NPB & Legal Associates',
    industry: 'Legal Services & Corporate Advocacy',
    category: 'Web Development',
    categories: ['Web Development', 'Branding'],
    services: ['Corporate Law Firm Website', 'Practice Architecture', 'Consultation Inquiry UX'],
    description:
      'Authoritative deep-teal and charcoal website for Tri-City law firm NPB & Legal Associates—presenting legal practice areas, senior advocates, milestones and direct consultation requests.',
    coverImage: '/assets/brandyatra/NBP%20Legal%20Associates.webp',
    coverImageAlt:
      'NPB and Legal Associates law firm website featuring A Worry-Free Future Awaits You hero, four legal service pillars, senior advocates and consultation form',
    coverPresentation: 'website-scroll',
    browserLabel: 'NPB & LEGAL ASSOCIATES · LAW FIRM WEBSITE',
    gallery: [
      {
        src: '/assets/brandyatra/NBP%20Legal%20Associates.webp',
        alt: 'Full-page law firm website for NPB and Legal Associates showing hero, Our Services, About Us, Our Experts, firm milestones, testimonials and Get In Touch',
        caption:
          'Complete NPB & Legal Associates website built for credibility across Chandigarh, Panchkula and Mohali courts, tribunals, RERA and corporate matters.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'NPB & LEGAL ASSOCIATES · FULL WEBSITE PREVIEW',
      },
    ],
    status: 'published',
    featured: false,
    overview: [
      'NPB & Legal Associates is a Chandigarh-Panchkula-Mohali (Tricity) law firm representing clients across the High Court, District Courts, Tribunals, RERA and Consumer Commissions.',
      'Brand Yatra designed a calm, authoritative corporate website in deep teal and crisp white that communicates legal expertise clearly and makes requesting a consultation straightforward.',
    ],
    challenge:
      'Present a multidisciplinary legal practice with gravitas and clarity so individuals and corporate clients immediately understand the firm’s capabilities, leadership and consultation process.',
    scopeOfWork: [
      'Corporate Law Firm Website UI & Hierarchy',
      'Four-Pillar Services Architecture (Legal Advice, Courts & Tribunals, Documentation, Counseling & Mediation)',
      'Leadership & Senior Associate Profiles',
      'Case Parameters, Client Testimonials & Consultation Form',
    ],
    creativeApproach: [
      'Balanced serif headlines paired with deep-teal institutional blocks establish immediate trust from the hero ("With Our Help — A Worry-Free Future Awaits You") through the firm’s service cards and Tricity practice overview.',
      'Dedicated sections for leadership (N. P. Bhardwaj, Savita Bhardwaj and Amanpreet Kaur), key practice parameters, corporate testimonials and Zirakpur office contact details remove hesitation for prospective clients.',
    ],
    deliverables: [
      'Responsive Law Firm Corporate Website',
      'Legal Services & Practice Overview Sections',
      'Attorney Leadership & Testimonials Layouts',
      'Direct Legal Consultation Request Form',
    ],
    seoTitle: 'NPB & Legal Associates — Law Firm Website | Brand Yatra',
    seoDescription:
      'Explore Brand Yatra’s corporate website design for Tri-City law firm NPB & Legal Associates featuring legal services, advocate profiles and consultation booking.',
  },

  /* =========================================================================
     11 — AGELOCK SKIN & HAIR CLINIC | DERMATOLOGY WEBSITE
     ========================================================================= */
  {
    slug: 'agelock-skin-clinic',
    number: '11',
    title: 'Agelock Skin & Hair Clinic — Website',
    clientId: 'agelock-skin-clinic',
    clientName: 'Agelock Skin & Hair Clinic',
    industry: 'Dermatology & Aesthetic Healthcare',
    category: 'Web Development',
    categories: ['Web Development', 'Digital Marketing'],
    services: ['Healthcare Clinic Website', 'Treatment Showcase UX', 'Appointment Conversion Flow'],
    description:
      'Calm lavender-and-blush clinic website for Agelock Skin & Hair Clinic—showcasing eight curated dermatology treatments, clinic gallery, medical credentials and appointment booking.',
    coverImage: '/assets/brandyatra/agelock-skin-website.webp',
    coverImageAlt:
      'Agelock Skin and Hair Clinic website showing Enhance Your Outlook hero, dermatology treatment grid, clinic photo gallery and medical credentials',
    coverPresentation: 'website-scroll',
    browserLabel: 'AGELOCK SKIN & HAIR CLINIC · CLINIC WEBSITE',
    gallery: [
      {
        src: '/assets/brandyatra/agelock-skin-website.webp',
        alt: 'Full-page website capture for Agelock Skin and Hair Clinic showing hero, specialists overview, 8 curated treatments, clinic gallery, medical features and contact form',
        caption:
          'Complete Agelock Skin & Hair Clinic website pairing warm clinical photography with an 8-treatment showcase, medical affiliation badges and persistent appointment CTAs.',
        layout: 'wide',
        presentation: 'website-full',
        browserLabel: 'AGELOCK SKIN & HAIR CLINIC · FULL WEBSITE PREVIEW',
      },
    ],
    status: 'published',
    featured: true,
    featuredOrder: 1,
    overview: [
      'Agelock Skin & Hair Clinic offers clinical dermatology and personalized aesthetic procedures led by experienced skin and hair specialists.',
      'Brand Yatra designed a serene lavender-and-ivory healthcare website that demystifies procedures visually, showcases the real clinic environment and guides patients smoothly into booking an appointment.',
    ],
    challenge:
      'Build immediate patient reassurance for clinical skin and hair procedures by combining real in-clinic photography, transparent treatment categories and clear medical credentials.',
    scopeOfWork: [
      'Dermatology & Aesthetic Clinic Website Design',
      'Eight-Treatment Visual Showcase Grid',
      'Real Clinic Interior & Consultation Photo Gallery',
      'Medical Credentials Strip & Patient Inquiry Form',
    ],
    creativeApproach: [
      'Soft blush-lavender surfaces and clean editorial typography create a calm clinical atmosphere from the hero ("Enhance Your Outlook With #1 Trusted Skin Clinic") down to the inquiry form.',
      'Real treatment visuals cover Acne Removal, Hydrafacial, Mole Removal, Anti Aging, Chemical Peel, Under Eye Filler, Hairloss Treatment and Outlook Enhancement—paired with persistent "Book an appointment" pathways.',
    ],
    deliverables: [
      'Responsive Skin & Hair Clinic Website',
      'Curated 8-Treatment Visual Grid',
      'Clinic Insights Gallery & Credentials Strip',
      'Direct Appointment & Patient Contact Flow',
    ],
    seoTitle: 'Agelock Skin & Hair Clinic — Website Design | Brand Yatra',
    seoDescription:
      'See how Brand Yatra designed Agelock Skin & Hair Clinic’s dermatology website with curated treatments, clinic gallery and seamless appointment booking.',
  },
];

/** Returns only published projects eligible for public display */
export function getPublishedProjects(): PortfolioProject[] {
  return PROJECTS_DATA.filter((project) => project.status === 'published');
}

/** Returns published featured projects (capped to 4 for the Homepage showcase, sorted by featuredOrder) */
export function getFeaturedProjects(): PortfolioProject[] {
  const published = getPublishedProjects();
  const featured = published
    .filter((project) => project.featured)
    .sort(
      (a, b) =>
        (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) -
        (b.featuredOrder ?? Number.MAX_SAFE_INTEGER)
    );
  return (featured.length > 0 ? featured : published).slice(0, 4);
}

/** Resolves a published project by slug; returns undefined for drafts or invalid slugs (404) */
export function getPublishedProjectBySlug(
  slug: string
): PortfolioProject | undefined {
  return getPublishedProjects().find((project) => project.slug === slug);
}

/** Alias kept for route resolution convenience (strictly returns published projects only) */
export function getProjectBySlug(slug: string): PortfolioProject | undefined {
  return getPublishedProjectBySlug(slug);
}

/** Resolves the linked client record from clients.ts when present */
export function getProjectClient(
  project: PortfolioProject
): ClientRecord | undefined {
  return getClientById(project.clientId);
}

/** Returns up to `limit` related published projects (prioritizing shared categories) */
export function getRelatedProjects(
  currentSlug: string,
  limit = 2
): PortfolioProject[] {
  const published = getPublishedProjects();
  const current = published.find((project) => project.slug === currentSlug);
  const others = published.filter((project) => project.slug !== currentSlug);

  if (!current) {
    return others.slice(0, limit);
  }

  const scored = [...others].sort((a, b) => {
    const aOverlap = a.categories.filter((c) =>
      current.categories.includes(c)
    ).length;
    const bOverlap = b.categories.filter((c) =>
      current.categories.includes(c)
    ).length;
    return bOverlap - aOverlap;
  });

  return scored.slice(0, limit);
}

/** Cycles strictly through published projects for Next Project navigation */
export function getNextProject(
  currentSlug: string
): PortfolioProject | undefined {
  const published = getPublishedProjects();
  if (published.length === 0) return undefined;
  const index = published.findIndex((project) => project.slug === currentSlug);
  if (index === -1) return published[0];
  return published[(index + 1) % published.length];
}

export function getProjectHref(slug: string): string {
  return `/work/${slug}`;
}
