import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminRoute, ContributorRoute, UserRoute } from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import DestinationsPage from './pages/DestinationsPage';
import PackagesPage from './pages/PackagesPage';
import DestinationDetailsPage from './pages/DestinationDetailsPage';
import PackageDetailsPage from './pages/PackageDetailsPage';
import RecommendationsPage from './pages/RecommendationsPage';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import NotFoundPage from './pages/NotFoundPage';

import LoginPage from './pages/LoginPage';
import AdminLoginPage from './pages/AdminLoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';

import DashboardPage from './pages/DashboardPage';
import FavoritesPage from './pages/FavoritesPage';
import BookingPage from './pages/BookingPage';
import ProfilePage from './pages/ProfilePage';

import ContributorDashboardPage from './pages/ContributorDashboardPage';
import ContributorDestinationsPage from './pages/ContributorDestinationsPage';
import ContributorPackagesPage from './pages/ContributorPackagesPage';
import DestinationFormPage from './pages/DestinationFormPage';
import PackageFormPage from './pages/PackageFormPage';

import AdminDashboardPage from './pages/AdminDashboardPage';
import ManageDestinationsPage from './pages/ManageDestinationsPage';
import ViewDestinationPage from './pages/ViewDestinationPage';
import AdminApprovalsPage from './pages/AdminApprovalsPage';
import AdminPackagesPage from './pages/AdminPackagesPage';
import ManageUsersPage from './pages/ManageUsersPage';
import ManageBookingsPage from './pages/ManageBookingsPage';
import AdminPaymentsPage from './pages/AdminPaymentsPage';
import AdminRefundsPage from './pages/AdminRefundsPage';
import AdminReviewsPage from './pages/AdminReviewsPage';
import AdminInquiriesPage from './pages/AdminInquiriesPage';
import AdminNotificationsPage from './pages/AdminNotificationsPage';
import AdminReportsPage from './pages/AdminReportsPage';
import AdminAuditLogsPage from './pages/AdminAuditLogsPage';
import AdminSettingsPage from './pages/AdminSettingsPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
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
            <Route path="/about" element={<AboutPage />} />
            <Route path="/contact" element={<ContactPage />} />

            {/* Authentication Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            {/* Traveler Protected Routes */}
            <Route path="/dashboard" element={<UserRoute><DashboardPage /></UserRoute>} />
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
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
