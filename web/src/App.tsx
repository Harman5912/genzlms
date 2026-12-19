import React, { Suspense, lazy } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { ToastProvider } from './contexts/ToastContext';
import { AdminLayout } from './components/layout/AdminLayout';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { LearnerLayout } from './components/layout/LearnerLayout';
import { PageAccessGate, ProtectedRoute } from './components/layout/ProtectedRoute';
import {
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';
import { DashboardPage } from './pages/lms/DashboardPage';

// Lazy-loaded learner pages (faster initial load & smoother navigation)
const DailyLearningPage = lazy(() =>
  import('./pages/lms/DailyLearningPage').then((m) => ({ default: m.DailyLearningPage }))
);
const ExploreTopicsPage = lazy(() =>
  import('./pages/lms/ExploreTopicsPage').then((m) => ({ default: m.ExploreTopicsPage }))
);
const CoursesPage = lazy(() =>
  import('./pages/lms/CoursesAndPathsPages').then((m) => ({ default: m.CoursesPage }))
);
const CourseDetailPage = lazy(() =>
  import('./pages/lms/CoursesAndPathsPages').then((m) => ({ default: m.CourseDetailPage }))
);
const LearningPathsPage = lazy(() =>
  import('./pages/lms/CoursesAndPathsPages').then((m) => ({ default: m.LearningPathsPage }))
);
const LearningPathDetailPage = lazy(() =>
  import('./pages/lms/CoursesAndPathsPages').then((m) => ({ default: m.LearningPathDetailPage }))
);
const KnowledgeGraphPage = lazy(() =>
  import('./pages/lms/KnowledgeGraphPage').then((m) => ({ default: m.KnowledgeGraphPage }))
);
const MediaGalleryPage = lazy(() =>
  import('./pages/lms/MediaGalleryPage').then((m) => ({ default: m.MediaGalleryPage }))
);
const NodeDetailPage = lazy(() =>
  import('./pages/lms/NodeDetailPage').then((m) => ({ default: m.NodeDetailPage }))
);
const CustomPage = lazy(() =>
  import('./pages/lms/CustomPage').then((m) => ({ default: m.CustomPage }))
);
const AnnouncementsPage = lazy(() =>
  import('./pages/lms/UserSpacePages').then((m) => ({ default: m.AnnouncementsPage }))
);
const BookmarksPage = lazy(() =>
  import('./pages/lms/UserSpacePages').then((m) => ({ default: m.BookmarksPage }))
);
const MyLearningPage = lazy(() =>
  import('./pages/lms/UserSpacePages').then((m) => ({ default: m.MyLearningPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/lms/UserSpacePages').then((m) => ({ default: m.ProfilePage }))
);

// Lazy-loaded Admin Studio pages (learners never download admin code)
const DriveIntegrationPage = lazy(() =>
  import('./pages/admin/DriveIntegrationPage').then((m) => ({ default: m.DriveIntegrationPage }))
);
const UploadManagerPage = lazy(() =>
  import('./pages/admin/UploadManagerPage').then((m) => ({ default: m.UploadManagerPage }))
);
const NodeEditorPage = lazy(() =>
  import('./pages/admin/NodeEditorPage').then((m) => ({ default: m.NodeEditorPage }))
);
const SiteContentEditorPage = lazy(() =>
  import('./pages/admin/SiteContentEditorPage').then((m) => ({ default: m.SiteContentEditorPage }))
);
const UserManagementPage = lazy(() =>
  import('./pages/admin/UserManagementPage').then((m) => ({ default: m.UserManagementPage }))
);
const AdminMediaGalleryPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminMediaGalleryPage }))
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AdminOverviewPage }))
);
const AnnouncementsManagerPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AnnouncementsManagerPage }))
);
const AuditLogsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.AuditLogsPage }))
);
const CategoriesTagsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.CategoriesTagsPage }))
);
const ContentManagementPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.ContentManagementPage }))
);
const CoursesAndPathsManagerPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.CoursesAndPathsManagerPage }))
);
const KnowledgeGraphEditorPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.KnowledgeGraphEditorPage }))
);
const LearningAnalyticsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.LearningAnalyticsPage }))
);
const ScheduledPublishingPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.ScheduledPublishingPage }))
);
const SystemSettingsPage = lazy(() =>
  import('./pages/admin/AdminOperationsPages').then((m) => ({ default: m.SystemSettingsPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#7B42F6]/30 border-t-[#1CB5FF]" />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <SettingsProvider>
          <AuthProvider>
            <HashRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Public Auth Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />

                  {/* Protected Learner LMS Routes */}
                  <Route
                    element={
                      <ProtectedRoute>
                        <LearnerLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route path="/dashboard" element={<PageAccessGate pageKey="dashboard"><DashboardPage /></PageAccessGate>} />
                    <Route path="/daily-learning" element={<PageAccessGate pageKey="dailyLearning"><DailyLearningPage /></PageAccessGate>} />
                    <Route path="/explore" element={<PageAccessGate pageKey="explore"><ExploreTopicsPage /></PageAccessGate>} />
                    <Route path="/courses" element={<CoursesPage />} />
                    <Route path="/courses/:courseId" element={<CourseDetailPage />} />
                    <Route path="/learning-paths" element={<PageAccessGate pageKey="learningPaths"><LearningPathsPage /></PageAccessGate>} />
                    <Route path="/learning-paths/:pathId" element={<PageAccessGate pageKey="learningPaths"><LearningPathDetailPage /></PageAccessGate>} />
                    <Route path="/knowledge-graph" element={<PageAccessGate pageKey="knowledgeGraph"><KnowledgeGraphPage /></PageAccessGate>} />
                    <Route path="/gallery" element={<PageAccessGate pageKey="gallery"><MediaGalleryPage /></PageAccessGate>} />
                    <Route path="/my-learning" element={<PageAccessGate pageKey="myLearning"><MyLearningPage /></PageAccessGate>} />
                    <Route path="/bookmarks" element={<PageAccessGate pageKey="bookmarks"><BookmarksPage /></PageAccessGate>} />
                    <Route path="/announcements" element={<PageAccessGate pageKey="announcements"><AnnouncementsPage /></PageAccessGate>} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/node/:nodeId" element={<NodeDetailPage />} />
                    <Route path="/page/:slug" element={<CustomPage />} />
                  </Route>

                  {/* Protected Separate Admin Control Panel Routes */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute requiredPermission="admin:access">
                        <AdminLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<AdminOverviewPage />} />
                    <Route
                      path="users"
                      element={
                        <ProtectedRoute requiredPermission="users:view">
                          <UserManagementPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="content"
                      element={
                        <ProtectedRoute requiredPermission="content:edit">
                          <ContentManagementPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="nodes/new"
                      element={
                        <ProtectedRoute requiredPermission="content:create">
                          <NodeEditorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="nodes/:nodeId"
                      element={
                        <ProtectedRoute requiredPermission="content:edit">
                          <NodeEditorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="graph-editor"
                      element={
                        <ProtectedRoute requiredPermission="content:manage_relationships">
                          <KnowledgeGraphEditorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="courses-paths"
                      element={
                        <ProtectedRoute requiredPermission="courses:manage">
                          <CoursesAndPathsManagerPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="media"
                      element={
                        <ProtectedRoute requiredPermission="media:upload">
                          <AdminMediaGalleryPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="uploads"
                      element={
                        <ProtectedRoute requiredPermission="media:upload">
                          <UploadManagerPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="drive"
                      element={
                        <ProtectedRoute requiredPermission="media:upload">
                          <DriveIntegrationPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="categories"
                      element={
                        <ProtectedRoute requiredPermission="categories:manage">
                          <CategoriesTagsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="announcements"
                      element={
                        <ProtectedRoute requiredPermission="announcements:manage">
                          <AnnouncementsManagerPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="scheduled"
                      element={
                        <ProtectedRoute requiredPermission="content:publish">
                          <ScheduledPublishingPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="analytics"
                      element={
                        <ProtectedRoute requiredPermission="analytics:view_platform">
                          <LearningAnalyticsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="audit-logs"
                      element={
                        <ProtectedRoute requiredPermission="audit:view">
                          <AuditLogsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="site-editor"
                      element={
                        <ProtectedRoute requiredPermission="settings:manage">
                          <SiteContentEditorPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="settings"
                      element={
                        <ProtectedRoute requiredPermission="settings:manage">
                          <SystemSettingsPage />
                        </ProtectedRoute>
                      }
                    />
                  </Route>

                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </Routes>
              </Suspense>
            </HashRouter>
          </AuthProvider>
        </SettingsProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
