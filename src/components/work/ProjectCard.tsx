import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AppRoute } from '../../data/services';
import {
  PortfolioProject,
  getProjectClient,
  getProjectHref,
} from '../../data/projects';
import { ProjectCoverVisual } from './ProjectCoverVisual';
import { useParallax } from '../animations/gsapHooks';

export type ProjectCardVariant =
  | 'featured-large'
  | 'supporting-compact'
  | 'balanced-landscape'
  | 'balanced-editorial'
  | 'cinematic-wide';

interface ProjectCardProps {
  project: PortfolioProject;
  variant: ProjectCardVariant;
  onNavigate: (path: AppRoute, hash?: string) => void;
}

const ASPECT_BY_VARIANT: Record<ProjectCardVariant, string> = {
  'featured-large': 'aspect-[3/2]',
  'supporting-compact': 'aspect-[16/11] lg:aspect-[4/4.65]',
  'balanced-landscape': 'aspect-[3/2]',
  'balanced-editorial': 'aspect-[3/2]',
  'cinematic-wide': 'aspect-[16/10] lg:aspect-[16/9]',
};

export function ProjectCard({
  project,
  variant,
  onNavigate,
}: ProjectCardProps) {
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  useParallax(parallaxRef, { yPercent: -5 });

  const href = getProjectHref(project.slug);
  const linkedClient = getProjectClient(project);
  const clientLabel = linkedClient?.name || project.clientName;
  const aspectClass = ASPECT_BY_VARIANT[variant];
  const isWide = variant === 'featured-large' || variant === 'cinematic-wide';
  const coverSize =
    variant === 'supporting-compact'
      ? 'compact'
      : isWide
        ? 'hero'
        : 'default';
  const servicesLabel = project.services.join(' · ');

  return (
    <article data-work-card className="group">
      <a
        href={href}
        data-cursor="view"
        onClick={(e) => {
          e.preventDefault();
          onNavigate(href);
        }}
        aria-label={`${project.title} — ${servicesLabel || project.category}`}
        className="block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
      >
        {/* Sharp Architectural Project Frame */}
        <div
          data-work-image-mask
          className={`relative ${aspectClass} w-full overflow-hidden rounded-none bg-[#171717] border border-white/[0.1] transition-colors duration-300 group-hover:border-white/[0.22]`}
        >
          <ProjectCoverVisual
            project={project}
            size={coverSize}
            parallaxRef={
              project.coverPresentation === 'logo-plate'
                ? parallaxRef
                : undefined
            }
          />

          {/* High-Contrast Architectural Hover Label */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-4 left-4 sm:bottom-5 sm:left-5 opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 z-20"
          >
            <span className="inline-block bg-[#0D0D0D]/88 border border-white/15 px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.16em] uppercase text-white">
              VIEW CASE STUDY
            </span>
          </div>
        </div>

        {/* Clean Below-Image Editorial Metadata Row */}
        <div className="pt-5 flex items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] tracking-[0.1em] uppercase text-white/55 mb-2">
              <span className="text-[#F8C311] font-semibold">{project.category}</span>
              {project.year && (
                <>
                  <span aria-hidden="true" className="text-white/25">
                    ·
                  </span>
                  <span className="tabular-nums">{project.year}</span>
                </>
              )}
            </div>

            <h3
              className={`font-heading ${
                isWide
                  ? 'text-[30px] sm:text-[38px] lg:text-[42px]'
                  : 'text-[28px] sm:text-[34px]'
              } leading-[1.02] tracking-[0.02em] text-white transition-transform duration-300 ease-out group-hover:-translate-y-[3px]`}
            >
              {project.title}
            </h3>

            {project.description && (
              <p className="mt-2.5 text-[14.5px] leading-[1.6] text-[#A8A8A8] max-w-[56ch]">
                {project.description}
              </p>
            )}
          </div>

          {/* Right-Aligned Clean Arrow Icon */}
          <ArrowUpRight
            aria-hidden="true"
            className="w-5 h-5 sm:w-6 sm:h-6 text-white/60 group-hover:text-[#F8C311] stroke-[1.75] shrink-0 mt-1 transition-all duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
          />
        </div>
      </a>
    </article>
  );
}
