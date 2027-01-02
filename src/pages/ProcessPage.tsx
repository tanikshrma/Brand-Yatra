import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import {
  ArrowUpRight,
  CalendarCheck,
  Compass,
  Layers,
  MessageSquare,
  PenTool,
  Search,
  TrendingUp,
} from 'lucide-react';
import { AppRoute, getServiceHref } from '../data/services';
import { useCms } from '../context/CmsContext';
import { BrandButton } from '../components/ui/BrandButton';
import { useGlobalInteractions } from '../components/ui/GlobalInteractions';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../components/animations/gsapHooks';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface ProcessPageProps {
  onNavigate: (path: AppRoute, hash?: string) => void;
  onStartProject: (preselectedService?: string) => void;
}

const PHASE_ICONS = [Search, Compass, PenTool, TrendingUp];
const STANDARD_ICONS = [MessageSquare, CalendarCheck, Layers];

export function ProcessPage({ onNavigate, onStartProject }: ProcessPageProps) {
  const { siteConfig, services } = useCms();
  const processCfg = siteConfig.process;
  const publishedServices = useMemo(
    () => services.filter((s) => s.status === 'published'),
    [services]
  );
  const { isHeroReady } = useGlobalInteractions();
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const eyebrowRef = useRef<HTMLSpanElement | null>(null);
  const line1Ref = useRef<HTMLSpanElement | null>(null);
  const line2Ref = useRef<HTMLSpanElement | null>(null);
  const line3Ref = useRef<HTMLSpanElement | null>(null);
  const heroCopyRef = useRef<HTMLParagraphElement | null>(null);
  const heroDividerRef = useRef<HTMLDivElement | null>(null);

  const phasesHeaderRef = useRef<HTMLDivElement | null>(null);
  const phasesIntroRef = useRef<HTMLParagraphElement | null>(null);
  const phasesListRef = useRef<HTMLDivElement | null>(null);
  const standardsHeaderRef = useRef<HTMLDivElement | null>(null);
  const standardsGridRef = useRef<HTMLDivElement | null>(null);
  const capabilitiesRef = useRef<HTMLDivElement | null>(null);
  const closingCtaHeaderRef = useRef<HTMLDivElement | null>(null);
  const closingCtaActionsRef = useRef<HTMLDivElement | null>(null);

  const heroTlRef = useRef<gsap.core.Timeline | null>(null);

  useTextReveal(phasesHeaderRef, { stagger: 0.08, duration: 0.8 });
  useGSAPReveal(phasesIntroRef, { y: 16, duration: 0.72, delay: 0.08 });
  useStaggerReveal(phasesListRef, { y: 24, stagger: 0.1, duration: 0.82 });
  useTextReveal(standardsHeaderRef, { stagger: 0.08, duration: 0.8 });
  useStaggerReveal(standardsGridRef, { y: 22, stagger: 0.09, duration: 0.8 });
  useGSAPReveal(capabilitiesRef, { y: 20, duration: 0.75, start: 'top 90%' });
  useTextReveal(closingCtaHeaderRef, { stagger: 0.08, duration: 0.82, start: 'top 94%' });
  useGSAPReveal(closingCtaActionsRef, { y: 18, duration: 0.75, delay: 0.12, start: 'top 95%' });

  useIsomorphicLayoutEffect(() => {
    const hero = heroSectionRef.current;
    if (!hero) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'power3.out' },
      });

      tl.fromTo(
        eyebrowRef.current,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, clearProps: 'transform' },
        0.04
      )
        .fromTo(
          [line1Ref.current, line2Ref.current, line3Ref.current],
          { yPercent: 110 },
          { yPercent: 0, duration: 0.86, stagger: 0.08, clearProps: 'transform' },
          0.1
        )
        .fromTo(
          heroCopyRef.current,
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.72, clearProps: 'transform' },
          0.34
        )
        .fromTo(
          heroDividerRef.current,
          { scaleX: 0 },
          { scaleX: 1, duration: 0.88, clearProps: 'transform' },
          0.38
        );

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

  const structuredDataJson = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${origin}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Process',
          item: `${origin}/process`,
        },
      ],
    };

    const howToSchema = {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: `How ${siteConfig.global.brandName} Delivers Branding, Web & Marketing Engagements`,
      step: processCfg.phases.map((step, idx) => ({
        '@type': 'HowToStep',
        position: idx + 1,
        name: step.title,
        text: step.summary,
      })),
    };

    return JSON.stringify([breadcrumbSchema, howToSchema])
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }, [processCfg.phases, siteConfig.global.brandName]);

  return (
    <div className="bg-[#0D0D0D] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: structuredDataJson }}
      />

      {/* ===================================================================
          SECTION 01 | PROCESS HERO
         =================================================================== */}
      <section
        ref={heroSectionRef}
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white pt-32 sm:pt-36 lg:pt-44 pb-18 sm:pb-24 lg:pb-28"
      >
        <div className="by-container">
          <span
            ref={eyebrowRef}
            className="eyebrow-label text-[#A8A8A8] block mb-5"
          >
            {processCfg.heroEyebrow}
          </span>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-8">
              <h1 className="font-heading text-[44px] min-[375px]:text-[54px] sm:text-[78px] lg:text-[104px] leading-[0.91] tracking-[0.012em] uppercase text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span ref={line1Ref} className="block will-change-transform">
                    {processCfg.heroLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span ref={line2Ref} className="block will-change-transform">
                    {processCfg.heroLines[1]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span ref={line3Ref} className="block will-change-transform">
                    {processCfg.heroLines[2]}
                  </span>
                </span>
              </h1>
            </div>

            <div className="lg:col-span-4">
              <p
                ref={heroCopyRef}
                className="text-[16px] sm:text-[17px] leading-[1.6] text-[#A8A8A8] max-w-[390px]"
              >
                {processCfg.heroDescription}
              </p>
            </div>
          </div>

          <div
            ref={heroDividerRef}
            aria-hidden="true"
            className="mt-14 lg:mt-20 h-[1px] w-full bg-white/[0.12] origin-left"
          />
        </div>
      </section>

      {/* ===================================================================
          SECTION 02 | FOUR-STAGE ENGAGEMENT ARCHITECTURE (Warm Off-White)
         =================================================================== */}
      <section
        data-cursor-theme="light"
        className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end pb-10 lg:pb-14 border-b border-[#0D0D0D]/12">
            <div ref={phasesHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                {processCfg.phasesEyebrow}
              </span>
              <h2 className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {processCfg.phasesHeadingLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    {processCfg.phasesHeadingLines[1]}
                  </span>
                </span>
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={phasesIntroRef}
                className="text-[16px] sm:text-[17px] leading-[1.66] text-[#0D0D0D]/70 max-w-[440px] lg:ml-auto"
              >
                {processCfg.phasesIntro}
              </p>
            </div>
          </div>

          <div
            ref={phasesListRef}
            className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
          >
            {processCfg.phases.map((phase, idx) => {
              const Icon = PHASE_ICONS[idx % PHASE_ICONS.length];
              return (
                <article
                  key={phase.number}
                  data-stagger-item
                  className="group relative bg-white border border-[#0D0D0D]/12 p-8 sm:p-10 lg:p-11 flex flex-col justify-between transition-[border-color,box-shadow] duration-300 hover:border-[#0D0D0D]/35 hover:shadow-[0_18px_40px_-24px_rgba(13,13,13,0.18)]"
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
                      {phase.number}
                    </span>
                  </div>

                  <div className="pt-7 flex-1 flex flex-col">
                    <span className="eyebrow-label text-[#0D0D0D]/55">
                      {phase.subtitle}
                    </span>

                    <h3 className="font-heading text-[34px] min-[375px]:text-[40px] sm:text-[46px] lg:text-[50px] leading-[0.94] tracking-[0.018em] uppercase text-[#0D0D0D] mt-2.5 transition-transform duration-300 ease-out group-hover:translate-x-1">
                      {phase.title}
                    </h3>

                    <p className="text-[15.5px] sm:text-[16px] leading-[1.66] text-[#0D0D0D]/72 mt-3.5 max-w-[46ch]">
                      {phase.summary}
                    </p>

                    <div className="mt-6 pt-6 border-t border-[#0D0D0D]/10">
                      <span className="eyebrow-label text-[#0D0D0D]/50 block mb-3.5">
                        KEY FOCUS AREAS
                      </span>
                      <ul className="space-y-2">
                        {phase.deliverables.map((item) => (
                          <li
                            key={item}
                            className="flex items-baseline gap-3 text-[14.5px] leading-[1.55] text-[#0D0D0D]/80"
                          >
                            <span
                              aria-hidden="true"
                              className="w-1.5 h-1.5 bg-[#0D0D0D] shrink-0 translate-y-[-2px]"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-auto pt-7">
                      <span
                        aria-hidden="true"
                        className="block w-12 h-[2px] bg-[#F8C311] transition-all duration-300 ease-out group-hover:w-20"
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 03 | COLLABORATION PRINCIPLES & CAPABILITIES
         =================================================================== */}
      <section
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white by-section-spacing"
      >
        <div className="by-container">
          <div ref={standardsHeaderRef} className="max-w-[720px] mb-14 lg:mb-20">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#A8A8A8] block mb-5"
            >
              {processCfg.standardsEyebrow}
            </span>
            <h2 className="heading-section text-white">
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {processCfg.standardsHeadingLine1}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {processCfg.standardsHeadingLine2Prefix} <span className="text-[#F8C311]">{processCfg.standardsHeadingLine2Highlight}</span>
                </span>
              </span>
            </h2>
          </div>

          <div
            ref={standardsGridRef}
            className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8"
          >
            {processCfg.standards.map(({ number, title, description }, idx) => {
              const Icon = STANDARD_ICONS[idx % STANDARD_ICONS.length];
              return (
                <div
                  key={number}
                  data-stagger-item
                  className="group bg-[#171717] border border-white/[0.1] p-8 sm:p-9 flex flex-col justify-between transition-[border-color] duration-300 hover:border-[#F8C311]/45"
                >
                  <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/[0.1]">
                    <Icon
                      aria-hidden="true"
                      className="w-7 h-7 sm:w-8 sm:h-8 text-[#F8C311] stroke-[1.6] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
                    />
                    <span
                      aria-hidden="true"
                      className="font-heading text-[52px] leading-[0.8] tracking-[0.01em] text-white/[0.09] tabular-nums transition-colors duration-300 group-hover:text-white/[0.18] select-none"
                    >
                      {number}
                    </span>
                  </div>

                  <div className="pt-6 flex-1 flex flex-col">
                    <h3 className="font-heading text-[30px] sm:text-[34px] leading-[1.02] tracking-[0.02em] uppercase text-white transition-transform duration-300 ease-out group-hover:translate-x-1">
                      {title}
                    </h3>
                    <p className="mt-3 text-[15px] leading-[1.64] text-[#A8A8A8]">
                      {description}
                    </p>
                    <div className="mt-auto pt-6">
                      <span
                        aria-hidden="true"
                        className="block w-10 h-[2px] bg-[#F8C311] transition-all duration-300 ease-out group-hover:w-16"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Direct Links to Published Capabilities */}
          <div ref={capabilitiesRef} className="mt-20 pt-12 border-t border-white/[0.08]">
            <span className="eyebrow-label text-[#A8A8A8] block mb-6">
              EXPLORE DEDICATED CAPABILITIES
            </span>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-3.5 sm:gap-y-4">
              {publishedServices.map((service) => {
                const href = getServiceHref(service.slug);
                return (
                  <a
                    key={service.slug}
                    href={href}
                    data-cursor="link"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(href);
                    }}
                    className="group flex items-center justify-between gap-2 py-2.5 border-b border-white/[0.08] text-[14.5px] text-white/80 hover:text-[#F8C311] transition-colors focus-visible:outline-2 focus-visible:outline-[#F8C311]"
                  >
                    <span>{service.navigationLabel}</span>
                    <ArrowUpRight className="w-4 h-4 text-white/40 group-hover:text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          SECTION 04 | CLOSING CTA
         =================================================================== */}
      <section
        data-cursor-theme="yellow"
        className="bg-[#F8C311] text-[#0D0D0D] py-20 sm:py-24 lg:py-32"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div ref={closingCtaHeaderRef} className="lg:col-span-7">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                {processCfg.ctaEyebrow}
              </span>
              <h2 className="font-heading text-[42px] min-[375px]:text-[50px] sm:text-[68px] lg:text-[84px] leading-[0.92] tracking-[0.015em] uppercase text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {processCfg.ctaHeadingLines[0]}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {processCfg.ctaHeadingLines[1]}
                  </span>
                </span>
              </h2>
            </div>

            <div
              ref={closingCtaActionsRef}
              className="lg:col-span-5 flex flex-col sm:flex-row lg:justify-end sm:items-center gap-6"
            >
              <BrandButton
                variant="dark"
                size="lg"
                onClick={() => onStartProject()}
              >
                Start a Project
              </BrandButton>

              <a
                href="/work"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/work');
                }}
                className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#0D0D0D] border-b border-[#0D0D0D]/40 hover:border-[#0D0D0D] pb-1 transition-colors whitespace-nowrap shrink-0"
              >
                <span>View Selected Work</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2.25]" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
