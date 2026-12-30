import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  DEFAULT_ARTICLES,
  DEFAULT_CLIENTS,
  DEFAULT_PROJECTS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from '../cms/defaults';
import {
  fetchPublicCmsContent,
  resolveOrActivateAdminProfile,
  syncAdminClaimsOnServer,
} from '../cms/service';
import type {
  AdminUserRecord,
  CmsArticleRecord,
  CmsClientRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  SiteConfigBundle,
} from '../cms/types';
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
  requireFirebaseAuth,
  testConnection,
} from '../lib/firebase';

gsap.registerPlugin(ScrollTrigger);

interface CmsContextValue {
  siteConfig: SiteConfigBundle;
  services: CmsServiceRecord[];
  projects: CmsProjectRecord[];
  clients: CmsClientRecord[];
  articles: CmsArticleRecord[];
  cmsLoaded: boolean;
  isMigrated: boolean;
  migratedCount: number;
  refreshPublicContent: () => Promise<void>;

  /* Admin Auth State */
  firebaseUser: User | null;
  adminProfile: AdminUserRecord | null;
  authReady: boolean;
  authChecking: boolean;
  authDenialReason: string | null;
  needsEmailVerification: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendAdminPasswordReset: (email: string) => Promise<void>;
  sendAdminVerificationEmail: () => Promise<void>;
  checkEmailVerificationAndRefresh: () => Promise<{
    verified: boolean;
    authorized: boolean;
    message: string;
  }>;
  logout: () => Promise<void>;
  refreshAdminSession: () => Promise<void>;
}

const CmsContext = createContext<CmsContextValue | null>(null);

function mergeSiteConfig(partial: Partial<SiteConfigBundle>): SiteConfigBundle {
  return {
    global: partial.global
      ? {
          ...DEFAULT_SITE_CONFIG.global,
          ...partial.global,
          contact: {
            ...DEFAULT_SITE_CONFIG.global.contact,
            ...(partial.global.contact || {}),
          },
          socials: {
            ...DEFAULT_SITE_CONFIG.global.socials,
            ...(partial.global.socials || {}),
          },
        }
      : DEFAULT_SITE_CONFIG.global,
    homepage: partial.homepage
      ? {
          ...DEFAULT_SITE_CONFIG.homepage,
          ...partial.homepage,
          sectionVisibility: {
            ...DEFAULT_SITE_CONFIG.homepage.sectionVisibility,
            ...(partial.homepage.sectionVisibility || {}),
          },
          hero: {
            ...DEFAULT_SITE_CONFIG.homepage.hero,
            ...(partial.homepage.hero || {}),
          },
          about: {
            ...DEFAULT_SITE_CONFIG.homepage.about,
            ...(partial.homepage.about || {}),
          },
          clients: {
            ...DEFAULT_SITE_CONFIG.homepage.clients,
            ...(partial.homepage.clients || {}),
          },
          servicesSection: {
            ...DEFAULT_SITE_CONFIG.homepage.servicesSection,
            ...(partial.homepage.servicesSection || {}),
          },
          workSection: {
            ...DEFAULT_SITE_CONFIG.homepage.workSection,
            ...(partial.homepage.workSection || {}),
          },
          processSection: {
            ...DEFAULT_SITE_CONFIG.homepage.processSection,
            ...(partial.homepage.processSection || {}),
          },
          whySection: {
            ...DEFAULT_SITE_CONFIG.homepage.whySection,
            ...(partial.homepage.whySection || {}),
          },
          insightsSection: {
            ...DEFAULT_SITE_CONFIG.homepage.insightsSection,
            ...(partial.homepage.insightsSection || {}),
          },
          ctaSection: {
            ...DEFAULT_SITE_CONFIG.homepage.ctaSection,
            ...(partial.homepage.ctaSection || {}),
          },
        }
      : DEFAULT_SITE_CONFIG.homepage,
    about: partial.about
      ? { ...DEFAULT_SITE_CONFIG.about, ...partial.about }
      : DEFAULT_SITE_CONFIG.about,
    process: partial.process
      ? { ...DEFAULT_SITE_CONFIG.process, ...partial.process }
      : DEFAULT_SITE_CONFIG.process,
    navigation: partial.navigation
      ? {
          headerItems:
            partial.navigation.headerItems?.length > 0
              ? partial.navigation.headerItems
              : DEFAULT_SITE_CONFIG.navigation.headerItems,
          footerQuickLinks:
            partial.navigation.footerQuickLinks?.length > 0
              ? partial.navigation.footerQuickLinks
              : DEFAULT_SITE_CONFIG.navigation.footerQuickLinks,
        }
      : DEFAULT_SITE_CONFIG.navigation,
    seo: partial.seo
      ? {
          defaultOgImage:
            partial.seo.defaultOgImage || DEFAULT_SITE_CONFIG.seo.defaultOgImage,
          routes: {
            ...DEFAULT_SITE_CONFIG.seo.routes,
            ...(partial.seo.routes || {}),
          },
        }
      : DEFAULT_SITE_CONFIG.seo,
    legal: partial.legal
      ? { ...DEFAULT_SITE_CONFIG.legal, ...partial.legal }
      : DEFAULT_SITE_CONFIG.legal,
  };
}

