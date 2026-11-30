export interface ClientRecord {
  id: string;
  name: string;
  /** Verified business sector / industry (populate upon owner confirmation) */
  industry: string;
  /**
   * Path to the original approved client logo under /assets/brandyatra/ or /images/clients/.
   * Leave as null until the original logo asset is uploaded and approved.
   * Never recreate logos with AI or substitute unrelated marks.
   */
  logo: string | null;
  logoAlt: string;
  /** Optical framing preset tailored to each logo's aspect ratio and internal padding */
  logoFit?: 'compact' | 'standard' | 'wide';
  /** Maps pure-white lettering to crisp charcoal on uniform white logo plates while preserving colored artwork */
  adaptWhiteInkToDark?: boolean;
  /** Optional verified website URL */
  website?: string;
  /**
   * Must remain false until both the client relationship and original logo file
   * are explicitly approved by the website owner.
   */
  verified: boolean;
  /** Controls eligibility for the Selected Clients showcase once verified === true */
  featured: boolean;
}

/**
 * Brand Yatra Centralized Client Roster
 *
 * Verified clients with original logo assets under `/public/assets/brandyatra/`
 * are published in the Selected Clients showcase (`verified: true, featured: true`).
 * Remaining shortlist entries awaiting original assets stay unverified.
 */
export const CLIENTS_DATA: ClientRecord[] = [
  {
    id: 'the-fabie',
    name: 'THE FABIE®',
    industry: '',
    logo: '/assets/brandyatra/febie.webp',
    logoAlt: 'The Fabie logo',
    logoFit: 'compact',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'cafe-zoya',
    name: 'Cafe Zoya',
    industry: '',
    logo: '/assets/brandyatra/Cafe-Zoya.webp',
    logoAlt: 'Cafe Zoya logo',
    logoFit: 'wide',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'zirakpur-bazaar',
    name: 'Zirakpur Bazaar',
    industry: '',
    logo: '/assets/brandyatra/ZIRAKPUR-BAZAR.webp',
    logoAlt: 'Zirakpur Bazaar Homeland logo',
    logoFit: 'standard',
    adaptWhiteInkToDark: true,
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'yukti-herbs',
    name: 'Yukti Herbs',
    industry: '',
    logo: '/assets/brandyatra/Yukti-Hurbs.webp',
    logoAlt: 'Yukti Herbs logo',
    logoFit: 'standard',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'whole-essentials',
    name: '7 Whole Essentials',
    industry: '',
    logo: '/assets/brandyatra/7Whole.webp',
    logoAlt: '7 Whole Essentials logo',
    logoFit: 'standard',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'midnight-salon',
    name: 'Midnight Salon',
    industry: '',
    logo: '/assets/brandyatra/Midnight-salon.webp',
    logoAlt: 'Midnight Salon logo',
    logoFit: 'standard',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'tailored-by-pankaj',
    name: 'Tailored By Pankaj',
    industry: '',
    logo: '/assets/brandyatra/pankaj-Tailor.webp',
    logoAlt: 'Tailored By Pankaj logo',
    logoFit: 'standard',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'lagan-by-pankaj-tailor',
    name: 'Lagan by Pankaj Tailor',
    industry: '',
    logo: '/assets/brandyatra/pankaj-by-Lagan.webp',
    logoAlt: 'Lagan by Pankaj Tailor logo',
    logoFit: 'wide',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'elektron',
    name: 'ELEKTRON',
    industry: '',
    logo: '/assets/brandyatra/elektron.webp',
    logoAlt: 'ELEKTRON logo',
    logoFit: 'standard',
    adaptWhiteInkToDark: true,
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'mdoec',
    name: 'MDOEC',
    industry: '',
    logo: '/assets/brandyatra/Mdoec.webp',
    logoAlt: 'MDOEC Education Counselling Visas logo',
    logoFit: 'wide',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'nalayak-store',
    name: 'Nalayak.Store',
    industry: '',
    logo: '/assets/brandyatra/Nalayak.webp',
    logoAlt: 'Nalayak.Store logo',
    logoFit: 'standard',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'skyeline',
    name: 'SKYELINE',
    industry: '',
    logo: '/assets/brandyatra/Skyeline-Logo.webp',
    logoAlt: 'SKYELINE logo',
    logoFit: 'standard',
    website: '',
    verified: true,
    featured: true,
  },
  {
    id: 'dhody-and-company',
    name: 'Dhody & Company',
    industry: '',
    logo: null,
    logoAlt: 'Dhody & Company logo',
    website: '',
    verified: false,
    featured: false,
  },
  {
    id: 'loka',
    name: 'LOKA',
    industry: '',
    logo: null,
    logoAlt: 'LOKA logo',
    website: '',
    verified: false,
    featured: false,
  },
  {
    id: 'cardinal',
    name: 'Cardinal',
    industry: '',
    logo: null,
    logoAlt: 'Cardinal logo',
    website: '',
    verified: false,
    featured: false,
  },
];

/**
 * Returns only owner-verified clients.
 * Verified clients without an approved logo file render with a clean typographic treatment.
 */
export function getVerifiedClients(): ClientRecord[] {
  return CLIENTS_DATA.filter((client) => client.verified);
}

/** Returns verified, featured clients eligible for the public Selected Clients showcase */
export function getFeaturedClients(): ClientRecord[] {
  return getVerifiedClients().filter((client) => client.featured);
}

/**
 * Returns the unconfirmed client shortlist for fallback preview
 * when zero clients have been confirmed yet.
 */
export function getClientShortlist(): ClientRecord[] {
  return CLIENTS_DATA.filter((client) => client.featured);
}

export function getClientById(id: string): ClientRecord | undefined {
  return CLIENTS_DATA.find((client) => client.id === id);
}
