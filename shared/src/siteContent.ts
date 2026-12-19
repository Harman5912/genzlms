export interface CustomSiteLink {
  id: string;
  label: string;
  url: string;
}

export interface FooterNavLink {
  label: string;
  to: string;
}

export interface SiteLinksSettings {
  mainWebsiteUrl: string;
  mainWebsiteLabel: string;
  linkedinUrl: string;
  instagramUrl: string;
  email: string;
  phone: string;
  location: string;
  customLinks: CustomSiteLink[];
}

export type LearnerPageKey =
  | 'dashboard'
  | 'dailyLearning'
  | 'explore'
  | 'courses'
  | 'learningPaths'
  | 'knowledgeGraph'
  | 'gallery'
  | 'myLearning'
  | 'bookmarks'
  | 'announcements'
  | 'profile';

export const BUILTIN_LEARNER_PAGES: Array<{
  key: LearnerPageKey;
  path: string;
  defaultLabel: string;
  alwaysAccessible?: boolean;
}> = [
  { key: 'dashboard', path: '/dashboard', defaultLabel: 'Dashboard' },
  { key: 'dailyLearning', path: '/daily-learning', defaultLabel: 'Daily Learning' },
  { key: 'explore', path: '/explore', defaultLabel: 'Explore Topics' },
  { key: 'courses', path: '/courses', defaultLabel: 'Courses', alwaysAccessible: true },
  { key: 'learningPaths', path: '/learning-paths', defaultLabel: 'Learning Paths' },
  { key: 'knowledgeGraph', path: '/knowledge-graph', defaultLabel: 'Knowledge Graph' },
  { key: 'gallery', path: '/gallery', defaultLabel: 'Media Gallery' },
  { key: 'myLearning', path: '/my-learning', defaultLabel: 'My Learning' },
  { key: 'bookmarks', path: '/bookmarks', defaultLabel: 'Bookmarks' },
  { key: 'announcements', path: '/announcements', defaultLabel: 'Announcements' },
  { key: 'profile', path: '/profile', defaultLabel: 'Profile', alwaysAccessible: true },
];

export type CustomPageBlockType =
  | 'text'
  | 'video'
  | 'video_section'
  | 'pdf'
  | 'image'
  | 'graph'
  | 'structure'
  | 'assignment'
  | 'links'
  | 'callout'
  | 'stats';

export type AssignmentFileType = 'ppt' | 'pdf' | 'video' | 'image' | 'doc' | 'any';

export interface CustomPageVideoItem {
  id: string;
  title: string;
  description?: string;
  transcript?: string;
  mediaId?: string;
  url?: string;
  duration?: string;
}

export type CustomPageAttachmentKind = 'video' | 'pdf' | 'ppt' | 'image' | 'doc' | 'link';

export interface CustomPageAttachment {
  id: string;
  label: string;
  kind: CustomPageAttachmentKind;
  mediaId?: string;
  url?: string;
}

export interface CustomPageStructureItem {
  id: string;
  title: string;
  description: string;
  body?: string;
  linkTo?: string;
  mediaId?: string;
  mediaType?: CustomPageAttachmentKind;
  url?: string;
  duration?: string;
  layout?: 'card' | 'split' | 'stacked';
  attachments?: CustomPageAttachment[];
}

export interface CustomPageLinkItem {
  id: string;
  label: string;
  url: string;
  description?: string;
}

export interface CustomPageStatItem {
  id: string;
  label: string;
  value: string;
}

export interface CustomPageBlock {
  id: string;
  type: CustomPageBlockType;
  title?: string;
  body?: string;
  mediaId?: string;
  url?: string;
  caption?: string;
  nodeIds?: string[];
  categoryId?: string;
  variant?: 'info' | 'warning' | 'success';
  items?: CustomPageStructureItem[];
  links?: CustomPageLinkItem[];
  stats?: CustomPageStatItem[];
  videos?: CustomPageVideoItem[];
  dueDate?: string;
  maxPoints?: number;
  allowTextAnswer?: boolean;
  allowedFileTypes?: AssignmentFileType[];
}

export interface CustomLearnerPage {
  id: string;
  label: string;
  slug: string;
  eyebrow: string;
  title: string;
  description: string;
  body: string;
  blocks?: CustomPageBlock[];
  enabled: boolean;
}

export interface SiteNavigationSettings {
  sidebarTagline: string;
  searchPlaceholder: string;
  todayFeedLabel: string;
  exploreGraphLabel: string;
  adminPanelLabel: string;
  labels: Record<LearnerPageKey, string>;
  enabledPages: Record<LearnerPageKey, boolean>;
  customPages: CustomLearnerPage[];
}

