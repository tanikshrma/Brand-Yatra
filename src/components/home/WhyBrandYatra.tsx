import { useRef } from 'react';
import {
  BadgeIndianRupee,
  Layers,
  MessageSquare,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { WhyBenefit } from '../../data/site';
import { useCms } from '../../context/CmsContext';
import { ResilientImage } from '../ui/ResilientImage';
import {
  useGSAPReveal,
  useImageReveal,
  useParallax,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

const BENEFIT_ICONS: Record<WhyBenefit['iconType'], LucideIcon> = {
  budget: BadgeIndianRupee,
  'all-in-one': Layers,
  direct: MessageSquare,
  leads: TrendingUp,
};

export function WhyBrandYatra() {
  const { siteConfig } = useCms();
  const whyCfg = siteConfig.homepage.whySection;
  const imageWrapRef = useRef<HTMLDivElement | null>(null);
  const imageParallaxRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLParagraphElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useImageReveal(imageWrapRef, { start: 'top 88%' });
  useParallax(imageParallaxRef, { yPercent: -6 });
  useTextReveal(headerRef, { stagger: 0.08, duration: 0.8 });
  useGSAPReveal(introRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(listRef, { y: 20, stagger: 0.08, duration: 0.75 });

  return (
    <section
      id="why-brand-yatra"
      data-cursor-theme="dark"
      className="bg-[#0D0D0D] text-white border-t border-white/[0.06]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Left 50%: Studio Photograph */}
        <div
          ref={imageWrapRef}
          className="relative min-h-[380px] sm:min-h-[480px] lg:min-h-[760px] overflow-hidden bg-[#191919]"
        >
          <div
            ref={imageParallaxRef}
            className="absolute -inset-y-8 inset-x-0 will-change-transform"
          >
            <ResilientImage
              src={whyCfg.image}
              alt={whyCfg.imageAlt}
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D]/45 via-transparent to-transparent lg:bg-none pointer-events-none"
            aria-hidden="true"
          />
        </div>

        {/* Right 50%: Concise Small-Business Value Rows With Crisp Icons */}
        <div className="flex items-center px-5 sm:px-9 lg:px-16 xl:px-24 py-20 lg:py-28">
          <div className="w-full max-w-[560px]">
            <div ref={headerRef}>
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#A8A8A8] block mb-5"
              >
                {whyCfg.eyebrow}
              </span>

              <h2 className="heading-section text-white">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {whyCfg.headingLine1}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {whyCfg.headingLine2Prefix}{' '}
                    <span className="text-[#F8C311]">{whyCfg.headingLine2Highlight}</span>
                  </span>
                </span>
              </h2>
            </div>

            <p
              ref={introRef}
              className="text-[16px] leading-[1.6] text-[#A8A8A8] mt-5"
            >
              {whyCfg.intro}
            </p>

            <div
              ref={listRef}
              className="mt-10 border-t border-white/[0.1]"
            >
              {whyCfg.benefits.map((benefit) => {
                const Icon = BENEFIT_ICONS[benefit.iconType] || Layers;
                return (
                  <div
                    key={benefit.id}
                    data-stagger-item
                    className="group relative border-b border-white/[0.1] py-5 sm:py-6 flex items-start gap-4 sm:gap-5 transition-colors duration-300 hover:border-[#F8C311]/45"
                  >
                    <Icon
                      aria-hidden="true"
                      className="w-6 h-6 sm:w-[26px] sm:h-[26px] text-[#F8C311] stroke-[1.65] shrink-0 mt-1 transition-transform duration-300 ease-out group-hover:scale-110"
                    />

                    <div className="min-w-0 transition-transform duration-300 ease-out group-hover:translate-x-1">
                      <h3 className="font-heading text-[25px] sm:text-[29px] tracking-[0.02em] text-white leading-[1.04] transition-colors duration-200 group-hover:text-[#F8C311]">
                        {benefit.title}
                      </h3>
                      <p className="text-[15px] leading-[1.58] text-[#A8A8A8] mt-1">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
