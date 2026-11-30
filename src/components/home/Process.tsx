import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Compass,
  PenTool,
  Search,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface ProcessStageItem {
  number: string;
  phase: string;
  title: string;
  description: string;
  Icon: LucideIcon;
}

const PROCESS_STAGES: ProcessStageItem[] = [
  {
    number: '01',
    phase: 'Audit & Clarity',
    title: 'DISCOVER',
    description:
      'We learn your business, local market and the exact customers you want to attract before making a single design decision.',
    Icon: Search,
  },
  {
    number: '02',
    phase: 'Roadmap & Scope',
    title: 'STRATEGIZE',
    description:
      'We turn insights into a practical, budget-smart plan—focused strictly on channels and deliverables that bring results.',
    Icon: Compass,
  },
  {
    number: '03',
    phase: 'Design & Build',
    title: 'CREATE',
    description:
      'We craft your brand identity, website and campaign creatives so your business looks unmistakable and earns instant trust.',
    Icon: PenTool,
  },
  {
    number: '04',
    phase: 'Launch & Scale',
    title: 'GROW',
    description:
      'We launch smoothly, track real inquiries and refine campaigns continuously to build steady, compounding business growth.',
    Icon: TrendingUp,
  },
];

export function Process() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const eyebrowRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const rightCopyRef = useRef<HTMLDivElement | null>(null);
  const cardsStageRef = useRef<HTMLDivElement | null>(null);

  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      if (eyebrowRef.current) {
        gsap.fromTo(
          eyebrowRef.current,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 90%',
              once: true,
            },
          }
        );
      }

      if (headingRef.current) {
        const lines = headingRef.current.querySelectorAll('[data-process-heading-line]');
        if (lines.length) {
          gsap.fromTo(
            lines,
            { yPercent: 108 },
            {
              yPercent: 0,
              duration: 0.82,
              stagger: 0.1,
              ease: 'power3.out',
              clearProps: 'transform',
              scrollTrigger: {
                trigger: headingRef.current,
                start: 'top 90%',
                once: true,
              },
            }
          );
        }
      }

      if (rightCopyRef.current) {
        gsap.fromTo(
          rightCopyRef.current,
          { opacity: 0, y: 16 },
          {
            opacity: 1,
            y: 0,
            duration: 0.72,
            delay: 0.08,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: rightCopyRef.current,
              start: 'top 90%',
              once: true,
            },
          }
        );
      }

      if (cardsStageRef.current) {
        const cards = cardsStageRef.current.querySelectorAll('[data-process-card]');
        if (cards.length) {
          gsap.fromTo(
            cards,
            { opacity: 0, y: 24 },
            {
              opacity: 1,
              y: 0,
              duration: 0.7,
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: cardsStageRef.current,
                start: 'top 90%',
                once: true,
              },
            }
          );
        }
      }
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="process"
      ref={sectionRef}
      aria-labelledby="process-section-heading"
      data-cursor-theme="light"
      className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing border-t border-[#0D0D0D]/10"
    >
      <div className="by-container">
        {/* 12-Column Editorial Section Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end pb-10 lg:pb-14 border-b border-[#0D0D0D]/12">
          <div className="lg:col-span-7">
            <div ref={eyebrowRef} className="eyebrow-label text-[#0D0D0D]/60 mb-5">
              HOW WE WORK
            </div>

            <h2
              id="process-section-heading"
              ref={headingRef}
              className="heading-section text-[#0D0D0D]"
            >
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-process-heading-line className="block">
                  FROM IDEAS TO IMPACT.
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-process-heading-line className="block text-[#0D0D0D]/75">
                  EVERY STEP MATTERS.
                </span>
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p
              ref={rightCopyRef}
              className="text-[16px] sm:text-[17px] leading-[1.66] text-[#0D0D0D]/70 max-w-[440px] lg:ml-auto"
            >
              A clear four-stage workflow designed for busy founders—so you
              always know what happens next, what you receive and how it drives
              growth.
            </p>
          </div>
        </div>

        {/* 2×2 Architectural Process Cards — Clean Static Editorial Grid */}
        <div
          ref={cardsStageRef}
          className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
        >
          {PROCESS_STAGES.map(({ number, phase, title, description, Icon }) => (
            <article
              key={number}
              data-process-card
              className="relative bg-white border border-[#0D0D0D]/12 p-8 sm:p-10 lg:p-11 flex flex-col justify-between"
            >
              {/* Top Row: Clean Unboxed Icon (Left) + Low-Opacity Step Number (Right) */}
              <div className="flex items-center justify-between gap-6 pb-6 border-b border-[#0D0D0D]/10">
                <Icon
                  aria-hidden="true"
                  className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.8] shrink-0"
                />

                <span
                  aria-hidden="true"
                  className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.01em] tabular-nums text-[#0D0D0D]/[0.09] select-none"
                >
                  {number}
                </span>
              </div>

              {/* Body: Phase Subtitle + Commanding Stage Title + Description */}
              <div className="pt-7 flex-1 flex flex-col">
                <span className="eyebrow-label text-[#0D0D0D]/55">
                  {phase}
                </span>

                <h3 className="font-heading text-[40px] sm:text-[46px] lg:text-[50px] leading-[0.94] tracking-[0.018em] uppercase text-[#0D0D0D] mt-2.5">
                  {title}
                </h3>

                <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#0D0D0D]/72 mt-3.5 max-w-[46ch]">
                  {description}
                </p>

                {/* Crisp Brand-Yellow Signature Accent Bar */}
                <div className="mt-auto pt-7">
                  <span
                    aria-hidden="true"
                    className="block w-12 h-[2px] bg-[#F8C311]"
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
