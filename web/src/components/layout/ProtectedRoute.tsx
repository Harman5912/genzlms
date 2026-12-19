import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { LearnerPageKey, Permission } from '@genz-lms/shared';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { usePageAccess } from '../../hooks/usePageAccess';
import { AccountGatePage } from '../../pages/auth/AuthPages';
import { GlowingBackground } from '../effects/GlowingBackground';
import { BrandLogo } from '../brand/BrandLogo';
import { Button } from '../ui/Primitives';

export function ProtectedRoute({
  children,
  requiredPermission,
}: {
  children: React.ReactNode;
  requiredPermission?: Permission;
}) {
  const { firebaseUser, profile, loading, can } = useAuth();

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#000000] text-[#F8F7FB]">
        <GlowingBackground />
        <div className="relative z-10 flex flex-col items-center gap-4">
          <div className="animate-pulse-aura">
            <BrandLogo variant="mark" size="lg" />
          </div>
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#7B42F6]/30 border-t-[#1CB5FF]" />
          <p className="text-xs font-semibold tracking-wide text-[#A98BFF]">
            Verifying GenZSchool session...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (!firebaseUser.emailVerified || !profile || profile.status !== 'active') {
    return <AccountGatePage />;
  }

  if (requiredPermission && !can(requiredPermission)) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="gz-glow-card max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-[#F8F7FB]">Access Restricted</h2>
          <p className="mt-2 text-sm text-[#F1EEF8]/75">
            Your role ({profile.role}) does not have permission to view this section.
          </p>
          <Button className="mt-5" onClick={() => window.history.back()}>
            Go back
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function PageAccessGate({
  pageKey,
  children,
}: {
  pageKey: LearnerPageKey | string;
  children: React.ReactNode;
}) {
  const { canAccessPage } = usePageAccess();

  if (!canAccessPage(pageKey)) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="gz-glow-card max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7B42F6]/40 bg-[#7B42F6]/15 text-[#A98BFF]">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-[#F8F7FB]">Page Not Available</h2>
          <p className="mt-2 text-sm text-[#F1EEF8]/75">
            This page is either disabled by the administrator or not included in your enrolled courses.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link
              to="/courses"
              className="gz-cyan-cta rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Browse Courses
            </Link>
            <Link
              to="/dashboard"
              className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.12]"
            >
              Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
