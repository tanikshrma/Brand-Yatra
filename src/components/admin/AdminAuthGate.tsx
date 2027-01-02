import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  KeyRound,
  LogOut,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useCms, type VerifiedInviteInfo } from '../../context/CmsContext';
import { isFirebaseConfigured, missingFirebaseEnvVars } from '../../lib/firebase';
import { BrandLogo } from '../ui/BrandLogo';
import { AdminButton, Field, TextInput, formatAdminDateTime, useToast } from './ui';

function formatAdminAuthError(err: unknown, fallback: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  const rawMessage = err instanceof Error ? err.message : '';
  const extractedCode =
    code || (rawMessage.match(/\((auth\/[a-z0-9-]+)\)/i)?.[1] ?? '').toLowerCase();

  switch (extractedCode) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account already exists for this email. Sign in with your existing password or Google account to accept your invitation.';
    case 'auth/weak-password':
      return 'Please choose a stronger password with at least 8 characters.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/missing-password':
      return 'Please enter your password to continue.';
    case 'auth/user-disabled':
      return 'This administrator account has been disabled. Please contact the Super Admin.';
    case 'auth/too-many-requests':
      return 'Too many unsuccessful sign-in attempts. Please wait a few minutes or reset your password.';
    case 'auth/network-request-failed':
      return 'Network connection error. Please check your internet connection and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled before completion. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window is already open. Please finish or close it first.';
    case 'auth/popup-blocked':
      return 'Sign-in pop-up was blocked by your browser. Please allow pop-ups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for sign-in. Add it to Firebase Authentication Authorized Domains.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method is currently disabled in Firebase Authentication settings.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/requires-recent-login':
      return 'For security reasons, please sign out and sign in again to continue.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'This link has expired or is invalid. Please request a new one.';
    case 'auth/internal-error':
      return 'Authentication service is temporarily unavailable. Please try again in a moment.';
    default:
      break;
  }

  if (!rawMessage || /^Firebase:\s*Error\s*\(/i.test(rawMessage)) {
    return fallback;
  }
  return rawMessage.replace(/^Firebase:\s*/i, '').trim() || fallback;
}

