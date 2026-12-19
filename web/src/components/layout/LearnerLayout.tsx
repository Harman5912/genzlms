import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Bookmark,
  BookOpen,
  Compass,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Route,
  Search,
  Settings2,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { ROLE_LABELS } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { usePageAccess } from '../../hooks/usePageAccess';
import { useSettings } from '../../contexts/SettingsContext';
import { BrandLogo } from '../brand/BrandLogo';
import { GlowingBackground } from '../effects/GlowingBackground';
import { GlobalCaptureGuard } from '../security/ContentProtection';
import { LmsFooter } from './LmsFooter';

export function LearnerLayout() {
  const { profile, can, logout } = useAuth();
  const { settings, siteContent } = useSettings();
  const { canAccessPage, customPages } = usePageAccess();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const { navigation } = siteContent;

  const builtinNavItems = [
    { to: '/dashboard', label: navigation.labels.dashboard, icon: LayoutDashboard, show: canAccessPage('dashboard') },
    { to: '/daily-learning', label: navigation.labels.dailyLearning, icon: Sparkles, show: canAccessPage('dailyLearning') },
    { to: '/explore', label: navigation.labels.explore, icon: Compass, show: canAccessPage('explore') },
    { to: '/courses', label: navigation.labels.courses, icon: BookOpen, show: canAccessPage('courses') },
    { to: '/learning-paths', label: navigation.labels.learningPaths, icon: Route, show: canAccessPage('learningPaths') },
    { to: '/knowledge-graph', label: navigation.labels.knowledgeGraph, icon: Network, show: canAccessPage('knowledgeGraph') },
    { to: '/gallery', label: navigation.labels.gallery, icon: FolderKanban, show: canAccessPage('gallery') && can('lms:view_gallery') },
    { to: '/my-learning', label: navigation.labels.myLearning, icon: GraduationCap, show: canAccessPage('myLearning') },
    { to: '/bookmarks', label: navigation.labels.bookmarks, icon: Bookmark, show: canAccessPage('bookmarks') && can('lms:bookmark') },
    { to: '/announcements', label: navigation.labels.announcements, icon: Bell, show: canAccessPage('announcements') },
    { to: '/profile', label: navigation.labels.profile, icon: User, show: canAccessPage('profile') },
  ].filter((item) => item.show);

  const customNavItems = customPages
    .filter((p) => p.enabled && canAccessPage(`custom:${p.id}`))
    .map((p) => ({
      to: `/page/${p.slug}`,
      label: p.label,
      icon: FileText,
      show: true,
    }));

  const navItems = [...builtinNavItems, ...customNavItems];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/explore?q=${encodeURIComponent(searchQuery.trim())}`);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#7B42F6]/25 bg-[#060916]/90 backdrop-blur-2xl">
      <div className="border-b border-white/10 px-4 py-4">
        <BrandLogo
          variant="lockup"
          size="md"
          showTagline
          tagline={navigation.sidebarTagline}
          schoolName={settings.branding.schoolName}
          customLogoUrl={settings.branding.logoUrl}
        />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="LMS Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#1CB5FF]/20 to-[#7B42F6]/25 text-[#1CB5FF] border border-[#1CB5FF]/40 shadow-[0_0_24px_-8px_rgba(28,181,255,0.55)]'
                    : 'text-[#F1EEF8]/75 border border-transparent hover:bg-white/[0.06] hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3">
        {can('admin:access') && (
          <NavLink
            to="/admin"
            onClick={() => setMobileOpen(false)}
            className="gz-glow-btn flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold text-white"
          >
            <span className="flex items-center gap-2">
              <Settings2 className="h-4 w-4" />
              {navigation.adminPanelLabel}
            </span>
            <span>→</span>
          </NavLink>
        )}

        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-[#F8F7FB]">
              {profile?.displayName}
            </p>
            <p className="truncate text-[11px] text-[#A98BFF]">
              {profile ? ROLE_LABELS[profile.role] : ''}
            </p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="rounded-lg p-1.5 text-[#F1EEF8]/60 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-[#000000] text-[#F8F7FB]">
      <GlobalCaptureGuard />
      <GlowingBackground />

      {/* Desktop Sidebar */}
      <aside className="relative z-20 hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 z-20 rounded-lg p-1.5 text-[#F1EEF8]/70 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 px-3 pt-2.5 sm:px-5">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-2xl border border-[#7B42F6]/30 bg-[#080c1f]/85 px-3.5 py-2.5 backdrop-blur-2xl shadow-[0_0_32px_-8px_rgba(123,66,246,0.45)] sm:px-5">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-white/15 bg-white/[0.06] p-2 text-white hover:bg-white/[0.12] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleSearch} className="relative flex-1 max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A98BFF]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={navigation.searchPlaceholder}
                className="gz-input w-full rounded-xl py-2 pl-10 pr-4 text-sm"
              />
            </form>

            <div className="hidden items-center gap-2 sm:flex">
              {canAccessPage('dailyLearning') && (
                <NavLink
                  to="/daily-learning"
                  className="rounded-xl border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-[#F1EEF8]/85 hover:border-[#1CB5FF]/50 hover:text-white transition-colors"
                >
                  {navigation.todayFeedLabel}
                </NavLink>
              )}
              {canAccessPage('knowledgeGraph') && (
                <NavLink
                  to="/knowledge-graph"
                  className="gz-cyan-cta rounded-xl px-3.5 py-1.5 text-xs"
                >
                  {navigation.exploreGraphLabel}
                </NavLink>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 animate-gz-enter">
          <Outlet />
        </main>

        <LmsFooter />
      </div>
    </div>
  );
}
