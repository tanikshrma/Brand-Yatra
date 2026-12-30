/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  SmoothScrollProvider,
  useSmoothScroll,
} from './components/animations/SmoothScrollProvider';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { GlobalInteractions } from './components/ui/GlobalInteractions';
import { ScrollToTopButton } from './components/ui/ScrollToTopButton';
import { CmsErrorBoundary } from './components/ui/CmsErrorBoundary';
import { CmsProvider, useCms } from './context/CmsContext';
import { Hero } from './components/home/Hero';
import { About } from './components/home/About';
import { Services } from './components/home/Services';
import { FeaturedWork } from './components/home/FeaturedWork';
import { SelectedClients } from './components/home/SelectedClients';
import { Process } from './components/home/Process';
import { WhyBrandYatra } from './components/home/WhyBrandYatra';
import { Insights } from './components/home/Insights';
import { ProjectCTA } from './components/home/ProjectCTA';
import type { AppRoute } from './data/services';
import type {
  CmsArticleRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  SiteConfigBundle,
} from './cms/types';
import { listAllArticles, listAllProjects, listAllServices } from './cms/service';
import type { LegalDocSlug } from './pages/LegalPage';

/* Code-split secondary route bundles & CMS dashboard for optimal public LCP/INP */
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const WorkPage = lazy(() =>
  import('./pages/WorkPage').then((m) => ({ default: m.WorkPage }))
);
const ProjectDetailPage = lazy(() =>
  import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage }))
);
const ProcessPage = lazy(() =>
  import('./pages/ProcessPage').then((m) => ({ default: m.ProcessPage }))
);
const InsightsPage = lazy(() =>
  import('./pages/InsightsPage').then((m) => ({ default: m.InsightsPage }))
);
const ArticleDetailPage = lazy(() =>
  import('./pages/ArticleDetailPage').then((m) => ({ default: m.ArticleDetailPage }))
);
const DynamicServicePage = lazy(() =>
  import('./pages/DynamicServicePage').then((m) => ({ default: m.DynamicServicePage }))
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const LegalPage = lazy(() =>
  import('./pages/LegalPage').then((m) => ({ default: m.LegalPage }))
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const LetsTalkModal = lazy(() =>
  import('./components/contact/LetsTalkModal').then((m) => ({
    default: m.LetsTalkModal,
  }))
);

gsap.registerPlugin(ScrollTrigger);

function getNormalizedRoute(): AppRoute {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname.replace(/\/+$/, '') || '/';
}

function getQueryParam(key: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const val = new URLSearchParams(window.location.search).get(key);
  return val ? val : undefined;
}

function isPreviewModeActive(): boolean {
  return getQueryParam('preview') === 'true';
}

function isAdminPath(pathname: AppRoute): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function resolveLegalSlug(pathname: AppRoute): LegalDocSlug | undefined {
  if (pathname === '/privacy-policy') return 'privacy-policy';
  if (pathname === '/terms') return 'terms';
  if (pathname === '/cookie-policy') return 'cookie-policy';
  return undefined;
}

function ensureMetaRobots(noindex: boolean) {
  if (typeof document === 'undefined') return;
  let robotsMeta = document.querySelector('meta[name="robots"]');
  if (!robotsMeta) {
    robotsMeta = document.createElement('meta');
    robotsMeta.setAttribute('name', 'robots');
    document.head.appendChild(robotsMeta);
  }
  robotsMeta.setAttribute('content', noindex ? 'noindex, nofollow' : 'index, follow');
}

function updateRouteMetadata(params: {
  route: AppRoute;
  siteConfig: SiteConfigBundle;
  matchedService?: CmsServiceRecord;
  matchedProject?: CmsProjectRecord;
  matchedArticle?: CmsArticleRecord;
}) {
  if (typeof document === 'undefined') return;
  const { route, siteConfig, matchedService, matchedProject, matchedArticle } = params;
  const brand = siteConfig.global.brandName || 'Brand Yatra';

  if (isAdminPath(route)) {
    document.title = `CMS Admin Dashboard — ${brand}`;
    ensureMetaRobots(true);
    return;
  }

  ensureMetaRobots(isPreviewModeActive());

  let title = `404 — Page Not Found | ${brand}`;
  let description =
    `The requested page could not be found. Explore ${brand}’s branding, web development, digital marketing and creative capabilities.`;
  let ogType = 'website';
  let ogImagePath =
    siteConfig.seo.defaultOgImage || '/images/home/hero-creative-studio-wide.jpg';

  const routeEntry = siteConfig.seo.routes[route];
  if (routeEntry) {
    title = routeEntry.title;
    description = routeEntry.description;
    if (routeEntry.ogImage) {
      ogImagePath = routeEntry.ogImage;
    }
  } else if (matchedService) {
    title = matchedService.seoTitle;
    description = matchedService.seoDescription;
    if (matchedService.heroImage) ogImagePath = matchedService.heroImage;
  } else if (matchedProject) {
    title = matchedProject.seoTitle;
    description = matchedProject.seoDescription;
    if (matchedProject.coverImage) ogImagePath = matchedProject.coverImage;
  } else if (matchedArticle) {
    title = matchedArticle.seoTitle;
    description = matchedArticle.seoDescription;
    ogType = 'article';
    if (matchedArticle.featuredImage) ogImagePath = matchedArticle.featuredImage;
  }

  document.title = title;

  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', description);

  const ogTitle = document.querySelector('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute('content', title);

  const ogDesc = document.querySelector('meta[property="og:description"]');
  if (ogDesc) ogDesc.setAttribute('content', description);

  const ogTypeMeta = document.querySelector('meta[property="og:type"]');
  if (ogTypeMeta) ogTypeMeta.setAttribute('content', ogType);

  const twitterTitle = document.querySelector('meta[name="twitter:title"]');
  if (twitterTitle) twitterTitle.setAttribute('content', title);

  const twitterDesc = document.querySelector('meta[name="twitter:description"]');
  if (twitterDesc) twitterDesc.setAttribute('content', description);

  if (typeof window !== 'undefined') {
    const origin = window.location.origin;
    const canonicalHref = `${origin}${route === '/' ? '/' : route}`;
    const absoluteImage = ogImagePath.startsWith('http')
      ? ogImagePath
      : `${origin}${ogImagePath}`;

    const canonicalLink = document.querySelector('link[rel="canonical"]');
    if (canonicalLink) canonicalLink.setAttribute('href', canonicalHref);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute('content', canonicalHref);

    const ogImg = document.querySelector('meta[property="og:image"]');
    if (ogImg) ogImg.setAttribute('content', absoluteImage);

    const twitterImg = document.querySelector('meta[name="twitter:image"]');
    if (twitterImg) twitterImg.setAttribute('content', absoluteImage);
  }
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Mounted inside <Suspense> so lazy-loaded pages also reset cleanly to y = 0
 * the exact frame their actual DOM resolves (not only when the fallback mounts).
 */
function RouteScrollReset({
  routeKey,
  hasPendingHash,
}: {
  routeKey: string;
  hasPendingHash: boolean;
}) {
  const { resetScrollTop, resizeScroll } = useSmoothScroll();

  useIsomorphicLayoutEffect(() => {
    if (hasPendingHash) return;
    resetScrollTop();
  }, [routeKey, hasPendingHash, resetScrollTop]);

  useEffect(() => {
    if (hasPendingHash) return;
    resetScrollTop();

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      resetScrollTop();
      raf2 = window.requestAnimationFrame(() => {
        resizeScroll();
        ScrollTrigger.refresh();
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [routeKey, hasPendingHash, resetScrollTop, resizeScroll]);

  return null;
}

function AppShell() {
  const { siteConfig, services, projects, articles, isAdmin } = useCms();

  const [currentPath, setCurrentPath] = useState<AppRoute>(getNormalizedRoute);
  const [pendingHash, setPendingHash] = useState<string | null>(() =>
    typeof window !== 'undefined' && window.location.hash
      ? window.location.hash
      : null
  );
  const [preselectedService, setPreselectedService] = useState<string | undefined>(
    () => getQueryParam('service')
  );
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(isPreviewModeActive);
  const [adminDraftServices, setAdminDraftServices] = useState<CmsServiceRecord[] | null>(
    null
  );
  const [adminDraftProjects, setAdminDraftProjects] = useState<CmsProjectRecord[] | null>(
    null
  );
  const [adminDraftArticles, setAdminDraftArticles] = useState<CmsArticleRecord[] | null>(
    null
  );
  const [isLetsTalkOpen, setIsLetsTalkOpen] = useState(false);
  const [hasLoadedModal, setHasLoadedModal] = useState(false);
  const [modalService, setModalService] = useState<string | undefined>(undefined);

  const mainRef = useRef<HTMLElement | null>(null);
  const hasMountedRouteRef = useRef(false);
  const { scrollTo, resetScrollTop, resizeScroll } = useSmoothScroll();

  const isAdminRoute = isAdminPath(currentPath);

  /* Load draft records ONLY when authenticated admin explicitly opens ?preview=true */
  useEffect(() => {
    if (!previewEnabled || !isAdmin || isAdminRoute) {
      return;
    }
    let active = true;
    Promise.all([listAllServices(), listAllProjects(), listAllArticles()])
      .then(([allSrv, allProj, allArt]) => {
        if (!active) return;
        setAdminDraftServices(allSrv);
        setAdminDraftProjects(allProj);
        setAdminDraftArticles(allArt);
      })
      .catch(() => {
        /* Fallback cleanly to public lists */
      });
    return () => {
      active = false;
    };
  }, [previewEnabled, isAdmin, isAdminRoute, currentPath]);

  const handleNavigate = useCallback(
    (nextPath: AppRoute, hash?: string) => {
      const [rawPathname, rawSearch] = nextPath.split('?');
      const normalizedNext = rawPathname.replace(/\/+$/, '') || '/';
      const searchSuffix = rawSearch ? `?${rawSearch}` : '';
      const fullUrl = `${normalizedNext}${searchSuffix}${hash ?? ''}`;

      const params = rawSearch ? new URLSearchParams(rawSearch) : null;
      setPreselectedService(params?.get('service') ?? undefined);
      setPreviewEnabled(params?.get('preview') === 'true');

      if (normalizedNext !== currentPath || searchSuffix !== window.location.search) {
        if (!hash) {
          resetScrollTop();
        }
        window.history.pushState({}, '', fullUrl);
        setCurrentPath(normalizedNext);
        setPendingHash(hash ?? null);
      } else if (hash) {
        scrollTo(hash);
      } else {
        scrollTo(0);
      }
    },
    [currentPath, scrollTo, resetScrollTop]
  );

  /* Open the dedicated "Let's Talk Business" project inquiry popup modal */
  const handleStartProject = useCallback((serviceTitle?: string) => {
    setModalService(
      serviceTitle && serviceTitle.trim() ? serviceTitle.trim() : undefined
    );
    setHasLoadedModal(true);
    setIsLetsTalkOpen(true);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const route = getNormalizedRoute();
      const nextHash = window.location.hash || null;
      if (!nextHash) {
        resetScrollTop();
      }
      setCurrentPath(route);
      setPreselectedService(getQueryParam('service'));
      setPreviewEnabled(isPreviewModeActive());
      setPendingHash(nextHash);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [resetScrollTop]);

  /* Reset scroll before paint whenever navigating to a route without a hash */
  useIsomorphicLayoutEffect(() => {
    if (!pendingHash) {
      resetScrollTop();
    }
  }, [currentPath, pendingHash, resetScrollTop]);

  /* Subtle editorial route entrance transition on public client navigation */
  useIsomorphicLayoutEffect(() => {
    if (!hasMountedRouteRef.current) {
      hasMountedRouteRef.current = true;
      return;
    }

    if (isAdminRoute) return;

    const mainEl = mainRef.current;
    if (!mainEl) return;

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const tween = gsap.fromTo(
      mainEl,
      { opacity: 0, y: 10 },
      {
        opacity: 1,
        y: 0,
        duration: 0.42,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      }
    );

    return () => {
      tween.kill();
    };
  }, [currentPath, isAdminRoute]);

  const effectiveServices = useMemo(
    () =>
      previewEnabled && isAdmin && adminDraftServices ? adminDraftServices : services,
    [previewEnabled, isAdmin, adminDraftServices, services]
  );

  const effectiveProjects = useMemo(
    () =>
      previewEnabled && isAdmin && adminDraftProjects ? adminDraftProjects : projects,
    [previewEnabled, isAdmin, adminDraftProjects, projects]
  );

  const effectiveArticles = useMemo(
    () =>
      previewEnabled && isAdmin && adminDraftArticles ? adminDraftArticles : articles,
    [previewEnabled, isAdmin, adminDraftArticles, articles]
  );

  const matchedService = useMemo(() => {
    if (!currentPath.startsWith('/services/')) return undefined;
    const slug = currentPath.slice('/services/'.length);
    if (!slug || slug.includes('/')) return undefined;
    const candidate = effectiveServices.find((s) => s.slug === slug);
    if (!candidate) return undefined;
    if (candidate.status !== 'published' && !(previewEnabled && isAdmin)) {
      return undefined;
    }
    return candidate;
  }, [currentPath, effectiveServices, previewEnabled, isAdmin]);

  const matchedProject = useMemo(() => {
    if (!currentPath.startsWith('/work/')) return undefined;
    const slug = currentPath.slice('/work/'.length);
    if (!slug || slug.includes('/')) return undefined;
    const candidate = effectiveProjects.find((p) => p.slug === slug);
    if (!candidate) return undefined;
    if (candidate.status !== 'published' && !(previewEnabled && isAdmin)) {
      return undefined;
    }
    return candidate;
  }, [currentPath, effectiveProjects, previewEnabled, isAdmin]);

  const matchedArticle = useMemo(() => {
    if (!currentPath.startsWith('/insights/')) return undefined;
    const slug = currentPath.slice('/insights/'.length);
    if (!slug || slug.includes('/')) return undefined;
    const candidate = effectiveArticles.find((a) => a.slug === slug);
    if (!candidate) return undefined;
    if (candidate.status !== 'published' && !(previewEnabled && isAdmin)) {
      return undefined;
    }
    return candidate;
  }, [currentPath, effectiveArticles, previewEnabled, isAdmin]);

  const matchedLegalSlug = resolveLegalSlug(currentPath);

  useEffect(() => {
    updateRouteMetadata({
      route: currentPath,
      siteConfig,
      matchedService,
      matchedProject,
      matchedArticle,
    });

    if (pendingHash) {
      const hashTarget = pendingHash;
      setPendingHash(null);
      const timer = window.setTimeout(() => {
        resizeScroll();
        ScrollTrigger.refresh();
        scrollTo(hashTarget);
      }, 160);
      return () => window.clearTimeout(timer);
    }

    resetScrollTop();

    const rafId = window.requestAnimationFrame(() => {
      resetScrollTop();
    });

    const refreshTimer = window.setTimeout(() => {
      ScrollTrigger.clearScrollMemory('manual');
      resizeScroll();
      ScrollTrigger.refresh();
    }, 240);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(refreshTimer);
    };
  }, [
    currentPath,
    siteConfig,
    matchedService,
    matchedProject,
    matchedArticle,
    pendingHash,
    scrollTo,
    resetScrollTop,
    resizeScroll,
  ]);

  if (isAdminRoute) {
    return (
      <GlobalInteractions disableEffects>
        <Suspense
          fallback={
            <div className="min-h-screen bg-[#F7F7F5] text-[#111111] flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-[#111111]/15 border-t-[#F8C311] animate-spin" />
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#555555]">
                  Loading CMS Workspace
                </p>
              </div>
            </div>
          }
        >
          <AdminPage onNavigatePublic={handleNavigate} />
        </Suspense>
      </GlobalInteractions>
    );
  }

  const vis = siteConfig.homepage.sectionVisibility;
  const isDraftPreview =
    previewEnabled &&
    isAdmin &&
    Boolean(
      (matchedService && matchedService.status === 'draft') ||
        (matchedProject && matchedProject.status === 'draft') ||
        (matchedArticle && matchedArticle.status === 'draft')
    );

  return (
    <GlobalInteractions>
      <div
        data-cursor-theme="dark"
        className="min-h-screen bg-[#0D0D0D] text-white flex flex-col"
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:px-4 focus:py-2.5 focus:bg-[#F8C311] focus:text-[#0D0D0D] focus:text-xs focus:font-semibold focus:uppercase focus:tracking-[0.12em] focus:outline-none"
        >
          Skip to main content
        </a>

        {isDraftPreview && (
          <div className="fixed bottom-4 left-4 z-[110] flex items-center gap-3 bg-[#141414]/95 border border-[#F8C311] px-4 py-2.5 shadow-xl">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F8C311]">
              Draft Preview Mode
            </span>
            <button
              type="button"
              onClick={() => handleNavigate('/admin')}
              className="text-[11px] font-semibold uppercase tracking-[0.12em] px-2.5 py-1 bg-[#F8C311] text-[#0D0D0D] cursor-pointer hover:bg-[#ffcf33]"
            >
              Back to CMS
            </button>
          </div>
        )}

        <Header
          currentPath={currentPath}
          onNavigate={handleNavigate}
          onStartProject={handleStartProject}
        />

        <main
          id="main-content"
          ref={mainRef}
          tabIndex={-1}
          className="flex-1 outline-none"
        >
          {currentPath === '/' ? (
            <>
              {vis.hero && (
                <Hero
                  onStartProject={handleStartProject}
                  onNavigate={handleNavigate}
                />
              )}
              {vis.about && (
                <About onNavigateAbout={() => handleNavigate('/about')} />
              )}
              {vis.clients && <SelectedClients />}
              {vis.services && <Services onNavigate={handleNavigate} />}
              {vis.featuredWork && <FeaturedWork onNavigate={handleNavigate} />}
              {vis.process && <Process />}
              {vis.whyBrandYatra && <WhyBrandYatra />}
              {vis.insights && <Insights onNavigate={handleNavigate} />}
              {vis.cta && (
                <ProjectCTA
                  onStartProject={() => handleStartProject()}
                  onNavigateAbout={() => handleNavigate('/about')}
                />
              )}
            </>
          ) : (
            <Suspense
              fallback={
                <div className="min-h-screen bg-[#0D0D0D]" aria-busy="true" />
              }
            >
              <RouteScrollReset
                routeKey={currentPath}
                hasPendingHash={Boolean(pendingHash)}
              />
              {currentPath === '/about' ? (
                <AboutPage
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : currentPath === '/work' ? (
                <WorkPage
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : currentPath === '/process' ? (
                <ProcessPage
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : currentPath === '/insights' ? (
                <InsightsPage
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : currentPath === '/contact' ? (
                <ContactPage
                  initialService={preselectedService}
                  onNavigate={handleNavigate}
                />
              ) : matchedLegalSlug ? (
                <LegalPage slug={matchedLegalSlug} onNavigate={handleNavigate} />
              ) : matchedArticle ? (
                <ArticleDetailPage
                  key={matchedArticle.slug}
                  article={matchedArticle}
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : matchedProject ? (
                <ProjectDetailPage
                  key={matchedProject.slug}
                  project={matchedProject}
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : matchedService ? (
                <DynamicServicePage
                  key={matchedService.slug}
                  service={matchedService}
                  onNavigate={handleNavigate}
                  onStartProject={handleStartProject}
                />
              ) : (
                <NotFoundPage onNavigate={handleNavigate} />
              )}
            </Suspense>
          )}
        </main>

        <Footer
          currentPath={currentPath}
          onNavigate={handleNavigate}
          onStartProject={handleStartProject}
        />

        <ScrollToTopButton />

        {hasLoadedModal && (
          <Suspense fallback={null}>
            <LetsTalkModal
              isOpen={isLetsTalkOpen}
              initialService={modalService}
              onClose={() => setIsLetsTalkOpen(false)}
              onNavigate={handleNavigate}
            />
          </Suspense>
        )}
      </div>
    </GlobalInteractions>
  );
}

export default function App() {
  return (
    <CmsErrorBoundary>
      <CmsProvider>
        <SmoothScrollProvider>
          <AppShell />
        </SmoothScrollProvider>
      </CmsProvider>
    </CmsErrorBoundary>
  );
}
