import { useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppRoute } from '../data/services';
import { useCms } from '../context/CmsContext';
import {
  useGSAPReveal,
  useLineReveal,
  useStaggerReveal,
  useTextReveal,
} from '../components/animations/gsapHooks';

export type LegalDocSlug = 'privacy-policy' | 'terms' | 'cookie-policy';

interface LegalPageProps {
  slug: LegalDocSlug;
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function LegalPage({ slug, onNavigate }: LegalPageProps) {
  const { siteConfig } = useCms();
  const doc = siteConfig.legal[slug];

  const backLinkRef = useRef<HTMLAnchorElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const introRef = useRef<HTMLParagraphElement | null>(null);
  const dividerRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<HTMLDivElement | null>(null);
  const footerNavRef = useRef<HTMLDivElement | null>(null);

  useGSAPReveal(backLinkRef, { y: 12, duration: 0.6, start: 'top 95%' });
  useTextReveal(headerRef, { stagger: 0.08, duration: 0.82, start: 'top 94%' });
  useGSAPReveal(introRef, { y: 18, duration: 0.72, delay: 0.08, start: 'top 94%' });
  useLineReveal(dividerRef, { duration: 0.75, start: 'top 94%' });
  useStaggerReveal(sectionsRef, {
    y: 20,
    stagger: 0.08,
    duration: 0.72,
    start: 'top 90%',
    individualTrigger: true,
  });
  useGSAPReveal(footerNavRef, { y: 16, duration: 0.65, start: 'top 95%' });

  return (
    <article
      key={slug}
      data-cursor-theme="dark"
      className="bg-[#0D0D0D] text-white pt-32 sm:pt-36 lg:pt-44 pb-24 lg:pb-32"
    >
      <div className="by-container">
        <div className="max-w-[780px]">
          <a
            ref={backLinkRef}
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/contact');
            }}
            className="group inline-flex items-center gap-2 eyebrow-label text-[#A8A8A8] hover:text-[#F8C311] transition-colors mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#F8C311] transition-transform duration-200 group-hover:-translate-x-1" />
            <span>BACK TO CONTACT</span>
          </a>

          <div ref={headerRef}>
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#A8A8A8] block mb-5"
            >
              {doc.eyebrow}
            </span>

            <h1 className="font-heading text-[42px] min-[375px]:text-[52px] sm:text-[68px] lg:text-[84px] leading-[0.93] tracking-[0.014em] uppercase text-white">
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {doc.title}
                </span>
              </span>
            </h1>
          </div>

          <p
            ref={introRef}
            className="mt-6 text-[17px] leading-[1.68] text-white/85"
          >
            {doc.intro}
          </p>

          <div ref={dividerRef} className="mt-12 h-px w-full bg-white/[0.1]" />

          <div ref={sectionsRef} className="pt-10 space-y-10">
            {doc.sections.map((sec) => (
              <section key={sec.heading} data-stagger-item>
                <h2 className="font-heading text-[28px] sm:text-[32px] leading-[1.04] tracking-[0.02em] uppercase text-white">
                  {sec.heading}
                </h2>
                <div className="mt-3 space-y-4 text-[16px] leading-[1.72] text-[#A8A8A8]">
                  {sec.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <div
            ref={footerNavRef}
            className="mt-14 pt-8 border-t border-white/[0.1] flex flex-wrap items-center gap-6 text-[13.5px] text-[#A8A8A8]"
          >
            <a
              href="/privacy-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/privacy-policy');
              }}
              className={
                slug === 'privacy-policy'
                  ? 'text-[#F8C311] font-medium'
                  : 'hover:text-white transition-colors'
              }
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/terms');
              }}
              className={
                slug === 'terms'
                  ? 'text-[#F8C311] font-medium'
                  : 'hover:text-white transition-colors'
              }
            >
              Terms &amp; Conditions
            </a>
            <a
              href="/cookie-policy"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/cookie-policy');
              }}
              className={
                slug === 'cookie-policy'
                  ? 'text-[#F8C311] font-medium'
                  : 'hover:text-white transition-colors'
              }
            >
              Cookie Policy
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
