import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AdminRoute, UserRoute } from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';

import DashboardPage from './pages/DashboardPage';
import RecommendationsPage from './pages/RecommendationsPage';
import DestinationDetailsPage from './pages/DestinationDetailsPage';
import FavoritesPage from './pages/FavoritesPage';
import BookingPage from './pages/BookingPage';
import ProfilePage from './pages/ProfilePage';

import AdminDashboardPage from './pages/AdminDashboardPage';
import ManageDestinationsPage from './pages/ManageDestinationsPage';
import AddDestinationPage from './pages/AddDestinationPage';
import EditDestinationPage from './pages/EditDestinationPage';
import ViewDestinationPage from './pages/ViewDestinationPage';
import ManageUsersPage from './pages/ManageUsersPage';
import ManageBookingsPage from './pages/ManageBookingsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<LoginPage defaultRole="ADMIN" />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/recommendations" element={<RecommendationsPage />} />

          {/* User Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <UserRoute>
                <DashboardPage />
              </UserRoute>
            }
          />
          <Route
            path="/destinations/:id"
            element={
              <UserRoute>
                <DestinationDetailsPage />
              </UserRoute>
            }
          />
          <Route
            path="/favorites"
            element={
              <UserRoute>
                <FavoritesPage />
              </UserRoute>
            }
          />
          <Route
            path="/booking"
            element={
              <UserRoute>
                <BookingPage />
              </UserRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <UserRoute>
                <ProfilePage />
              </UserRoute>
            }
          />

          {/* Admin Protected Routes */}
          <Route
            path="/admin/dashboard"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/destinations"
            element={
              <AdminRoute>
                <ManageDestinationsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/destinations/add"
            element={
              <AdminRoute>
                <AddDestinationPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/destinations/edit/:id"
            element={
              <AdminRoute>
                <EditDestinationPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/destinations/view/:id"
            element={
              <AdminRoute>
                <ViewDestinationPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <AdminRoute>
                <ManageUsersPage />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/bookings"
            element={
              <AdminRoute>
                <ManageBookingsPage />
              </AdminRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