export function formatFirebaseAuthError(error: unknown): string {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const msg = error instanceof Error ? error.message : String(error || '');

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication -> Sign-in method). You can use Google Sign-In immediately or enable Email/Password in Firebase Console.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please verify your credentials.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes before trying again.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Authentication -> Settings -> Authorized domains.';
  }
  if (
    code === 'auth/unauthorized-continue-uri' ||
    code === 'auth/invalid-continue-uri'
  ) {
    return 'The verification redirect URL domain is not authorized in Firebase Authentication -> Settings -> Authorized domains.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while contacting Firebase Authentication. Please check your connection and try again.';
  }
  if (code === 'auth/user-disabled') {
    return 'This administrator account has been disabled in Firebase Authentication.';
  }
  return msg || 'Authentication failed. Please try again.';
}

function getVerificationRedirectUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/admin`;
  }
  return 'http://localhost:3000/admin';
}

async function verifyAdminPermissionsOnBackend(idToken: string): Promise<{
  ok: boolean;
  role?: string;
  claimsVerified?: boolean;
  needsBootstrap?: boolean;
  message: string;
}> {
  try {
    const res = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });
    const payload = (await res.json().catch(() => null)) as
      | {
          ok?: boolean;
          role?: string;
          claimsVerified?: boolean;
          needsBootstrap?: boolean;
          message?: string;
        }
      | null;

    if (!res.ok || !payload?.ok) {
      return {
        ok: false,
        needsBootstrap: Boolean(payload?.needsBootstrap),
        message:
          payload?.message ||
          `Backend administrator verification failed (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      role: payload.role,
      claimsVerified: Boolean(payload.claimsVerified),
      message: payload.message || 'Administrator permissions verified.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Unable to verify administrator permissions on the backend: ${err.message}`
          : 'Unable to verify administrator permissions on the backend.',
    };
  }
}

