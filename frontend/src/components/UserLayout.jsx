import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import MobileBottomNav from './MobileBottomNav';
import NotificationBell from './NotificationBell';

export default function UserLayout({
  title = 'Traveler Portal',
  subtitle = 'Discover destinations, save wishlists, and manage your bookings',
  children,
}) {
  const { user, logoutUser } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logoutUser();
    navigate('/login', { replace: true });
  };

  return (
    <div className="has-mobile-bottom-nav">
      <aside className={`sidebar ${sidebarOpen ? 'active' : ''}`} id="userSidebar">
        <div className="logo justify-content-between">
          <Link to="/home" className="d-flex align-items-center gap-2 text-white text-decoration-none">
            <div className="logo-icon-box">
              <i className="fa-solid fa-plane-departure" />
            </div>
            <h2>TravelAI</h2>
          </Link>
          <button
            type="button"
            className="btn btn-link text-white d-lg-none p-1"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close Sidebar"
          >
            <i className="fa-solid fa-xmark fs-5" />
          </button>
        </div>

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

        <NavLink to="/trip-finder" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-wand-magic-sparkles" />
          <span>Trip Finder</span>
        </NavLink>

        <NavLink to="/wishlist" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-heart" />
          <span>Wishlist</span>
        </NavLink>

        <NavLink to="/bookings" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-ticket" />
          <span>Bookings &amp; Payments</span>
        </NavLink>

        <NavLink to="/profile" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user" />
          <span>My Profile</span>
        </NavLink>

        <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
          <i className="fa-solid fa-right-from-bracket" />
          <span>Logout</span>
        </button>
      </aside>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <div className="main">
        <header className="topbar">
          <div className="d-flex align-items-center gap-2 gap-sm-3 min-w-0 flex-grow-1">
            <button
              type="button"
              className="menu-btn flex-shrink-0"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle Navigation"
            >
              <i className="fa-solid fa-bars" />
            </button>
            <div className="min-w-0">
              <h3 className="mb-0 fw-bold fs-5 text-dark text-truncate">{title}</h3>
              <small className="text-muted d-none d-sm-block text-truncate">{subtitle}</small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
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
