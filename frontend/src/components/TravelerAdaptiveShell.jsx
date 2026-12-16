import { useAuth } from '../context/AuthContext';
import PublicFooter from './PublicFooter';
import PublicNavbar from './PublicNavbar';
import UserLayout from './UserLayout';

/**
 * Keeps authenticated Travelers inside their dashboard shell (sidebar + topbar + bottom nav)
 * across discovery routes (/home, /destinations, /packages, /trip-finder), while rendering
 * PublicNavbar + PublicFooter for guests, contributors, and admins.
 */
export default function TravelerAdaptiveShell({
  title,
  subtitle,
  forcePublic = false,
  children,
}) {
  const { isUserAuthenticated } = useAuth();

  if (isUserAuthenticated && !forcePublic) {
    return (
      <UserLayout title={title} subtitle={subtitle}>
        {children}
      </UserLayout>
    );
  }

  return (
    <div className="bg-light min-vh-100 d-flex flex-column">
      <PublicNavbar />
      <main className="flex-grow-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
