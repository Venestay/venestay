import React, { Suspense, lazy, useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import Home from '@/pages/Home';
import { Toaster } from 'sonner';
import { useBookingManager } from '@/features/bookings/hooks/use-booking-manager';
import { useDatabaseSeeder } from '@/lib/hooks/use-database-seeder';
import ErrorBoundary from '@/components/ui/ErrorBoundary';
import { ChatNotificationProvider } from '@/features/bookings/hooks/useChatNotifications';
import { usePresence } from '@/features/bookings/hooks/usePresence';

// 🚀 CODE SPLITTING: Lazy Load de componentes pesados
const AdminDashboard = lazy(
  () => import('@/features/dashboard/components/AdminDashboard')
);
const CheckoutPage = lazy(
  () => import('@/features/bookings/components/checkout/CheckoutPage')
);
const HostGuide = lazy(() => import('@/pages/HostGuide'));
const ListingDetail = lazy(() => import('@/features/listings/components/ListingDetail'));
const ProfileSettings = lazy(() => import('@/features/auth/components/ProfileSettings'));
const MyTrips = lazy(() => import('@/features/bookings/components/MyTrips'));
const AuthAction = lazy(() => import('@/pages/AuthAction'));
const PrivacyPolicyPage = lazy(() => import('@/pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('@/pages/TermsPage'));
const HostCalendarPage = lazy(() => import('@/pages/HostCalendarPage'));
const PublicMapPage = lazy(() => import('@/pages/PublicMapPage'));
const ReviewShortLinkRedirect = lazy(() => import('@/pages/ReviewShortLinkRedirect'));

const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
};

const App: React.FC = () => {
  useBookingManager();
  useDatabaseSeeder();
  usePresence();

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ChatNotificationProvider>
        <ScrollToTop />
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-gray-50">
            <div className="border-brand-500 h-12 w-12 animate-spin rounded-full border-4 border-t-transparent"></div>
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/host-guide" element={<HostGuide />} />
          <Route path="/privacidad" element={<PrivacyPolicyPage />} />
          <Route path="/terminos" element={<TermsPage />} />
          <Route path="/cookies" element={<PrivacyPolicyPage />} />
          <Route path="/mapa" element={<PublicMapPage />} />
          <Route path="/map" element={<PublicMapPage />} />
          <Route
            path="/publicar-espacio"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/nueva-propiedad"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/mis-propiedades"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route path="/listing/:id" element={<ListingDetail />} />
          <Route path="/listings/:id" element={<ListingDetail />} />
          <Route path="/r/:token" element={<ReviewShortLinkRedirect />} />

          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/checkout/:bookingId" element={<CheckoutPage />} />
          <Route
            path="/mis-viajes"
            element={
              <ProtectedRoute>
                <MyTrips />
              </ProtectedRoute>
            }
          />
          <Route
            path="/mi-pasaporte"
            element={
              <ProtectedRoute>
                <ProfileSettings />
              </ProtectedRoute>
            }
          />
          <Route path="/auth/action" element={<AuthAction />} />
          <Route path="/anfitrion/calendario/:id" element={<HostCalendarPage />} />
        </Routes>
      </Suspense>
      <Toaster position="top-right" richColors />
      </ChatNotificationProvider>
    </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;






