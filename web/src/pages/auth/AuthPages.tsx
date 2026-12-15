import React, { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, Lock, MailCheck, ShieldX } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../contexts/ToastContext';
import { isFirebaseConfigured } from '../../lib/firebase';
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div
            className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl font-display text-lg font-bold text-white shadow-md"
            style={{ backgroundColor: settings.branding.primaryColor || '#3B49DF' }}
          >
            {settings.branding.schoolName.slice(0, 2).toUpperCase()}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{settings.branding.schoolName}</h1>
          <p className="mt-1 text-sm text-slate-600">{settings.branding.tagline}</p>
        </div>

        {!isFirebaseConfigured && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <strong>Configuration Required:</strong> Set your <code>VITE_FIREBASE_*</code> keys in{' '}
            <code>web/.env.local</code> (or Vercel Environment Variables), or run locally with{' '}
            <code>VITE_USE_FIREBASE_EMULATORS=true</code>.
          </div>
        )}

        <Card className="p-6 sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">Sign in to your account</h2>
          <p className="mt-1 text-xs text-slate-500">
            Sign in with your Google account. Access is granted to invited or approved Gen Z School members.
          </p>

          <div className="mt-6">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <GoogleLogo />
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
          </div>

          <div className="mt-5 text-center">
            <button
              type="button"
              onClick={() => setShowEmailFallback((v) => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
            >
              {showEmailFallback ? 'Hide email sign-in' : 'Use email & password instead'}
            </button>
          </div>

          {showEmailFallback && (
            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="you@genzschool.edu"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">Password</label>
                  <Link to="/reset-password" className="text-xs font-medium text-indigo-600 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  placeholder="••••••••"
                />
              </div>

              <Button type="submit" loading={submitting} className="w-full py-2.5">
                Sign in with Email
              </Button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
            Have an invitation link or requesting access?{' '}
            <Link to="/register" className="font-semibold text-indigo-600 hover:underline">
              Register / Redeem Invitation
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { firebaseUser, signInWithGoogle, register } = useAuth();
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md">
        <Card className="p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-2 text-indigo-600">
            <Lock className="h-5 w-5" />
            <span className="font-mono text-xs font-semibold uppercase tracking-wider">
              Invitation / Approval Registration
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Join Gen Z School</h1>
          <p className="mt-1 text-xs text-slate-600">
            {invitedEmail
              ? `You were invited as ${invitedEmail}. Sign in with that Google account to activate your access immediately.`
              : 'Invited Google accounts activate automatically. Uninvited sign-ins wait for Administrator approval.'}
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Invitation Token <span className="text-slate-400">(optional if invited by email)</span>
              </label>
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                placeholder="Paste invitation token if provided"
              />
            </div>

            <button
              type="button"
              onClick={handleGoogleRegister}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <GoogleLogo />
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowEmailForm((v) => !v)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
            >
              {showEmailForm ? 'Hide email registration' : 'Register with email & password instead'}
            </button>
          </div>

          {showEmailForm && (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  placeholder="Alex Morgan"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Email address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  placeholder="alex@genzschool.edu"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <Button type="submit" loading={submitting} className="w-full py-2.5">
                Create Email Account
              </Button>
            </form>
          )}

          <div className="mt-5 border-t border-slate-200 pt-4 text-center text-xs text-slate-600">
            Already have access?{' '}
            <Link to="/login" className="font-semibold text-indigo-600 hover:underline">
              Sign in
            </Link>
          </div>
        </Card>
      </div>
    </div>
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Reset your password</h1>
        <p className="mt-1 text-xs text-slate-600">
          For Google Sign-In accounts, manage your password via your Google Account. For email/password accounts, enter your address below.
        </p>

        {sent ? (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="mb-2 h-5 w-5 text-emerald-600" />
            If an account exists for <strong>{email}</strong>, a reset link has been sent.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              placeholder="you@genzschool.edu"
            />
            <Button type="submit" loading={loading} className="w-full">
              Send Reset Link
            </Button>
          </form>
        )}

        <div className="mt-5 text-center text-xs">
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Return to sign in
          </Link>
        </div>
      </Card>
    </div>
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
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md p-8 text-center">
        {authError ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Sign-In Issue</h1>
            <p className="mt-2 text-sm text-slate-600">{authError}</p>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={handleRefresh} loading={busy}>
                Retry Account Check
              </Button>
            </div>
          </>
        ) : isSuspended ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <ShieldX className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Account {profile?.status === 'suspended' ? 'Suspended' : 'Deactivated'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Your access to Gen Z School has been restricted by an administrator. Contact your school administrator for assistance.
            </p>
          </>
        ) : needsVerification ? (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <MailCheck className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Verify your email address</h1>
            <p className="mt-2 text-sm text-slate-600">
              We sent a verification link to <strong>{firebaseUser.email}</strong>. Click the link, then refresh your status below.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={handleRefresh} loading={busy}>
                I&apos;ve verified my email — Check status
              </Button>
              <Button variant="outline" onClick={handleResend} disabled={busy}>
                Resend verification email
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Clock className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">Pending Administrator Approval</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your Google account <strong>{firebaseUser.email}</strong> is signed in and awaiting approval from an administrator.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Button onClick={handleRefresh} loading={busy}>
                Check approval status
              </Button>
            </div>
          </>
        )}

        <button
          onClick={logout}
          className="mt-6 text-xs font-medium text-slate-500 hover:text-slate-800 hover:underline"
        >
          Sign out and switch Google account
        </button>
      </Card>
    </div>
  );
}
