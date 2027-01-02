import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  DEFAULT_ARTICLES,
  DEFAULT_CLIENTS,
  DEFAULT_PROJECTS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from '../cms/defaults';
import {
  clearPublicCmsCache,
  fetchPublicCmsBundle,
  getAdminProfileByUid,
} from '../cms/repository';
import type {
  AdminRole,
  AdminUserRecord,
  CmsArticleRecord,
  CmsClientRecord,
  CmsProjectRecord,
  CmsServiceRecord,
  SiteConfigBundle,
  TestimonialRecord,
} from '../cms/types';
import {
  auth,
  googleProvider,
  isFirebaseConfigured,
  requireFirebaseAuth,
} from '../lib/firebase';

gsap.registerPlugin(ScrollTrigger);

interface AdminVerifyResponse {
  ok: boolean;
  code?: string;
  uid?: string;
  email?: string;
  emailVerified?: boolean;
  role?: string;
  claimsVerified?: boolean;
  adminVerified?: boolean;
  needsBootstrap?: boolean;
  message?: string;
}

export interface VerifiedInviteInfo {
  email: string;
  displayName: string;
  role: AdminRole;
  roleLabel: string;
  expiresAtMs: number;
  accountExists: boolean | null;
  hasPasswordProvider: boolean;
  hasGoogleProvider: boolean;
}

export interface InviteActionResult {
  ok: boolean;
  code?: string;
  role?: AdminRole;
  claimsSynced?: boolean;
  message: string;
}

export interface CmsContextValue {
  /* Backward-compatible public CMS fields (always populated immediately from defaults) */
  siteConfig: SiteConfigBundle;
  services: CmsServiceRecord[];
  projects: CmsProjectRecord[];
  clients: CmsClientRecord[];
  articles: CmsArticleRecord[];

  /* Extended Phase 3 public fields */
  testimonials: TestimonialRecord[];
  cmsLoaded: boolean;
  refreshPublicContent: (options?: { bypassCache?: boolean }) => Promise<void>;

  /* Verified Firebase Auth & RBAC state (server-verified; never trust client-side role alone) */
  firebaseUser: User | null;
  adminProfile: AdminUserRecord | null;
  verifiedRole: AdminRole | null;
  authReady: boolean;
  authChecking: boolean;
  authDenialReason: string | null;
  authDenialCode: string | null;
  needsEmailVerification: boolean;
  needsBootstrap: boolean;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendAdminPasswordReset: (email: string) => Promise<void>;
  sendAdminVerificationEmail: () => Promise<void>;
  checkEmailVerificationAndRefresh: () => Promise<boolean>;
  runSuperAdminBootstrap: () => Promise<{ ok: boolean; message: string }>;
  verifyAdminInvite: (
    inviteToken: string,
    invitedEmail?: string
  ) => Promise<
    | { ok: true; invite: VerifiedInviteInfo }
    | { ok: false; code?: string; message: string }
  >;
  createAccountAndAcceptInvite: (
    inviteToken: string,
    invitedEmail: string,
    password: string
  ) => Promise<InviteActionResult>;
  signInAndAcceptInvite: (
    inviteToken: string,
    invitedEmail: string,
    password: string
  ) => Promise<InviteActionResult>;
  signInWithGoogleAndAcceptInvite: (
    inviteToken: string,
    invitedEmail: string
  ) => Promise<InviteActionResult>;
  acceptAdminInvite: (
    inviteToken: string,
    invitedEmail?: string,
    explicitUser?: User | null
  ) => Promise<InviteActionResult>;
  refreshAdminSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const CmsContext = createContext<CmsContextValue | null>(null);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function deepMergeWithDefaults<T>(defaults: T, override: unknown): T {
  if (!isPlainObject(defaults) || !isPlainObject(override)) {
    return (override !== undefined ? override : defaults) as T;
  }
  const result: Record<string, unknown> = { ...defaults };
  for (const [key, val] of Object.entries(override)) {
    if (val === undefined) continue;
    const baseVal = (defaults as Record<string, unknown>)[key];
    if (isPlainObject(baseVal) && isPlainObject(val)) {
      result[key] = deepMergeWithDefaults(baseVal, val);
    } else {
      result[key] = val;
    }
  }
  return result as T;
}

export function mergeSiteConfig(
  defaults: SiteConfigBundle,
  overrides: Partial<SiteConfigBundle> | undefined
): SiteConfigBundle {
  if (!overrides) return defaults;
  return {
    global: deepMergeWithDefaults(defaults.global, overrides.global),
    homepage: deepMergeWithDefaults(defaults.homepage, overrides.homepage),
    about: deepMergeWithDefaults(defaults.about, overrides.about),
    process: deepMergeWithDefaults(defaults.process, overrides.process),
    navigation: deepMergeWithDefaults(defaults.navigation, overrides.navigation),
    seo: deepMergeWithDefaults(defaults.seo, overrides.seo),
    legal: deepMergeWithDefaults(defaults.legal, overrides.legal),
  };
}

function scheduleScrollTriggerRefresh(): void {
  if (typeof window === 'undefined') return;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      try {
        ScrollTrigger.refresh();
      } catch {
        /* Ignore refresh errors during unmount */
      }
    });
  });
}

