import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SubscriptionProvider } from './context/SubscriptionContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import ErrorBoundary from './components/common/ErrorBoundary';
import { Card, Skeleton } from './components/common/UIPrimitives';

const HomePage = lazy(() => import('./pages/HomePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const UploadHubPage = lazy(() => import('./pages/UploadHubPage'));
const UploadFormPage = lazy(() => import('./pages/UploadFormPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ArticleDetailPage = lazy(() => import('./pages/ArticleDetailPage'));
const JournalViewPage = lazy(() => import('./pages/JournalViewPage'));

function RouteLoadingFallback() {
  return (
    <div className="flex-1 max-w-5xl mx-auto px-4 sm:px-8 py-10 w-full space-y-6">
      <Skeleton className="w-48 h-8" />
      <Card className="p-6 sm:p-8 space-y-4">
        <Skeleton className="w-3/4 h-6" />
        <Skeleton className="w-full h-24" />
        <div className="flex gap-3 pt-2">
          <Skeleton className="w-28 h-8" />
          <Skeleton className="w-28 h-8" />
        </div>
      </Card>
    </div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div key={location.pathname} className="route-fade-stage flex-1 flex flex-col">
      <ErrorBoundary>
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes location={location}>
            <Route path="/" element={<Navigate to="/home" replace />} />
            <Route path="/home" element={<AppShell><HomePage /></AppShell>} />
            <Route path="/login" element={<AppShell showMenu={false}><LoginPage /></AppShell>} />
            <Route path="/register" element={<AppShell showMenu={false}><RegisterPage /></AppShell>} />
            <Route path="/search" element={<AppShell><SearchPage /></AppShell>} />
            <Route path="/article/:id" element={<AppShell><ArticleDetailPage /></AppShell>} />
            <Route path="/view/:id" element={<AppShell><JournalViewPage /></AppShell>} />

            {/* Protected Routes */}
            <Route
              path="/upload"
              element={
                <ProtectedRoute>
                  <AppShell><UploadHubPage /></AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/upload-form"
              element={
                <ProtectedRoute>
                  <AppShell><UploadFormPage /></AppShell>
                </ProtectedRoute>
              }
            />
            <Route
              path="/history"
              element={
                <ProtectedRoute>
                  <AppShell><HistoryPage /></AppShell>
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/home" replace />} />
          </Routes>
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SubscriptionProvider>
        <div className="app-boot-shell min-h-screen flex flex-col">
          <AnimatedRoutes />
        </div>
      </SubscriptionProvider>
    </AuthProvider>
  );
}
