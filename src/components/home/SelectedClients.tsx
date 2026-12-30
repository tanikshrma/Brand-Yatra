import { useRef } from 'react';
import { ClientRecord } from '../../data/clients';
import { useCms } from '../../context/CmsContext';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

const LOGO_FIT_PADDING: Record<'compact' | 'standard' | 'wide', string> = {
  compact: 'px-6 py-4 sm:px-8 sm:py-5',
  standard: 'px-4 py-3 sm:px-6 sm:py-3.5',
  wide: 'px-2.5 py-3 sm:px-4 sm:py-3.5',
};

function ClientWordmark({ client }: { client: ClientRecord }) {
  const hasApprovedLogo =
    typeof client.logo === 'string' && client.logo.trim().length > 0;

  if (hasApprovedLogo && client.logo) {
    const paddingClass = LOGO_FIT_PADDING[client.logoFit ?? 'standard'];

    return (
      <div className="w-full flex flex-col items-center">
        <div
          className={`w-full h-[96px] sm:h-[110px] lg:h-[120px] overflow-hidden flex items-center justify-center ${paddingClass}`}
        >
          <img
            src={client.logo}
            alt={client.logoAlt || `${client.name} logo`}
            loading="lazy"
            decoding="async"
            className={`max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-300 ease-out group-hover:scale-[1.05] ${
              client.adaptWhiteInkToDark
                ? '[filter:url(#client-white-ink-to-charcoal)]'
                : ''
            }`}
          />
        </div>

        <span className="mt-3 text-[11px] sm:text-[11.5px] font-semibold tracking-[0.14em] uppercase text-[#0D0D0D]/55 transition-colors duration-200 group-hover:text-[#0D0D0D] text-center leading-tight">
          {client.name}
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-[108px] sm:min-h-[124px] w-full flex items-center justify-center px-2 text-center">
      <span className="font-heading text-[24px] sm:text-[28px] lg:text-[30px] leading-[1.02] tracking-[0.04em] uppercase text-[#0D0D0D]/85 transition-colors duration-200 group-hover:text-[#0D0D0D]">
        {client.name}
      </span>
    </div>
  );
}

/**
 * Selected Clients Section ("Brands we've worked with.")
 * Airy, high-contrast pure-white architectural showcase uniting all client logos
 * on a uniform light canvas.
 */
export function SelectedClients() {
  const { siteConfig, clients } = useCms();
  const clientsCfg = siteConfig.homepage.clients;
  const publishedClients = clients.filter((c) => c.status === 'published');
  const verifiedClients = publishedClients.filter(
    (c) => c.verified && c.featured
  );
  const isPrivatePreview = verifiedClients.length === 0;
  const displayedClients = isPrivatePreview ? publishedClients : verifiedClients;

  const headerRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.08, duration: 0.78, start: 'top 92%' });
  useGSAPReveal(introRef, { y: 16, duration: 0.72, delay: 0.06, start: 'top 92%' });
  useStaggerReveal(gridRef, {
    y: 16,
    stagger: 0.045,
    duration: 0.64,
    start: 'top 92%',
  });

  if (displayedClients.length === 0) {
    return null;
  }

  return (
    <section
      id="clients"
      aria-labelledby="selected-clients-heading"
      data-cursor-theme="light"
      data-preview-mode={isPrivatePreview ? 'private-shortlist' : 'verified'}
      className="bg-white text-[#0D0D0D] by-section-spacing border-t border-[#0D0D0D]/10"
    >
      {/* Maps pure-white lettering in transparent logos to crisp charcoal while preserving colored brand marks */}
      <svg
        aria-hidden="true"
        focusable="false"
        className="absolute w-0 h-0 overflow-hidden pointer-events-none"
      >
        <defs>
          <filter
            id="client-white-ink-to-charcoal"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="0 0 0 0 0.11  0 0 0 0 0.11  0 0 0 0 0.11  0 0 6 0 -4.2"
              result="darkenedWhiteInk"
            />
            <feComposite
              in="darkenedWhiteInk"
              in2="SourceGraphic"
              operator="in"
              result="clippedDarkInk"
            />
            <feComposite
              in="clippedDarkInk"
              in2="SourceGraphic"
              operator="over"
            />
          </filter>
        </defs>
      </svg>

      <div className="by-container">
        {/* 12-Column Editorial Light Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end mb-12 lg:mb-16">
          <div ref={headerRef} className="lg:col-span-8">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
            >
              {clientsCfg.eyebrow}
            </span>

            <h2
              id="selected-clients-heading"
              className="heading-section text-[#0D0D0D]"
            >
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block sm:whitespace-nowrap">
                  {clientsCfg.headingPrefix}{' '}
                  <span className="text-[#0D0D0D]/75">{clientsCfg.headingMuted}</span>
                </span>
              </span>
            </h2>
          </div>

          <div ref={introRef} className="lg:col-span-4 lg:pl-4">
            <p className="text-[16px] sm:text-[17px] leading-[1.64] text-[#0D0D0D]/70 max-w-[440px] lg:ml-auto">
              {clientsCfg.intro}
            </p>
          </div>
        </div>

        {/* Clean Pure-White Architectural Logo Matrix — Zero Links, Zero Nested Boxes */}
        <div
          ref={gridRef}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 border-t border-l border-[#0D0D0D]/10"
        >
          {displayedClients.map((client) => (
            <div
              key={client.id}
              data-stagger-item
              className="group relative border-r border-b border-[#0D0D0D]/10 bg-white transition-colors duration-200 hover:bg-[#FAF9F5]"
            >
              {/* Crisp Top Accent Highlight Sweep On Hover */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-[#F8C311] origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100"
              />

              <div className="flex flex-col items-center justify-center px-5 py-7 sm:px-7 sm:py-9 lg:px-8 lg:py-10 h-full">
                <div className="w-full">
                  <ClientWordmark client={client} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
