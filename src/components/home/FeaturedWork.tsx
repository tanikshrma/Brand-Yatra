import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import { getProjectHref } from '../../data/projects';
import { AppRoute } from '../../data/services';
import { useCms } from '../../context/CmsContext';
import { BrandButton } from '../ui/BrandButton';
import { ProjectCoverVisual } from '../work/ProjectCoverVisual';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface FeaturedWorkProps {
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function FeaturedWork({ onNavigate }: FeaturedWorkProps) {
  const { siteConfig, projects } = useCms();
  const workCfg = siteConfig.homepage.workSection;
  const headerRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.08, duration: 0.8 });
  useGSAPReveal(ctaRef, { y: 16, duration: 0.72, delay: 0.08 });
  useStaggerReveal(gridRef, {
    y: 28,
    stagger: 0.09,
    duration: 0.85,
    start: 'top 88%',
    individualTrigger: true,
  });

  useIsomorphicLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const masks = grid.querySelectorAll<HTMLElement>('[data-featured-work-mask]');
      masks.forEach((mask) => {
        gsap.fromTo(
          mask,
          { clipPath: 'inset(7% 0% 7% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 0.96,
            ease: 'power3.out',
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: mask,
              start: 'top 88%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });
    }, grid);

    return () => ctx.revert();
  }, []);

  const featuredProjects = projects
    .filter((p) => p.status === 'published' && p.featured)
    .sort((a, b) => (a.featuredOrder ?? a.sortOrder ?? 99) - (b.featuredOrder ?? b.sortOrder ?? 99))
    .slice(0, 4);

  if (featuredProjects.length === 0) {
    return null;
  }

  const [leadProject, ...secondaryProjects] = featuredProjects;
  const leadHref = getProjectHref(leadProject.slug);

  return (
    <section
      id="work"
      data-cursor-theme="dark"
      className="bg-[#0D0D0D] text-white by-section-spacing border-t border-white/[0.08]"
    >
      <div className="by-container">
        {/* 12-Column Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end mb-16 lg:mb-24">
          <div ref={headerRef} className="lg:col-span-8">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#A8A8A8] block mb-5"
            >
              {workCfg.eyebrow}
            </span>

            <h2 className="heading-section text-white">
              <span className="block overflow-hidden py-[0.04em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {workCfg.headingLine1}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.04em] -my-[0.02em]">
                <span data-reveal-line className="block text-[#A8A8A8]">
                  {workCfg.headingLine2Prefix}{' '}
                  <span className="text-[#F8C311]">{workCfg.headingLine2Highlight}</span>
                </span>
              </span>
            </h2>
          </div>

          <div ref={ctaRef} className="lg:col-span-4 flex lg:justify-end">
            <BrandButton variant="gold" size="md" onClick={() => onNavigate('/work')}>
              {workCfg.ctaLabel}
            </BrandButton>
          </div>
        </div>

        {/* Full-Width Lead Showcase (Matching ELEKTRON Full-Width Presentation) + Balanced Pair + Full-Width Closing Showcase */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 md:grid-cols-2 gap-x-8 lg:gap-x-10 gap-y-14 lg:gap-y-16"
        >
          {/* Featured Flagship Project — Full-Width Cinematic Frame Above + Metadata Row Below */}
          <article data-stagger-item className="md:col-span-2">
            <a
              href={leadHref}
              data-cursor="view"
              onClick={(e) => {
                e.preventDefault();
                onNavigate(leadHref);
              }}
              aria-label={`${leadProject.title} — ${leadProject.services.join(', ')}`}
              className="group relative block pb-8 border-b border-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
            >
              <div
                data-featured-work-mask
                className="relative aspect-[16/10] lg:aspect-[16/9] w-full overflow-hidden rounded-none bg-[#161616] border border-white/[0.1] transition-colors duration-300 group-hover:border-white/[0.22]"
              >
                <ProjectCoverVisual
                  project={leadProject}
                  size="hero"
                  loading="eager"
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

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 pt-6 items-start">
                <div className="lg:col-span-7">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mb-2.5">
                    <span className="eyebrow-label text-[#F8C311]">
                      {leadProject.category.toUpperCase()}
                    </span>
                  </div>

                  <h3 className="font-heading text-[32px] sm:text-[42px] lg:text-[48px] leading-[0.96] text-white group-hover:text-[#F8C311] transition-colors tracking-[0.02em]">
                    {leadProject.title}
                  </h3>
                </div>

                <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-end lg:items-start xl:items-end justify-between gap-4 lg:pt-1">
                  {leadProject.description && (
                    <p className="text-[14.5px] sm:text-[15px] leading-[1.62] text-[#A8A8A8] max-w-[46ch]">
                      {leadProject.description}
                    </p>
                  )}

                  <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-white/85 group-hover:text-[#F8C311] transition-colors whitespace-nowrap shrink-0">
                    <span>View Case Study</span>
                    <ArrowUpRight className="w-4 h-4 text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </div>
            </a>
          </article>

          {/* Secondary Editorial Projects */}
          {secondaryProjects.map((project, index) => {
            const href = getProjectHref(project.slug);
            const isTrailingFullWidth =
              secondaryProjects.length === 3 && index === 2;

            if (isTrailingFullWidth) {
              return (
                <article
                  key={project.slug}
                  data-stagger-item
                  className="md:col-span-2"
                >
                  <a
                    href={href}
                    data-cursor="view"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(href);
                    }}
                    aria-label={`${project.title} — ${project.services.join(', ')}`}
                    className="group relative block pb-8 border-b border-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
                  >
                    <div
                      data-featured-work-mask
                      className={`relative ${
                        project.coverPresentation === 'artwork'
                          ? 'aspect-[3/2]'
                          : 'aspect-[16/10] lg:aspect-[16/9]'
                      } w-full overflow-hidden rounded-none bg-[#161616] border border-white/[0.1] transition-colors duration-300 group-hover:border-white/[0.22]`}
                    >
                      <ProjectCoverVisual project={project} size="hero" />

                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-4 left-4 sm:bottom-5 sm:left-5 opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 z-20"
                      >
                        <span className="inline-block bg-[#0D0D0D]/88 border border-white/15 px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.16em] uppercase text-white">
                          VIEW CASE STUDY
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 pt-6 items-start">
                      <div className="lg:col-span-7">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mb-2.5">
                          <span className="eyebrow-label text-[#F8C311]">
                            {project.category.toUpperCase()}
                          </span>
                        </div>

                        <h3 className="font-heading text-[32px] sm:text-[42px] lg:text-[46px] leading-[0.96] text-white group-hover:text-[#F8C311] transition-colors tracking-[0.02em]">
                          {project.title}
                        </h3>
                      </div>

                      <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-end lg:items-start xl:items-end justify-between gap-4 lg:pt-1">
                        {project.description && (
                          <p className="text-[14.5px] sm:text-[15px] leading-[1.62] text-[#A8A8A8] max-w-[46ch]">
                            {project.description}
                          </p>
                        )}

                        <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-white/85 group-hover:text-[#F8C311] transition-colors whitespace-nowrap shrink-0">
                          <span>View Case Study</span>
                          <ArrowUpRight className="w-4 h-4 text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </span>
                      </div>
                    </div>
                  </a>
                </article>
              );
            }

            return (
              <article
                key={project.slug}
                data-stagger-item
                className={index === 1 ? 'md:mt-10' : ''}
              >
                <a
                  href={href}
                  data-cursor="view"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(href);
                  }}
                  aria-label={`${project.title} — ${project.services.join(', ')}`}
                  className="group relative block pb-6 border-b border-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
                >
                  <div
                    data-featured-work-mask
                    className="relative aspect-[3/2] overflow-hidden rounded-none bg-[#161616] border border-white/[0.1] transition-colors duration-300 group-hover:border-white/[0.22]"
                  >
                    <ProjectCoverVisual project={project} size="default" />

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-4 left-4 sm:bottom-5 sm:left-5 opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 z-20"
                    >
                      <span className="inline-block bg-[#0D0D0D]/88 border border-white/15 px-3 py-1.5 text-[10.5px] font-semibold tracking-[0.16em] uppercase text-white">
                        VIEW CASE STUDY
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start justify-between gap-4 pt-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mb-2">
                        <span className="text-[12px] uppercase tracking-[0.1em] text-[#F8C311] font-semibold">
                          {project.category}
                        </span>
                      </div>

                      <h3 className="font-heading text-[28px] sm:text-[34px] leading-none text-white group-hover:text-[#F8C311] transition-colors tracking-[0.02em]">
                        {project.title}
                      </h3>

                      {project.description && (
                        <p className="text-[14.5px] leading-[1.6] text-[#A8A8A8] mt-2.5 max-w-[46ch]">
                          {project.description}
                        </p>
                      )}
                    </div>

                    <ArrowUpRight className="w-5 h-5 text-white/50 group-hover:text-[#F8C311] transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0 mt-1" />
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
