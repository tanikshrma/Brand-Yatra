import { useRef } from 'react';
import {
  CheckCircle2,
  Layers,
  Target,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { ServicePageData } from '../../data/services';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

const BENEFIT_ICONS: LucideIcon[] = [Target, Layers, TrendingUp, CheckCircle2];

interface ServiceBenefitsProps {
  service: ServicePageData;
}

export function ServiceBenefits({ service }: ServiceBenefitsProps) {
  const headerRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLParagraphElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(introRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(gridRef, { y: 22, stagger: 0.08, duration: 0.78 });

  return (
    <section
      data-cursor-theme="light"
      className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing border-t border-[#0D0D0D]/10"
    >
      <div className="by-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end pb-10 lg:pb-14 border-b border-[#0D0D0D]/12">
          <div ref={headerRef} className="lg:col-span-7">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
            >
              WHY IT MATTERS
            </span>

            <h2 className="heading-section text-[#0D0D0D]">
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {service.benefitsHeading[0]}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block text-[#0D0D0D]/75">
                  {service.benefitsHeading[1]}
                </span>
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p
              ref={introRef}
              className="text-[16px] sm:text-[17px] leading-[1.66] text-[#0D0D0D]/70 max-w-[460px] lg:ml-auto"
            >
              {service.benefitsIntro}
            </p>
          </div>
        </div>

        {/* Unified 2×2 Architectural Value Cards Matching Homepage */}
        <div
          ref={gridRef}
          className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
        >
          {service.benefits.map((benefit, idx) => {
            const Icon = BENEFIT_ICONS[idx % BENEFIT_ICONS.length];
            return (
              <article
                key={benefit.number}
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
                    {benefit.number}
                  </span>
                </div>

                <div className="pt-7 flex-1 flex flex-col">
                  <h3 className="font-heading text-[34px] sm:text-[40px] lg:text-[44px] leading-[0.96] tracking-[0.018em] uppercase text-[#0D0D0D] transition-transform duration-300 ease-out group-hover:translate-x-1">
                    {benefit.title}
                  </h3>

                  <p className="text-[15.5px] sm:text-[16px] leading-[1.68] text-[#0D0D0D]/72 mt-3.5 max-w-[46ch]">
                    {benefit.description}
                  </p>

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
  );
}
