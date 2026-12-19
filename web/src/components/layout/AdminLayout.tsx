import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  FilePlus2,
  FolderGit2,
  FolderTree,
  Globe,
  HardDrive,
  Layers,
  LogOut,
  Menu,
  Network,
  Settings,
  Tags,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import { ROLE_LABELS } from '@genz-lms/shared';
import { useAuth } from '../../contexts/AuthContext';
import { useSettings } from '../../contexts/SettingsContext';
import { BrandLogo } from '../brand/BrandLogo';
import { GlowingBackground } from '../effects/GlowingBackground';

export function AdminLayout() {
  const { profile, can, logout } = useAuth();
  const { settings } = useSettings();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/admin', label: 'Overview', icon: Activity, end: true, show: can('admin:access') },
    { to: '/admin/users', label: 'User Management', icon: Users, show: can('users:view') },
    { to: '/admin/content', label: 'Content Management', icon: Layers, show: can('content:edit') },
    { to: '/admin/nodes/new', label: 'Learning Nodes', icon: FilePlus2, show: can('content:create') },
    {
      to: '/admin/graph-editor',
      label: 'Knowledge Graph Editor',
      icon: Network,
      show: can('content:manage_relationships'),
    },
    {
      to: '/admin/courses-paths',
      label: 'Courses & Learning Paths',
      icon: BookOpen,
      show: can('courses:manage'),
    },
    { to: '/admin/media', label: 'Media Gallery', icon: FolderTree, show: can('media:upload') },
    { to: '/admin/uploads', label: 'Upload Manager', icon: UploadCloud, show: can('media:upload') },
    {
      to: '/admin/drive',
      label: 'Google Drive Integration',
      icon: HardDrive,
      show: can('media:upload'),
    },
    {
      to: '/admin/categories',
      label: 'Categories & Tags',
      icon: Tags,
      show: can('categories:manage'),
    },
    {
      to: '/admin/announcements',
      label: 'Announcements',
      icon: Bell,
      show: can('announcements:manage'),
    },
    {
      to: '/admin/scheduled',
      label: 'Scheduled Publishing',
      icon: CalendarClock,
      show: can('content:publish'),
    },
    {
      to: '/admin/analytics',
      label: 'Learning Analytics',
      icon: BarChart3,
      show: can('analytics:view_platform'),
    },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: FolderGit2, show: can('audit:view') },
    { to: '/admin/site-editor', label: 'Site Content & Links', icon: Globe, show: can('settings:manage') },
    { to: '/admin/settings', label: 'System Settings', icon: Settings, show: can('settings:manage') },
  ].filter((item) => item.show);

  const sidebar = (
    <div className="flex h-full flex-col border-r border-[#7B42F6]/30 bg-[#050816]/92 text-[#F8F7FB] backdrop-blur-2xl">
      <div className="border-b border-white/10 px-4 py-4">
        <BrandLogo
          variant="lockup"
          size="md"
          showTagline
          tagline="Admin Control Studio"
          schoolName={settings.branding.schoolName}
          customLogoUrl={settings.branding.logoUrl}
        />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Admin Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#1CB5FF]/25 to-[#7B42F6]/30 text-[#1CB5FF] border border-[#1CB5FF]/45 shadow-[0_0_24px_-8px_rgba(28,181,255,0.55)]'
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
        <NavLink
          to="/dashboard"
          className="flex items-center gap-2 rounded-xl border border-[#A98BFF]/30 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-[#F8F7FB] transition hover:border-[#1CB5FF]/50 hover:bg-white/[0.12]"
        >
          <ArrowLeft className="h-4 w-4 text-[#1CB5FF]" />
          Back to Learner LMS
        </NavLink>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{profile?.displayName}</p>
            <p className="truncate text-[11px] text-[#A98BFF]">
              {profile ? ROLE_LABELS[profile.role] : ''}
            </p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="rounded-lg p-1.5 text-[#F1EEF8]/60 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen bg-[#000000] text-[#F8F7FB]">
      <GlowingBackground />

      <aside className="relative z-20 hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 z-20 rounded-lg p-1.5 text-[#F1EEF8]/70 hover:bg-white/10"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#080c1f]/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-xl border border-white/15 bg-white/[0.06] p-2 text-white"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-bold text-white">Admin Studio</span>
          <NavLink to="/dashboard" className="text-xs font-semibold text-[#1CB5FF]">
            LMS
          </NavLink>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 animate-gz-enter">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
