import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';
import { AdminRoute, ContributorRoute, UserRoute } from './components/ProtectedRoute';

const HomePage = lazy(() => import('./pages/HomePage'));
const DestinationsPage = lazy(() => import('./pages/DestinationsPage'));
const PackagesPage = lazy(() => import('./pages/PackagesPage'));
const DestinationDetailsPage = lazy(() => import('./pages/DestinationDetailsPage'));
const PackageDetailsPage = lazy(() => import('./pages/PackageDetailsPage'));
const RecommendationsPage = lazy(() => import('./pages/RecommendationsPage'));
const TripPlannerPage = lazy(() => import('./pages/TripPlannerPage'));
const SharedItineraryPage = lazy(() => import('./pages/SharedItineraryPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const LoginPage = lazy(() => import('./pages/LoginPage'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));

const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'));
const BookingPage = lazy(() => import('./pages/BookingPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

const ContributorDashboardPage = lazy(() => import('./pages/ContributorDashboardPage'));
const ContributorDestinationsPage = lazy(() => import('./pages/ContributorDestinationsPage'));
const ContributorPackagesPage = lazy(() => import('./pages/ContributorPackagesPage'));
const ContributorVideosPage = lazy(() => import('./pages/ContributorVideosPage'));
const DestinationFormPage = lazy(() => import('./pages/DestinationFormPage'));
const PackageFormPage = lazy(() => import('./pages/PackageFormPage'));

const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const ManageDestinationsPage = lazy(() => import('./pages/ManageDestinationsPage'));
const ViewDestinationPage = lazy(() => import('./pages/ViewDestinationPage'));
const AdminApprovalsPage = lazy(() => import('./pages/AdminApprovalsPage'));
const AdminVideoModerationPage = lazy(() => import('./pages/AdminVideoModerationPage'));
const AdminPackagesPage = lazy(() => import('./pages/AdminPackagesPage'));
const ManageUsersPage = lazy(() => import('./pages/ManageUsersPage'));
const ManageBookingsPage = lazy(() => import('./pages/ManageBookingsPage'));
const AdminPaymentsPage = lazy(() => import('./pages/AdminPaymentsPage'));
const AdminRefundsPage = lazy(() => import('./pages/AdminRefundsPage'));
const AdminReviewsPage = lazy(() => import('./pages/AdminReviewsPage'));
const AdminInquiriesPage = lazy(() => import('./pages/AdminInquiriesPage'));
const AdminNotificationsPage = lazy(() => import('./pages/AdminNotificationsPage'));
const AdminReportsPage = lazy(() => import('./pages/AdminReportsPage'));
const AdminAuditLogsPage = lazy(() => import('./pages/AdminAuditLogsPage'));
const AdminSettingsPage = lazy(() => import('./pages/AdminSettingsPage'));

function RouteLoader() {
  return (
    <div className="min-vh-100 d-flex flex-column align-items-center justify-content-center bg-light">
      <div className="spinner-border text-primary mb-2" role="status" />
      <span className="text-muted small fw-semibold">Loading TravelAI...</span>
    </div>
  );
}

function RouteMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const privatePrefixes = [
      '/admin',
      '/contributor',
      '/dashboard',
      '/favorites',
      '/wishlist',
      '/bookings',
      '/profile',
      '/trip-planner',
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
    ];
    const isPrivate = privatePrefixes.some((p) => pathname.startsWith(p));
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', isPrivate ? 'noindex, nofollow' : 'index, follow');

    const titles = {
      '/': 'TravelAI | Discover Your Next Adventure',
      '/home': 'TravelAI | Traveler Home',
      '/destinations': 'Explore Destinations | TravelAI',
      '/packages': 'Travel Packages | TravelAI',
      '/trip-finder': 'Smart Trip Finder | TravelAI',
      '/recommendations': 'Recommendations | TravelAI',
      '/about': 'About TravelAI',
      '/contact': 'Contact TravelAI',
      '/login': 'Sign In | TravelAI',
      '/admin/login': 'Admin Portal | TravelAI',
      '/register': 'Create Account | TravelAI',
      '/dashboard': 'Traveler Dashboard | TravelAI',
      '/contributor/dashboard': 'Contributor Dashboard | TravelAI',
      '/admin/dashboard': 'Admin Dashboard | TravelAI',
    };
    if (titles[pathname]) {
      document.title = titles[pathname];
    }
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <RouteMeta />
            <Suspense fallback={<RouteLoader />}>
            <Routes>
              {/* Public & Adaptive Discovery Routes */}
              <Route path="/" element={<HomePage publicHome />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/destinations" element={<DestinationsPage />} />
              <Route path="/destinations/:id" element={<DestinationDetailsPage />} />
              <Route path="/packages" element={<PackagesPage />} />
              <Route path="/packages/:id" element={<PackageDetailsPage />} />
              <Route path="/trip-finder" element={<RecommendationsPage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/trips/share/:shareToken" element={<SharedItineraryPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />

              {/* Authentication Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/contributor/login" element={<LoginPage defaultRole="CONTRIBUTOR" />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/contributor/register" element={<RegisterPage defaultRole="CONTRIBUTOR" />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/contributor/forgot-password" element={<ForgotPasswordPage defaultPortal="contributor" />} />
              <Route path="/admin/forgot-password" element={<ForgotPasswordPage defaultPortal="admin" />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/contributor/reset-password" element={<ResetPasswordPage defaultPortal="contributor" />} />
              <Route path="/admin/reset-password" element={<ResetPasswordPage defaultPortal="admin" />} />

              {/* Traveler Protected Routes */}
              <Route path="/dashboard" element={<UserRoute><DashboardPage /></UserRoute>} />
              <Route path="/trip-planner" element={<UserRoute><TripPlannerPage /></UserRoute>} />
              <Route path="/wishlist" element={<UserRoute><FavoritesPage /></UserRoute>} />
              <Route path="/favorites" element={<UserRoute><FavoritesPage /></UserRoute>} />
              <Route path="/bookings" element={<UserRoute><BookingPage /></UserRoute>} />
              <Route path="/booking" element={<UserRoute><BookingPage /></UserRoute>} />
              <Route path="/profile" element={<UserRoute><ProfilePage mode="USER" /></UserRoute>} />

              {/* Contributor Protected Routes */}
              <Route path="/contributor/dashboard" element={<ContributorRoute><ContributorDashboardPage /></ContributorRoute>} />
              <Route path="/contributor/destinations" element={<ContributorRoute><ContributorDestinationsPage /></ContributorRoute>} />
              <Route path="/contributor/destinations/add" element={<ContributorRoute><DestinationFormPage mode="CONTRIBUTOR" /></ContributorRoute>} />
              <Route path="/contributor/destinations/edit/:id" element={<ContributorRoute><DestinationFormPage mode="CONTRIBUTOR" /></ContributorRoute>} />
              <Route path="/contributor/packages" element={<ContributorRoute><ContributorPackagesPage /></ContributorRoute>} />
              <Route path="/contributor/packages/add" element={<ContributorRoute><PackageFormPage mode="CONTRIBUTOR" /></ContributorRoute>} />
              <Route path="/contributor/packages/edit/:id" element={<ContributorRoute><PackageFormPage mode="CONTRIBUTOR" /></ContributorRoute>} />
              <Route path="/contributor/videos" element={<ContributorRoute><ContributorVideosPage /></ContributorRoute>} />
              <Route path="/contributor/approvals/:status" element={<ContributorRoute><ContributorDestinationsPage approvalsView /></ContributorRoute>} />
              <Route path="/contributor/profile" element={<ContributorRoute><ProfilePage mode="CONTRIBUTOR" /></ContributorRoute>} />

              {/* Admin Protected Routes */}
              <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
              <Route path="/admin/users" element={<AdminRoute><ManageUsersPage roleFilter="ROLE_USER" /></AdminRoute>} />
              <Route path="/admin/contributors" element={<AdminRoute><ManageUsersPage roleFilter="ROLE_CONTRIBUTOR" /></AdminRoute>} />
              <Route path="/admin/destinations" element={<AdminRoute><ManageDestinationsPage /></AdminRoute>} />
              <Route path="/admin/destinations/add" element={<AdminRoute><DestinationFormPage mode="ADMIN" /></AdminRoute>} />
              <Route path="/admin/destinations/edit/:id" element={<AdminRoute><DestinationFormPage mode="ADMIN" /></AdminRoute>} />
              <Route path="/admin/destinations/view/:id" element={<AdminRoute><ViewDestinationPage /></AdminRoute>} />
              <Route path="/admin/approvals/destinations" element={<AdminRoute><AdminApprovalsPage type="DESTINATIONS" /></AdminRoute>} />
              <Route path="/admin/packages" element={<AdminRoute><AdminPackagesPage /></AdminRoute>} />
              <Route path="/admin/packages/add" element={<AdminRoute><PackageFormPage mode="ADMIN" /></AdminRoute>} />
              <Route path="/admin/packages/edit/:id" element={<AdminRoute><PackageFormPage mode="ADMIN" /></AdminRoute>} />
              <Route path="/admin/approvals/packages" element={<AdminRoute><AdminApprovalsPage type="PACKAGES" /></AdminRoute>} />
              <Route path="/admin/approvals/videos" element={<AdminRoute><AdminVideoModerationPage /></AdminRoute>} />
              <Route path="/admin/bookings" element={<AdminRoute><ManageBookingsPage /></AdminRoute>} />
              <Route path="/admin/payments" element={<AdminRoute><AdminPaymentsPage /></AdminRoute>} />
              <Route path="/admin/refunds" element={<AdminRoute><AdminRefundsPage /></AdminRoute>} />
              <Route path="/admin/reviews" element={<AdminRoute><AdminReviewsPage /></AdminRoute>} />
              <Route path="/admin/inquiries" element={<AdminRoute><AdminInquiriesPage /></AdminRoute>} />
              <Route path="/admin/notifications" element={<AdminRoute><AdminNotificationsPage /></AdminRoute>} />
              <Route path="/admin/reports" element={<AdminRoute><AdminReportsPage /></AdminRoute>} />
              <Route path="/admin/audit-logs" element={<AdminRoute><AdminAuditLogsPage /></AdminRoute>} />
              <Route path="/admin/settings" element={<AdminRoute><AdminSettingsPage /></AdminRoute>} />
              <Route path="/admin/profile" element={<AdminRoute><ProfilePage mode="ADMIN" /></AdminRoute>} />

              {/* Fallback */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </LanguageProvider>
  );
}
