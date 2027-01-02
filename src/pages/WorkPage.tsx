import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUpRight,
  Clapperboard,
  Globe,
  Megaphone,
  Palette,
} from 'lucide-react';
import { AppRoute, ServiceSlug, getServiceHref } from '../data/services';
import {
  PORTFOLIO_FILTERS,
  PortfolioFilterCategory,
} from '../data/projects';
import { useCms } from '../context/CmsContext';
import { BrandButton } from '../components/ui/BrandButton';
import { useGlobalInteractions } from '../components/ui/GlobalInteractions';
import { useSmoothScroll } from '../components/animations/SmoothScrollProvider';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../components/animations/gsapHooks';
import { ProjectFilters } from '../components/work/ProjectFilters';
import { ProjectGrid } from '../components/work/ProjectGrid';
import { FeaturedCaseStudy } from '../components/work/FeaturedCaseStudy';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface WorkPageProps {
  onNavigate: (path: AppRoute, hash?: string) => void;
  onStartProject: (preselectedService?: string) => void;
}

const CREATIVE_EXPERTISE_COLUMNS: {
  number: string;
  title: string;
  description: string;
  slug: ServiceSlug;
  Icon: typeof Palette;
}[] = [
  {
    number: '01',
    title: 'Branding',
    description: 'Logos and brand kits that earn instant trust.',
    slug: 'branding',
    Icon: Palette,
  },
  {
    number: '02',
    title: 'Web Development',
    description: 'Fast, mobile-ready websites built for leads.',
    slug: 'web-development',
    Icon: Globe,
  },
  {
    number: '03',
    title: 'Digital Marketing',
    description: 'Local SEO, Google Ads and Meta Ads that convert.',
    slug: 'lead-generation',
    Icon: Megaphone,
  },
  {
    number: '04',
    title: 'Creative Studio',
    description: 'Reels, graphics and social content that sell.',
    slug: 'video-motion',
    Icon: Clapperboard,
  },
];

const PROJECT_APPROACH_STATEMENTS = [
  {
    number: '01',
    title: 'Understand Your Business',
    description: 'Start with your customers, local market and real monthly goals.',
  },
  {
    number: '02',
    title: 'Build With Purpose',
    description: 'Clean design, clear offers and mobile-first execution without fluff.',
  },
  {
    number: '03',
    title: 'Refine For Results',
    description: 'Track leads closely and improve what brings real customers.',
  },
];