export interface SiteFooterSettings {
  description: string;
  ecosystemHeading: string;
  connectHeading: string;
  ecosystemLinks: FooterNavLink[];
  copyrightText: string;
  bottomTagline: string;
}

export interface SiteAuthCopy {
  badgeText: string;
  loginTitle: string;
  loginSubtitle: string;
  googleButtonLabel: string;
  emailPlaceholder: string;
  registerBadge: string;
  registerTitle: string;
  registerSubtitle: string;
  resetTitle: string;
  resetSubtitle: string;
}

export interface BasicPageCopy {
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle?: string;
  emptyDescription?: string;
  searchPlaceholder?: string;
}

export interface DashboardPageCopy {
  welcomePrefix: string;
  fallbackSubtitle: string;
  featuredCtaLabel: string;
  exploreCtaLabel: string;
  graphCtaLabel: string;
  snapshotHeading: string;
  continueHeading: string;
  recommendedHeading: string;
  recommendedSubheading: string;
  pathsHeading: string;
  recentVideosHeading: string;
  bookmarksHeading: string;
  emptyTitle: string;
  emptyDescription: string;
}

export interface DailyLearningPageCopy extends BasicPageCopy {
  featuredBadge: string;
  featuredCtaLabel: string;
  newVideosHeading: string;
  trendingHeading: string;
  recentlyUpdatedHeading: string;
}

export interface SitePagesCopy {
  dashboard: DashboardPageCopy;
  dailyLearning: DailyLearningPageCopy;
  explore: BasicPageCopy;
  courses: BasicPageCopy;
  learningPaths: BasicPageCopy;
  knowledgeGraph: BasicPageCopy;
  gallery: BasicPageCopy;
  myLearning: BasicPageCopy;
  bookmarks: BasicPageCopy;
  announcements: BasicPageCopy;
  profile: BasicPageCopy;
}

export interface SiteContentSettings {
  links: SiteLinksSettings;
  navigation: SiteNavigationSettings;
  footer: SiteFooterSettings;
  auth: SiteAuthCopy;
  pages: SitePagesCopy;
}

