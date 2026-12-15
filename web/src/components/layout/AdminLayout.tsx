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

export function AdminLayout() {
  const { profile, can, logout } = useAuth();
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
    { to: '/admin/settings', label: 'System Settings', icon: Settings, show: can('settings:manage') },
  ].filter((item) => item.show);

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <div className="border-b border-slate-800 px-5 py-4">
        <p className="font-mono text-[10px] uppercase tracking-widest text-indigo-400">
          Gen Z School
        </p>
        <h2 className="font-display text-base font-bold text-white">Admin Control Panel</h2>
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
                `flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2">
        <NavLink
          to="/dashboard"
          className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Learner LMS
        </NavLink>
        <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{profile?.displayName}</p>
            <p className="truncate text-[11px] text-slate-400">
              {profile ? ROLE_LABELS[profile.role] : ''}
            </p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebar}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-xl border border-slate-200 p-2 text-slate-700"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-sm font-bold text-slate-900">Admin Panel</span>
          <NavLink to="/dashboard" className="text-xs font-medium text-indigo-600">
            LMS
          </NavLink>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
