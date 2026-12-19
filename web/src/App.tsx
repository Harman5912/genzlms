import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { ToastProvider } from './contexts/ToastContext';
import { AdminLayout } from './components/layout/AdminLayout';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { LearnerLayout } from './components/layout/LearnerLayout';
import { PageAccessGate, ProtectedRoute } from './components/layout/ProtectedRoute';
import { CustomPage } from './pages/lms/CustomPage';
import {
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
} from './pages/auth/AuthPages';
import { DashboardPage } from './pages/lms/DashboardPage';
import { DailyLearningPage } from './pages/lms/DailyLearningPage';
import { ExploreTopicsPage } from './pages/lms/ExploreTopicsPage';
import {
  CourseDetailPage,
  CoursesPage,
  LearningPathDetailPage,
  LearningPathsPage,
} from './pages/lms/CoursesAndPathsPages';
import { KnowledgeGraphPage } from './pages/lms/KnowledgeGraphPage';
import { MediaGalleryPage } from './pages/lms/MediaGalleryPage';
import { NodeDetailPage } from './pages/lms/NodeDetailPage';
import {
  AnnouncementsPage,
  BookmarksPage,
  MyLearningPage,
  ProfilePage,
} from './pages/lms/UserSpacePages';
import { DriveIntegrationPage } from './pages/admin/DriveIntegrationPage';
import { UploadManagerPage } from './pages/admin/UploadManagerPage';
import { NodeEditorPage } from './pages/admin/NodeEditorPage';
import { SiteContentEditorPage } from './pages/admin/SiteContentEditorPage';
import { UserManagementPage } from './pages/admin/UserManagementPage';
import {
  AdminMediaGalleryPage,
  AdminOverviewPage,
  AnnouncementsManagerPage,
  AuditLogsPage,
  CategoriesTagsPage,
  ContentManagementPage,
  CoursesAndPathsManagerPage,
  KnowledgeGraphEditorPage,
  LearningAnalyticsPage,
  ScheduledPublishingPage,
  SystemSettingsPage,
} from './pages/admin/AdminOperationsPages';

export function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <SettingsProvider>
          <AuthProvider>
            <HashRouter>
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
            </HashRouter>
          </AuthProvider>
        </SettingsProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
