import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  MailCheck,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useCms } from '../../context/CmsContext';
import {
  isFirebaseConfigured,
  missingFirebaseEnvVars,
} from '../../lib/firebase';
import {
  ADMIN_BTN_DARK,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
} from './adminStyles';

const RESEND_COOLDOWN_SECONDS = 60;

function readCooldownRemaining(uid: string | undefined): number {
  if (!uid || typeof window === 'undefined') return 0;
  try {
    const raw = window.sessionStorage.getItem(`by_verify_cooldown_${uid}`);
    if (!raw) return 0;
    const expiresAt = Number(raw);
    if (!Number.isFinite(expiresAt)) return 0;
    return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
  } catch {
    return 0;
  }
}

function storeCooldown(uid: string | undefined, seconds: number): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      `by_verify_cooldown_${uid}`,
      String(Date.now() + seconds * 1000)
    );
  } catch {
    /* Ignore storage errors */
  }
}

interface AdminAuthGateProps {
  onBackToSite: () => void;
}

export function AdminAuthGate({ onBackToSite }: AdminAuthGateProps) {
  const {
    firebaseUser,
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
    siteConfig,
  } = useCms();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState<'send' | 'check' | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!needsEmailVerification || !firebaseUser?.uid) {
      setCooldown(0);
      setVerificationSent(false);
      return;
    }
    const remaining = readCooldownRemaining(firebaseUser.uid);
    if (remaining > 0) {
      setCooldown(remaining);
      setVerificationSent(true);
    }
  }, [needsEmailVerification, firebaseUser?.uid]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your admin email and password.');
      return;
    }
    setBusy(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Email sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim()) {
      setErrorMsg('Enter your administrator email address above to send a password reset link.');
      return;
    }
    setBusy(true);
    try {
      await sendAdminPasswordReset(email);
      setInfoMsg(
        `If an Email/Password account exists for ${email.trim()}, a password reset link has been sent.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to send password reset email.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSendVerification = async () => {
    if (cooldown > 0 || verifyBusy) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setVerifyBusy('send');
    try {
      await sendAdminVerificationEmail();
      setVerificationSent(true);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      storeCooldown(firebaseUser?.uid, RESEND_COOLDOWN_SECONDS);
      setInfoMsg(
        `Verification email sent to ${firebaseUser?.email}. Click the link in your inbox (check spam/junk), then select "I've Verified My Email".`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to send verification email.'
      );
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleCheckVerified = async () => {
    if (verifyBusy) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setVerifyBusy('check');
    try {
      const result = await checkEmailVerificationAndRefresh();
      if (!result.verified) {
        setErrorMsg(result.message);
      } else if (result.authorized) {
        setInfoMsg(result.message);
      } else {
        setErrorMsg(result.message);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to verify email status.'
      );
    } finally {
      setVerifyBusy(null);
    }
  };

  if (!authReady || authChecking) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] text-[#111111] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 rounded-full border-2 border-[#111111]/15 border-t-[#F8C311] animate-spin" />
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#555555]">
            Verifying Administrator Session
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#111111] flex flex-col justify-between p-6">
      <div className="max-w-md w-full mx-auto my-auto">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#5B5A55] hover:text-[#111111] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Return to {siteConfig.global.brandName}
        </button>

        <div className="bg-white border border-[#E6E5E0] rounded-xl shadow-[0_12px_36px_rgba(17,17,17,0.06)] overflow-hidden">
          <div className="bg-[#111111] px-7 py-6 text-white flex items-center justify-between gap-4">
            <div>
              <span className="inline-block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F8C311] mb-1">
                Protected Workspace
              </span>
              <h1 className="text-lg font-semibold tracking-tight">
                {siteConfig.global.brandName} CMS
              </h1>
            </div>
            <div className="w-10 h-10 rounded-lg bg-[#1F1F1F] border border-white/10 flex items-center justify-center text-[#F8C311]">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          <div className="p-7 space-y-5">
            {firebaseUser && needsEmailVerification ? (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
                  <MailCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-950 space-y-1">
                    <p className="font-semibold">Verify Your Email Address</p>
                    <p className="text-xs leading-relaxed text-amber-900">
                      Your email address must be verified before accessing the Brand Yatra CMS. Please verify{' '}
                      <strong className="font-semibold">{firebaseUser.email}</strong> to continue.
                    </p>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3.5 rounded-md bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-md bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <p className="text-xs text-[#6B6A64] leading-relaxed">
                  Open the verification email from Firebase in your inbox (or spam/junk folder), click the confirmation link, and then press <strong>I&apos;ve Verified My Email</strong> below. We will reload your session, refresh your security token, and verify administrator permissions on the backend.
                </p>

                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={() => void handleCheckVerified()}
                    className={`${ADMIN_BTN_PRIMARY} w-full py-2.5 text-xs`}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${verifyBusy === 'check' ? 'animate-spin' : ''}`}
                    />
                    {verifyBusy === 'check'
                      ? 'Checking Verification...'
                      : "I've Verified My Email"}
                  </button>

                  {!verificationSent ? (
                    <button
                      type="button"
                      disabled={verifyBusy !== null}
                      onClick={() => void handleSendVerification()}
                      className={`${ADMIN_BTN_DARK} w-full py-2.5 text-xs`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {verifyBusy === 'send'
                        ? 'Sending Verification Email...'
                        : 'Send Verification Email'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={verifyBusy !== null || cooldown > 0}
                      onClick={() => void handleSendVerification()}
                      className={`${ADMIN_BTN_SECONDARY} w-full py-2.5 text-xs`}
                    >
                      <Send className="w-3.5 h-3.5" />
                      {verifyBusy === 'send'
                        ? 'Sending Verification Email...'
                        : cooldown > 0
                          ? `Resend Verification Email (${cooldown}s)`
                          : 'Resend Verification Email'}
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={verifyBusy !== null}
                    onClick={() => void logout()}
                    className={`${ADMIN_BTN_SECONDARY} w-full py-2 text-xs`}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : firebaseUser && authDenialReason ? (
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                  <div className="text-sm text-red-900 space-y-1">
                    <p className="font-semibold">Administrator Access Denied</p>
                    <p className="text-xs leading-relaxed text-red-800">
                      {authDenialReason}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[#6B6A64] leading-relaxed">
                  Public registration is disabled. Ask an existing Super Admin to add your verified email inside <strong>Admin Users</strong>, or sign in with an authorized account.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => void refreshAdminSession()}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    Retry Verification
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className={ADMIN_BTN_DARK}
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="text-base font-semibold text-[#111111]">
                    Sign in to manage website content
                  </h2>
                  <p className="text-xs text-[#6B6A64] mt-1 leading-relaxed">
                    Access is restricted to verified Brand Yatra administrators.
                  </p>
                </div>

                {!isFirebaseConfigured && (
                  <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Firebase Authentication is not configured in this build.
                      </p>
                      <p className="text-[11px] leading-relaxed">
                        Add the following environment variables in Vercel and redeploy:{' '}
                        <span className="font-mono">
                          {missingFirebaseEnvVars.join(', ')}
                        </span>
                      </p>
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3.5 rounded-md bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3.5 rounded-md bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy || !isFirebaseConfigured}
                  onClick={handleGoogleLogin}
                  className={`${ADMIN_BTN_PRIMARY} w-full py-2.5 text-xs disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  Continue with Google
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-[#E6E5E0]" />
                  <span className="shrink-0 mx-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8E8D87]">
                    Or Email & Password
                  </span>
                  <div className="flex-grow border-t border-[#E6E5E0]" />
                </div>

                <form onSubmit={handleEmailLogin} className="space-y-3.5">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
                      Admin Email
                    </span>
                    <input
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@brandyatra.com"
                      className={ADMIN_INPUT}
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[#3A3936]">
                      Password
                    </span>
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className={ADMIN_INPUT}
                    />
                  </label>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      disabled={busy || !isFirebaseConfigured}
                      onClick={handlePasswordReset}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#5B5A55] hover:text-[#111111] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Forgot password?
                    </button>

                    <button
                      type="submit"
                      disabled={busy || !isFirebaseConfigured}
                      className={`${ADMIN_BTN_DARK} disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      {busy ? 'Signing in...' : 'Sign In'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      <p className="text-center text-[11px] text-[#76756F] mt-6">
        Secured by Firebase Authentication & Firestore Role Rules
      </p>
    </div>
  );
}
