import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Lock, MailCheck, ShieldX, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import { isFirebaseConfigured } from '../../lib/firebase';
import { BrandLogo } from '../../components/brand/BrandLogo';
import { GlowingBackground } from '../../components/effects/GlowingBackground';
import { ScrollReveal } from '../../components/effects/ScrollReveal';
import { Button, Card } from '../../components/ui/Primitives';

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#000000] px-4 py-10 text-[#F8F7FB]">
      <GlowingBackground />
      <div className="relative z-10 w-full max-w-md">{children}</div>
    </div>
  );
}

export function LoginPage() {
  const { firebaseUser, profile, signInWithGoogle, signIn } = useAuth();
  const { settings } = useSettings();
  const { pushToast } = useToast();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite') || '';

  const [googleLoading, setGoogleLoading] = useState(false);
  const [showEmailFallback, setShowEmailFallback] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (firebaseUser && profile?.status === 'active' && firebaseUser.emailVerified) {
    return <Navigate to="/dashboard" replace />;
  }
  if (firebaseUser) {
    return <AccountGatePage />;
  }

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle(inviteToken || undefined);
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Google sign-in failed',
        description: err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Sign in failed',
        description: err instanceof Error ? err.message : 'Check your email and password.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <ScrollReveal initialVisible className="space-y-6">
        <div className="flex flex-col items-center text-center">
          <div className="gz-glow-pill mb-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold tracking-wide text-[#1CB5FF]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI for College &amp; Careers · Knowledge Ecosystem</span>
          </div>
          <BrandLogo
            variant="lockup"
            size="lg"
            showTagline
            tagline={settings.branding.tagline}
            schoolName={settings.branding.schoolName}
            customLogoUrl={settings.branding.logoUrl}
          />
        </div>

        {!isFirebaseConfigured && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/15 p-4 text-xs text-amber-100">
            <strong>Configuration Required:</strong> Set your <code>VITE_FIREBASE_*</code> keys in{' '}
            <code>web/.env.local</code> (or Vercel Environment Variables), or run locally with{' '}
            <code>VITE_USE_FIREBASE_EMULATORS=true</code>.
          </div>
        )}

        <Card className="gz-beam-card p-6 sm:p-8">
          <h1 className="font-display text-xl font-bold text-[#F8F7FB]">Sign in to your workspace</h1>
          <p className="mt-1 text-xs text-[#F1EEF8]/70">
            Continue with your Google account. Access is granted to invited or approved GenZSchool members.
          </p>

          <div className="mt-6">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="gz-shimmer-sweep flex w-full items-center justify-center gap-3 rounded-xl border border-[#1CB5FF]/40 bg-white/[0.08] px-4 py-3 text-sm font-semibold text-white shadow-[0_0_24px_-8px_rgba(28,181,255,0.45)] transition hover:border-[#1CB5FF]/75 hover:bg-white/[0.14] disabled:opacity-60 cursor-pointer"
            >
              <GoogleLogo />
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
          </div>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setShowEmailFallback((v) => !v)}
              className="text-xs font-medium text-[#A98BFF] hover:text-[#1CB5FF] hover:underline cursor-pointer"
            >
              {showEmailFallback ? 'Hide email sign-in' : 'Use email & password instead'}
            </button>
          </div>

          {showEmailFallback && (
            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3 border-t border-white/10 pt-4">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                  placeholder="you@genzschool.in"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-[#F1EEF8]/80">Password</label>
                  <Link to="/reset-password" className="text-xs font-medium text-[#1CB5FF] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                  placeholder="••••••••"
                />
              </div>

              <Button type="submit" variant="cyan" loading={submitting} className="w-full py-2.5">
                Sign in with Email
              </Button>
            </form>
          )}

          <div className="mt-6 border-t border-white/10 pt-4 text-center text-xs text-[#F1EEF8]/70">
            Have an invitation link or requesting access?{' '}
            <Link to="/register" className="font-semibold text-[#1CB5FF] hover:underline">
              Register / Redeem Invitation
            </Link>
          </div>
        </Card>
      </ScrollReveal>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { firebaseUser, signInWithGoogle, register } = useAuth();
  const { settings } = useSettings();
  const { pushToast } = useToast();
  const [searchParams] = useSearchParams();
  const inviteToken = searchParams.get('invite') || '';
  const invitedEmail = searchParams.get('email') || '';

  const [tokenInput, setTokenInput] = useState(inviteToken);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (firebaseUser) {
    return <AccountGatePage />;
  }

  const handleGoogleRegister = async () => {
    setGoogleLoading(true);
    try {
      await signInWithGoogle(tokenInput.trim() || undefined);
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Google registration failed',
        description: err instanceof Error ? err.message : 'Unable to register with Google.',
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await register({
        email,
        password,
        displayName,
        inviteToken: tokenInput.trim() || undefined,
      });
      pushToast({
        type: 'success',
        title: 'Account created',
        description: 'Check your email inbox to verify your address.',
      });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Registration failed',
        description: err instanceof Error ? err.message : 'Unable to register.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell>
      <ScrollReveal initialVisible className="space-y-6">
        <div className="flex justify-center">
          <BrandLogo
            variant="lockup"
            size="lg"
            showTagline
            tagline={settings.branding.tagline}
            schoolName={settings.branding.schoolName}
            customLogoUrl={settings.branding.logoUrl}
          />
        </div>

        <Card className="p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2 text-[#1CB5FF]">
            <Lock className="h-4 w-4" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider">
              Invitation / Approval Registration
            </span>
          </div>
          <h1 className="font-display text-xl font-bold text-[#F8F7FB]">Join GenZSchool</h1>
          <p className="mt-1 text-xs text-[#F1EEF8]/70">
            {invitedEmail
              ? `You were invited as ${invitedEmail}. Sign in with that Google account to activate your access immediately.`
              : 'Invited Google accounts activate automatically. Uninvited sign-ins wait for Administrator approval.'}
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#F1EEF8]/80">
                Invitation Token <span className="text-[#F1EEF8]/45">(optional if invited by email)</span>
              </label>
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 font-mono text-xs"
                placeholder="Paste invitation token if provided"
              />
            </div>

            <button
              type="button"
              onClick={handleGoogleRegister}
              disabled={googleLoading}
              className="gz-shimmer-sweep flex w-full items-center justify-center gap-3 rounded-xl border border-[#1CB5FF]/40 bg-white/[0.08] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:border-[#1CB5FF]/75 hover:bg-white/[0.14] disabled:opacity-60 cursor-pointer"
            >
              <GoogleLogo />
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowEmailForm((v) => !v)}
              className="text-xs font-medium text-[#A98BFF] hover:text-[#1CB5FF] hover:underline cursor-pointer"
            >
              {showEmailForm ? 'Hide email registration' : 'Register with email & password instead'}
            </button>
          </div>

          {showEmailForm && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-white/10 pt-4">
              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                  placeholder="Alex Morgan"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                  placeholder="alex@genzschool.in"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#F1EEF8]/80">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="gz-input mt-1 w-full rounded-xl px-3.5 py-2 text-sm"
                />
              </div>

              <Button type="submit" variant="cyan" loading={submitting} className="w-full py-2.5">
                Create Email Account
              </Button>
            </form>
          )}

          <div className="mt-5 border-t border-white/10 pt-4 text-center text-xs text-[#F1EEF8]/70">
            Already have access?{' '}
            <Link to="/login" className="font-semibold text-[#1CB5FF] hover:underline">
              Sign in
            </Link>
          </div>
        </Card>
      </ScrollReveal>
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const { pushToast } = useToast();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
      pushToast({ type: 'success', title: 'Password reset email sent' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Unable to send reset email.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <ScrollReveal initialVisible className="space-y-6">
        <div className="flex justify-center">
          <BrandLogo variant="lockup" size="md" />
        </div>
        <Card className="p-6 sm:p-8">
          <h1 className="font-display text-xl font-bold text-[#F8F7FB]">Reset your password</h1>
          <p className="mt-1 text-xs text-[#F1EEF8]/70">
            For Google Sign-In accounts, manage your password via your Google Account. For email/password accounts, enter your address below.
          </p>

          {sent ? (
            <div className="mt-5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-4 text-sm text-emerald-200">
              <CheckCircle2 className="mb-2 h-5 w-5 text-emerald-400" />
              If an account exists for <strong>{email}</strong>, a reset link has been sent.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="gz-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                placeholder="you@genzschool.in"
              />
              <Button type="submit" variant="cyan" loading={loading} className="w-full">
                Send Reset Link
              </Button>
            </form>
          )}

          <div className="mt-5 text-center text-xs">
            <Link to="/login" className="font-medium text-[#1CB5FF] hover:underline">
              Return to sign in
            </Link>
          </div>
        </Card>
      </ScrollReveal>
    </AuthShell>
  );
}

