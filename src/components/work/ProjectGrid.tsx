import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import { AppRoute } from '../../data/services';
import { PortfolioFilterCategory, PortfolioProject } from '../../data/projects';
import { ProjectCard, ProjectCardVariant } from './ProjectCard';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface ProjectGridProps {
  projects: PortfolioProject[];
  activeCategory: PortfolioFilterCategory;
  onNavigate: (path: AppRoute, hash?: string) => void;
  onResetFilter?: () => void;
}

/**
 * Resolves the asymmetric editorial layout slot for each card in a 5-item repeating cadence:
 * - Row 1: ~65% featured large (`lg:col-span-8`) + ~35% supporting (`lg:col-span-4`)
 * - Row 2: Two balanced project cards (`lg:col-span-6` + `lg:col-span-6`) with distinct image ratios
 * - Row 3: Full-width cinematic showcase (`lg:col-span-12`)
 * Also handles partial trailing rows cleanly when filtering reduces item count.
 */
function resolveLayoutSlot(
  index: number,
  total: number
): { colSpanClass: string; variant: ProjectCardVariant } {
  if (total === 1) {
    return {
      colSpanClass: 'md:col-span-2 lg:col-span-12',
      variant: 'cinematic-wide',
    };
  }

  const slot = index % 5;
  const isLast = index === total - 1;
  const isSecondToLast = index === total - 2;

  /* Prevent two back-to-back 12-col banners when total ends on slot 4 + slot 0 (e.g., 11 projects) */
  if (total % 5 === 1 && isSecondToLast) {
    return {
      colSpanClass: 'md:col-span-1 lg:col-span-6',
      variant: 'balanced-landscape',
    };
  }
  if (total % 5 === 1 && isLast) {
    return {
      colSpanClass: 'md:col-span-1 lg:col-span-6 lg:mt-10',
      variant: 'balanced-editorial',
    };
  }

  if (slot === 0) {
    if (isLast) {
      return {
        colSpanClass: 'md:col-span-2 lg:col-span-12',
        variant: 'cinematic-wide',
      };
    }
    return {
      colSpanClass: 'md:col-span-1 lg:col-span-8',
      variant: 'featured-large',
    };
  }

  if (slot === 1) {
    return {
      colSpanClass: 'md:col-span-1 lg:col-span-4',
      variant: 'supporting-compact',
    };
  }

  if (slot === 2) {
    if (isLast) {
      return {
        colSpanClass: 'md:col-span-2 lg:col-span-12',
        variant: 'cinematic-wide',
      };
    }
    return {
      colSpanClass: 'md:col-span-1 lg:col-span-6',
      variant: 'balanced-landscape',
    };
  }

  if (slot === 3) {
    return {
      colSpanClass: 'md:col-span-1 lg:col-span-6 lg:mt-10',
      variant: 'balanced-editorial',
    };
  }

  return {
    colSpanClass: 'md:col-span-2 lg:col-span-12',
    variant: 'cinematic-wide',
  };
}

export function ProjectGrid({
  projects,
  activeCategory,
  onNavigate,
  onResetFilter,
}: ProjectGridProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const hasInitializedRef = useRef(false);

  /* Initial ScrollTrigger clip-path & staggered card entrance */
  useIsomorphicLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      if (reduced) return;

      const ctx = gsap.context(() => {
        const cards = Array.from(grid.querySelectorAll<HTMLElement>('[data-work-card]'));
        const masks = Array.from(grid.querySelectorAll<HTMLElement>('[data-work-image-mask]'));

        cards.forEach((card, index) => {
          gsap.fromTo(
            card,
            { y: 24, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.72,
              delay: (index % 2) * 0.06,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: card,
                start: 'top 92%',
                toggleActions: 'play none none reverse',
              },
            }
          );
        });

        masks.forEach((mask, index) => {
          gsap.fromTo(
            mask,
            { clipPath: 'inset(6% 0% 6% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 0.86,
              delay: (index % 2) * 0.06,
              ease: 'power3.out',
              clearProps: 'clipPath',
              scrollTrigger: {
                trigger: mask,
                start: 'top 92%',
                toggleActions: 'play none none reverse',
              },
            }
          );
        });

        ScrollTrigger.refresh();
      }, grid);

      return () => ctx.revert();
    }

    /* Smooth GSAP filter switch animation without resetting scroll position */
    if (reduced) {
      ScrollTrigger.refresh();
      return;
    }

    const ctx = gsap.context(() => {
      const cards = grid.querySelectorAll('[data-work-card]');
      if (cards.length) {
        gsap.fromTo(
          cards,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.58,
            stagger: 0.06,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            onComplete: () => {
              ScrollTrigger.refresh();
            },
          }
        );
      } else {
        ScrollTrigger.refresh();
      }
    }, grid);

    return () => ctx.revert();
  }, [activeCategory]);

  return (
    <section
      data-cursor-theme="dark"
      aria-label="Selected Brand Yatra Projects"
      className="bg-[#0D0D0D] text-white pb-24 lg:pb-36"
    >
      <div className="by-container">
        <div
          ref={gridRef}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-x-6 lg:gap-x-8 gap-y-12 lg:gap-y-16 items-start"
        >
          {projects.length > 0 ? (
            projects.map((project, index) => {
              const { colSpanClass, variant } = resolveLayoutSlot(
                index,
                projects.length
              );
              return (
                <div key={project.slug} className={colSpanClass}>
                  <ProjectCard
                    project={project}
                    variant={variant}
                    onNavigate={onNavigate}
                  />
                </div>
              );
            })
          ) : (
            <div
              data-work-card
              className="md:col-span-2 lg:col-span-12 border border-white/[0.1] bg-[#141414] px-7 py-12 sm:px-10 sm:py-16"
            >
              <span className="eyebrow-label text-[#A8A8A8] block mb-4">
                {activeCategory.toUpperCase()}
              </span>
              <h3 className="font-heading text-[34px] sm:text-[44px] leading-[0.98] tracking-[0.02em] text-white">
                PUBLISHED CASE STUDIES IN PREPARATION.
              </h3>
              <p className="mt-4 text-[15.5px] sm:text-[16px] leading-[1.64] text-[#A8A8A8] max-w-[56ch]">
                We only publish verified client work once project documentation and
                original visual assets are approved. Explore all published work in
                the meantime.
              </p>

              {onResetFilter && (
                <div className="mt-7">
                  <button
                    type="button"
                    data-cursor="link"
                    onClick={onResetFilter}
                    className="group inline-flex items-center gap-2 text-[14px] font-semibold text-white border-b border-[#F8C311] pb-1 hover:text-[#F8C311] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
                  >
                    <span>View All Work</span>
                    <ArrowUpRight className="w-4 h-4 text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
