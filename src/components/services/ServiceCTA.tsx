import { useRef } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AppRoute, ServicePageData } from '../../data/services';
import { BrandButton } from '../ui/BrandButton';
import { useGSAPReveal, useTextReveal } from '../animations/gsapHooks';

interface ServiceCTAProps {
  service: ServicePageData;
  onStartProject: (serviceTitle: string) => void;
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function ServiceCTA({
  service,
  onStartProject,
  onNavigate,
}: ServiceCTAProps) {
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const copyRef = useRef<HTMLParagraphElement | null>(null);
  const ctaColRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headingRef, { stagger: 0.08, duration: 0.82, start: 'top 94%' });
  useGSAPReveal(copyRef, { y: 18, duration: 0.72, delay: 0.08, start: 'top 95%' });
  useGSAPReveal(ctaColRef, { y: 18, duration: 0.75, delay: 0.14, start: 'top 95%' });

  return (
    <section
      data-cursor-theme="yellow"
      className="bg-[#F8C311] text-[#0D0D0D] py-20 sm:py-24 lg:py-32"
    >
      <div className="by-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
          <div className="lg:col-span-7">
            <h2
              ref={headingRef}
              className="font-heading text-[42px] min-[375px]:text-[50px] sm:text-[68px] lg:text-[84px] leading-[0.92] tracking-[0.015em] uppercase text-[#0D0D0D]"
            >
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {service.ctaHeading[0]}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {service.ctaHeading[1]}
                </span>
              </span>
            </h2>

            <p
              ref={copyRef}
              className="text-[16px] sm:text-[17px] leading-[1.6] text-[#0D0D0D]/85 max-w-[520px] mt-5"
            >
              {service.ctaDescription}
            </p>
          </div>

          <div
            ref={ctaColRef}
            className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-start xl:items-center lg:justify-end gap-6"
          >
            <BrandButton
              variant="dark"
              size="lg"
              onClick={() => onStartProject(service.title)}
            >
              {service.ctaText}
            </BrandButton>

            <button
              type="button"
              onClick={() => onNavigate('/work')}
              className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#0D0D0D] border-b border-[#0D0D0D]/40 hover:border-[#0D0D0D] pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0D0D0D]"
            >
              <span>Explore Selected Work</span>
              <ArrowUpRight className="w-4 h-4 stroke-[2.3] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