export const DEFAULT_SITE_CONTENT: SiteContentSettings = {
  links: {
    mainWebsiteUrl: 'https://nzlms.vercel.app',
    mainWebsiteLabel: 'Visit nzlms.vercel.app',
    linkedinUrl: 'https://www.linkedin.com/company/khul-kar-seekho/posts/',
    instagramUrl: 'https://www.instagram.com/genzschool.in/',
    email: 'hello@genzschool.in',
    phone: '+91 91188 86304',
    location: 'Kanpur, Uttar Pradesh, India',
    customLinks: [],
  },
  navigation: {
    sidebarTagline: 'AI & Knowledge LMS',
    searchPlaceholder: 'Search topics, videos, documents, courses, or tags...',
    todayFeedLabel: "Today's Feed",
    exploreGraphLabel: 'Explore Graph',
    adminPanelLabel: 'Admin Control Panel',
    labels: {
      dashboard: 'Dashboard',
      dailyLearning: 'Daily Learning',
      explore: 'Explore Topics',
      courses: 'Courses',
      learningPaths: 'Learning Paths',
      knowledgeGraph: 'Knowledge Graph',
      gallery: 'Media Gallery',
      myLearning: 'My Learning',
      bookmarks: 'Bookmarks',
      announcements: 'Announcements',
      profile: 'Profile',
    },
    enabledPages: {
      dashboard: true,
      dailyLearning: true,
      explore: true,
      courses: true,
      learningPaths: false,
      knowledgeGraph: false,
      gallery: false,
      myLearning: true,
      bookmarks: true,
      announcements: true,
      profile: true,
    },
    customPages: [],
  },
  footer: {
    description:
      'Practical AI learning for the real world — helping students, builders, and cohorts develop future-ready skills through structured courses, Knowledge Graphs, and Drive-backed media.',
    ecosystemHeading: 'Ecosystem',
    connectHeading: 'Connect',
    ecosystemLinks: [
      { label: 'Daily Learning Feed', to: '/daily-learning' },
      { label: 'Structured Courses', to: '/courses' },
      { label: 'Explore Topics', to: '/explore' },
      { label: 'Announcements', to: '/announcements' },
    ],
    copyrightText: '© 2026 GenZSchool — Learn Beyond Degrees. All rights reserved.',
    bottomTagline: 'Made for the next generation of AI builders',
  },
  auth: {
    badgeText: 'AI for College & Careers · Knowledge Ecosystem',
    loginTitle: 'Sign in to your workspace',
    loginSubtitle:
      'Continue with your Google account. Access is granted to invited or approved GenZSchool members.',
    googleButtonLabel: 'Continue with Google',
    emailPlaceholder: 'you@genzschool.in',
    registerBadge: 'Invitation / Approval Registration',
    registerTitle: 'Join GenZSchool',
    registerSubtitle:
      'Invited Google accounts activate automatically. Uninvited sign-ins wait for Administrator approval.',
    resetTitle: 'Reset your password',
    resetSubtitle:
      'For Google Sign-In accounts, manage your password via your Google Account. For email/password accounts, enter your address below.',
  },
  pages: {
    dashboard: {
      welcomePrefix: 'Welcome back',
      fallbackSubtitle:
        'Explore interconnected AI topics, curated courses, and private high-definition learning resources — build proof, not just certificates.',
      featuredCtaLabel: "Open Today's Featured",
      exploreCtaLabel: 'Explore Topics',
      graphCtaLabel: 'Open Knowledge Graph',
      snapshotHeading: 'Your Learning Snapshot',
      continueHeading: 'Continue Learning',
      recommendedHeading: 'Recently Published & Recommended',
      recommendedSubheading: 'Automatically synced from the GenZSchool curriculum library',
      pathsHeading: 'Suggested Learning Paths',
      recentVideosHeading: 'Recently Watched Videos',
      bookmarksHeading: 'Bookmarked Items',
      emptyTitle: 'No published topics yet',
      emptyDescription: 'Once administrators publish learning nodes, they will appear here automatically.',
    },
    dailyLearning: {
      eyebrow: 'Daily Discovery',
      title: 'Daily Learning',
      description: 'Freshly published lessons, trending topics, featured announcements, and personalized recommendations.',
      featuredBadge: "Today's Featured Topic",
      featuredCtaLabel: 'Start Featured Lesson →',
      newVideosHeading: 'Newly Published Videos',
      trendingHeading: 'Trending Learning Nodes',
      recentlyUpdatedHeading: 'Recently Updated Material',
      emptyTitle: 'No video lessons yet',
      emptyDescription: 'Published video nodes will appear here.',
    },
    explore: {
      eyebrow: 'Unified Discovery',
      title: 'Explore Topics & Search',
      description: 'Search across learning nodes, videos, documents, courses, learning paths, tags, and announcements.',
      searchPlaceholder: 'Search by topic, title, keyword, or tag...',
      emptyTitle: 'No matching learning topics',
      emptyDescription: 'Try adjusting your search keywords or clearing filters.',
    },
    courses: {
      eyebrow: 'Structured Curriculum',
      title: 'Courses',
      description: 'Multi-module courses organized from connected GenZSchool learning nodes.',
      emptyTitle: 'No published courses yet',
      emptyDescription: 'Courses created and published in the Admin Control Panel will appear here.',
    },
    learningPaths: {
      eyebrow: 'Guided Journeys',
      title: 'Learning Paths',
      description: 'Step-by-step sequences designed to take you from foundations to mastery.',
      emptyTitle: 'No learning paths published yet',
      emptyDescription: 'Administrators can compose ordered learning paths in the Admin Panel.',
    },
    knowledgeGraph: {
      eyebrow: 'Interconnected Ecosystem',
      title: 'Knowledge Graph',
      description:
        'Explore how topics, prerequisites, and practical lessons connect across GenZSchool. Click any node to inspect or jump directly into its lesson.',
      emptyTitle: 'Knowledge Graph is empty',
      emptyDescription: 'Published learning nodes and their Firestore relationships will render dynamically here.',
    },
    gallery: {
      eyebrow: 'Centralized Drive Repository',
      title: 'Media Gallery',
      description:
        'Browse approved videos, presentations, documents, audio lessons, and visual assets synced privately from Google Drive.',
      searchPlaceholder: 'Search files, descriptions, tags...',
      emptyTitle: 'No media items found',
      emptyDescription:
        'Connect Google Drive and sync or upload media through the Admin Panel to populate the gallery.',
    },
    myLearning: {
      eyebrow: 'Personal Progress',
      title: 'My Learning',
      description: 'Track your active lessons, video watch positions, and completed topics.',
      emptyTitle: 'No learning activity recorded yet',
      emptyDescription: 'Open any topic or video lesson to automatically track your learning progress.',
    },
    bookmarks: {
      eyebrow: 'Saved Library',
      title: 'Bookmarks',
      description: 'Quickly revisit your bookmarked lessons and topics.',
      emptyTitle: 'No bookmarks yet',
      emptyDescription: 'Click the bookmark icon on any topic card or lesson page to save it here.',
    },
    announcements: {
      eyebrow: 'Campus Updates',
      title: 'Announcements',
      description: 'Important notices, curriculum releases, and community updates from GenZSchool.',
      emptyTitle: 'No announcements yet',
      emptyDescription: 'Published announcements will appear here.',
    },
    profile: {
      eyebrow: 'Account Settings',
      title: 'Your Profile',
      description: 'Manage your public display details and personalized learning preferences.',
    },
  },
};

