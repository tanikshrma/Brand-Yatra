import { useRef } from 'react';
import {
  Compass,
  PenTool,
  Search,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { ServicePageData } from '../../data/services';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

const STAGE_ICONS: LucideIcon[] = [Search, Compass, PenTool, TrendingUp];

interface ServiceApproachProps {
  service: ServicePageData;
}

export function ServiceApproach({ service }: ServiceApproachProps) {
  const headerRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLParagraphElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.08, duration: 0.82 });
  useGSAPReveal(introRef, { y: 18, duration: 0.75, delay: 0.08 });
  useStaggerReveal(gridRef, { y: 22, stagger: 0.08, duration: 0.78 });

  return (
    <section
      data-cursor-theme="dark"
      className="bg-[#171717] text-white by-section-spacing border-t border-white/[0.08]"
    >
      <div className="by-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 lg:items-end pb-10 lg:pb-14 border-b border-white/[0.1]">
          <div ref={headerRef} className="lg:col-span-7">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#A8A8A8] block mb-5"
            >
              OUR APPROACH
            </span>

            <h2 className="heading-section text-white">
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {service.approachHeading[0]}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block text-[#F8C311]">
                  {service.approachHeading[1]}
                </span>
              </span>
            </h2>
          </div>

          <div className="lg:col-span-5">
            <p
              ref={introRef}
              className="text-[16px] sm:text-[17px] leading-[1.64] text-[#A8A8A8] max-w-[450px] lg:ml-auto"
            >
              {service.approachIntro}
            </p>
          </div>
        </div>

        {/* Unified 2×2 Architectural Process Cards Matching Homepage */}
        <div
          ref={gridRef}
          className="mt-10 lg:mt-14 grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
        >
          {service.approach.map((stage, idx) => {
            const Icon = STAGE_ICONS[idx % STAGE_ICONS.length];
            return (
              <article
                key={stage.number}
                data-stagger-item
                className="group relative bg-[#0D0D0D] border border-white/[0.1] p-8 sm:p-10 lg:p-11 flex flex-col justify-between transition-[border-color] duration-300 hover:border-[#F8C311]/45"
              >
                <div className="flex items-center justify-between gap-6 pb-6 border-b border-white/[0.1]">
                  <Icon
                    aria-hidden="true"
                    className="w-8 h-8 sm:w-9 sm:h-9 text-[#F8C311] stroke-[1.6] shrink-0 transition-transform duration-300 ease-out group-hover:scale-110"
                  />

                  <span
                    aria-hidden="true"
                    className="font-heading text-[60px] sm:text-[68px] lg:text-[74px] leading-[0.78] tracking-[0.01em] tabular-nums text-white/[0.09] transition-colors duration-300 group-hover:text-white/[0.18] select-none"
                  >
                    {stage.number}
                  </span>
                </div>

                <div className="pt-7 flex-1 flex flex-col">
                  <h3 className="font-heading text-[36px] sm:text-[42px] lg:text-[46px] leading-[0.95] tracking-[0.018em] uppercase text-white transition-transform duration-300 ease-out group-hover:translate-x-1">
                    {stage.title}
                  </h3>

                  <p className="text-[15.5px] sm:text-[16px] leading-[1.66] text-[#A8A8A8] mt-3.5 max-w-[46ch]">
                    {stage.description}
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
