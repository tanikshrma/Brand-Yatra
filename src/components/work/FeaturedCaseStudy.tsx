import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AppRoute } from '../../data/services';
import { PortfolioProject, getProjectHref } from '../../data/projects';
import { ProjectCoverVisual } from './ProjectCoverVisual';
import {
  useGSAPReveal,
  useImageReveal,
  useParallax,
  useTextReveal,
} from '../animations/gsapHooks';

interface FeaturedCaseStudyProps {
  project: PortfolioProject;
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function FeaturedCaseStudy({
  project,
  onNavigate,
}: FeaturedCaseStudyProps) {
  const headerRef = useRef<HTMLDivElement | null>(null);
  const copyWrapRef = useRef<HTMLDivElement | null>(null);
  const imageWrapRef = useRef<HTMLDivElement | null>(null);
  const imageParallaxRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.09, duration: 0.84 });
  useGSAPReveal(copyWrapRef, { y: 20, duration: 0.8, delay: 0.1 });
  useImageReveal(imageWrapRef, { start: 'top 86%' });
  useParallax(imageParallaxRef, { yPercent: -6 });

  const href = getProjectHref(project.slug);

  return (
    <section
      data-cursor-theme="dark"
      className="bg-[#171717] text-white by-section-spacing border-y border-white/[0.07]"
    >
      <div className="by-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Editorial Narrative Column */}
          <div className="lg:col-span-5">
            <div ref={headerRef}>
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#A8A8A8] block mb-5"
              >
                FEATURED CASE STUDY
              </span>

              <h2 className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    CREATIVE THINKING.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-white/85">
                    PURPOSEFUL EXECUTION.
                  </span>
                </span>
              </h2>
            </div>

            <div ref={copyWrapRef} className="mt-8 pt-7 border-t border-white/[0.1]">
              <h3 className="font-heading text-[32px] sm:text-[38px] leading-none tracking-[0.02em] text-white">
                {project.title}
              </h3>

              <p className="text-[16px] leading-[1.64] text-[#A8A8A8] mt-4 max-w-[470px]">
                {project.description}
              </p>

              <div className="mt-8">
                <a
                  href={href}
                  data-cursor="link"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(href);
                  }}
                  className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-white border-b border-[#F8C311] pb-1.5 hover:text-[#F8C311] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
                >
                  <span>View Case Study</span>
                  <ArrowUpRight className="w-4 h-4 text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>
            </div>
          </div>

          {/* Right Large Cinematic Project Image */}
          <div className="lg:col-span-7">
            <a
              href={href}
              data-cursor="view"
              onClick={(e) => {
                e.preventDefault();
                onNavigate(href);
              }}
              aria-label={`View ${project.title} case study`}
              className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
            >
              <div
                ref={imageWrapRef}
                className="relative aspect-[3/2] w-full overflow-hidden rounded-none bg-[#0D0D0D] border border-white/[0.1]"
              >
                <ProjectCoverVisual
                  project={project}
                  size="hero"
                  parallaxRef={
                    project.coverPresentation === 'logo-plate'
                      ? imageParallaxRef
                      : undefined
                  }
                />
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