export function mergeSiteContent(partial?: DeepPartial<SiteContentSettings> | null): SiteContentSettings {
  if (!partial) {
    return DEFAULT_SITE_CONTENT;
  }

  return {
    links: {
      ...DEFAULT_SITE_CONTENT.links,
      ...(partial.links || {}),
      customLinks: Array.isArray(partial.links?.customLinks)
        ? partial.links.customLinks.filter(
            (item): item is CustomSiteLink =>
              Boolean(item && typeof item.label === 'string' && typeof item.url === 'string')
          )
        : DEFAULT_SITE_CONTENT.links.customLinks,
    },
    navigation: {
      ...DEFAULT_SITE_CONTENT.navigation,
      ...(partial.navigation || {}),
      labels: {
        ...DEFAULT_SITE_CONTENT.navigation.labels,
        ...(partial.navigation?.labels || {}),
      },
      enabledPages: {
        ...DEFAULT_SITE_CONTENT.navigation.enabledPages,
        ...(partial.navigation?.enabledPages || {}),
      },
      customPages: Array.isArray(partial.navigation?.customPages)
        ? partial.navigation.customPages.filter(
            (item): item is CustomLearnerPage =>
              Boolean(item && typeof item.id === 'string' && typeof item.slug === 'string' && typeof item.label === 'string')
          )
        : DEFAULT_SITE_CONTENT.navigation.customPages,
    },
    footer: {
      ...DEFAULT_SITE_CONTENT.footer,
      ...(partial.footer || {}),
      ecosystemLinks: Array.isArray(partial.footer?.ecosystemLinks)
        ? partial.footer.ecosystemLinks.filter(
            (item): item is FooterNavLink =>
              Boolean(item && typeof item.label === 'string' && typeof item.to === 'string')
          )
        : DEFAULT_SITE_CONTENT.footer.ecosystemLinks,
    },
    auth: {
      ...DEFAULT_SITE_CONTENT.auth,
      ...(partial.auth || {}),
    },
    pages: {
      dashboard: {
        ...DEFAULT_SITE_CONTENT.pages.dashboard,
        ...(partial.pages?.dashboard || {}),
      },
      dailyLearning: {
        ...DEFAULT_SITE_CONTENT.pages.dailyLearning,
        ...(partial.pages?.dailyLearning || {}),
      },
      explore: {
        ...DEFAULT_SITE_CONTENT.pages.explore,
        ...(partial.pages?.explore || {}),
      },
      courses: {
        ...DEFAULT_SITE_CONTENT.pages.courses,
        ...(partial.pages?.courses || {}),
      },
      learningPaths: {
        ...DEFAULT_SITE_CONTENT.pages.learningPaths,
        ...(partial.pages?.learningPaths || {}),
      },
      knowledgeGraph: {
        ...DEFAULT_SITE_CONTENT.pages.knowledgeGraph,
        ...(partial.pages?.knowledgeGraph || {}),
      },
      gallery: {
        ...DEFAULT_SITE_CONTENT.pages.gallery,
        ...(partial.pages?.gallery || {}),
      },
      myLearning: {
        ...DEFAULT_SITE_CONTENT.pages.myLearning,
        ...(partial.pages?.myLearning || {}),
      },
      bookmarks: {
        ...DEFAULT_SITE_CONTENT.pages.bookmarks,
        ...(partial.pages?.bookmarks || {}),
      },
      announcements: {
        ...DEFAULT_SITE_CONTENT.pages.announcements,
        ...(partial.pages?.announcements || {}),
      },
      profile: {
        ...DEFAULT_SITE_CONTENT.pages.profile,
        ...(partial.pages?.profile || {}),
      },
    },
  };
}

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends Array<infer U>
    ? Array<U>
    : T[P] extends object
      ? DeepPartial<T[P]>
      : T[P];
};
