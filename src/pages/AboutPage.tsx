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
import { useCms } from '../context/CmsContext';
import { BrandButton } from '../components/ui/BrandButton';
import { useGlobalInteractions } from '../components/ui/GlobalInteractions';
import { ResilientImage } from '../components/ui/ResilientImage';
import { useSmoothScroll } from '../components/animations/SmoothScrollProvider';
import {
  useGSAPReveal,
  useImageReveal,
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

const STORY_ICON_MAP = {
  store: Store,
  budget: BadgeIndianRupee,
  trending: TrendingUp,
} as const;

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

export function AboutPage({
  onNavigate,
  onStartProject,
}: AboutPageProps) {
  const { siteConfig } = useCms();
  const about = siteConfig.about;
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
  const storyHeaderRef = useRef<HTMLDivElement | null>(null);
  const storyCopyRef = useRef<HTMLDivElement | null>(null);

  /* Section 03: What We Believe Refs */
  const beliefHeaderRef = useRef<HTMLDivElement | null>(null);
  const beliefIntroRef = useRef<HTMLParagraphElement | null>(null);
  const beliefListRef = useRef<HTMLDivElement | null>(null);

  /* Section 04: What We Do Refs */
  const expertiseHeaderRef = useRef<HTMLDivElement | null>(null);
  const expertiseIntroRef = useRef<HTMLParagraphElement | null>(null);
  const expertiseGridRef = useRef<HTMLDivElement | null>(null);

  /* Section 05: How We Think Refs */
  const approachHeaderRef = useRef<HTMLDivElement | null>(null);
  const approachIntroRef = useRef<HTMLParagraphElement | null>(null);
  const approachGridRef = useRef<HTMLDivElement | null>(null);

  /* Section 06: Our People Refs */
  const peopleHeaderRef = useRef<HTMLDivElement | null>(null);
  const peopleIntroRef = useRef<HTMLParagraphElement | null>(null);
  const peopleImageRef = useRef<HTMLDivElement | null>(null);

  /* Section 07: Our Commitment Refs */
  const commitmentHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const commitmentCopyRef = useRef<HTMLParagraphElement | null>(null);

  /* Section 08: Final CTA Refs */
  const finalCtaHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const finalCtaCopyRef = useRef<HTMLParagraphElement | null>(null);
  const finalCtaActionsRef = useRef<HTMLDivElement | null>(null);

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
  useImageReveal(storyImageWrapRef, { start: 'top 86%' });
  useParallax(storyImageParallaxRef, { yPercent: -5 });
  useTextReveal(storyHeaderRef, { stagger: 0.08, duration: 0.82 });
  useStaggerReveal(storyCopyRef, { y: 18, stagger: 0.09, duration: 0.78 });

  /* Section 03 Animations */
  useTextReveal(beliefHeaderRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(beliefIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(beliefListRef, { y: 22, stagger: 0.09, duration: 0.8 });

  /* Section 04 Animations */
  useTextReveal(expertiseHeaderRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(expertiseIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(expertiseGridRef, { y: 24, stagger: 0.09, duration: 0.8 });

  /* Section 05 Approach Card Animations */
  useTextReveal(approachHeaderRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(approachIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(approachGridRef, { y: 22, stagger: 0.08, duration: 0.78 });

  /* Section 06, 07 & 08 Animations */
  useTextReveal(peopleHeaderRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(peopleIntroRef, { y: 18, duration: 0.75, delay: 0.08 });
  useImageReveal(peopleImageRef, { start: 'top 86%' });

  useTextReveal(commitmentHeadingRef, { stagger: 0.09, duration: 0.88 });
  useGSAPReveal(commitmentCopyRef, { y: 18, duration: 0.8, delay: 0.12 });

  useTextReveal(finalCtaHeadingRef, { stagger: 0.08, duration: 0.82, start: 'top 94%' });
  useGSAPReveal(finalCtaCopyRef, { y: 18, duration: 0.72, delay: 0.08, start: 'top 95%' });
  useGSAPReveal(finalCtaActionsRef, { y: 18, duration: 0.75, delay: 0.14, start: 'top 95%' });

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
            {about.heroEyebrow}
          </span>

          {/* Oversized Left-Aligned Headline */}
          <h1
            ref={heroHeadlineRef}
            className="font-heading text-[42px] min-[375px]:text-[52px] sm:text-[74px] lg:text-[98px] xl:text-[110px] leading-[0.91] tracking-[0.012em] uppercase text-white max-w-[1060px]"
          >
            <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
              <span data-about-hero-line className="block">
                {about.heroLines[0]}
              </span>
            </span>
            <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
              <span data-about-hero-line className="block">
                {about.heroLines[1]}
              </span>
            </span>
            <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
              <span data-about-hero-line className="block">
                {about.heroLines[2]} <span className="text-[#F8C311]">{about.heroHighlightPhrase}</span>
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
                {about.heroDescription}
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
                src={about.heroImage}
                alt={about.heroImageAlt}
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
                    src={about.storyImage}
                    alt={about.storyImageAlt}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Editorial Narrative Column */}
            <div className="lg:col-span-6">
              <div ref={storyHeaderRef}>
                <span
                  data-reveal-eyebrow
                  className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
                >
                  {about.storyEyebrow}
                </span>

                <h2 className="heading-section text-[#0D0D0D]">
                  <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                    <span data-reveal-line className="block">
                      {about.storyHeadingLines[0]}
                    </span>
                  </span>
                  <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                    <span data-reveal-line className="block text-[#0D0D0D]/80">
                      {about.storyHeadingLines[1]}
                    </span>
                  </span>
                </h2>
              </div>

              <div
                ref={storyCopyRef}
                className="mt-7 space-y-6 text-[16px] leading-[1.6] text-[#0D0D0D]/75 max-w-[540px]"
              >
                <p data-stagger-item className="text-[#0D0D0D] font-medium">
                  {about.storyLead}
                </p>

                <div className="space-y-4 pt-1">
                  {about.storyHighlights.map((item) => {
                    const Icon = STORY_ICON_MAP[item.icon] ?? Store;
                    return (
                      <div
                        key={item.title}
                        data-stagger-item
                        className="flex items-start gap-4 border-t border-[#0D0D0D]/12 pt-4"
                      >
                        <Icon
                          aria-hidden="true"
                          className="w-5 h-5 sm:w-6 sm:h-6 text-[#F8C311] stroke-[1.9] shrink-0 mt-0.5"
                        />
                        <div>
                          <h3 className="font-heading text-[22px] tracking-[0.03em] leading-[1.08] uppercase text-[#0D0D0D]">
                            {item.title}
                          </h3>
                          <p className="text-[14.5px] leading-[1.5] text-[#0D0D0D]/68 mt-1">
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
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
            <div ref={beliefHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#A8A8A8] block mb-5"
              >
                {about.philosophyEyebrow}
              </span>

              <h2 className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.philosophyHeadingLine1}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.philosophyHeadingLine2Prefix} <span className="text-[#F8C311]">{about.philosophyHeadingLine2Highlight}</span>
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={beliefIntroRef}
                className="text-[16px] leading-[1.6] text-[#A8A8A8] max-w-[420px] lg:ml-auto"
              >
                {about.philosophyIntro}
              </p>
            </div>
          </div>

          {/* Four Editorial Value Rows */}
          <div ref={beliefListRef} className="border-t border-white/[0.1]">
            {about.beliefValues.map(({ number, title, description }) => (
              <div
                key={number}
                data-stagger-item
                className="group relative border-b border-white/[0.1] py-7 sm:py-9 lg:py-11 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-center transition-colors duration-300 hover:border-[#F8C311]/45"
              >
                <div className="md:col-span-2 flex items-center">
                  <span className="font-heading text-[36px] sm:text-[44px] leading-none tracking-[0.02em] text-white/30 tabular-nums transition-colors duration-300 group-hover:text-[#F8C311]">
                    {number}
                  </span>
                </div>

                <div className="md:col-span-5">
                  <h3 className="font-heading text-[30px] sm:text-[36px] leading-[1.02] tracking-[0.02em] text-white transition-transform duration-300 ease-out group-hover:translate-x-1">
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
            <div ref={expertiseHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                {about.expertiseEyebrow}
              </span>

              <h2 className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.expertiseHeadingLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    {about.expertiseHeadingLines[1]}
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={expertiseIntroRef}
                className="text-[16px] leading-[1.6] text-[#0D0D0D]/70 max-w-[420px] lg:ml-auto"
              >
                {about.expertiseIntro}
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
                  className="group relative flex flex-col justify-between bg-white border border-[#0D0D0D]/12 p-8 sm:p-10 lg:p-11 cursor-pointer transition-[border-color,box-shadow] duration-300 hover:border-[#0D0D0D]/35 hover:shadow-[0_18px_40px_-24px_rgba(13,13,13,0.18)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D0D0D]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#0D0D0D]/10">
                      <Icon
                        aria-hidden="true"
                        className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.8] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
                      />

                      <span
                        aria-hidden="true"
                        className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.015em] text-[#0D0D0D]/[0.09] tabular-nums transition-colors duration-300 group-hover:text-[#0D0D0D]/[0.18] select-none"
                      >
                        {item.number}
                      </span>
                    </div>

                    <div className="pt-7">
                      <h3 className="font-heading text-[32px] sm:text-[38px] lg:text-[42px] leading-[0.96] tracking-[0.018em] uppercase text-[#0D0D0D] transition-transform duration-300 ease-out group-hover:translate-x-1">
                        {item.title}
                      </h3>

                      <p className="mt-4 text-[15px] sm:text-[15.5px] leading-[1.65] text-[#0D0D0D]/70 max-w-[44ch]">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-8 pt-4 flex items-center justify-between gap-4">
                    <div className="w-12 h-[2px] bg-[#F8C311] transition-all duration-300 ease-out group-hover:w-20" aria-hidden="true" />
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
            <div ref={approachHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#A8A8A8] block mb-5"
              >
                {about.approachEyebrow}
              </span>

              <h2 className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.approachHeadingLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#F8C311]">
                    {about.approachHeadingLines[1]}
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={approachIntroRef}
                className="text-[16px] leading-[1.6] text-[#A8A8A8] max-w-[420px] lg:ml-auto"
              >
                {about.approachIntro}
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
                className="group relative flex flex-col justify-between bg-[#0D0D0D] border border-white/[0.1] p-8 sm:p-10 lg:p-11 transition-[border-color] duration-300 hover:border-[#F8C311]/45"
              >
                <div>
                  <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
                    <Icon
                      aria-hidden="true"
                      className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.6] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
                    />

                    <span
                      aria-hidden="true"
                      className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.015em] text-white/[0.09] tabular-nums transition-colors duration-300 group-hover:text-white/[0.18] select-none"
                    >
                      {number}
                    </span>
                  </div>

                  <div className="pt-7">
                    <h3 className="font-heading text-[32px] sm:text-[38px] lg:text-[42px] leading-[0.96] tracking-[0.018em] uppercase text-white transition-transform duration-300 ease-out group-hover:translate-x-1">
                      {title}
                    </h3>

                    <p className="mt-4 text-[15px] sm:text-[15.5px] leading-[1.65] text-[#A8A8A8] max-w-[44ch]">
                      {description}
                    </p>
                  </div>
                </div>

                <div className="mt-8 pt-2">
                  <div className="w-12 h-[2px] bg-[#F8C311] transition-all duration-300 ease-out group-hover:w-20" aria-hidden="true" />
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
            <div ref={peopleHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                {about.peopleEyebrow}
              </span>

              <h2 className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.peopleHeadingLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    {about.peopleHeadingLines[1]}
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={peopleIntroRef}
                className="text-[16px] leading-[1.6] text-[#0D0D0D]/70 max-w-[420px] lg:ml-auto"
              >
                {about.peopleIntro}
              </p>
            </div>
          </div>

          {/* Authentic Studio Environment Frame */}
          <figure className="w-full">
            <div
              ref={peopleImageRef}
              className="relative aspect-[16/9] lg:aspect-[16/8.2] w-full overflow-hidden bg-[#E5E3DD]"
            >
              <ResilientImage
                src={about.peopleImage}
                alt={about.peopleImageAlt}
                className="w-full h-full object-cover object-center"
              />
            </div>

            <figcaption className="pt-4 border-b border-[#0D0D0D]/12 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px] text-[#0D0D0D]/60">
              <span>{about.peopleCaptionLeft}</span>
              <span className="uppercase tracking-[0.1em] text-[11px] font-medium text-[#0D0D0D]/45">
                {about.peopleCaptionRight}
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
              className="font-heading text-[40px] min-[375px]:text-[48px] sm:text-[68px] lg:text-[90px] leading-[0.93] tracking-[0.014em] uppercase text-white"
            >
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {about.commitmentHeadingLine1}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {about.commitmentHeadingLine2Prefix} <span className="text-[#F8C311]">{about.commitmentHeadingLine2Highlight}</span>
                </span>
              </span>
            </h2>

            <p
              ref={commitmentCopyRef}
              className="text-[16.5px] sm:text-[18px] leading-[1.6] text-[#A8A8A8] max-w-[540px] mt-7 lg:mt-9"
            >
              {about.commitmentCopy}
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
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-7">
              <h2
                ref={finalCtaHeadingRef}
                className="font-heading text-[42px] min-[375px]:text-[50px] sm:text-[68px] lg:text-[84px] leading-[0.92] tracking-[0.015em] uppercase text-[#0D0D0D]"
              >
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.ctaHeadingLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {about.ctaHeadingLines[1]}
                  </span>
                </span>
              </h2>

              <p
                ref={finalCtaCopyRef}
                className="text-[16px] sm:text-[17px] leading-[1.58] text-[#0D0D0D]/85 max-w-[460px] mt-5"
              >
                {about.ctaCopy}
              </p>
            </div>

            <div
              ref={finalCtaActionsRef}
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
