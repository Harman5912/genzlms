import { useMemo } from 'react';
import { BUILTIN_LEARNER_PAGES, LearnerPageKey } from '@genz-lms/shared';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { useCourses } from './useLmsData';

export function usePageAccess() {
  const { profile, can } = useAuth();
  const { siteContent } = useSettings();
  const { courses } = useCourses(false);

  const isStaff = can('admin:access');
  const enabledPages = siteContent.navigation.enabledPages;
  const customPages = siteContent.navigation.customPages || [];

  const enrolledCourseIds = useMemo(
    () => profile?.enrolledCourseIds || [],
    [profile?.enrolledCourseIds]
  );

  const enrolledCourses = useMemo(
    () => courses.filter((c) => enrolledCourseIds.includes(c.id)),
    [courses, enrolledCourseIds]
  );

  const allowedPageKeysFromCourses = useMemo(() => {
    if (isStaff) return null; // staff sees all globally enabled pages
    if (enrolledCourses.length === 0) {
      return new Set<string>(['dashboard', 'courses', 'announcements', 'profile']);
    }
    const union = new Set<string>(['courses', 'profile']);
    for (const c of enrolledCourses) {
      if (!Array.isArray(c.allowedPages)) {
        // Legacy course without explicit page restriction allows all globally enabled pages
        return null;
      }
      for (const p of c.allowedPages) {
        union.add(p);
      }
    }
    return union;
  }, [enrolledCourses, isStaff]);

  const canAccessPage = (key: LearnerPageKey | string): boolean => {
    const builtin = BUILTIN_LEARNER_PAGES.find((p) => p.key === key);
    if (builtin) {
      if (!enabledPages[builtin.key]) return false;
      if (builtin.alwaysAccessible || isStaff) return true;
      if (allowedPageKeysFromCourses === null) return true;
      return allowedPageKeysFromCourses.has(builtin.key);
    }

    // Custom page key format: custom:<id>
    const customId = key.startsWith('custom:') ? key.slice('custom:'.length) : key;
    const custom = customPages.find((p) => p.id === customId);
    if (!custom || !custom.enabled) return false;
    if (isStaff) return true;
    if (allowedPageKeysFromCourses === null) return true;
    return allowedPageKeysFromCourses.has(`custom:${custom.id}`);
  };

  return {
    canAccessPage,
    enabledPages,
    customPages,
    enrolledCourseIds,
    enrolledCourses,
    isStaff,
  };
}
