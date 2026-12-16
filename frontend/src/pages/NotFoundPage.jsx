import { Link } from 'react-router-dom';
import PublicFooter from '../components/PublicFooter';
import PublicNavbar from '../components/PublicNavbar';
import { useAuth } from '../context/AuthContext';

export default function NotFoundPage() {
  const { isUserAuthenticated, isContributorAuthenticated, isAdminAuthenticated } = useAuth();

  const primaryAction = isAdminAuthenticated
    ? { to: '/admin/dashboard', label: 'Go to Admin Dashboard' }
    : isContributorAuthenticated
    ? { to: '/contributor/dashboard', label: 'Go to Contributor Dashboard' }
    : isUserAuthenticated
    ? { to: '/dashboard', label: 'Go to My Dashboard' }
    : { to: '/', label: 'Back to Home' };

  return (
    <div className="bg-light min-vh-100 d-flex flex-column">
      <PublicNavbar />
      <main className="container py-5 flex-grow-1 d-flex align-items-center justify-content-center">
        <div className="bg-white rounded-4 border p-5 text-center shadow-sm" style={{ maxWidth: 520 }}>
          <div className="text-primary mb-3" style={{ fontSize: '3rem' }}>
            <i className="fa-solid fa-map-signs" />
          </div>
          <h2 className="fw-bold mb-2">Page Not Found</h2>
          <p className="text-muted mb-4">
            The page you requested does not exist or may have moved.
          </p>
          <div className="d-flex justify-content-center gap-2 flex-wrap">
            <Link to={primaryAction.to} className="btn btn-primary rounded-pill px-4">
              {primaryAction.label}
            </Link>
            <Link to="/destinations" className="btn btn-outline-primary rounded-pill px-4">
              Explore Destinations
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
