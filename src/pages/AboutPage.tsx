import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  ArrowDown,
  ArrowUpRight,
  BadgeIndianRupee,
  Clapperboard,
  Compass,
  Globe,
  Megaphone,
  Palette,
  PenTool,
  Search,
  Store,
  TrendingUp,
} from 'lucide-react';
import { AppRoute, ServiceSlug, getServiceHref } from '../data/services';
import { BrandButton } from '../components/ui/BrandButton';
import { useGlobalInteractions } from '../components/ui/GlobalInteractions';
import { ResilientImage } from '../components/ui/ResilientImage';
import { useSmoothScroll } from '../components/animations/SmoothScrollProvider';
import {
  useGSAPReveal,
  useParallax,
  useStaggerReveal,
  useTextReveal,
} from '../components/animations/gsapHooks';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface AboutPageProps {
  onNavigate: (path: AppRoute, hash?: string) => void;
  onStartProject: (preselectedService?: string) => void;
}

const STORY_HIGHLIGHTS = [
  {
    title: 'Built for startups & local brands',
    detail: 'Startups, shops, cafes, clinics and growing service founders.',
    Icon: Store,
  },
  {
    title: 'Clear, honest budgets',
    detail: 'Practical packages without enterprise retainers or hidden fees.',
    Icon: BadgeIndianRupee,
  },
  {
    title: 'Focused on real results',
    detail: 'More calls, inquiries and customers — not just pretty slides.',
    Icon: TrendingUp,
  },
];

const BELIEF_VALUES = [
  {
    number: '01',
    title: 'Think Strategically',
    description: 'Start with your business goals, local market and real customer needs.',
  },
  {
    number: '02',
    title: 'Create With Purpose',
    description: 'Clean design and clear messaging that makes people trust you fast.',
  },
  {
    number: '03',
    title: 'Build For People',
    description: 'Simple, mobile-friendly websites and ads built for everyday customers.',
  },
  {
    number: '04',
    title: 'Grow Together',
    description: 'Direct communication, honest updates and long-term business support.',
  },
];

const ABOUT_EXPERTISE: {
  number: string;
  title: string;
  description: string;
  slug: ServiceSlug;
  Icon: typeof Palette;
}[] = [
  {
    number: '01',
    title: 'Branding & Identity',
    description: 'Logos, colors and brand kits that make new and growing brands look trusted.',
    slug: 'branding',
    Icon: Palette,
  },
  {
    number: '02',
    title: 'Digital Marketing',
    description: 'Local SEO, Google Ads and Meta Ads built for steady daily inquiries.',
    slug: 'lead-generation',
    Icon: Megaphone,
  },
  {
    number: '03',
    title: 'Website Development',
    description: 'Fast, mobile-first business websites designed to turn visitors into leads.',
    slug: 'web-development',
    Icon: Globe,
  },
  {
    number: '04',
    title: 'Creative Studio',
    description: 'Scroll-stopping posts, reels and creatives for Instagram and ads.',
    slug: 'video-motion',
    Icon: Clapperboard,
  },
];

const APPROACH_STAGES = [
  {
    number: '01',
    title: 'DISCOVER',
    description: 'Understand your business, customers and monthly growth goals.',
    Icon: Search,
  },
  {
    number: '02',
    title: 'DEFINE',
    description: 'Pick the right brand look, website plan and marketing channels.',
    Icon: Compass,
  },
  {
    number: '03',
    title: 'DESIGN & DEVELOP',
    description: 'Build your identity, website and campaigns cleanly and on time.',
    Icon: PenTool,
  },
  {
    number: '04',
    title: 'REFINE & GROW',
    description: 'Track inquiries closely and keep improving what brings customers.',
    Icon: TrendingUp,
  },
];

const PEOPLE_WORKSPACE_IMAGE = '/images/about/team-creative-collaboration.jpg';

