import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import LanguageSelector from './LanguageSelector';
import MobileBottomNav from './MobileBottomNav';
import NotificationBell from './NotificationBell';

export default function UserLayout({
  title = 'Traveler Portal',
  subtitle = 'Discover destinations, save wishlists, and manage your bookings',
  children,
}) {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  const handleToggleSidebar = () => {
    if (window.innerWidth <= 1024) {
      setSidebarOpen((v) => !v);
    } else {
      setDesktopCollapsed((v) => !v);
    }
  };

  const handleLogout = () => {
    setSidebarOpen(false);
    logoutUser();
    navigate('/login', { replace: true });
  };

  return (
    <div className="role-traveler has-mobile-bottom-nav">
      <aside
        className={`sidebar ${sidebarOpen ? 'active' : ''} ${desktopCollapsed ? 'desktop-collapsed' : ''}`}
        id="userSidebar"
        aria-label="Traveler Navigation"
      >
        <div className="logo justify-content-between">
          <Link to="/home" className="d-flex align-items-center gap-2 text-decoration-none">
            <div className="logo-icon-box">
              <i className="fa-solid fa-plane-departure" />
            </div>
            <div>
              <h2>TravelAI</h2>
              <span className="role-sidebar-badge">Traveler Portal</span>
            </div>
          </Link>
          <button
            type="button"
            className="btn btn-link p-1 role-close-btn"
            onClick={() => {
              if (window.innerWidth <= 1024) setSidebarOpen(false);
              else setDesktopCollapsed(true);
            }}
            aria-label="Close Sidebar"
          >
            <i className="fa-solid fa-xmark fs-5" />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Traveler navigation">
        <div className="sidebar-section-label">Explore</div>
        <NavLink to="/home" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-house" />
          <span>Home</span>
        </NavLink>

        <NavLink to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-gauge" />
          <span>My Dashboard</span>
        </NavLink>

        <NavLink to="/destinations" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-compass" />
          <span>Explore Destinations</span>
        </NavLink>

        <NavLink to="/packages" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-suitcase-rolling" />
          <span>Travel Packages</span>
        </NavLink>

        <div className="sidebar-section-label">My Trips</div>
        <NavLink to="/trip-finder" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-wand-magic-sparkles" />
          <span>Trip Finder</span>
        </NavLink>

        <NavLink to="/trip-planner" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-route" />
          <span>Trip Planner</span>
        </NavLink>

        <NavLink to="/wishlist" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-heart" />
          <span>Wishlist</span>
        </NavLink>

        <NavLink to="/bookings" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-ticket" />
          <span>Bookings &amp; Payments</span>
        </NavLink>

        <div className="sidebar-section-label">Account &amp; Help</div>
        <NavLink to="/profile" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user" />
          <span>My Profile</span>
        </NavLink>

        <NavLink to="/contact" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-headset" />
          <span>Support &amp; Inquiries</span>
        </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <i className="fa-solid fa-right-from-bracket" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <div className={`main ${desktopCollapsed ? 'sidebar-collapsed' : ''}`}>
        <header className="topbar">
          <div className="d-flex align-items-center gap-2 gap-sm-3 min-w-0 flex-grow-1">
            <button
              type="button"
              className="menu-btn admin-menu-btn flex-shrink-0"
              onClick={handleToggleSidebar}
              aria-label="Toggle Navigation"
              aria-expanded={sidebarOpen}
            >
              <i className="fa-solid fa-bars" />
            </button>
            <div className="min-w-0">
              <h3 className="mb-0 fw-bold fs-5 text-dark text-truncate">{title}</h3>
              <small className="text-muted d-none d-sm-block text-truncate">{subtitle}</small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <LanguageSelector compact />
            <NotificationBell token={user?.token} />
            <Link
              to="/"
              className="btn btn-outline-secondary btn-sm rounded-pill px-3 d-none d-md-inline-flex align-items-center"
            >
              <i className="fa-solid fa-globe me-1" /> Public Home
            </Link>
            <Link
              to="/profile"
              className="d-inline-flex align-items-center gap-2 px-2 py-1 rounded-pill bg-light border text-dark text-decoration-none"
            >
              <Avatar name={user?.name || 'Traveler'} imageUrl={user?.profileImageUrl} size={28} />
              <span className="small fw-semibold d-none d-sm-inline pe-1">
                {user?.name || 'Traveler'}
              </span>
            </Link>
          </div>
        </header>

        <main className="dashboard-page">{children}</main>

        <footer className="admin-footer">
          <p className="small mb-0">© 2026 TravelAI — Intelligent Travel Discovery &amp; Booking Platform</p>
        </footer>
      </div>

      <MobileBottomNav />
    </div>
  );
}