export function AccountGatePage() {
  const {
    firebaseUser,
    profile,
    authError,
    resendVerificationEmail,
    refreshAuthAndProfile,
    logout,
  } = useAuth();
  const { pushToast } = useToast();
  const [busy, setBusy] = useState(false);

  if (!firebaseUser) return <Navigate to="/login" replace />;
  if (firebaseUser.emailVerified && profile?.status === 'active') {
    return <Navigate to="/dashboard" replace />;
  }

  const needsVerification = !firebaseUser.emailVerified;
  const isSuspended = profile?.status === 'suspended' || profile?.status === 'deactivated';

  const handleRefresh = async () => {
    setBusy(true);
    try {
      await refreshAuthAndProfile();
      pushToast({ type: 'info', title: 'Account status refreshed' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Refresh failed',
        description: err instanceof Error ? err.message : 'Unable to refresh status',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setBusy(true);
    try {
      await resendVerificationEmail();
      pushToast({ type: 'success', title: 'Verification email resent' });
    } catch (err: unknown) {
      pushToast({
        type: 'error',
        title: 'Could not resend email',
        description: err instanceof Error ? err.message : 'Please wait before retrying.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <ScrollReveal initialVisible className="space-y-6">
        <div className="flex justify-center">
          <BrandLogo variant="lockup" size="md" />
        </div>
        <Card className="p-8 text-center">
          {authError ? (
            <>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
                <AlertCircle className="h-6 w-6" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#F8F7FB]">Sign-In Issue</h1>
              <p className="mt-2 text-sm text-[#F1EEF8]/75">{authError}</p>
              <div className="mt-6 flex flex-col gap-2">
                <Button onClick={handleRefresh} loading={busy}>
                  Retry Account Check
                </Button>
              </div>
            </>
          ) : isSuspended ? (
            <>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
                <ShieldX className="h-6 w-6" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#F8F7FB]">
                Account {profile?.status === 'suspended' ? 'Suspended' : 'Deactivated'}
              </h1>
              <p className="mt-2 text-sm text-[#F1EEF8]/75">
                Your access to GenZSchool has been restricted by an administrator. Contact your administrator for assistance.
              </p>
            </>
          ) : needsVerification ? (
            <>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#1CB5FF]/35 bg-[#1CB5FF]/15 text-[#1CB5FF]">
                <MailCheck className="h-6 w-6" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#F8F7FB]">Verify your email address</h1>
              <p className="mt-2 text-sm text-[#F1EEF8]/75">
                We sent a verification link to <strong className="text-white">{firebaseUser.email}</strong>. Click the link, then refresh your status below.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Button variant="cyan" onClick={handleRefresh} loading={busy}>
                  I&apos;ve verified my email — Check status
                </Button>
                <Button variant="outline" onClick={handleResend} disabled={busy}>
                  Resend verification email
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                <Clock className="h-6 w-6" />
              </div>
              <h1 className="font-display text-xl font-bold text-[#F8F7FB]">Pending Administrator Approval</h1>
              <p className="mt-2 text-sm text-[#F1EEF8]/75">
                Your Google account <strong className="text-white">{firebaseUser.email}</strong> is signed in and awaiting approval from an administrator.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <Button variant="cyan" onClick={handleRefresh} loading={busy}>
                  Check approval status
                </Button>
              </div>
            </>
          )}

          <button
            onClick={logout}
            className="mt-6 text-xs font-medium text-[#A98BFF] hover:text-[#1CB5FF] hover:underline cursor-pointer"
          >
            Sign out and switch Google account
          </button>
        </Card>
      </ScrollReveal>
    </AuthShell>
  );
}
