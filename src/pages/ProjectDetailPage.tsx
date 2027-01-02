import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { AppRoute } from '../data/services';
import {
  PortfolioProject,
  getProjectHref,
} from '../data/projects';
import { useCms } from '../context/CmsContext';
import { BrandButton } from '../components/ui/BrandButton';
import { useGlobalInteractions } from '../components/ui/GlobalInteractions';
import { ResilientImage } from '../components/ui/ResilientImage';
import { ProjectCard } from '../components/work/ProjectCard';
import { ProjectCoverVisual } from '../components/work/ProjectCoverVisual';
import {
  useGSAPReveal,
  useParallax,
  useStaggerReveal,
  useTextReveal,
} from '../components/animations/gsapHooks';

gsap.registerPlugin(ScrollTrigger);

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface ProjectDetailPageProps {
  project: PortfolioProject;
  onNavigate: (path: AppRoute, hash?: string) => void;
  onStartProject: (preselectedService?: string) => void;
}

export function ProjectDetailPage({
  project,
  onNavigate,
  onStartProject,
}: ProjectDetailPageProps) {
  const { projects, clients } = useCms();
  const { isHeroReady } = useGlobalInteractions();
  const detailHeroTlRef = useRef<gsap.core.Timeline | null>(null);

  const heroSectionRef = useRef<HTMLElement | null>(null);
  const heroMetaRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);
  const heroSummaryRef = useRef<HTMLParagraphElement | null>(null);
  const heroMediaWrapRef = useRef<HTMLDivElement | null>(null);
  const heroMediaParallaxRef = useRef<HTMLDivElement | null>(null);

  const overviewHeaderRef = useRef<HTMLDivElement | null>(null);
  const overviewBodyRef = useRef<HTMLDivElement | null>(null);

  const approachHeaderRef = useRef<HTMLDivElement | null>(null);
  const approachBodyRef = useRef<HTMLDivElement | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const deliverablesRef = useRef<HTMLDivElement | null>(null);
  const outcomesRef = useRef<HTMLDivElement | null>(null);
  const relatedHeaderRef = useRef<HTMLDivElement | null>(null);
  const relatedRef = useRef<HTMLDivElement | null>(null);

  const nextSectionRef = useRef<HTMLDivElement | null>(null);
  const ctaHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const ctaCopyRef = useRef<HTMLParagraphElement | null>(null);
  const ctaActionsRef = useRef<HTMLDivElement | null>(null);

  const publishedProjects = useMemo(
    () => projects.filter((p) => p.status === 'published'),
    [projects]
  );

  const linkedClient = useMemo(
    () =>
      project.clientId
        ? clients.find((c) => c.id === project.clientId)
        : undefined,
    [clients, project.clientId]
  );

  const clientDisplayName = linkedClient?.name || project.clientName || project.title;

  const relatedProjects = useMemo(() => {
    const others = publishedProjects.filter((p) => p.slug !== project.slug);
    const sameCategory = others.filter((p) =>
      p.categories.some((cat) => project.categories.includes(cat))
    );
    const remaining = others.filter((p) => !sameCategory.includes(p));
    return [...sameCategory, ...remaining].slice(0, 2);
  }, [publishedProjects, project]);

  const nextProject = useMemo(() => {
    if (publishedProjects.length === 0) return undefined;
    const idx = publishedProjects.findIndex((p) => p.slug === project.slug);
    if (idx === -1) return publishedProjects[0];
    return publishedProjects[(idx + 1) % publishedProjects.length];
  }, [publishedProjects, project.slug]);

  const nextHref = nextProject ? getProjectHref(nextProject.slug) : '/work';
  const servicesLabel = project.services.join(' · ');

  /* Hero Entrance + Media Clip Reveal */
  useIsomorphicLayoutEffect(() => {
    const hero = heroSectionRef.current;
    if (!hero) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'power3.out' },
      });

      if (heroMetaRef.current) {
        tl.fromTo(
          heroMetaRef.current,
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6, clearProps: 'transform' },
          0.05
        );
      }

      if (heroTitleRef.current) {
        tl.fromTo(
          heroTitleRef.current,
          { y: 26, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.85, clearProps: 'transform' },
          0.14
        );
      }

      if (heroSummaryRef.current) {
        tl.fromTo(
          heroSummaryRef.current,
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.75, clearProps: 'transform' },
          0.28
        );
      }

      if (heroMediaWrapRef.current) {
        tl.fromTo(
          heroMediaWrapRef.current,
          { clipPath: 'inset(8% 0% 8% 0%)', opacity: 0 },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            opacity: 1,
            duration: 0.98,
            clearProps: 'clipPath',
          },
          0.32
        );
      }

      detailHeroTlRef.current = tl;
    }, hero);

    return () => {
      detailHeroTlRef.current = null;
      ctx.revert();
    };
  }, [project.slug]);

  useEffect(() => {
    if (isHeroReady && detailHeroTlRef.current) {
      detailHeroTlRef.current.play(0);
    }
  }, [isHeroReady, project.slug]);

  useParallax(heroMediaParallaxRef, { yPercent: -6 });
  useTextReveal(overviewHeaderRef, { stagger: 0.08, duration: 0.8 });
  useStaggerReveal(overviewBodyRef, { y: 18, stagger: 0.08, duration: 0.78 });
  useTextReveal(approachHeaderRef, { stagger: 0.08, duration: 0.8 });
  useStaggerReveal(approachBodyRef, { y: 18, stagger: 0.08, duration: 0.78 });
  useStaggerReveal(galleryRef, { y: 24, stagger: 0.1, duration: 0.85, individualTrigger: true });
  useStaggerReveal(deliverablesRef, { y: 18, stagger: 0.07, duration: 0.75 });
  useStaggerReveal(outcomesRef, { y: 18, stagger: 0.08, duration: 0.75 });
  useTextReveal(relatedHeaderRef, { stagger: 0.08, duration: 0.8 });
  useStaggerReveal(relatedRef, { y: 22, stagger: 0.1, duration: 0.8 });
  useGSAPReveal(nextSectionRef, { y: 20, duration: 0.8 });
  useTextReveal(ctaHeadingRef, { stagger: 0.08, duration: 0.82, start: 'top 94%' });
  useGSAPReveal(ctaCopyRef, { y: 18, duration: 0.72, delay: 0.08, start: 'top 95%' });
  useGSAPReveal(ctaActionsRef, { y: 18, duration: 0.75, delay: 0.14, start: 'top 95%' });

  return (
    <div className="bg-[#0D0D0D] text-white">
      {/* ===================================================================
          01. PROJECT HERO, METADATA & COVER VISUAL
         =================================================================== */}
      <section
        ref={heroSectionRef}
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white pt-32 sm:pt-36 lg:pt-44 pb-20 lg:pb-28"
      >
        <div className="by-container">
          <div
            ref={heroMetaRef}
            className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-white/[0.1]"
          >
            <a
              href="/work"
              data-cursor="link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/work');
              }}
              className="group inline-flex items-center gap-2 eyebrow-label text-[#A8A8A8] hover:text-[#F8C311] transition-colors focus-visible:outline-2 focus-visible:outline-[#F8C311]"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F8C311] transition-transform duration-200 group-hover:-translate-x-1" />
              <span>BACK TO SELECTED WORK</span>
            </a>

            <div className="flex flex-wrap items-center gap-2.5 eyebrow-label text-[#A8A8A8]">
              <span className="text-[#F8C311] tabular-nums">{project.number}</span>
              <span aria-hidden="true">·</span>
              <span>{project.category.toUpperCase()}</span>
              {project.year && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{project.year}</span>
                </>
              )}
            </div>
          </div>

          <div className="mt-10 lg:mt-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
            <div className="lg:col-span-7">
              <h1
                ref={heroTitleRef}
                className="font-heading text-[42px] min-[375px]:text-[54px] sm:text-[76px] lg:text-[98px] leading-[0.91] tracking-[0.014em] uppercase text-white"
              >
                {project.title}
              </h1>
            </div>

            <div className="lg:col-span-5">
              <p
                ref={heroSummaryRef}
                className="text-[16px] sm:text-[17px] leading-[1.64] text-[#A8A8A8] max-w-[460px] lg:ml-auto"
              >
                {project.description}
              </p>
            </div>
          </div>

          {/* Structured Client, Industry & Services Metadata Strip */}
          <dl className="mt-10 pt-7 border-t border-white/[0.1] grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
            <div>
              <dt className="eyebrow-label text-white/45 mb-2">CLIENT</dt>
              <dd className="text-[15.5px] font-medium text-white">
                {linkedClient?.website ? (
                  <a
                    href={linkedClient.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cursor="link"
                    className="inline-flex items-center gap-1.5 hover:text-[#F8C311] transition-colors"
                  >
                    <span>{clientDisplayName}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#F8C311]" />
                  </a>
                ) : (
                  clientDisplayName
                )}
              </dd>
            </div>

            <div>
              <dt className="eyebrow-label text-white/45 mb-2">INDUSTRY</dt>
              <dd className="text-[15.5px] font-medium text-white">
                {project.industry || '—'}
              </dd>
            </div>

            <div>
              <dt className="eyebrow-label text-white/45 mb-2">SERVICES DELIVERED</dt>
              <dd className="text-[15.5px] font-medium text-white">
                {servicesLabel || project.category}
              </dd>
            </div>
          </dl>

          {/* Hero Visual Frame */}
          <div
            ref={heroMediaWrapRef}
            className={`mt-12 lg:mt-14 relative ${
              project.coverPresentation === 'artwork'
                ? 'aspect-[3/2] max-w-[980px] mx-auto'
                : 'aspect-[16/10] max-w-[1060px] mx-auto'
            } w-full overflow-hidden rounded-none bg-[#171717] border border-white/[0.1]`}
          >
            <ProjectCoverVisual
              project={project}
              size="hero"
              parallaxRef={
                project.coverPresentation === 'logo-plate'
                  ? heroMediaParallaxRef
                  : undefined
              }
              loading="eager"
              interactiveHover={false}
            />
          </div>
        </div>
      </section>

      {/* ===================================================================
          02. PROJECT OVERVIEW, CHALLENGE & SCOPE OF WORK (Warm Off-White)
         =================================================================== */}
      <section
        data-cursor-theme="light"
        className="bg-[#F6F5F2] text-[#0D0D0D] by-section-spacing"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div ref={overviewHeaderRef} className="lg:col-span-5">
              <span
                data-reveal-eyebrow
                className="eyebrow-label text-[#0D0D0D]/60 block mb-5"
              >
                PROJECT OVERVIEW
              </span>

              <h2 className="heading-section text-[#0D0D0D]">
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    Context &amp;
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block text-[#0D0D0D]/75">
                    the challenge.
                  </span>
                </span>
              </h2>
            </div>

            <div
              ref={overviewBodyRef}
              className="lg:col-span-7 space-y-6 text-[16px] sm:text-[16.5px] leading-[1.66] text-[#0D0D0D]/80"
            >
              {project.overview?.map((paragraph, idx) => (
                <p key={idx} data-stagger-item>
                  {paragraph}
                </p>
              ))}

              {project.challenge && (
                <div
                  data-stagger-item
                  className="pt-8 mt-8 border-t border-[#0D0D0D]/15"
                >
                  <span className="eyebrow-label text-[#0D0D0D]/55 block mb-3">
                    THE CHALLENGE
                  </span>
                  <p className="text-[18px] sm:text-[20px] leading-[1.52] font-medium text-[#0D0D0D]">
                    {project.challenge}
                  </p>
                </div>
              )}

              {project.scopeOfWork && project.scopeOfWork.length > 0 && (
                <div
                  data-stagger-item
                  className="pt-8 mt-8 border-t border-[#0D0D0D]/15"
                >
                  <span className="eyebrow-label text-[#0D0D0D]/55 block mb-4">
                    SCOPE OF WORK
                  </span>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-[15.5px] text-[#0D0D0D]/85">
                    {project.scopeOfWork.map((scopeItem) => (
                      <li
                        key={scopeItem}
                        className="flex items-baseline gap-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 bg-[#0D0D0D] shrink-0 translate-y-[-2px]"
                        />
                        <span>{scopeItem}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================
          03. CREATIVE APPROACH, IMAGERY, DELIVERABLES & VERIFIED OUTCOMES
         =================================================================== */}
      <section
        data-cursor-theme="dark"
        className="bg-[#0D0D0D] text-white by-section-spacing"
      >
        <div className="by-container">
          {project.creativeApproach && project.creativeApproach.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
              <div ref={approachHeaderRef} className="lg:col-span-5">
                <span
                  data-reveal-eyebrow
                  className="eyebrow-label text-[#A8A8A8] block mb-5"
                >
                  CREATIVE APPROACH
                </span>

                <h2 className="heading-section text-white">
                  <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                    <span data-reveal-line className="block">
                      From insight
                    </span>
                  </span>
                  <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                    <span data-reveal-line className="block text-white/85">
                      to execution.
                    </span>
                  </span>
                </h2>
              </div>

              <div
                ref={approachBodyRef}
                className="lg:col-span-7 space-y-5 text-[16px] sm:text-[16.5px] leading-[1.66] text-[#A8A8A8]"
              >
                {project.creativeApproach.map((paragraph, idx) => (
                  <p key={idx} data-stagger-item>
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Real Project Visual Showcase Gallery */}
          {project.gallery && project.gallery.length > 0 && (
            <div
              ref={galleryRef}
              className="mt-16 lg:mt-24 grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8"
            >
              {project.gallery.map((item, idx) => {
                const isWebsiteFull = item.presentation === 'website-full';
                const isWide = item.layout === 'wide' || isWebsiteFull;

                if (isWebsiteFull) {
                  return (
                    <figure
                      key={idx}
                      data-stagger-item
                      className="md:col-span-12"
                    >
                      <div className="w-full max-w-[920px] mx-auto bg-[#141414] border border-white/[0.12]">
                        {/* Architectural Browser Header Bar */}
                        <div className="h-10 px-4 bg-[#171717] border-b border-white/[0.08] flex items-center justify-between gap-4">
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="w-2.5 h-2.5 bg-[#F8C311]" />
                            <span className="w-2.5 h-2.5 bg-white/20" />
                            <span className="w-2.5 h-2.5 bg-white/20" />
                          </div>
                          <span className="text-[10.5px] font-semibold tracking-[0.14em] uppercase text-white/60 truncate">
                            {item.browserLabel || `${project.clientName.toUpperCase()} · FULL WEBSITE PREVIEW`}
                          </span>
                          <span className="hidden sm:inline text-[10px] tracking-[0.12em] uppercase text-[#F8C311] shrink-0">
                            SCROLL TO EXPLORE ↓
                          </span>
                        </div>

                        {/* Interactive Scrollable Full-Page Desktop Website Capture */}
                        <div
                          data-lenis-prevent
                          className="max-h-[720px] overflow-y-auto bg-[#0F0F0F]"
                        >
                          <ResilientImage
                            src={item.src}
                            alt={item.alt}
                            fallbackLabel={project.title}
                            className="w-full h-auto block mx-auto"
                          />
                        </div>
                      </div>
                      <figcaption className="pt-3.5 text-[13px] text-[#A8A8A8] max-w-[920px] mx-auto">
                        {item.caption}
                      </figcaption>
                    </figure>
                  );
                }

                return (
                  <figure
                    key={idx}
                    data-stagger-item
                    className={isWide ? 'md:col-span-12' : 'md:col-span-6'}
                  >
                    <div className="relative aspect-[3/2] w-full overflow-hidden rounded-none bg-[#171717] border border-white/[0.1]">
                      <ResilientImage
                        src={item.src}
                        alt={item.alt}
                        fallbackLabel={project.title}
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                    <figcaption className="pt-3 text-[13px] text-[#A8A8A8]">
                      {item.caption}
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}

          {/* Deliverables List */}
          {project.deliverables && project.deliverables.length > 0 && (
            <div className="mt-20 lg:mt-28 pt-14 lg:pt-16 border-t border-white/[0.1] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
              <div className="lg:col-span-4">
                <span className="eyebrow-label text-[#A8A8A8] block mb-4">
                  DELIVERABLES
                </span>
                <h3 className="font-heading text-[36px] sm:text-[44px] leading-[0.98] tracking-[0.02em] text-white">
                  WHAT WE CREATED.
                </h3>
              </div>

              <div
                ref={deliverablesRef}
                className="lg:col-span-8 border-t border-white/[0.1]"
              >
                {project.deliverables.map((deliverable, idx) => (
                  <div
                    key={deliverable}
                    data-stagger-item
                    className="py-5 border-b border-white/[0.1] flex items-baseline gap-5 transition-colors duration-200 hover:border-[#F8C311]/45"
                  >
                    <span className="text-xs font-semibold tracking-[0.14em] text-[#F8C311] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[16px] sm:text-[17px] text-white font-medium">
                      {deliverable}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Verified Outcomes (Rendered strictly when confirmed outcomes exist) */}
          {project.verifiedOutcomes && project.verifiedOutcomes.length > 0 && (
            <div className="mt-20 lg:mt-24 pt-14 lg:pt-16 border-t border-white/[0.1] grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16">
              <div className="lg:col-span-4">
                <span className="eyebrow-label text-[#A8A8A8] block mb-4">
                  VERIFIED OUTCOMES
                </span>
                <h3 className="font-heading text-[36px] sm:text-[44px] leading-[0.98] tracking-[0.02em] text-white">
                  MEASURED IMPACT.
                </h3>
              </div>

              <div
                ref={outcomesRef}
                className="lg:col-span-8 border-t border-white/[0.1]"
              >
                {project.verifiedOutcomes.map((outcome, idx) => (
                  <div
                    key={outcome}
                    data-stagger-item
                    className="py-5 border-b border-white/[0.1] flex items-baseline gap-5 transition-colors duration-200 hover:border-[#F8C311]/45"
                  >
                    <span className="text-xs font-semibold tracking-[0.14em] text-[#F8C311] tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[16px] sm:text-[17px] text-white/90">
                      {outcome}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================
          04. RELATED PROJECTS (#121212)
         =================================================================== */}
      {relatedProjects.length > 0 && (
        <section
          data-cursor-theme="dark"
          className="bg-[#121212] text-white by-section-spacing border-t border-white/[0.08]"
        >
          <div className="by-container">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12 lg:mb-16">
              <div ref={relatedHeaderRef}>
                <span
                  data-reveal-eyebrow
                  className="eyebrow-label text-[#A8A8A8] block mb-4"
                >
                  RELATED PROJECTS
                </span>
                <h2 className="heading-section text-white">
                  <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                    <span data-reveal-line className="block">
                      CONTINUE EXPLORING.
                    </span>
                  </span>
                </h2>
              </div>

              <a
                href="/work"
                data-cursor="link"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/work');
                }}
                className="group inline-flex items-center gap-2 text-[14px] font-semibold text-white border-b border-white/30 hover:border-[#F8C311] hover:text-[#F8C311] pb-1 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <span>View All Work</span>
                <ArrowUpRight className="w-4 h-4 text-[#F8C311] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>

            <div
              ref={relatedRef}
              className="grid grid-cols-1 md:grid-cols-2 gap-x-8 lg:gap-x-10 gap-y-12"
            >
              {relatedProjects.map((related) => (
                <div key={related.slug} data-stagger-item>
                  <ProjectCard
                    project={related}
                    variant="balanced-landscape"
                    onNavigate={onNavigate}
                  />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================
          05. NEXT PROJECT NAVIGATION (#171717)
         =================================================================== */}
      {nextProject && nextProject.slug !== project.slug && (
        <section
          data-cursor-theme="dark"
          className="bg-[#171717] text-white py-16 sm:py-20 lg:py-24 border-t border-white/[0.08]"
        >
          <div ref={nextSectionRef} className="by-container">
            <a
              href={nextHref}
              data-cursor="link"
              onClick={(e) => {
                e.preventDefault();
                onNavigate(nextHref);
              }}
              className="group flex flex-col sm:flex-row sm:items-end justify-between gap-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F8C311]"
            >
              <div>
                <span className="eyebrow-label text-[#A8A8A8] block mb-5">
                  NEXT PROJECT · {nextProject.number}
                </span>
                <h2 className="font-heading text-[36px] min-[375px]:text-[44px] sm:text-[62px] lg:text-[78px] leading-[0.92] tracking-[0.015em] uppercase text-white transition-transform duration-300 group-hover:translate-x-2">
                  {nextProject.title}
                </h2>
                <p className="text-[15px] text-[#A8A8A8] mt-2">
                  {nextProject.services.join(' · ') || nextProject.category}
                </p>
              </div>

              <ArrowUpRight
                aria-hidden="true"
                className="w-7 h-7 sm:w-9 sm:h-9 text-white/75 group-hover:text-[#F8C311] stroke-[1.6] shrink-0 transition-all duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
              />
            </a>
          </div>
        </section>
      )}

      {/* ===================================================================
          06. PROJECT INQUIRY CTA (Full-Width Brand Yellow)
         =================================================================== */}
      <section
        data-cursor-theme="yellow"
        className="bg-[#F8C311] text-[#0D0D0D] py-20 sm:py-24 lg:py-32"
      >
        <div className="by-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-end">
            <div className="lg:col-span-7">
              <h2
                ref={ctaHeadingRef}
                className="font-heading text-[42px] min-[375px]:text-[50px] sm:text-[68px] lg:text-[84px] leading-[0.92] tracking-[0.015em] uppercase text-[#0D0D0D]"
              >
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    YOUR PROJECT
                  </span>
                </span>
                <span className="block overflow-hidden py-[0.03em] -my-[0.02em]">
                  <span data-reveal-line className="block">
                    COULD BE NEXT.
                  </span>
                </span>
              </h2>

              <p
                ref={ctaCopyRef}
                className="text-[16px] sm:text-[17px] leading-[1.6] text-[#0D0D0D]/85 max-w-[500px] mt-5"
              >
                Have a brand to build, a website to launch or a story to tell? Let&apos;s
                create something meaningful together.
              </p>
            </div>

            <div
              ref={ctaActionsRef}
              className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row sm:items-center lg:items-start xl:items-center lg:justify-end gap-6"
            >
              <BrandButton
                variant="dark"
                size="lg"
                onClick={() => onStartProject()}
              >
                Start a Project
              </BrandButton>

              <button
                type="button"
                onClick={() => onNavigate('/work')}
                className="group inline-flex items-center gap-2 text-[14.5px] font-semibold text-[#0D0D0D] border-b border-[#0D0D0D]/40 hover:border-[#0D0D0D] pb-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0D0D0D]"
              >
                <span>All Selected Work</span>
                <ArrowUpRight className="w-4 h-4 stroke-[2.3] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
