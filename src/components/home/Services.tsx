import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import { AppRoute, getServiceHref } from '../../data/services';
import { useCms } from '../../context/CmsContext';
import { ResilientImage } from '../ui/ResilientImage';
import { useGSAPReveal, useTextReveal } from '../animations/gsapHooks';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface ServicesProps {
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function Services({ onNavigate }: ServicesProps) {
  const { siteConfig, services } = useCms();
  const servicesCfg = siteConfig.homepage.servicesSection;
  const headerRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLDivElement | null>(null);
  const pinStageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.08, duration: 0.8 });
  useGSAPReveal(introRef, { y: 16, duration: 0.72, delay: 0.08 });

  useIsomorphicLayoutEffect(() => {
    const pinStage = pinStageRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    const progressFill = progressFillRef.current;

    if (!pinStage || !viewport || !track) return;

    const mm = gsap.matchMedia();

    mm.add(
      '(min-width: 768px) and (prefers-reduced-motion: no-preference)',
      () => {
        const getScrollDistance = () =>
          Math.max(0, track.scrollWidth - viewport.clientWidth);

        const tween = gsap.to(track, {
          x: () => -getScrollDistance(),
          ease: 'none',
          scrollTrigger: {
            trigger: pinStage,
            start: 'top top',
            end: () => `+=${Math.max(Math.round(getScrollDistance() * 0.82), 2000)}`,
            pin: true,
            pinSpacing: true,
            scrub: 0.75,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });

        let progressTween: gsap.core.Tween | null = null;
        if (progressFill) {
          progressTween = gsap.fromTo(
            progressFill,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: pinStage,
                start: 'top top',
                end: () =>
                  `+=${Math.max(Math.round(getScrollDistance() * 0.82), 2000)}`,
                scrub: 0.4,
                invalidateOnRefresh: true,
              },
            }
          );
        }

        const revealTween = gsap.fromTo(
          viewport,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.78,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: pinStage,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          }
        );

        const refreshRaf = window.requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });

        return () => {
          window.cancelAnimationFrame(refreshRaf);
          tween.kill();
          progressTween?.kill();
          revealTween.kill();
          gsap.set(track, { clearProps: 'transform' });
        };
      }
    );

    mm.add(
      '(max-width: 767px) and (prefers-reduced-motion: no-preference)',
      () => {
        const mobileTween = gsap.fromTo(
          viewport,
          { opacity: 0, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: viewport,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          }
        );

        return () => {
          mobileTween.kill();
        };
      }
    );

    return () => {
      mm.revert();
    };
  }, [services.length]);

  return (
    <section
      id="services"
      data-cursor-theme="dark"
      className="bg-[#0D0D0D] text-white relative overflow-x-clip pt-20 sm:pt-24 lg:pt-32 pb-16 md:pb-12"
    >
      {/* 12-Column Editorial Section Header — Scrolls Naturally Before Cards Pin */}
      <div className="by-container mb-8 md:mb-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 lg:items-end">
          <div ref={headerRef} className="lg:col-span-7">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#A8A8A8] block mb-4"
            >
              {servicesCfg.eyebrow}
            </span>

            <h2 className="heading-section text-white">
              <span className="block overflow-hidden py-[0.04em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {servicesCfg.headingLine1}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.04em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {servicesCfg.headingLine2Prefix}{' '}
                  <span className="text-[#F8C311]">{servicesCfg.headingLine2Highlight}</span>
                </span>
              </span>
            </h2>
          </div>

          <div ref={introRef} className="lg:col-span-5 flex lg:justify-end">
            <p className="text-[15.5px] sm:text-[16.5px] leading-[1.6] text-[#A8A8A8] max-w-[430px] lg:text-right">
              {servicesCfg.intro}
            </p>
          </div>
        </div>
      </div>

      {/* Dedicated Pinned Stage — Horizontal Scroll Starts Only When Cards Reach the Top */}
      <div
        ref={pinStageRef}
        className="w-full md:min-h-screen md:flex md:flex-col md:justify-center md:pt-[88px] md:pb-8 lg:pt-[92px] lg:pb-10"
      >
        {/* Full-Width Right-Bleed Horizontal Track with Big 1:1 Square Service Cards */}
        <div
          ref={viewportRef}
          className="w-full overflow-x-auto md:overflow-hidden snap-x snap-mandatory md:snap-none no-scrollbar"
        >
          <div
            ref={trackRef}
            className="flex flex-nowrap gap-5 md:gap-6 lg:gap-7 w-max pl-5 md:pl-9 lg:pl-[max(64px,calc((100vw-1360px)/2+64px))] pr-5 md:pr-9 lg:pr-12 will-change-transform"
          >
            {services.map((service) => {
              const href = getServiceHref(service.slug);

              return (
                <article
                  key={service.slug}
                  className="group relative shrink-0 snap-start w-[84vw] max-w-[420px] md:max-w-none md:w-[calc((100vw_-_84px)_/_2.15)] lg:w-[calc((100vw_-_max(64px,_((100vw_-_1360px)_/_2)_+_64px)_-_56px)_/_2.5)] bg-[#171717] border border-white/[0.08] flex flex-col overflow-hidden transition-colors duration-300 hover:bg-[#1C1C1C] hover:border-white/[0.16]"
                >
                  {/* Signature Yellow Top Accent Sweep on Hover */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 inset-x-0 z-20 h-[2px] bg-[#F8C311] origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100"
                  />

                  <a
                    href={href}
                    data-cursor="link"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(href);
                    }}
                    aria-label={`Explore ${service.title}`}
                    className="flex flex-col flex-1 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F8C311]"
                  >
                    {/* Big Square Service Image Fitted Cleanly Within Pinned Viewport */}
                    <div className="relative aspect-square max-h-[clamp(270px,54vh,520px)] w-full overflow-hidden bg-[#121212]">
                      <ResilientImage
                        src={service.heroImage}
                        alt={service.heroImageAlt}
                        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    </div>

                    <div className="px-6 sm:px-7 lg:px-8 py-5 sm:py-6 flex-1 flex flex-col">
                      <h3 className="font-heading text-[30px] sm:text-[34px] lg:text-[38px] leading-[1.02] tracking-[0.02em] uppercase text-white group-hover:text-[#F8C311] transition-colors duration-200">
                        {service.title}
                      </h3>

                      <p className="text-[14.5px] sm:text-[15.5px] leading-[1.56] text-[#A8A8A8] mt-2.5 line-clamp-2 flex-1">
                        {service.shortDescription}
                      </p>

                      <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between text-[13.5px] font-semibold text-white/80 group-hover:text-[#F8C311] transition-colors duration-200">
                        <span>Explore Service</span>
                        <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </div>
                    </div>
                  </a>
                </article>
              );
            })}
          </div>
        </div>

        {/* Desktop Scroll-Scrubbed Track Progress Indicator */}
        <div
          aria-hidden="true"
          className="hidden md:block by-container mt-5"
        >
          <div className="h-[2px] w-full bg-white/[0.08] overflow-hidden">
            <div
              ref={progressFillRef}
              className="h-full w-full bg-[#F8C311] origin-left will-change-transform"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
