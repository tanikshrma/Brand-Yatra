import { useRef } from 'react';
import { useCms } from '../../context/CmsContext';
import { BrandButton } from '../ui/BrandButton';
import { ResilientImage } from '../ui/ResilientImage';
import {
  useImageReveal,
  useParallax,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

interface AboutProps {
  onNavigateAbout: () => void;
}

export function About({ onNavigateAbout }: AboutProps) {
  const { siteConfig } = useCms();
  const aboutCfg = siteConfig.homepage.about;
  const imageWrapRef = useRef<HTMLDivElement | null>(null);
  const imageParallaxRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const copyRef = useRef<HTMLDivElement | null>(null);

  useImageReveal(imageWrapRef, { start: 'top 90%' });
  useParallax(imageParallaxRef, { yPercent: -5 });
  useTextReveal(headerRef, { stagger: 0.08, duration: 0.82, start: 'top 90%' });
  useStaggerReveal(copyRef, { y: 18, stagger: 0.08, duration: 0.72, start: 'top 92%' });

  return (
    <section
      id="about"
      data-cursor-theme="light"
      className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
    >
      <div className="by-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 xl:gap-20 lg:items-stretch">
          {/* Left Studio Photograph */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div
              ref={imageWrapRef}
              className="relative w-full aspect-[4/3.5] lg:aspect-auto lg:h-full lg:min-h-[540px] overflow-hidden bg-[#E5E3DD]"
            >
              <div
                ref={imageParallaxRef}
                className="absolute -inset-y-7 inset-x-0 will-change-transform"
              >
                <ResilientImage
                  src={aboutCfg.image}
                  alt={aboutCfg.imageAlt}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Right Editorial Narrative + Three Key Pillars */}
          <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col justify-center">
            <div ref={headerRef}>
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                {aboutCfg.eyebrow}
              </span>

              <h2 className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    {aboutCfg.headingLine1}
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    {aboutCfg.headingLine2}
                  </span>
                </span>
              </h2>
            </div>

            <div ref={copyRef} className="mt-6 max-w-[540px]">
              <p
                data-stagger-item
                className="text-[16.5px] sm:text-[17.5px] leading-[1.64] text-[#0D0D0D]/78"
              >
                {aboutCfg.description}
              </p>

              {/* Three Pillars Directly After Narrative Copy */}
              <div className="mt-8 pt-7 border-t border-[#0D0D0D]/12 space-y-6">
                {aboutCfg.pillars.map(({ title, text }) => (
                  <div
                    key={title}
                    data-stagger-item
                    className="group border-l-2 border-[#F8C311] pl-5 transition-colors duration-300 hover:border-[#0D0D0D]"
                  >
                    <div className="transition-transform duration-300 ease-out group-hover:translate-x-1">
                      <h3 className="font-heading text-[22px] sm:text-[24px] tracking-[0.025em] leading-[1.08] uppercase text-[#0D0D0D]">
                        {title}
                      </h3>
                      <p className="text-[15px] leading-[1.58] text-[#0D0D0D]/70 mt-1.5">
                        {text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div data-stagger-item className="pt-8">
                <BrandButton variant="gold" size="md" onClick={onNavigateAbout}>
                  {aboutCfg.ctaLabel}
                </BrandButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
