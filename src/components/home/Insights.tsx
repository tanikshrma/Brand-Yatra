import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import { calculateReadingTimeMinutes } from '../../data/articles';
import { AppRoute } from '../../data/services';
import { useCms } from '../../context/CmsContext';
import { BrandButton } from '../ui/BrandButton';
import { ResilientImage } from '../ui/ResilientImage';
import {
  useGSAPReveal,
  useStaggerReveal,
  useTextReveal,
} from '../animations/gsapHooks';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface InsightsProps {
  onNavigate: (path: AppRoute, hash?: string) => void;
}

export function Insights({ onNavigate }: InsightsProps) {
  const { siteConfig, articles } = useCms();
  const insightsCfg = siteConfig.homepage.insightsSection;

  const publishedArticles = articles.filter((a) => a.status === 'published');
  const homePinned = publishedArticles.filter((a) => a.featuredOnHome);
  const displayedArticles = (
    homePinned.length > 0 ? homePinned : publishedArticles
  ).slice(0, 3);

  const headerRef = useRef<HTMLDivElement | null>(null);
  const ctaRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  useTextReveal(headerRef, { stagger: 0.08, duration: 0.8 });
  useGSAPReveal(ctaRef, { y: 16, duration: 0.75, delay: 0.1 });
  useStaggerReveal(gridRef, {
    y: 24,
    stagger: 0.08,
    duration: 0.8,
    individualTrigger: true,
  });

  useIsomorphicLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const thumbs = grid.querySelectorAll<HTMLElement>('[data-insight-thumb]');
      thumbs.forEach((thumb) => {
        gsap.fromTo(
          thumb,
          { clipPath: 'inset(8% 0% 8% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 0.9,
            ease: 'power3.out',
            clearProps: 'clipPath',
            scrollTrigger: {
              trigger: thumb,
              start: 'top 90%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });
    }, grid);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="insights"
      data-cursor-theme="light"
      className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
    >
      <div className="by-container">
        {/* 12-Column Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-14 lg:mb-20">
          <div ref={headerRef} className="lg:col-span-8">
            <span
              data-reveal-eyebrow
              className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
            >
              {insightsCfg.eyebrow}
            </span>
            <h2 className="heading-section text-[#0D0D0D]">
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block">
                  {insightsCfg.headingLine1}
                </span>
              </span>
              <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                <span data-reveal-line className="block text-[#0D0D0D]/75">
                  {insightsCfg.headingLine2}
                </span>
              </span>
            </h2>
          </div>

          <div
            ref={ctaRef}
            className="lg:col-span-4 flex lg:justify-end"
          >
            <BrandButton
              variant="gold"
              size="md"
              onClick={() => onNavigate('/insights')}
            >
              {insightsCfg.ctaLabel}
            </BrandButton>
          </div>
        </div>

        {/* Three Clean Unboxed Editorial Article Cards Linking Directly to /insights/[slug] */}
        <div
          ref={gridRef}
          className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10"
        >
          {displayedArticles.map((article) => {
            const href = `/insights/${article.slug}`;
            const readTime = `${calculateReadingTimeMinutes(article)} Min Read`;
            return (
              <article
                key={article.slug}
                data-stagger-item
                className="flex flex-col border-t border-[#0D0D0D]/15 pt-6"
              >
                <a
                  href={href}
                  data-cursor="link"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(href);
                  }}
                  aria-label={`Read article: ${article.title}`}
                  className="group flex flex-col flex-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0D0D0D]"
                >
                  <div
                    data-insight-thumb
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#E5E3DD]"
                  >
                    <ResilientImage
                      src={article.featuredImage}
                      alt={article.imageAlt}
                      className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                    />
                  </div>

                  <div className="pt-5 flex-1 flex flex-col">
                    <div className="flex items-center gap-2.5 mb-3 eyebrow-label text-[#0D0D0D]/55">
                      <span>{article.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{readTime}</span>
                    </div>

                    <h3 className="font-heading text-[26px] lg:text-[30px] tracking-[0.018em] leading-[1.06] text-[#0D0D0D] group-hover:translate-x-1 transition-transform duration-300">
                      {article.title}
                    </h3>

                    <p className="text-[15.5px] leading-[1.62] text-[#0D0D0D]/70 mt-3 flex-1">
                      {article.excerpt}
                    </p>

                    <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D0D0D]">
                      <span>Read Article</span>
                      <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </a>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
