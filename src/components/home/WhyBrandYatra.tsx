import { useRef } from 'react';
import {
  BadgeIndianRupee,
  Layers,
  MessageSquare,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { BRAND_IMAGES } from '../../data/images';
import { WHY_BENEFITS, WhyBenefit } from '../../data/site';
import { ResilientImage } from '../ui/ResilientImage';
import {
  useGSAPReveal,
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
  const imageParallaxRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const introRef = useRef<HTMLParagraphElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useParallax(imageParallaxRef, { yPercent: -6 });
  useTextReveal(headingRef, { stagger: 0.08, duration: 0.8 });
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
        <div className="relative min-h-[380px] sm:min-h-[480px] lg:min-h-[760px] overflow-hidden bg-[#191919]">
          <div
            ref={imageParallaxRef}
            className="absolute -inset-y-8 inset-x-0"
          >
            <ResilientImage
              src={BRAND_IMAGES.home.advantageStudioChair}
              alt="Modern creative studio bathed in natural sunlight featuring a sculptural yellow armchair"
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
            <span className="eyebrow-label text-[#A8A8A8] block mb-5">
              WHY BRAND YATRA
            </span>

            <h2 ref={headingRef} className="heading-section text-white">
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  Built for founders.
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  Made for <span className="text-[#F8C311]">real growth.</span>
                </span>
              </span>
            </h2>

            <p
              ref={introRef}
              className="text-[16px] leading-[1.6] text-[#A8A8A8] mt-5"
            >
              No confusing agency jargon—just clear work that helps your business
              grow.
            </p>

            <div
              ref={listRef}
              className="mt-10 border-t border-white/[0.1]"
            >
              {WHY_BENEFITS.map((benefit) => {
                const Icon = BENEFIT_ICONS[benefit.iconType];
                return (
                  <div
                    key={benefit.id}
                    data-stagger-item
                    className="relative border-b border-white/[0.1] py-5 sm:py-6 flex items-start gap-4 sm:gap-5"
                  >
                    <Icon
                      aria-hidden="true"
                      className="w-6 h-6 sm:w-[26px] sm:h-[26px] text-[#F8C311] stroke-[1.65] shrink-0 mt-1"
                    />

                    <div className="min-w-0">
                      <h3 className="font-heading text-[25px] sm:text-[29px] tracking-[0.02em] text-white leading-[1.04]">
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