export function AdminAuthGate({ onNavigateHome }: { onNavigateHome: () => void }) {
  const {
    firebaseUser,
    authReady,
    authChecking,
    authDenialReason,
    authDenialCode,
    needsEmailVerification,
    needsBootstrap,
    loginWithEmail,
    loginWithGoogle,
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
  } = useCms();
  const { pushToast } = useToast();

  const [inviteParams, setInviteParams] = useState<{ token: string; email: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const sp = new URLSearchParams(window.location.search);
    const token = (sp.get('invite') || '').trim();
    const emailParam = (sp.get('email') || '').trim().toLowerCase();
    return token ? { token, email: emailParam } : null;
  });
  const [inviteVerification, setInviteVerification] = useState<
    | { status: 'loading' }
    | { status: 'valid'; info: VerifiedInviteInfo }
    | { status: 'invalid'; code?: string; message: string }
    | null
  >(inviteParams ? { status: 'loading' } : null);
  const [inviteAuthMode, setInviteAuthMode] = useState<'create' | 'signin'>('create');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [existingPassword, setExistingPassword] = useState('');
  const [inviteResetMode, setInviteResetMode] = useState(false);
  const [inviteResetSent, setInviteResetSent] = useState(false);

  const [email, setEmail] = useState(inviteParams?.email || '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetMode, setResetMode] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    if (!inviteParams || !isFirebaseConfigured) {
      setInviteVerification(null);
      return;
    }
    let active = true;
    setInviteVerification({ status: 'loading' });
    setLocalError(null);
    verifyAdminInvite(inviteParams.token, inviteParams.email || undefined)
      .then((res) => {
        if (!active) return;
        if (res.ok) {
          setInviteVerification({ status: 'valid', info: res.invite });
          setEmail(res.invite.email);
          setInviteAuthMode(res.invite.accountExists === true ? 'signin' : 'create');
        } else {
          setInviteVerification({
            status: 'invalid',
            code: res.code,
            message: res.message,
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setInviteVerification({
          status: 'invalid',
          message: 'Unable to verify this invitation link right now. Please try again.',
        });
      });
    return () => {
      active = false;
    };
  }, [inviteParams, verifyAdminInvite]);

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      if (resetMode) {
        await sendAdminPasswordReset(email);
        setResetSent(true);
        pushToast('Password reset link sent to your email address.', 'success');
      } else {
        await loginWithEmail(email, password);
      }
    } catch (err) {
      setLocalError(
        formatAdminAuthError(
          err,
          resetMode
            ? 'Unable to send password reset email. Please try again.'
            : 'Unable to sign in. Please verify your email and password.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setLocalError(formatAdminAuthError(err, 'Google sign-in could not be completed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    setSubmitting(true);
    setLocalError(null);
    try {
      await sendAdminVerificationEmail();
      pushToast('Verification email sent. Check your inbox and spam folder.', 'success');
    } catch (err) {
      setLocalError(formatAdminAuthError(err, 'Unable to send verification email. Please try again shortly.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setSubmitting(true);
    setLocalError(null);
    try {
      const verified = await checkEmailVerificationAndRefresh();
      if (!verified) {
        pushToast('Email is still unverified. Click the link in your inbox first.', 'info');
      }
    } catch (err) {
      setLocalError(formatAdminAuthError(err, 'Unable to verify email status. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async () => {
    setSubmitting(true);
    setLocalError(null);
    try {
      const res = await runSuperAdminBootstrap();
      if (res.ok) {
        pushToast(res.message, 'success');
      } else {
        setLocalError(formatAdminAuthError(new Error(res.message), 'Unable to activate Super Admin account.'));
      }
    } catch (err) {
      setLocalError(formatAdminAuthError(err, 'Unable to activate Super Admin account. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const clearInviteFromUrl = () => {
    setInviteParams(null);
    setInviteVerification(null);
    setNewPassword('');
    setConfirmPassword('');
    setExistingPassword('');
    setInviteResetMode(false);
    setInviteResetSent(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/admin');
    }
  };

  const handleAcceptInvite = async () => {
    if (!inviteParams || inviteVerification?.status !== 'valid') return;
    setSubmitting(true);
    setLocalError(null);
    try {
      const res = await acceptAdminInvite(inviteParams.token, inviteVerification.info.email);
      if (res.ok) {
        clearInviteFromUrl();
        pushToast(res.message, 'success');
      } else {
        setLocalError(res.message);
      }
    } catch (err) {
      setLocalError(formatAdminAuthError(err, 'Unable to accept invitation. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateAccountAndAccept = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteParams || inviteVerification?.status !== 'valid') return;
    setLocalError(null);

    if (newPassword.length < 8) {
      setLocalError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError('Passwords do not match. Please re-enter both fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createAccountAndAcceptInvite(
        inviteParams.token,
        inviteVerification.info.email,
        newPassword
      );
      if (res.ok) {
        clearInviteFromUrl();
        pushToast(res.message, 'success');
      } else {
        setLocalError(res.message);
      }
    } catch (err) {
      const errCode =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      if (errCode === 'auth/email-already-in-use') {
        setInviteAuthMode('signin');
        setInviteVerification({
          status: 'valid',
          info: { ...inviteVerification.info, accountExists: true },
        });
        setNewPassword('');
        setConfirmPassword('');
        setLocalError(
          'An account already exists for this email. Sign in below with your existing password or Google account — your password will not be overwritten.'
        );
      } else {
        setLocalError(
          formatAdminAuthError(err, 'Unable to create your account and accept the invitation.')
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleExistingAccountAccept = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteParams || inviteVerification?.status !== 'valid') return;
    setLocalError(null);
    setSubmitting(true);
    try {
      if (inviteResetMode) {
        await sendAdminPasswordReset(inviteVerification.info.email);
        setInviteResetSent(true);
        pushToast('Password reset link sent to your invited email address.', 'success');
        return;
      }
      const res = await signInAndAcceptInvite(
        inviteParams.token,
        inviteVerification.info.email,
        existingPassword
      );
      if (res.ok) {
        clearInviteFromUrl();
        pushToast(res.message, 'success');
      } else {
        setLocalError(res.message);
      }
    } catch (err) {
      setLocalError(
        formatAdminAuthError(
          err,
          inviteResetMode
            ? 'Unable to send password reset email. Please try again.'
            : 'Unable to sign in with your existing password. Please try again.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleAcceptInvite = async () => {
    if (!inviteParams || inviteVerification?.status !== 'valid') return;
    setLocalError(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogleAndAcceptInvite(
        inviteParams.token,
        inviteVerification.info.email
      );
      if (res.ok) {
        clearInviteFromUrl();
        pushToast(res.message, 'success');
      } else {
        setLocalError(res.message);
      }
    } catch (err) {
      setLocalError(
        formatAdminAuthError(err, 'Google sign-in could not be completed. Please try again.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  const signedInEmail = (firebaseUser?.email || '').trim().toLowerCase();
  const verifiedInviteEmail =
    inviteVerification?.status === 'valid'
      ? inviteVerification.info.email
      : inviteParams?.email || '';
  const hasInviteMismatch = Boolean(
    verifiedInviteEmail && signedInEmail && verifiedInviteEmail !== signedInEmail
  );

  const isInvitePage = Boolean(inviteParams);

  return (
    <div className="by-admin-shell min-h-screen bg-[#0D0D0D] text-[#F5F5F5] flex flex-col justify-between">
      <header className="flex items-center justify-between px-6 sm:px-10 h-16 border-b border-[#222222]">
        <button type="button" onClick={onNavigateHome} className="focus:outline-none">
          <BrandLogo size="sm" variant="white" />
        </button>
        <button
          type="button"
          onClick={onNavigateHome}
          className="inline-flex items-center gap-2 text-xs text-[#A3A3A3] hover:text-[#F8C311] transition-colors whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Website
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md rounded-[4px] border border-[#242424] bg-[#141414] p-8 sm:p-10">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#F8C311] font-medium">
            Brand Yatra Studio
          </p>
          <h1 className="mt-2 font-admin-display text-[40px] font-normal tracking-[0.025em] leading-[1.02] text-white">
            {isInvitePage ? 'Accept Invitation' : 'Admin Console'}
          </h1>
          <p className="mt-3 text-sm text-[#A3A3A3]">
            {isInvitePage
              ? 'Activate your assigned Brand Yatra Studio CMS role using the invitation sent to your email.'
              : 'Sign in with a verified Brand Yatra administrator account to manage website content, media, and enquiries.'}
          </p>

          {!isFirebaseConfigured ? (
            <div className="mt-6 p-4 border border-[#DC2626]/50 bg-[#DC2626]/10 text-sm text-[#FCA5A5] space-y-2">
              <div className="flex items-center gap-2 font-medium text-[#F87171]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Firebase Not Configured
              </div>
              <p className="text-xs leading-relaxed">
                Missing build variable(s): {missingFirebaseEnvVars.join(', ')}. Configure them in your environment and rebuild.
              </p>
            </div>
          ) : isInvitePage ? (
            !authReady || !inviteVerification || inviteVerification.status === 'loading' ? (
              <div className="mt-8 py-8 text-center space-y-3">
                <RefreshCw className="w-6 h-6 text-[#F8C311] animate-spin mx-auto" />
                <p className="text-sm text-[#A3A3A3]">Verifying invitation link…</p>
              </div>
            ) : inviteVerification.status === 'invalid' ? (
              <div className="mt-6 space-y-4">
                <div className="p-4 border border-[#DC2626]/50 bg-[#DC2626]/10 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F87171]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    {inviteVerification.code === 'INVITE_EXPIRED'
                      ? 'Invitation Expired'
                      : inviteVerification.code === 'INVITE_ALREADY_ACCEPTED'
                        ? 'Invitation Already Used'
                        : 'Invitation Unavailable'}
                  </div>
                  <p className="text-xs text-[#FECACA] leading-relaxed">
                    {inviteVerification.message}
                  </p>
                </div>
                <AdminButton
                  variant="primary"
                  onClick={clearInviteFromUrl}
                  className="w-full"
                >
                  Go to Admin Sign In
                </AdminButton>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <div className="p-4 border border-[#F8C311]/40 bg-[#F8C311]/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8C311] uppercase tracking-[0.08em]">
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      {inviteVerification.info.roleLabel} Invitation
                    </span>
                    {inviteVerification.info.expiresAtMs > 0 && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#E5E5E5]/80 tabular-nums">
                        <Clock className="w-3 h-3 shrink-0" />
                        Expires {formatAdminDateTime(inviteVerification.info.expiresAtMs)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#E5E5E5] leading-relaxed">
                    Hi <strong>{inviteVerification.info.displayName}</strong>, accept this invitation to activate your{' '}
                    <strong>{inviteVerification.info.roleLabel}</strong> access.
                  </p>
                </div>

                {firebaseUser && hasInviteMismatch ? (
                  <div className="space-y-4">
                    <div className="p-4 border border-[#DC2626]/50 bg-[#DC2626]/10 space-y-2">
                      <div className="flex items-center gap-2 text-sm font-medium text-[#F87171]">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        Email Address Mismatch
                      </div>
                      <p className="text-xs text-[#FECACA] leading-relaxed">
                        This invitation was sent to <strong>{inviteVerification.info.email}</strong>, but you are currently signed in as{' '}
                        <strong>{firebaseUser.email}</strong>. Sign out to continue with the invited email address.
                      </p>
                    </div>
                    <AdminButton
                      variant="primary"
                      onClick={logout}
                      disabled={submitting}
                      className="w-full"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out &amp; Switch Account
                    </AdminButton>
                  </div>
                ) : firebaseUser && !hasInviteMismatch ? (
                  <div className="space-y-4">
                    <Field label="Invited Email">
                      <TextInput
                        type="email"
                        value={inviteVerification.info.email}
                        readOnly
                        disabled
                        className="opacity-80 cursor-not-allowed"
                      />
                    </Field>
                    <p className="text-xs text-[#A3A3A3] leading-relaxed">
                      You are authenticated as <strong className="text-white">{firebaseUser.email}</strong>. Click below to verify your invitation and open the Admin Dashboard.
                    </p>
                    {localError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 p-3 border border-[#DC2626]/40 bg-[#DC2626]/10 text-xs text-[#FCA5A5] leading-relaxed"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                        <span>{localError}</span>
                      </div>
                    )}
                    <div className="flex flex-col gap-2">
                      <AdminButton
                        variant="primary"
                        onClick={handleAcceptInvite}
                        disabled={submitting}
                        className="w-full"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {submitting ? 'Activating Access…' : 'Accept Invitation'}
                      </AdminButton>
                      <AdminButton
                        variant="ghost"
                        onClick={logout}
                        disabled={submitting}
                        className="w-full"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </AdminButton>
                    </div>
                  </div>
                ) : inviteAuthMode === 'create' ? (
                  <form onSubmit={handleCreateAccountAndAccept} className="space-y-4">
                    <Field label="Invited Email">
                      <TextInput
                        type="email"
                        value={inviteVerification.info.email}
                        readOnly
                        disabled
                        className="opacity-80 cursor-not-allowed"
                      />
                    </Field>
                    <Field label="Create Password" required hint="Minimum 8 characters">
                      <TextInput
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={newPassword}
                        onChange={(e) => {
                          setLocalError(null);
                          setNewPassword(e.target.value);
                        }}
                        placeholder="Create a new password"
                      />
                    </Field>
                    <Field label="Confirm Password" required>
                      <TextInput
                        type="password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={confirmPassword}
                        onChange={(e) => {
                          setLocalError(null);
                          setConfirmPassword(e.target.value);
                        }}
                        placeholder="Re-enter your new password"
                      />
                    </Field>

                    {localError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 p-3.5 border border-[#DC2626]/40 bg-[#DC2626]/10 text-xs text-[#FCA5A5] leading-relaxed"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                        <span>{localError}</span>
                      </div>
                    )}

                    <AdminButton type="submit" variant="primary" disabled={submitting} className="w-full">
                      <UserPlus className="w-4 h-4" />
                      {submitting ? 'Creating Account…' : 'Accept Invitation'}
                    </AdminButton>

                    <div className="pt-1 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setInviteAuthMode('signin');
                          setLocalError(null);
                          setNewPassword('');
                          setConfirmPassword('');
                        }}
                        className="text-xs text-[#A3A3A3] hover:text-[#F8C311] transition-colors"
                      >
                        Already have a Firebase or Google account? Sign in instead
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleExistingAccountAccept} className="space-y-4">
                    <p className="text-xs text-[#A3A3A3] leading-relaxed">
                      An account already exists for <strong className="text-white">{inviteVerification.info.email}</strong>. Sign in with your existing credentials — your existing password will never be overwritten.
                    </p>
                    <Field label="Invited Email">
                      <TextInput
                        type="email"
                        value={inviteVerification.info.email}
                        readOnly
                        disabled
                        className="opacity-80 cursor-not-allowed"
                      />
                    </Field>

                    {!inviteResetMode && (
                      <Field label="Your Existing Password" required>
                        <TextInput
                          type="password"
                          autoComplete="current-password"
                          required
                          value={existingPassword}
                          onChange={(e) => {
                            setLocalError(null);
                            setExistingPassword(e.target.value);
                          }}
                          placeholder="Enter your existing password"
                        />
                      </Field>
                    )}

                    {localError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2.5 p-3.5 border border-[#DC2626]/40 bg-[#DC2626]/10 text-xs text-[#FCA5A5] leading-relaxed"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                        <span>{localError}</span>
                      </div>
                    )}

                    {inviteResetSent && inviteResetMode && (
                      <div className="p-3 border border-[#16A34A]/40 bg-[#16A34A]/10 text-xs text-[#86EFAC]">
                        Reset instructions sent to {inviteVerification.info.email}. Sign in once updated.
                      </div>
                    )}

                    <AdminButton type="submit" variant="primary" disabled={submitting} className="w-full">
                      {inviteResetMode ? <KeyRound className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                      {submitting
                        ? 'Please wait…'
                        : inviteResetMode
                          ? 'Send Reset Link'
                          : 'Accept Invitation'}
                    </AdminButton>

                    {!inviteResetMode && (
                      <>
                        <div className="relative py-1 flex items-center gap-3">
                          <span className="h-px flex-1 bg-[#262626]" />
                          <span className="text-[11px] text-[#737373] uppercase tracking-widest">or</span>
                          <span className="h-px flex-1 bg-[#262626]" />
                        </div>
                        <AdminButton
                          type="button"
                          variant="secondary"
                          onClick={handleGoogleAcceptInvite}
                          disabled={submitting}
                          className="w-full"
                        >
                          Continue with Google
                        </AdminButton>
                      </>
                    )}

                    <div className="pt-1 flex flex-col gap-2 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          setInviteResetMode((prev) => !prev);
                          setLocalError(null);
                          setInviteResetSent(false);
                        }}
                        className="text-xs text-[#A3A3A3] hover:text-[#F8C311] transition-colors"
                      >
                        {inviteResetMode ? 'Back to password sign in' : 'Forgot your password?'}
                      </button>
                      {inviteVerification.info.accountExists !== true && (
                        <button
                          type="button"
                          onClick={() => {
                            setInviteAuthMode('create');
                            setInviteResetMode(false);
                            setLocalError(null);
                          }}
                          className="text-xs text-[#A3A3A3] hover:text-[#F8C311] transition-colors"
                        >
                          New account? Create a password instead
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            )
          ) : !authReady || authChecking ? (
            <div className="mt-8 py-8 text-center space-y-3">
              <RefreshCw className="w-6 h-6 text-[#F8C311] animate-spin mx-auto" />
              <p className="text-sm text-[#A3A3A3]">Verifying administrator session…</p>
            </div>
          ) : firebaseUser && needsEmailVerification ? (
            <div className="mt-6 space-y-4">
              <div className="p-4 border border-[#F8C311]/40 bg-[#F8C311]/10 space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-[#F8C311]">
                  <MailCheck className="w-4 h-4 shrink-0" />
                  Email Verification Required
                </div>
                <p className="text-xs text-[#E5E5E5] leading-relaxed">
                  Signed in as <strong>{firebaseUser.email}</strong>. Verify your email address before accessing CMS controls.
                </p>
              </div>
              {localError && <p className="text-xs text-[#F87171]">{localError}</p>}
              <div className="flex flex-col gap-2">
                <AdminButton variant="primary" onClick={handleCheckVerification} disabled={submitting} className="w-full">
                  I Have Verified My Email
                </AdminButton>
                <AdminButton variant="secondary" onClick={handleResendVerification} disabled={submitting} className="w-full">
                  Resend Verification Email
                </AdminButton>
                <AdminButton variant="ghost" onClick={logout} disabled={submitting} className="w-full">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </AdminButton>
              </div>
            </div>
          ) : firebaseUser && authDenialReason ? (
            <div className="mt-6 space-y-4">
              {inviteParams && !hasInviteMismatch ? (
                <div className="p-4 border border-[#F8C311]/40 bg-[#F8C311]/10 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F8C311]">
                    <UserPlus className="w-4 h-4 shrink-0" />
                    Administrator Invitation
                  </div>
                  <p className="text-xs text-[#E5E5E5] leading-relaxed">
                    Accept your invitation as <strong>{firebaseUser.email}</strong> to activate your assigned role in Brand Yatra Studio.
                  </p>
                </div>
              ) : inviteParams && hasInviteMismatch ? (
                <div className="p-4 border border-[#DC2626]/50 bg-[#DC2626]/10 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F87171]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    Email Address Mismatch
                  </div>
                  <p className="text-xs text-[#FECACA] leading-relaxed">
                    This invitation was sent to <strong>{inviteParams.email}</strong>, but you are signed in as <strong>{firebaseUser.email}</strong>. Sign out and sign in with the invited account.
                  </p>
                </div>
              ) : (
                <div
                  className={`p-4 border space-y-2 ${
                    authDenialCode === 'BOOTSTRAP_REQUIRED'
                      ? 'border-[#F8C311]/40 bg-[#F8C311]/10'
                      : 'border-[#DC2626]/50 bg-[#DC2626]/10'
                  }`}
                >
                  <div
                    className={`flex items-center gap-2 text-sm font-medium ${
                      authDenialCode === 'BOOTSTRAP_REQUIRED'
                        ? 'text-[#F8C311]'
                        : 'text-[#F87171]'
                    }`}
                  >
                    {authDenialCode === 'BOOTSTRAP_REQUIRED' ? (
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    )}
                    {authDenialCode === 'TOKEN_EXPIRED'
                      ? 'Session Expired'
                      : authDenialCode === 'BOOTSTRAP_REQUIRED'
                        ? 'Initial Super Admin Setup'
                        : 'Administrator Access Denied'}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      authDenialCode === 'BOOTSTRAP_REQUIRED'
                        ? 'text-[#E5E5E5]'
                        : 'text-[#FECACA]'
                    }`}
                  >
                    {authDenialReason}
                  </p>
                  <p className="text-[11px] text-[#A3A3A3] pt-1 font-mono break-all">
                    Account: {firebaseUser.email} ({firebaseUser.uid})
                  </p>
                </div>
              )}
              {localError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 border border-[#DC2626]/40 bg-[#DC2626]/10 text-xs text-[#FCA5A5] leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                  <span>{localError}</span>
                </div>
              )}
              <div className="flex flex-col gap-2">
                {inviteParams && !hasInviteMismatch && (
                  <AdminButton variant="primary" onClick={handleAcceptInvite} disabled={submitting} className="w-full">
                    <UserPlus className="w-4 h-4" />
                    {submitting ? 'Activating Access…' : 'Accept Invitation'}
                  </AdminButton>
                )}
                {!inviteParams && needsBootstrap && (
                  <AdminButton variant="primary" onClick={handleBootstrap} disabled={submitting} className="w-full">
                    <ShieldCheck className="w-4 h-4" />
                    Activate Super Admin Account
                  </AdminButton>
                )}
                <AdminButton variant="secondary" onClick={refreshAdminSession} disabled={submitting} className="w-full">
                  <RefreshCw className="w-4 h-4" />
                  Re-check Permissions
                </AdminButton>
                <AdminButton variant="ghost" onClick={logout} disabled={submitting} className="w-full">
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </AdminButton>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEmailSubmit} className="mt-6 space-y-4">
              {inviteParams && (
                <div className="p-3.5 border border-[#F8C311]/40 bg-[#F8C311]/10 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#F8C311]">
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    You have an active administrator invitation
                  </div>
                  <p className="text-xs text-[#E5E5E5] leading-relaxed">
                    Sign in{inviteParams.email ? ` as ${inviteParams.email}` : ' with your invited email'} using Google or email/password to accept your role.
                  </p>
                </div>
              )}
              <Field label="Work Email" required>
                <TextInput
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@brandyatra.com"
                />
              </Field>

              {resetMode && (
                <p className="text-xs text-[#A3A3A3] leading-relaxed">
                  Enter your administrator email address to receive a secure Firebase password reset link. Passwords are never stored or shown in the Admin Console.
                </p>
              )}

              {!resetMode && (
                <Field label="Password" required>
                  <TextInput
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                  />
                </Field>
              )}

              {localError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 border border-[#DC2626]/40 bg-[#DC2626]/10 text-xs text-[#FCA5A5] leading-relaxed"
                >
                  <AlertTriangle className="w-4 h-4 text-[#F87171] shrink-0 mt-0.5" />
                  <span>{localError}</span>
                </div>
              )}

              {resetSent && resetMode && (
                <div className="p-3 border border-[#16A34A]/40 bg-[#16A34A]/10 text-xs text-[#86EFAC]">
                  Reset instructions sent. Return to sign in once updated.
                </div>
              )}

              <AdminButton type="submit" variant="primary" disabled={submitting} className="w-full">
                {resetMode ? <KeyRound className="w-4 h-4" /> : null}
                {submitting
                  ? 'Please wait…'
                  : resetMode
                    ? 'Send Reset Link'
                    : 'Sign In to CMS'}
              </AdminButton>

              {!resetMode && (
                <>
                  <div className="relative py-1 flex items-center gap-3">
                    <span className="h-px flex-1 bg-[#262626]" />
                    <span className="text-[11px] text-[#737373] uppercase tracking-widest">or</span>
                    <span className="h-px flex-1 bg-[#262626]" />
                  </div>
                  <AdminButton
                    type="button"
                    variant="secondary"
                    onClick={handleGoogleSignIn}
                    disabled={submitting}
                    className="w-full"
                  >
                    Continue with Google
                  </AdminButton>
                </>
              )}

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setResetMode((prev) => !prev);
                    setPassword('');
                    setLocalError(null);
                    setResetSent(false);
                  }}
                  className="text-xs text-[#A3A3A3] hover:text-[#F8C311] transition-colors"
                >
                  {resetMode ? 'Back to sign in' : 'Forgot password?'}
                </button>
              </div>
            </form>
          )}
        </div>
      </main>

      <footer className="px-6 py-4 border-t border-[#222222] text-center text-xs text-[#737373]">
        Authorized personnel only · Access verified server-side
      </footer>
    </div>
  );
}