async function callAdminVerifyEndpoint(
  user: User,
  forceRefresh = false
): Promise<{ status: number; data: AdminVerifyResponse }> {
  const token = await user.getIdToken(forceRefresh);
  const res = await fetch('/api/admin/verify', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  const data = (await res.json().catch(() => null)) as AdminVerifyResponse | null;
  if (!data) {
    return {
      status: res.status,
      data: {
        ok: false,
        code: 'VERIFY_PARSE_ERROR',
        message: `Backend administrator verification failed (HTTP ${res.status}).`,
      },
    };
  }
  return { status: res.status, data };
}

export function CmsProvider({ children }: { children: ReactNode }) {
  /* Public CMS state — immediately initialized with static defaults (zero layout shift) */
  const [siteConfig, setSiteConfig] = useState<SiteConfigBundle>(DEFAULT_SITE_CONFIG);
  const [services, setServices] = useState<CmsServiceRecord[]>(DEFAULT_SERVICES);
  const [projects, setProjects] = useState<CmsProjectRecord[]>(DEFAULT_PROJECTS);
  const [clients, setClients] = useState<CmsClientRecord[]>(DEFAULT_CLIENTS);
  const [articles, setArticles] = useState<CmsArticleRecord[]>(DEFAULT_ARTICLES);
  const [testimonials, setTestimonials] = useState<TestimonialRecord[]>([]);
  const [cmsLoaded, setCmsLoaded] = useState(false);

  /* Auth & RBAC state — verified strictly via server-side /api/admin/verify */
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminUserRecord | null>(null);
  const [verifiedRole, setVerifiedRole] = useState<AdminRole | null>(null);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [authChecking, setAuthChecking] = useState(false);
  const [authDenialReason, setAuthDenialReason] = useState<string | null>(null);
  const [authDenialCode, setAuthDenialCode] = useState<string | null>(null);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const inviteFlowActiveRef = useRef(false);

  const refreshPublicContent = useCallback(
    async (options?: { bypassCache?: boolean }) => {
      if (!isFirebaseConfigured) {
        setCmsLoaded(true);
        return;
      }

      if (options?.bypassCache) {
        clearPublicCmsCache();
      }

      try {
        const bundle = await fetchPublicCmsBundle({
          bypassCache: options?.bypassCache,
        });

        let updated = false;
        if (Object.keys(bundle.siteConfig).length > 0) {
          setSiteConfig(mergeSiteConfig(DEFAULT_SITE_CONFIG, bundle.siteConfig));
          updated = true;
        }
        if (bundle.services && bundle.services.length > 0) {
          setServices(bundle.services);
          updated = true;
        }
        if (bundle.projects && bundle.projects.length > 0) {
          setProjects(bundle.projects);
          updated = true;
        }
        if (bundle.clients && bundle.clients.length > 0) {
          setClients(bundle.clients);
          updated = true;
        }
        if (bundle.articles && bundle.articles.length > 0) {
          setArticles(bundle.articles);
          updated = true;
        }
        if (bundle.testimonials && bundle.testimonials.length > 0) {
          setTestimonials(bundle.testimonials);
          updated = true;
        }

        if (updated) {
          scheduleScrollTriggerRefresh();
        }
      } catch {
        /* Gracefully retain static defaults if Firestore is unreachable or unseeded */
      } finally {
        setCmsLoaded(true);
      }
    },
    []
  );

  useEffect(() => {
    void refreshPublicContent();
  }, [refreshPublicContent]);

  const clearAdminSession = useCallback(() => {
    setAdminProfile(null);
    setVerifiedRole(null);
    setAuthDenialReason(null);
    setAuthDenialCode(null);
    setNeedsEmailVerification(false);
    setNeedsBootstrap(false);
  }, []);

  const verifyUserSession = useCallback(
    async (user: User | null, options?: { forceTokenRefresh?: boolean }) => {
      if (!user) {
        clearAdminSession();
        setAuthChecking(false);
        setAuthReady(true);
        return;
      }

      setAuthChecking(true);
      setAuthDenialReason(null);
      setAuthDenialCode(null);
      setNeedsBootstrap(false);

      if (!user.emailVerified) {
        setAdminProfile(null);
        setVerifiedRole(null);
        setNeedsEmailVerification(true);
        setAuthDenialCode('EMAIL_UNVERIFIED');
        setAuthDenialReason(
          'Please verify your email address before accessing administrator features.'
        );
        setAuthChecking(false);
        setAuthReady(true);
        return;
      }

      setNeedsEmailVerification(false);

      try {
        const { status, data } = await callAdminVerifyEndpoint(
          user,
          Boolean(options?.forceTokenRefresh)
        );

        if (status === 200 && data.ok && (data.role === 'super_admin' || data.role === 'editor')) {
          setVerifiedRole(data.role);
          setAuthDenialCode(null);
          setAuthDenialReason(null);
          setNeedsBootstrap(false);

          try {
            const profile = await getAdminProfileByUid(user.uid);
            if (profile && profile.active) {
              setAdminProfile({ ...profile, role: data.role });
            } else {
              setAdminProfile({
                uid: user.uid,
                email: (user.email || '').toLowerCase(),
                displayName: user.displayName || 'Brand Yatra Administrator',
                role: data.role,
                active: true,
                createdAtMs: 0,
                updatedAtMs: 0,
              });
            }
          } catch {
            /* Keep server-verified role even if direct Firestore self-read is restricted */
            setAdminProfile({
              uid: user.uid,
              email: (user.email || '').toLowerCase(),
              displayName: user.displayName || 'Brand Yatra Administrator',
              role: data.role,
              active: true,
              createdAtMs: 0,
              updatedAtMs: 0,
            });
          }
        } else {
          setAdminProfile(null);
          setVerifiedRole(null);
          setAuthDenialCode(data.code || 'ADMIN_NOT_AUTHORIZED');
          setAuthDenialReason(
            data.message || 'Signed-in account is not authorized to access the CMS.'
          );
          setNeedsBootstrap(Boolean(data.needsBootstrap));
        }
      } catch (err) {
        setAdminProfile(null);
        setVerifiedRole(null);
        setAuthDenialCode('VERIFY_NETWORK_ERROR');
        setAuthDenialReason(
          err instanceof Error
            ? err.message
            : 'Unable to verify administrator status with the server.'
        );
      } finally {
        setAuthChecking(false);
        setAuthReady(true);
      }
    },
    [clearAdminSession]
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (inviteFlowActiveRef.current) {
        return;
      }
      void verifyUserSession(user);
    });

    return () => unsubscribe();
  }, [verifyUserSession]);

  const loginWithGoogle = useCallback(async () => {
    const authInstance = requireFirebaseAuth();
    const credential = await signInWithPopup(authInstance, googleProvider);
    setFirebaseUser(credential.user);
    await verifyUserSession(credential.user, { forceTokenRefresh: true });
  }, [verifyUserSession]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const authInstance = requireFirebaseAuth();
      const credential = await signInWithEmailAndPassword(
        authInstance,
        email.trim(),
        password
      );
      setFirebaseUser(credential.user);
      await verifyUserSession(credential.user, { forceTokenRefresh: true });
    },
    [verifyUserSession]
  );

  const sendAdminPasswordReset = useCallback(async (email: string) => {
    const authInstance = requireFirebaseAuth();
    await sendPasswordResetEmail(authInstance, email.trim());
  }, []);

  const sendAdminVerificationEmail = useCallback(async () => {
    const authInstance = requireFirebaseAuth();
    if (!authInstance.currentUser) {
      throw new Error('No signed-in user to verify.');
    }
    await sendEmailVerification(authInstance.currentUser);
  }, []);

  const checkEmailVerificationAndRefresh = useCallback(async (): Promise<boolean> => {
    const authInstance = requireFirebaseAuth();
    const user = authInstance.currentUser;
    if (!user) return false;
    await user.reload();
    const refreshedUser = authInstance.currentUser;
    if (!refreshedUser) return false;
    setFirebaseUser(refreshedUser);
    await verifyUserSession(refreshedUser, { forceTokenRefresh: true });
    return Boolean(refreshedUser.emailVerified);
  }, [verifyUserSession]);

  const runSuperAdminBootstrap = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    const authInstance = requireFirebaseAuth();
    const user = authInstance.currentUser;
    if (!user) {
      return { ok: false, message: 'Sign in with a verified email account first.' };
    }
    const token = await user.getIdToken(true);
    const res = await fetch('/api/admin/bootstrap', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      message?: string;
    } | null;

    if (res.ok && data?.ok) {
      await verifyUserSession(user, { forceTokenRefresh: true });
      return {
        ok: true,
        message: data.message || 'Super administrator access activated.',
      };
    }

    return {
      ok: false,
      message: data?.message || `Bootstrap failed (HTTP ${res.status}).`,
    };
  }, [verifyUserSession]);

  const verifyAdminInvite = useCallback(
    async (
      inviteToken: string,
      invitedEmail?: string
    ): Promise<
      | { ok: true; invite: VerifiedInviteInfo }
      | { ok: false; code?: string; message: string }
    > => {
      try {
        const res = await fetch('/api/admin/invite-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            token: inviteToken.trim(),
            ...(invitedEmail ? { email: invitedEmail.trim().toLowerCase() } : {}),
          }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          code?: string;
          email?: string;
          displayName?: string;
          role?: AdminRole;
          roleLabel?: string;
          expiresAtMs?: number;
          accountExists?: boolean | null;
          hasPasswordProvider?: boolean;
          hasGoogleProvider?: boolean;
          message?: string;
        } | null;

        if (
          res.ok &&
          data?.ok &&
          data.email &&
          (data.role === 'super_admin' || data.role === 'editor')
        ) {
          return {
            ok: true,
            invite: {
              email: data.email.trim().toLowerCase(),
              displayName: data.displayName || data.email,
              role: data.role,
              roleLabel: data.roleLabel || (data.role === 'super_admin' ? 'Super Admin' : 'Editor'),
              expiresAtMs: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : 0,
              accountExists:
                typeof data.accountExists === 'boolean' ? data.accountExists : null,
              hasPasswordProvider: Boolean(data.hasPasswordProvider),
              hasGoogleProvider: Boolean(data.hasGoogleProvider),
            },
          };
        }

        return {
          ok: false,
          code: data?.code,
          message:
            data?.message ||
            `Unable to verify this invitation link (HTTP ${res.status}).`,
        };
      } catch (err) {
        return {
          ok: false,
          code: 'INVITE_VERIFY_NETWORK_ERROR',
          message:
            err instanceof Error
              ? err.message
              : 'Network error while verifying this invitation link.',
        };
      }
    },
    []
  );

  const acceptAdminInvite = useCallback(
    async (
      inviteToken: string,
      invitedEmail?: string,
      explicitUser?: User | null
    ): Promise<InviteActionResult> => {
      const authInstance = requireFirebaseAuth();
      const user = explicitUser ?? authInstance.currentUser;
      if (!user) {
        return {
          ok: false,
          code: 'NOT_SIGNED_IN',
          message: 'Please sign in with the invited email address to accept this invitation.',
        };
      }
      const idToken = await user.getIdToken(true);
      const res = await fetch('/api/admin/invite-accept', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: inviteToken.trim(),
          ...(invitedEmail ? { email: invitedEmail.trim().toLowerCase() } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        code?: string;
        role?: AdminRole;
        claimsSynced?: boolean;
        claimsWarning?: string;
        message?: string;
      } | null;

      if (res.ok && data?.ok) {
        await user.reload().catch(() => undefined);
        const refreshedUser = authInstance.currentUser ?? user;
        setFirebaseUser(refreshedUser);
        await verifyUserSession(refreshedUser, { forceTokenRefresh: true });
        const baseMessage =
          data.message || 'Invitation accepted. Administrator access is now active.';
        return {
          ok: true,
          role: data.role,
          claimsSynced: data.claimsSynced,
          message:
            data.claimsSynced === false && data.claimsWarning
              ? `${baseMessage} ${data.claimsWarning}`
              : baseMessage,
        };
      }

      return {
        ok: false,
        code: data?.code,
        message: data?.message || `Unable to accept invitation (HTTP ${res.status}).`,
      };
    },
    [verifyUserSession]
  );

  const createAccountAndAcceptInvite = useCallback(
    async (
      inviteToken: string,
      invitedEmail: string,
      password: string
    ): Promise<InviteActionResult> => {
      const authInstance = requireFirebaseAuth();
      const cleanEmail = invitedEmail.trim().toLowerCase();
      inviteFlowActiveRef.current = true;
      try {
        const credential = await createUserWithEmailAndPassword(
          authInstance,
          cleanEmail,
          password
        );
        setFirebaseUser(credential.user);
        return await acceptAdminInvite(inviteToken, cleanEmail, credential.user);
      } finally {
        inviteFlowActiveRef.current = false;
      }
    },
    [acceptAdminInvite]
  );

  const signInAndAcceptInvite = useCallback(
    async (
      inviteToken: string,
      invitedEmail: string,
      password: string
    ): Promise<InviteActionResult> => {
      const authInstance = requireFirebaseAuth();
      const cleanEmail = invitedEmail.trim().toLowerCase();
      inviteFlowActiveRef.current = true;
      try {
        const credential = await signInWithEmailAndPassword(
          authInstance,
          cleanEmail,
          password
        );
        const signedInEmail = (credential.user.email || '').trim().toLowerCase();
        if (signedInEmail !== cleanEmail) {
          await signOut(authInstance);
          setFirebaseUser(null);
          clearAdminSession();
          return {
            ok: false,
            code: 'INVITE_EMAIL_MISMATCH',
            message: `This invitation was sent to ${cleanEmail}, but you signed in as ${signedInEmail}. Please use ${cleanEmail}.`,
          };
        }
        setFirebaseUser(credential.user);
        return await acceptAdminInvite(inviteToken, cleanEmail, credential.user);
      } finally {
        inviteFlowActiveRef.current = false;
      }
    },
    [acceptAdminInvite, clearAdminSession]
  );

  const signInWithGoogleAndAcceptInvite = useCallback(
    async (
      inviteToken: string,
      invitedEmail: string
    ): Promise<InviteActionResult> => {
      const authInstance = requireFirebaseAuth();
      const cleanEmail = invitedEmail.trim().toLowerCase();
      inviteFlowActiveRef.current = true;
      try {
        const credential = await signInWithPopup(authInstance, googleProvider);
        const signedInEmail = (credential.user.email || '').trim().toLowerCase();
        if (signedInEmail !== cleanEmail) {
          await signOut(authInstance);
          setFirebaseUser(null);
          clearAdminSession();
          return {
            ok: false,
            code: 'INVITE_EMAIL_MISMATCH',
            message: `This invitation was sent to ${cleanEmail}, but you selected ${signedInEmail}. Please sign in with ${cleanEmail}.`,
          };
        }
        setFirebaseUser(credential.user);
        return await acceptAdminInvite(inviteToken, cleanEmail, credential.user);
      } finally {
        inviteFlowActiveRef.current = false;
      }
    },
    [acceptAdminInvite, clearAdminSession]
  );

  const refreshAdminSession = useCallback(async () => {
    await verifyUserSession(auth?.currentUser ?? null, { forceTokenRefresh: true });
  }, [verifyUserSession]);

  const logout = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
    setFirebaseUser(null);
    clearAdminSession();
  }, [clearAdminSession]);

  const isAdmin = Boolean(verifiedRole && adminProfile?.active);
  const isSuperAdmin = Boolean(verifiedRole === 'super_admin' && adminProfile?.active);

  const value = useMemo<CmsContextValue>(
    () => ({
      siteConfig,
      services,
      projects,
      clients,
      articles,
      testimonials,
      cmsLoaded,
      refreshPublicContent,
      firebaseUser,
      adminProfile,
      verifiedRole,
      authReady,
      authChecking,
      authDenialReason,
      authDenialCode,
      needsEmailVerification,
      needsBootstrap,
      isAdmin,
      isSuperAdmin,
      loginWithGoogle,
      loginWithEmail,
      sendAdminPasswordReset,
      sendAdminVerificationEmail,
      checkEmailVerificationAndRefresh,
      runSuperAdminBootstrap,
      verifyAdminInvite,
      createAccountAndAcceptInvite,
      signInAndAcceptInvite,
      signInWithGoogleAndAcceptInvite,
      acceptAdminInvite,
      refreshAdminSession,
      logout,
    }),
    [
      siteConfig,
      services,
      projects,
      clients,
      articles,
      testimonials,
      cmsLoaded,
      refreshPublicContent,
      firebaseUser,
      adminProfile,
      verifiedRole,
      authReady,
      authChecking,
      authDenialReason,
      authDenialCode,
      needsEmailVerification,
      needsBootstrap,
      isAdmin,
      isSuperAdmin,
      loginWithGoogle,
      loginWithEmail,
      sendAdminPasswordReset,
      sendAdminVerificationEmail,
      checkEmailVerificationAndRefresh,
      runSuperAdminBootstrap,
      verifyAdminInvite,
      createAccountAndAcceptInvite,
      signInAndAcceptInvite,
      signInWithGoogleAndAcceptInvite,
      acceptAdminInvite,
      refreshAdminSession,
      logout,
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
