/**
 * Centralized Brand Yatra Image Asset Inventory
 * Organized under /public/images/{home,about,services,work,insights,contact}/
 */

export const BRAND_IMAGES = {
  logo: {
    markWhite: '/assets/brandyatra/Logo%20Mark%20white.png',
    wordmarkWhite: '/assets/brandyatra/Logo%20White%2001.png',
    wordmarkBlack: '/assets/brandyatra/Logo%20Black%2001.png',
  },

  home: {
    heroWide: '/images/home/hero-creative-studio-wide.jpg',
    heroMobile: '/images/home/hero-creative-director-mobile.jpg',
    aboutStudio: '/images/home/about-glass-studio.jpg',
    whatWeDoBranding: '/images/services/branding-identity-craft.jpg',
    whatWeDoMarketing: '/images/services/lead-generation-funnel.jpg',
    whatWeDoWeb: '/images/services/web-development-workstation.jpg',
    whatWeDoStudio: '/images/services/video-motion-studio.jpg',
    advantageStudioChair: '/images/home/advantage-yellow-chair-studio.jpg',
  },

  about: {
    studioInterior: '/images/home/about-glass-studio.jpg',
    teamCollaboration: '/images/about/team-creative-collaboration.jpg',
    designProcessFlatlay: '/images/services/graphic-design-editorial.jpg',
  },

  contact: {
    heroWide: '/images/contact/studio-architectural-wide.jpg',
    heroMobile: '/images/contact/studio-architectural-mobile.jpg',
  },

  projects: {
    cafeZoyaBranding: '/assets/brandyatra/Zoya-cafe-branding.webp',
    cafeZoyaSocial: '/assets/brandyatra/Zoya-cafe-social%20media.webp',
    yuktiHerbsPackaging: '/assets/brandyatra/yukti-hurbs-packaging.webp',
    yuktiHerbsWebsite: '/assets/brandyatra/Yukti-hurbs-Website.webp',
    cardinalWebsite: '/assets/brandyatra/Cardinal-Website.webp',
    pankajTailorSocial: '/assets/brandyatra/pankaj%20tailor%20social%20media.webp',
    pankajTailorWebsite: '/assets/brandyatra/Pankaj-Tailor-website.webp',
    elektronWebsite: '/assets/brandyatra/elektron-website.webp',
    dhodyWebsite: '/assets/brandyatra/Dhody-website.webp',
    npbLegalWebsite: '/assets/brandyatra/NBP%20Legal%20Associates.webp',
    agelockSkinWebsite: '/assets/brandyatra/agelock-skin-website.webp',
  },

  services: {
    branding: '/images/services/branding-identity-craft.jpg',
    webDevelopment: '/images/services/web-development-workstation.jpg',
    graphicDesign: '/images/services/graphic-design-editorial.jpg',
    leadGeneration: '/images/services/lead-generation-funnel.jpg',
    socialMedia: '/images/services/social-media-production.jpg',
    googleAds: '/images/services/google-ads-campaigns.jpg',
    seo: '/images/services/seo-search-architecture.jpg',
    metaAds: '/images/services/meta-ads-creative.jpg',
    content: '/images/services/content-editorial-monograph.jpg',
    videoMotion: '/images/services/video-motion-studio.jpg',
    uiUx: '/images/services/ui-ux-interface-system.jpg',
    analyticsCro: '/images/contact/studio-architectural-wide.jpg',
  },

  insights: {
    whyBrandIdentityMatters: '/images/services/graphic-design-editorial.jpg',
    digitalMarketingStrategy: '/images/about/team-creative-collaboration.jpg',
    seoFundamentals: '/images/services/seo-search-architecture.jpg',
    effectiveBusinessWebsite: '/images/services/web-development-workstation.jpg',
    socialMediaWithPurpose: '/images/services/social-media-production.jpg',
    powerOfVisualStorytelling: '/images/services/video-motion-studio.jpg',
    googleAdsVsMetaAds: '/images/services/lead-generation-funnel.jpg',
    brandStrategyVsVisualIdentity: '/images/services/branding-identity-craft.jpg',
    howContentAndSeoWorkTogether: '/images/services/content-editorial-monograph.jpg',
  },
} as const;