export function WorkPage({ onNavigate, onStartProject }: WorkPageProps) {
  const { projects } = useCms();
  const [activeCategory, setActiveCategory] =
    useState<PortfolioFilterCategory>('All Work');

  const { scrollTo } = useSmoothScroll();
  const { isHeroReady } = useGlobalInteractions();
  const heroTlRef = useRef<gsap.core.Timeline | null>(null);

  /* Section 01: Portfolio Hero Refs */
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroScrollDriftRef = useRef<HTMLDivElement | null>(null);
  const heroEyebrowRef = useRef<HTMLSpanElement | null>(null);
  const heroHeadlineRef = useRef<HTMLHeadingElement | null>(null);
  const heroRightColRef = useRef<HTMLDivElement | null>(null);
  const heroDividerRef = useRef<HTMLDivElement | null>(null);
  const heroScrollCueRef = useRef<HTMLDivElement | null>(null);

  /* Section 05: Creative Expertise Refs */
  const expertiseHeaderRef = useRef<HTMLDivElement | null>(null);
  const expertiseIntroRef = useRef<HTMLParagraphElement | null>(null);
  const expertiseGridRef = useRef<HTMLDivElement | null>(null);

  /* Section 06: Approach Refs */
  const approachHeaderRef = useRef<HTMLDivElement | null>(null);
  const approachIntroRef = useRef<HTMLParagraphElement | null>(null);
  const approachListRef = useRef<HTMLDivElement | null>(null);

  /* Section 07: Project CTA Refs */
  const ctaHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const ctaCopyRef = useRef<HTMLParagraphElement | null>(null);
  const ctaActionsRef = useRef<HTMLDivElement | null>(null);

  const publishedProjects = useMemo(
    () => projects.filter((p) => p.status === 'published'),
    [projects]
  );

  /* Compute counts & filtered published projects in React state without page reload */
  const projectCounts = useMemo(() => {
    const counts = {} as Record<PortfolioFilterCategory, number>;
    for (const category of PORTFOLIO_FILTERS) {
      counts[category] =
        category === 'All Work'
          ? publishedProjects.length
          : publishedProjects.filter((p) => p.categories.includes(category)).length;
    }
    return counts;
  }, [publishedProjects]);

  const filteredProjects = useMemo(() => {
    if (activeCategory === 'All Work') return publishedProjects;
    return publishedProjects.filter((project) =>
      project.categories.includes(activeCategory)
    );
  }, [activeCategory, publishedProjects]);

  const featuredCaseStudy = useMemo(
    () =>
      publishedProjects
        .filter((p) => p.featured)
        .sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99))[0] ??
      publishedProjects[0],
    [publishedProjects]
  );

  /* Hero Masked Reveal, Divider Line Expansion & Gentle Scroll-Linked Drift */
  useIsomorphicLayoutEffect(() => {
    const hero = heroSectionRef.current;
    if (!hero) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const lines = heroHeadlineRef.current?.querySelectorAll('[data-work-hero-line]');
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'power3.out' },
      });

      if (heroEyebrowRef.current) {
        tl.fromTo(
          heroEyebrowRef.current,
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, clearProps: 'transform' },
          0.05
        );
      }

      if (lines && lines.length) {
        tl.fromTo(
          lines,
          { yPercent: 108 },
          {
            yPercent: 0,
            duration: 0.88,
            stagger: 0.08,
            clearProps: 'transform',
          },
          0.14
        );
      }

      if (heroRightColRef.current) {
        tl.fromTo(
          heroRightColRef.current,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.78, clearProps: 'transform' },
          0.34
        );
      }

      if (heroDividerRef.current) {
        tl.fromTo(
          heroDividerRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.9, ease: 'power3.out' },
          0.42
        );
      }

      if (heroScrollCueRef.current) {
        tl.fromTo(
          heroScrollCueRef.current,
          { y: 10, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.65, clearProps: 'transform' },
          0.54
        );
      }

      /* Gentle scroll-linked movement on the hero editorial block */
      if (heroScrollDriftRef.current) {
        gsap.to(heroScrollDriftRef.current, {
          yPercent: -4,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.6,
          },
        });
      }

      heroTlRef.current = tl;
    }, hero);

    return () => {
      heroTlRef.current = null;
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    if (isHeroReady && heroTlRef.current) {
      heroTlRef.current.play(0);
    }
  }, [isHeroReady]);

  /* Sections 05, 06 & 07 Scroll Animations */
  useTextReveal(expertiseHeaderRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(expertiseIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(expertiseGridRef, { y: 22, stagger: 0.08, duration: 0.78 });

  useTextReveal(approachHeaderRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(approachIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(approachListRef, { y: 22, stagger: 0.09, duration: 0.8 });

  useTextReveal(ctaHeadingRef, { stagger: 0.08, duration: 0.82, start: 'top 94%' });
  useGSAPReveal(ctaCopyRef, { y: 18, duration: 0.72, delay: 0.08, start: 'top 95%' });
  useGSAPReveal(ctaActionsRef, { y: 18, duration: 0.75, delay: 0.14, start: 'top 95%' });

  return (
    <div className="bg-[#0D0D0D] text-white">
      {/* ===================================================================
          SECTION 01 | PORTFOLIO HERO (Typography-First Editorial Composition)
         =================================================================== */}
      <section
        ref={heroSectionRef}
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white pt-32 sm:pt-36 lg:pt-44 pb-12 lg:pb-16"
      >
        <div ref={heroScrollDriftRef} className="by-container will-change-transform">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            {/* Left Column: Eyebrow + Oversized Four-Line Headline */}
            <div className="lg:col-span-7">
              <span
                ref={heroEyebrowRef}
                className="eyebrow-label text-[#A8A8A8] block mb-5"
              >
                SELECTED WORK
              </span>

              <h1
                ref={heroHeadlineRef}
                className="font-heading text-[44px] min-[375px]:text-[56px] sm:text-[78px] lg:text-[98px] xl:text-[112px] leading-[0.9] tracking-[0.012em] uppercase text-white"
              >
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-work-hero-line className="block">
                    IDEAS MADE
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-work-hero-line className="block text-[#F8C311]">
                    VISIBLE.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-work-hero-line className="block">
                    IMPACT MADE
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-work-hero-line className="block">
                    REAL.
                  </span>
                </span>
              </h1>
            </div>

            {/* Right Column: Supporting Description + Explore Projects ↘ Link */}
            <div ref={heroRightColRef} className="lg:col-span-5 lg:pb-2">
              <div className="max-w-[460px] lg:ml-auto">
                <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#A8A8A8]">
                  Branding, websites and marketing built to help startups and growing brands stand
                  out and win loyal customers.
                </p>

                <div className="mt-7">
                  <button
                    type="button"
                    data-cursor="link"
                    onClick={() => scrollTo('#portfolio-projects')}
                    className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-white border-b border-white/30 hover:border-[#F8C311] hover:text-[#F8C311] pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
                  >
                    <span>Explore Projects</span>
                    <ArrowDownRight className="w-4 h-4 text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Horizontal Divider Expansion + Minimal Scroll Indicator */}
          <div className="mt-12 lg:mt-16">
            <div
              ref={heroDividerRef}
              aria-hidden="true"
              className="h-[1px] w-full bg-white/[0.12] origin-left"
            />

            <div
              ref={heroScrollCueRef}
              className="pt-6 flex items-center justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => scrollTo('#portfolio-projects')}
                className="group inline-flex items-center gap-2.5 eyebrow-label text-[#A8A8A8] hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F8C311]"
              >
                <span>SCROLL TO PORTFOLIO</span>
                <ArrowDown className="w-3.5 h-3.5 text-[#F8C311] transition-transform duration-300 group-hover:translate-y-1" />
              </button>

              <span className="hidden sm:inline eyebrow-label text-white/35 tabular-nums">
                {String(publishedProjects.length).padStart(2, '0')} PUBLISHED{' '}
                {publishedProjects.length === 1 ? 'PROJECT' : 'PROJECTS'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 02 | PROJECT FILTERS
         =================================================================== */}
      <ProjectFilters
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        projectCounts={projectCounts}
      />

      {/* ===================================================================
          SECTION 03 | FEATURED PROJECTS (Asymmetric Editorial Grid)
         =================================================================== */}
      <ProjectGrid
        projects={filteredProjects}
        activeCategory={activeCategory}
        onNavigate={onNavigate}
        onResetFilter={() => setActiveCategory('All Work')}
      />

      {/* ===================================================================
          SECTION 04 | FEATURED CASE STUDY (#171717 Editorial Feature)
         =================================================================== */}
      {featuredCaseStudy && (
        <FeaturedCaseStudy
          project={featuredCaseStudy}
          onNavigate={onNavigate}
        />
      )}

      {/* ===================================================================
          SECTION 05 | OUR CREATIVE EXPERTISE (Warm Off-White Contrast)
         =================================================================== */}
      <section
        data-cursor-theme="light"
        className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end pb-10 lg:pb-14 border-b border-[#0D0D0D]/12">
            <div ref={expertiseHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                WHAT WE BRING TO EVERY PROJECT
              </span>

              <h2 className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Different disciplines.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    One creative vision.
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={expertiseIntroRef}
                className="text-[16px] sm:text-[17px] leading-[1.66] text-[#0D0D0D]/70 max-w-[440px] lg:ml-auto"
              >
                One practical creative partner for your brand, website and daily marketing.
              </p>
            </div>
          </div>

          {/* 2×2 Architectural Discipline Cards Matching Homepage */}
          <div
            ref={expertiseGridRef}
            className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
          >
            {CREATIVE_EXPERTISE_COLUMNS.map((item) => {
              const href = getServiceHref(item.slug);
              const Icon = item.Icon;
              return (
                <a
                  key={item.number}
                  href={href}
                  data-stagger-item
                  data-cursor="link"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(href);
                  }}
                  aria-label={`${item.title} — ${item.description}`}
                  className="group relative bg-white border border-[#0D0D0D]/12 p-8 sm:p-10 lg:p-11 flex flex-col justify-between transition-[border-color,box-shadow] duration-300 hover:border-[#0D0D0D]/35 hover:shadow-[0_18px_40px_-24px_rgba(13,13,13,0.18)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D0D0D]"
                >
                  <div className="flex items-center justify-between gap-6 pb-6 border-b border-[#0D0D0D]/10">
                    <Icon
                      aria-hidden="true"
                      className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.8] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
                    />

                    <span
                      aria-hidden="true"
                      className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.01em] tabular-nums text-[#0D0D0D]/[0.09] transition-colors duration-300 group-hover:text-[#0D0D0D]/[0.18] select-none"
                    >
                      {item.number}
                    </span>
                  </div>

                  <div className="pt-7 flex-1 flex flex-col">
                    <h3 className="font-heading text-[36px] sm:text-[42px] lg:text-[46px] leading-[0.95] tracking-[0.018em] uppercase text-[#0D0D0D] transition-transform duration-300 ease-out group-hover:translate-x-1">
                      {item.title}
                    </h3>

                    <p className="text-[15.5px] sm:text-[16px] leading-[1.66] text-[#0D0D0D]/72 mt-3.5 max-w-[44ch]">
                      {item.description}
                    </p>

                    <div className="mt-auto pt-7 flex items-center justify-between gap-4">
                      <span
                        aria-hidden="true"
                        className="block w-12 h-[2px] bg-[#F8C311] transition-all duration-300 ease-out group-hover:w-20"
                      />
                      <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0D0D0D]/75 group-hover:text-[#0D0D0D] transition-colors">
                        <span>Explore</span>
                        <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 06 | OUR APPROACH TO EVERY PROJECT (Dark Editorial Statements)
         =================================================================== */}
      <section
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-16 lg:mb-24">
            <div ref={approachHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#A8A8A8] block mb-5"
              >
                THE THINKING BEHIND THE WORK
              </span>

              <h2 className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Not just good-looking.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Built with <span className="text-[#F8C311]">purpose.</span>
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={approachIntroRef}
                className="text-[16px] leading-[1.6] text-[#A8A8A8] max-w-[430px] lg:ml-auto"
              >
                Every project is built to make your business clearer, stronger and easier to buy
                from.
              </p>
            </div>
          </div>

          {/* Three Large Unboxed Editorial Statements With Horizontal Separators */}
          <div ref={approachListRef} className="border-t border-white/[0.1]">
            {PROJECT_APPROACH_STATEMENTS.map(({ number, title, description }) => (
              <div
                key={number}
                data-stagger-item
                className="group relative border-b border-white/[0.1] py-8 sm:py-10 lg:py-12 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-center transition-colors duration-300 hover:border-[#F8C311]/45"
              >
                <div className="md:col-span-2 flex items-center">
                  <span className="font-heading text-[38px] sm:text-[46px] leading-none tracking-[0.02em] text-white/30 tabular-nums transition-colors duration-300 group-hover:text-[#F8C311]">
                    {number}
                  </span>
                </div>

                <div className="md:col-span-5">
                  <h3 className="font-heading text-[32px] sm:text-[38px] leading-[1.02] tracking-[0.02em] text-white transition-transform duration-300 ease-out group-hover:translate-x-1">
                    {title}
                  </h3>
                </div>

                <div className="md:col-span-5">
                  <p className="text-[15.5px] leading-[1.58] text-[#A8A8A8] max-w-[440px]">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 07 | PROJECT CTA (Full-Width Brand Yatra Yellow)
         =================================================================== */}
      <section
        data-cursor-theme="yellow"
        className="bg-[#F8C311] text-[#0D0D0D] py-20 sm:py-24 lg:py-32"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-7">
              <h2
                ref={ctaHeadingRef}
                className="font-heading text-[42px] min-[375px]:text-[50px] sm:text-[68px] lg:text-[84px] leading-[0.92] tracking-[0.015em] uppercase text-[#0D0D0D]"
              >
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    YOUR BUSINESS
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    COULD BE NEXT.
                  </span>
                </span>
              </h2>

              <p
                ref={ctaCopyRef}
                className="text-[16px] sm:text-[17px] leading-[1.58] text-[#0D0D0D]/85 max-w-[470px] mt-5"
              >
                Need a sharp logo, a fast website or steady leads? Let&apos;s build a practical plan
                for your business.
              </p>
            </div>

            <div
              ref={ctaActionsRef}
              className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-start xl:items-center lg:justify-end gap-6"
            >
              <BrandButton
                variant="dark"
                size="lg"
                onClick={() => onStartProject()}
              >
                Start a Project
              </BrandButton>

              <button
                type="button"
                onClick={() => onNavigate('/', '#services')}
                className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#0D0D0D] border-b border-[#0D0D0D]/40 hover:border-[#0D0D0D] pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0D0D0D]"
              >
                <span>Explore Our Services</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2.3] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
