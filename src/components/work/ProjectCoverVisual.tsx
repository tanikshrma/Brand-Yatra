import { RefObject, useId } from 'react';
import { PortfolioProject } from '../../data/projects';
import { useCms } from '../../context/CmsContext';
import { ResilientImage } from '../ui/ResilientImage';

interface ProjectCoverVisualProps {
  project: PortfolioProject;
  size?: 'compact' | 'default' | 'hero';
  parallaxRef?: RefObject<HTMLDivElement | null>;
  loading?: 'lazy' | 'eager';
  imageClassName?: string;
  /** Disable hover scroll glide on static detail-page hero previews */
  interactiveHover?: boolean;
}

const PLATE_SIZE_CLASSES: Record<'compact' | 'default' | 'hero', string> = {
  compact: 'w-[72%] max-w-[240px] h-[94px] sm:h-[108px] px-5 py-3.5',
  default: 'w-[68%] max-w-[290px] h-[108px] sm:h-[126px] px-6 py-4',
  hero: 'w-[76%] max-w-[360px] h-[116px] sm:h-[144px] lg:h-[158px] px-7 py-5 sm:px-9 sm:py-6',
};

const LOGO_FIT_INSET: Record<'compact' | 'standard' | 'wide', string> = {
  compact: 'p-1.5 sm:p-2',
  standard: 'p-0.5',
  wide: 'p-0',
};

/**
 * Editorial project showcase cover supporting three crisp presentation modes:
 * - `artwork`: Clean, unobstructed real branding, packaging or social media work.
 * - `website-scroll`: Architectural dark browser chrome + top-aligned full-page website capture
 *   (pinned cleanly to the hero fold at rest with a smooth downward preview glide on hover).
 * - `logo-plate`: Fallback backdrop + white client logo plate when no campaign photography exists.
 */
export function ProjectCoverVisual({
  project,
  size = 'default',
  parallaxRef,
  loading = 'lazy',
  imageClassName,
  interactiveHover = true,
}: ProjectCoverVisualProps) {
  const { clients } = useCms();
  const client = project.clientId
    ? clients.find((c) => c.id === project.clientId)
    : undefined;
  const rawId = useId();
  const filterId = `project-white-ink-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const presentation = project.coverPresentation ?? 'artwork';

  /* -------------------------------------------------------------------------
     MODE 1: REAL ARTWORK (Brand Identity Boards, Packaging, Social Media)
     ------------------------------------------------------------------------- */
  if (presentation === 'artwork') {
    const artworkImgClass =
      imageClassName ??
      (interactiveHover
        ? 'w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03]'
        : 'w-full h-full object-cover object-center');

    return (
      <div className="relative w-full h-full bg-[#141414] overflow-hidden">
        <ResilientImage
          src={project.coverImage}
          alt={project.coverImageAlt}
          fallbackLabel={project.title}
          loading={loading}
          decoding="async"
          className={artworkImgClass}
        />
        {/* Subtle edge vignette only on hover for clean architectural framing */}
        {interactiveHover && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          />
        )}
      </div>
    );
  }

  /* -------------------------------------------------------------------------
     MODE 2: FULL-PAGE WEBSITE SCREENSHOT (Top-Aligned Browser Viewport)
     ------------------------------------------------------------------------- */
  if (presentation === 'website-scroll') {
    const barLabel =
      project.browserLabel ||
      `${(project.clientName || project.title).toUpperCase()} · WEB DESIGN`;

    return (
      <div className="relative w-full h-full flex flex-col bg-[#141414] overflow-hidden">
        {/* Minimal Architectural Dark Browser Top Bar */}
        <div
          aria-hidden="true"
          className="h-7 sm:h-8 px-3 sm:px-3.5 bg-[#161616] border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0 z-10"
        >
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="w-2 h-2 bg-white/20 group-hover:bg-[#F8C311] transition-colors duration-300" />
            <span className="w-2 h-2 bg-white/15" />
            <span className="w-2 h-2 bg-white/15" />
          </div>
          <span className="text-[9.5px] sm:text-[10px] font-medium tracking-[0.14em] uppercase text-white/45 truncate">
            {barLabel}
          </span>
        </div>

        {/* Top-Pinned Website Viewport (Hero Fold Crisp at Rest, Gentle Glide on Hover) */}
        <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#0F0F0F]">
          <ResilientImage
            src={project.coverImage}
            alt={project.coverImageAlt}
            fallbackLabel={project.title}
            loading={loading}
            decoding="async"
            className={
              interactiveHover
                ? 'w-full h-full object-cover object-top transition-[object-position] duration-[3600ms] ease-in-out group-hover:object-[50%_24%]'
                : 'w-full h-full object-cover object-top'
            }
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/40 to-transparent"
          />
        </div>
      </div>
    );
  }

  /* -------------------------------------------------------------------------
     MODE 3: LOGO-PLATE FALLBACK (Backdrop + Centered Client Logo)
     ------------------------------------------------------------------------- */
  const hasClientLogo =
    client && typeof client.logo === 'string' && client.logo.trim().length > 0;
  const plateClass = PLATE_SIZE_CLASSES[size];
  const fitInset = LOGO_FIT_INSET[client?.logoFit ?? 'standard'];

  const imageNode = (
    <ResilientImage
      src={project.coverImage}
      alt={project.coverImageAlt}
      fallbackLabel={project.title}
      loading={loading}
      decoding="async"
      className={
        imageClassName ??
        'w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]'
      }
    />
  );

  return (
    <>
      {client?.adaptWhiteInkToDark && (
        <svg
          aria-hidden="true"
          focusable="false"
          className="absolute w-0 h-0 overflow-hidden pointer-events-none"
        >
          <defs>
            <filter id={filterId} colorInterpolationFilters="sRGB">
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
      )}

      {parallaxRef ? (
        <div
          ref={parallaxRef}
          className="absolute -inset-y-6 inset-x-0 will-change-transform"
        >
          {imageNode}
        </div>
      ) : (
        imageNode
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/42 to-black/30 transition-colors duration-500 group-hover:from-black/78 group-hover:via-black/50"
      />

      {hasClientLogo && client.logo && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5 sm:p-7">
          <div
            className={`${plateClass} bg-white border border-white/30 shadow-[0_20px_54px_rgba(0,0,0,0.5)] flex items-center justify-center overflow-hidden transition-all duration-500 ease-out group-hover:-translate-y-0.5 group-hover:border-[#F8C311]`}
          >
            <div className={`w-full h-full flex items-center justify-center ${fitInset}`}>
              <img
                src={client.logo}
                alt={client.logoAlt || `${client.name} logo`}
                loading={loading}
                decoding="async"
                style={
                  client.adaptWhiteInkToDark
                    ? { filter: `url(#${filterId})` }
                    : undefined
                }
                className="max-h-full max-w-full w-auto h-auto object-contain transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