export function AboutPage({
  onNavigate,
  onStartProject,
}: AboutPageProps) {
  const { scrollTo } = useSmoothScroll();
  const { isHeroReady } = useGlobalInteractions();
  const aboutHeroTlRef = useRef<gsap.core.Timeline | null>(null);

  /* Section 01: Hero Refs */
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroEyebrowRef = useRef<HTMLSpanElement | null>(null);
  const heroHeadlineRef = useRef<HTMLHeadingElement | null>(null);
  const heroDescRef = useRef<HTMLDivElement | null>(null);
  const heroImageFrameRef = useRef<HTMLDivElement | null>(null);
  const heroImageParallaxRef = useRef<HTMLDivElement | null>(null);

  /* Section 02: Our Story Refs */
  const storyImageWrapRef = useRef<HTMLDivElement | null>(null);
  const storyImageParallaxRef = useRef<HTMLDivElement | null>(null);
  const storyHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const storyCopyRef = useRef<HTMLDivElement | null>(null);

  /* Section 03: What We Believe Refs */
  const beliefHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const beliefIntroRef = useRef<HTMLParagraphElement | null>(null);
  const beliefListRef = useRef<HTMLDivElement | null>(null);

  /* Section 04: What We Do Refs */
  const expertiseHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const expertiseIntroRef = useRef<HTMLParagraphElement | null>(null);
  const expertiseGridRef = useRef<HTMLDivElement | null>(null);

  /* Section 05: How We Think Refs */
  const approachHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const approachIntroRef = useRef<HTMLParagraphElement | null>(null);
  const approachGridRef = useRef<HTMLDivElement | null>(null);

  /* Section 06: Our People Refs */
  const peopleHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const peopleIntroRef = useRef<HTMLParagraphElement | null>(null);
  const peopleImageRef = useRef<HTMLDivElement | null>(null);

  /* Section 07: Our Commitment Refs */
  const commitmentHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const commitmentCopyRef = useRef<HTMLParagraphElement | null>(null);

  /* Section 08: Final CTA Refs */
  const finalCtaRef = useRef<HTMLDivElement | null>(null);

  /* Hero Entrance & Image Clip Reveal + Parallax */
  useIsomorphicLayoutEffect(() => {
    const hero = heroSectionRef.current;
    if (!hero) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const lines = heroHeadlineRef.current?.querySelectorAll('[data-about-hero-line]');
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
            duration: 0.9,
            stagger: 0.09,
            clearProps: 'transform',
          },
          0.14
        );
      }

      if (heroDescRef.current) {
        tl.fromTo(
          heroDescRef.current,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.78, clearProps: 'transform' },
          0.42
        );
      }

      if (heroImageFrameRef.current) {
        tl.fromTo(
          heroImageFrameRef.current,
          { clipPath: 'inset(10% 0% 10% 0%)', opacity: 0 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            opacity: 1,
            duration: 1.05,
            clearProps: 'clipPath',
          },
          0.32
        );
      }

      aboutHeroTlRef.current = tl;
    }, hero);

    return () => {
      aboutHeroTlRef.current = null;
      ctx.revert();
    };
  }, []);

  useEffect(() => {
    if (isHeroReady && aboutHeroTlRef.current) {
      aboutHeroTlRef.current.play(0);
    }
  }, [isHeroReady]);

  useParallax(heroImageParallaxRef, { yPercent: -6 });

  /* Section 02 Animations */
  useGSAPReveal(storyImageWrapRef, { clipReveal: true, start: 'top 84%' });
  useParallax(storyImageParallaxRef, { yPercent: -5 });
  useTextReveal(storyHeadingRef, { stagger: 0.08, duration: 0.82 });
  useStaggerReveal(storyCopyRef, { y: 18, stagger: 0.09, duration: 0.78 });

  /* Section 03 Animations */
  useTextReveal(beliefHeadingRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(beliefIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(beliefListRef, { y: 22, stagger: 0.09, duration: 0.8 });

  /* Section 04 Animations */
  useTextReveal(expertiseHeadingRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(expertiseIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(expertiseGridRef, { y: 24, stagger: 0.09, duration: 0.8 });

  /* Section 05 Approach Card Animations */
  useTextReveal(approachHeadingRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(approachIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(approachGridRef, { y: 22, stagger: 0.08, duration: 0.78 });

  /* Section 06, 07 & 08 Animations */
  useTextReveal(peopleHeadingRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(peopleIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useGSAPReveal(peopleImageRef, { clipReveal: true, start: 'top 84%' });

  useTextReveal(commitmentHeadingRef, { stagger: 0.09, duration: 0.88 });
  useGSAPReveal(commitmentCopyRef, { y: 18, duration: 0.8, delay: 0.12 });

  useGSAPReveal(finalCtaRef, { y: 24, duration: 0.85, start: 'top 88%' });

  return (
    <div className="bg-[#0D0D0D] text-white">
      {/* ===================================================================
          SECTION 01 | ABOUT HERO
         =================================================================== */}
      <section
        ref={heroSectionRef}
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white pt-32 sm:pt-36 lg:pt-44 pb-20 lg:pb-28"
      >
        <div className="by-container">
          <span
            ref={heroEyebrowRef}
            className="eyebrow-label text-[#A8A8A8] block mb-5"
          >
            ABOUT BRAND YATRA
          </span>

          {/* Oversized Left-Aligned Headline */}
          <h1
            ref={heroHeadlineRef}
            className="font-heading text-[52px] sm:text-[74px] lg:text-[98px] xl:text-[110px] leading-[0.91] tracking-[0.012em] uppercase text-white max-w-[1060px]"
          >
            <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
              <span data-about-hero-line className="block">
                WE DON&apos;T JUST
              </span>
            </span>
            <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
              <span data-about-hero-line className="block">
                BUILD BRANDS.
              </span>
            </span>
            <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
              <span data-about-hero-line className="block">
                WE BUILD <span className="text-[#F8C311]">WHAT&apos;S NEXT.</span>
              </span>
            </span>
          </h1>

          {/* Subtle Horizontal Divider + Minimal Scroll Indicator (Left) & Supporting Copy (Lower Right) */}
          <div
            ref={heroDescRef}
            className="mt-12 lg:mt-16 pt-8 lg:pt-10 border-t border-white/[0.1] grid grid-cols-1 lg:grid-cols-12 gap-8 items-end"
          >
            <div className="lg:col-span-5">
              <button
                type="button"
                onClick={() => scrollTo('#about-story')}
                className="group inline-flex items-center gap-2.5 eyebrow-label text-[#A8A8A8] hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F8C311]"
              >
                <span>SCROLL TO EXPLORE</span>
                <ArrowDown className="w-3.5 h-3.5 text-[#F8C311] transition-transform duration-300 group-hover:translate-y-1" />
              </button>
            </div>

            <div className="lg:col-span-7 lg:pl-12">
              <p className="text-[16px] sm:text-[17.5px] leading-[1.6] text-[#A8A8A8] max-w-[520px] lg:ml-auto">
                Practical branding, websites and digital marketing built for startups and growing
                brands ready to stand out.
              </p>
            </div>
          </div>

          {/* Wide Authentic Studio Photograph With Cinematic Crop */}
          <div
            ref={heroImageFrameRef}
            className="mt-14 lg:mt-20 relative aspect-[16/9] lg:aspect-[21/9] w-full overflow-hidden bg-[#191919]"
          >
            <div
              ref={heroImageParallaxRef}
              className="absolute -inset-y-8 inset-x-0 will-change-transform"
            >
              <ResilientImage
                src="/images/home/about-glass-studio.jpg"
                alt="Brand Yatra contemporary creative studio interior with black-framed glass partitions and travertine meeting table"
                loading="eager"
                decoding="async"
                className="w-full h-full object-cover object-center"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 02 | OUR STORY (Warm Off-White Editorial Contrast)
         =================================================================== */}
      <section
        id="about-story"
        data-cursor-theme="light"
        className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-20 items-center">
            {/* Collaborative Workspace Image Column */}
            <div className="lg:col-span-6">
              <div
                ref={storyImageWrapRef}
                className="relative aspect-[4/4.2] w-full overflow-hidden bg-[#E6E4DE]"
              >
                <div
                  ref={storyImageParallaxRef}
                  className="absolute -inset-y-7 inset-x-0 will-change-transform"
                >
                  <ResilientImage
                    src="/images/services/graphic-design-editorial.jpg"
                    alt="Creative director studio desk with layout proportion sketchbook, scale ruler and tactile brand color swatches"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Editorial Narrative Column */}
            <div className="lg:col-span-6">
              <span className="eyebrow-label text-[#0D0D0D]/60 block mb-5">
                OUR STORY
              </span>

              <h2 ref={storyHeadingRef} className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Every great journey
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/80">
                    begins with an idea.
                  </span>
                </span>
              </h2>

              <div
                ref={storyCopyRef}
                className="mt-7 space-y-6 text-[16px] leading-[1.6] text-[#0D0D0D]/75 max-w-[540px]"
              >
                <p data-stagger-item className="text-[#0D0D0D] font-medium">
                  Startups and growing brands deserve the same sharp design and smart marketing as
                  big names — without agency jargon or inflated budgets.
                </p>

                <div className="space-y-4 pt-1">
                  {STORY_HIGHLIGHTS.map(({ title, detail, Icon }) => (
                    <div
                      key={title}
                      data-stagger-item
                      className="flex items-start gap-4 border-t border-[#0D0D0D]/12 pt-4"
                    >
                      <Icon
                        aria-hidden="true"
                        className="w-5 h-5 sm:w-6 sm:h-6 text-[#F8C311] stroke-[1.9] shrink-0 mt-0.5"
                      />
                      <div>
                        <h3 className="font-heading text-[22px] tracking-[0.03em] leading-[1.08] uppercase text-[#0D0D0D]">
                          {title}
                        </h3>
                        <p className="text-[14.5px] leading-[1.5] text-[#0D0D0D]/68 mt-1">
                          {detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div data-stagger-item className="pt-2">
                  <BrandButton
                    variant="gold"
                    size="md"
                    onClick={() => onNavigate('/work')}
                  >
                    Explore Our Work
                  </BrandButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 03 | WHAT WE BELIEVE (Dark Editorial Value Rows)
         =================================================================== */}
      <section
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-16 lg:mb-24">
            <div className="lg:col-span-7">
              <span className="eyebrow-label text-[#A8A8A8] block mb-5">
                OUR PHILOSOPHY
              </span>

              <h2 ref={beliefHeadingRef} className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Good design gets attention.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Great thinking <span className="text-[#F8C311]">creates impact.</span>
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={beliefIntroRef}
                className="text-[16px] leading-[1.6] text-[#A8A8A8] max-w-[420px] lg:ml-auto"
              >
                Every rupee and every design choice should help your business attract better
                customers.
              </p>
            </div>
          </div>

          {/* Four Editorial Value Rows */}
          <div ref={beliefListRef} className="border-t border-white/[0.1]">
            {BELIEF_VALUES.map(({ number, title, description }) => (
              <div
                key={number}
                data-stagger-item
                className="relative border-b border-white/[0.1] py-7 sm:py-9 lg:py-11 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-center"
              >
                <div className="md:col-span-2 flex items-center">
                  <span className="font-heading text-[36px] sm:text-[44px] leading-none tracking-[0.02em] text-white/30 tabular-nums">
                    {number}
                  </span>
                </div>

                <div className="md:col-span-5">
                  <h3 className="font-heading text-[30px] sm:text-[36px] leading-[1.02] tracking-[0.02em] text-white">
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
          SECTION 04 | WHAT WE DO (Off-White 2x2 Architectural Expertise Grid)
         =================================================================== */}
      <section
        data-cursor-theme="light"
        className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end pb-10 lg:pb-14 border-b border-[#0D0D0D]/12">
            <div className="lg:col-span-7">
              <span className="eyebrow-label text-[#0D0D0D]/60 block mb-5">
                OUR EXPERTISE
              </span>

              <h2 ref={expertiseHeadingRef} className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    One creative partner.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    Every digital possibility.
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={expertiseIntroRef}
                className="text-[16px] leading-[1.6] text-[#0D0D0D]/70 max-w-[420px] lg:ml-auto"
              >
                Everything your business needs online — handled smoothly under one roof.
              </p>
            </div>
          </div>

          <div
            ref={expertiseGridRef}
            className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
          >
            {ABOUT_EXPERTISE.map((item) => {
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
                  aria-label={`Explore ${item.title}`}
                  className="group relative flex flex-col justify-between bg-white border border-[#0D0D0D]/12 p-8 sm:p-10 lg:p-11 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D0D0D]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#0D0D0D]/10">
                      <Icon
                        aria-hidden="true"
                        className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.8] shrink-0"
                      />

                      <span
                        aria-hidden="true"
                        className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.015em] text-[#0D0D0D]/[0.09] tabular-nums select-none"
                      >
                        {item.number}
                      </span>
                    </div>

                    <div className="pt-7">
                      <h3 className="font-heading text-[32px] sm:text-[38px] lg:text-[42px] leading-[0.96] tracking-[0.018em] uppercase text-[#0D0D0D]">
                        {item.title}
                      </h3>

                      <p className="mt-4 text-[15px] sm:text-[15.5px] leading-[1.65] text-[#0D0D0D]/70 max-w-[44ch]">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 pt-4 flex items-center justify-between gap-4">
                    <div className="w-12 h-[2px] bg-[#F8C311]" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.12em] text-[#0D0D0D]/75 group-hover:text-[#0D0D0D] transition-colors">
                      <span>Explore</span>
                      <ArrowUpRight className="w-4 h-4 text-[#0D0D0D]/60 group-hover:text-[#0D0D0D] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 05 | HOW WE THINK (2x2 Static Dark Architectural Cards)
         =================================================================== */}
      <section
        data-cursor-theme="dark"
        className="bg-[#171717] text-white by-section-spacing border-t border-white/[0.08]"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end pb-10 lg:pb-14 border-b border-white/[0.1]">
            <div className="lg:col-span-7">
              <span className="eyebrow-label text-[#A8A8A8] block mb-5">
                OUR APPROACH
              </span>

              <h2 ref={approachHeadingRef} className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    From the first conversation
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#F8C311]">
                    to the final detail.
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={approachIntroRef}
                className="text-[16px] leading-[1.6] text-[#A8A8A8] max-w-[420px] lg:ml-auto"
              >
                A simple, step-by-step workflow built for busy founders who want clarity.
              </p>
            </div>
          </div>

          <div
            ref={approachGridRef}
            className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
          >
            {APPROACH_STAGES.map(({ number, title, description, Icon }) => (
              <article
                key={number}
                data-stagger-item
                className="relative flex flex-col justify-between bg-[#0D0D0D] border border-white/[0.1] p-8 sm:p-10 lg:p-11"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
                    <Icon
                      aria-hidden="true"
                      className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.6] shrink-0"
                    />

                    <span
                      aria-hidden="true"
                      className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.015em] text-white/[0.09] tabular-nums select-none"
                    >
                      {number}
                    </span>
                  </div>

                  <div className="pt-7">
                    <h3 className="font-heading text-[32px] sm:text-[38px] lg:text-[42px] leading-[0.96] tracking-[0.018em] uppercase text-white">
                      {title}
                    </h3>

                    <p className="mt-4 text-[15px] sm:text-[15.5px] leading-[1.65] text-[#A8A8A8] max-w-[44ch]">
                      {description}
                    </p>
                  </div>
                </div>

                <div className="mt-8 pt-2">
                  <div className="w-12 h-[2px] bg-[#F8C311]" aria-hidden="true" />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 06 | THE PEOPLE BEHIND THE WORK (Warm Off-White Editorial)
         =================================================================== */}
      <section
        data-cursor-theme="light"
        className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-14 lg:mb-20">
            <div className="lg:col-span-7">
              <span className="eyebrow-label text-[#0D0D0D]/60 block mb-5">
                OUR PEOPLE
              </span>

              <h2 ref={peopleHeadingRef} className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Different minds.
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    One shared ambition.
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={peopleIntroRef}
                className="text-[16px] leading-[1.6] text-[#0D0D0D]/70 max-w-[420px] lg:ml-auto"
              >
                You work directly with the designers, developers and marketers building your brand
                — no layers, no delays.
              </p>
            </div>
          </div>

          {/* Authentic Studio Environment Frame — Clearly Replaceable With Verified Team Photograph */}
          <figure ref={peopleImageRef} className="w-full">
            <div className="relative aspect-[16/9] lg:aspect-[16/8.2] w-full overflow-hidden bg-[#E5E3DD]">
              <ResilientImage
                src={PEOPLE_WORKSPACE_IMAGE}
                alt="Inside the Brand Yatra creative studio environment"
                className="w-full h-full object-cover object-center"
              />
            </div>

            <figcaption className="pt-4 border-b border-[#0D0D0D]/12 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-[#0D0D0D]/60">
              <span>Brand Yatra Creative Studio — Strategists, Designers, Technologists &amp; Storytellers</span>
              <span className="uppercase tracking-[0.1em] text-[11px] font-medium text-[#0D0D0D]/45">
                Inside Our Studio
              </span>
            </figcaption>
          </figure>
        </div>
      </section>

      {/* ===================================================================
          SECTION 07 | OUR COMMITMENT (Oversized Dark Statement)
         =================================================================== */}
      <section
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white py-28 sm:py-36 lg:py-44 border-t border-white/[0.06]"
      >
        <div className="by-container">
          <div className="max-w-[1040px]">
            <h2
              ref={commitmentHeadingRef}
              className="font-heading text-[48px] sm:text-[68px] lg:text-[90px] leading-[0.93] tracking-[0.014em] uppercase text-white"
            >
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  We believe every brand
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  deserves to be <span className="text-[#F8C311]">remarkable.</span>
                </span>
              </span>
            </h2>

            <p
              ref={commitmentCopyRef}
              className="text-[16.5px] sm:text-[18px] leading-[1.6] text-[#A8A8A8] max-w-[540px] mt-7 lg:mt-9"
            >
              Starting fresh or scaling your local business online — we help you look credible and
              win customers.
            </p>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 08 | FINAL CTA (Full-Width Brand Yatra Yellow)
         =================================================================== */}
      <section
        data-cursor-theme="yellow"
        className="bg-[#F8C311] text-[#0D0D0D] py-20 sm:py-24 lg:py-32"
      >
        <div ref={finalCtaRef} className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-7">
              <h2 className="font-heading text-[50px] sm:text-[68px] lg:text-[84px] leading-[0.92] tracking-[0.015em] uppercase text-[#0D0D0D]">
                READY TO GROW
                <br />
                YOUR BUSINESS?
              </h2>

              <p className="text-[16px] sm:text-[17px] leading-[1.58] text-[#0D0D0D]/85 max-w-[460px] mt-5">
                Tell us what you need — logo, website or leads — and we&apos;ll share a clear,
                practical plan.
              </p>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-start xl:items-center lg:justify-end gap-6">
              <BrandButton
                variant="dark"
                size="lg"
                onClick={() => onStartProject()}
              >
                Start a Project
              </BrandButton>

              <button
                type="button"
                onClick={() => onNavigate('/work')}
                className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#0D0D0D] border-b border-[#0D0D0D]/40 hover:border-[#0D0D0D] pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0D0D0D]"
              >
                <span>Explore Our Work</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2.3] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