async function runServerBootstrap(idToken: string): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const res = await fetch('/api/admin/bootstrap', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });
    const payload = (await res.json().catch(() => null)) as
      | { ok?: boolean; message?: string }
      | null;
    if (!res.ok || !payload?.ok) {
      return {
        ok: false,
        message:
          payload?.message ||
          `Bootstrap failed (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      message: payload.message || 'Bootstrap super admin claims assigned.',
    };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? err.message
          : 'Unable to reach /api/admin/bootstrap.',
    };
  }
}

export function CmsProvider({ children }: { children: ReactNode }) {
  const [siteConfig, setSiteConfig] = useState<SiteConfigBundle>(DEFAULT_SITE_CONFIG);
  const [services, setServices] = useState<CmsServiceRecord[]>(DEFAULT_SERVICES);
  const [projects, setProjects] = useState<CmsProjectRecord[]>(DEFAULT_PROJECTS);
  const [clients, setClients] = useState<CmsClientRecord[]>(DEFAULT_CLIENTS);
  const [articles, setArticles] = useState<CmsArticleRecord[]>(DEFAULT_ARTICLES);
  const [cmsLoaded, setCmsLoaded] = useState(false);
  const [migratedCount, setMigratedCount] = useState(0);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUserRecord | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [authDenialReason, setAuthDenialReason] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  const refreshPublicContent = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setCmsLoaded(true);
      return;
    }

    try {
      await testConnection();
      const bundle = await fetchPublicCmsContent();
      if (bundle.publicReadDenied) {
        console.warn(
          'Public Firestore reads are currently denied on this project. Publish /firestore.rules in Firebase Console to load live CMS content; using default content in the meantime.'
        );
      }
      setMigratedCount(bundle.migratedCount);

      if (Object.keys(bundle.siteConfig).length > 0) {
        setSiteConfig(mergeSiteConfig(bundle.siteConfig));
      } else {
        setSiteConfig(DEFAULT_SITE_CONFIG);
      }

      if (bundle.services && bundle.services.length > 0) {
        setServices(bundle.services);
      } else {
        setServices(DEFAULT_SERVICES);
      }

      if (bundle.projects && bundle.projects.length > 0) {
        setProjects(bundle.projects);
      } else {
        setProjects(DEFAULT_PROJECTS);
      }

      if (bundle.clients && bundle.clients.length > 0) {
        setClients(bundle.clients);
      } else {
        setClients(DEFAULT_CLIENTS);
      }

      if (bundle.articles && bundle.articles.length > 0) {
        setArticles(bundle.articles);
      } else {
        setArticles(DEFAULT_ARTICLES);
      }

      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });
      }
    } catch (err) {
      console.error('Failed to load live Firestore CMS content, keeping defaults:', err);
    } finally {
      setCmsLoaded(true);
    }
  }, []);

  const verifyAndLoadAdmin = useCallback(
    async (
      user: User | null,
      options?: { forceTokenRefresh?: boolean }
    ): Promise<{ verified: boolean; authorized: boolean; message: string }> => {
      setAuthChecking(true);
      setAuthDenialReason(null);

      if (!user) {
        setNeedsEmailVerification(false);
        setAdminProfile(null);
        setAuthChecking(false);
        setAuthReady(true);
        return { verified: false, authorized: false, message: 'No signed-in user.' };
      }

      if (!user.email) {
        setNeedsEmailVerification(false);
        setAdminProfile(null);
        const msg =
          'No email address is attached to this Firebase account. Please sign in with an authorized administrator email.';
        setAuthDenialReason(msg);
        setAuthChecking(false);
        setAuthReady(true);
        return { verified: false, authorized: false, message: msg };
      }

      if (!user.emailVerified) {
        setNeedsEmailVerification(true);
        setAdminProfile(null);
        setAuthDenialReason(null);
        setAuthChecking(false);
        setAuthReady(true);
        return {
          verified: false,
          authorized: false,
          message:
            'Your email address must be verified before accessing the Brand Yatra CMS.',
        };
      }

      setNeedsEmailVerification(false);

      try {
        let activeToken = await user.getIdToken(Boolean(options?.forceTokenRefresh));
        let backendCheck = await verifyAdminPermissionsOnBackend(activeToken);

        if (!backendCheck.ok && backendCheck.needsBootstrap) {
          const bootResult = await runServerBootstrap(activeToken);
          if (!bootResult.ok) {
            setAdminProfile(null);
            setAuthDenialReason(bootResult.message);
            return {
              verified: true,
              authorized: false,
              message: bootResult.message,
            };
          }
          activeToken = await user.getIdToken(true);
          backendCheck = await verifyAdminPermissionsOnBackend(activeToken);
        }

        /* Support newly invited admins claiming their invite before custom claims exist */
        if (!backendCheck.ok) {
          const invitedProfile = await resolveOrActivateAdminProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName,
            emailVerified: user.emailVerified,
          }).catch(() => null);

          if (invitedProfile && invitedProfile.active) {
            const syncResult = await syncAdminClaimsOnServer(activeToken);
            if (syncResult.ok) {
              activeToken = await user.getIdToken(true);
              backendCheck = await verifyAdminPermissionsOnBackend(activeToken);
            }
          }
        }

        if (!backendCheck.ok) {
          setAdminProfile(null);
          setAuthDenialReason(backendCheck.message);
          return {
            verified: true,
            authorized: false,
            message: backendCheck.message,
          };
        }

        const profile = await resolveOrActivateAdminProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          emailVerified: user.emailVerified,
        });

        if (!profile) {
          setAdminProfile(null);
          const msg = `Signed in as ${user.email}, which does not have an active administrator record.`;
          setAuthDenialReason(msg);
          return { verified: true, authorized: false, message: msg };
        }

        setAdminProfile(profile);
        setAuthDenialReason(null);

        if (
          typeof window !== 'undefined' &&
          (window.location.pathname !== '/admin' || window.location.search.length > 0) &&
          window.location.pathname.startsWith('/admin')
        ) {
          window.history.replaceState({}, '', '/admin');
        }

        return {
          verified: true,
          authorized: true,
          message: 'Email verified and administrator access granted.',
        };
      } catch (err) {
        setAdminProfile(null);
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to verify administrator privileges.';
        setAuthDenialReason(msg);
        return { verified: true, authorized: false, message: msg };
      } finally {
        setAuthChecking(false);
        setAuthReady(true);
      }
    },
    []
  );

  useEffect(() => {
    refreshPublicContent();
  }, [refreshPublicContent]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthChecking(false);
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      void verifyAndLoadAdmin(user);
    });

    return () => unsubscribe();
  }, [verifyAndLoadAdmin]);

  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(requireFirebaseAuth(), googleProvider);
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(
        requireFirebaseAuth(),
        email.trim(),
        password
      );
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const sendAdminPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(requireFirebaseAuth(), email.trim());
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const sendAdminVerificationEmail = useCallback(async () => {
    const clientAuth = requireFirebaseAuth();
    const currentUser = clientAuth.currentUser;
    if (!currentUser) {
      throw new Error('No authenticated user session found. Please sign in again.');
    }
    if (currentUser.emailVerified) {
      return;
    }
    try {
      await sendEmailVerification(currentUser, {
        url: getVerificationRedirectUrl(),
        handleCodeInApp: false,
      });
    } catch (err) {
      throw new Error(formatFirebaseAuthError(err));
    }
  }, []);

  const checkEmailVerificationAndRefresh = useCallback(async () => {
    let clientAuth;
    try {
      clientAuth = requireFirebaseAuth();
    } catch (err) {
      return {
        verified: false,
        authorized: false,
        message: formatFirebaseAuthError(err),
      };
    }
    const currentUser = clientAuth.currentUser;
    if (!currentUser) {
      return {
        verified: false,
        authorized: false,
        message: 'Your session expired. Please sign in again.',
      };
    }

    try {
      await currentUser.reload();
      const reloadedUser = clientAuth.currentUser;
      if (!reloadedUser) {
        setFirebaseUser(null);
        setNeedsEmailVerification(false);
        setAdminProfile(null);
        return {
          verified: false,
          authorized: false,
          message: 'Your session expired. Please sign in again.',
        };
      }

      setFirebaseUser(reloadedUser);

      if (!reloadedUser.emailVerified) {
        setNeedsEmailVerification(true);
        return {
          verified: false,
          authorized: false,
          message:
            'Your email address is not verified yet. Please click the verification link in your inbox (or spam folder) and try again.',
        };
      }

      await reloadedUser.getIdToken(true);
      return await verifyAndLoadAdmin(reloadedUser, { forceTokenRefresh: true });
    } catch (err) {
      const msg = formatFirebaseAuthError(err);
      return { verified: false, authorized: false, message: msg };
    }
  }, [verifyAndLoadAdmin]);

  const logout = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
    setAdminProfile(null);
    setNeedsEmailVerification(false);
    setAuthDenialReason(null);
  }, []);

  const refreshAdminSession = useCallback(async () => {
    const activeUser = auth?.currentUser ?? null;
    if (activeUser) {
      try {
        await activeUser.reload();
        if (activeUser.emailVerified) {
          await activeUser.getIdToken(true);
        }
      } catch {
        /* Proceed to verifyAndLoadAdmin to surface real error state */
      }
    }
    await verifyAndLoadAdmin(auth?.currentUser ?? null, { forceTokenRefresh: true });
  }, [verifyAndLoadAdmin]);

  const value = useMemo<CmsContextValue>(
    () => ({
      siteConfig,
      services,
      projects,
      clients,
      articles,
      cmsLoaded,
      isMigrated: migratedCount >= 5,
      migratedCount,
      refreshPublicContent,
      firebaseUser,
      adminProfile,
      authReady,
      authChecking,
      authDenialReason,
      needsEmailVerification,
      isAdmin: Boolean(
        firebaseUser?.emailVerified && adminProfile && adminProfile.active
      ),
      isSuperAdmin: Boolean(
        firebaseUser?.emailVerified &&
          adminProfile &&
          adminProfile.active &&
          adminProfile.role === 'super_admin'
      ),
      loginWithGoogle,
      loginWithEmail,
      sendAdminPasswordReset,
      sendAdminVerificationEmail,
      checkEmailVerificationAndRefresh,
      logout,
      refreshAdminSession,
    }),
    [
      siteConfig,
      services,
      projects,
      clients,
      articles,
      cmsLoaded,
      migratedCount,
      refreshPublicContent,
      firebaseUser,
      adminProfile,
      authReady,
      authChecking,
      authDenialReason,
      needsEmailVerification,
      loginWithGoogle,
      loginWithEmail,
      sendAdminPasswordReset,
      sendAdminVerificationEmail,
      checkEmailVerificationAndRefresh,
      logout,
      refreshAdminSession,
    ]
  );

  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export function useCms(): CmsContextValue {
  const ctx = useContext(CmsContext);
  if (!ctx) {
    throw new Error('useCms must be used within a CmsProvider');
  }
  return ctx;
}
