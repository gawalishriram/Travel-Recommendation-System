import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function UserLayout({
  title = 'User Dashboard',
  subtitle = 'Explore and book your next dream vacation',
  children,
}) {
  const { user, isUserAuthenticated, logoutUser } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const userName = user?.name || 'Traveler';
  const initials = (() => {
    const parts = userName.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.substring(0, 2) || 'U').toUpperCase();
  })();

  const handleLogout = () => {
    logoutUser();
    navigate('/login', { replace: true });
  };

  return (
    <div>
      <aside className={`sidebar ${sidebarOpen ? 'active' : ''}`} id="userSidebar">
        <div className="logo justify-content-between">
          <Link to="/" className="d-flex align-items-center gap-2 text-white text-decoration-none">
            <div className="logo-icon-box">
              <i className="fa-solid fa-earth-americas" />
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

        <NavLink to="/" end onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-house" />
          <span>Home Portal</span>
        </NavLink>

        <NavLink to="/dashboard" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-gauge-high" />
          <span>Dashboard</span>
        </NavLink>

        <NavLink to="/recommendations" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-wand-magic-sparkles" />
          <span>AI Discover</span>
        </NavLink>

        <NavLink to="/favorites" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-heart" />
          <span>My Favorites</span>
        </NavLink>

        <NavLink to="/booking" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-ticket" />
          <span>My Bookings</span>
        </NavLink>

        <NavLink to="/profile" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-circle-user" />
          <span>My Profile</span>
        </NavLink>

        {isUserAuthenticated && (
          <button type="button" className="sidebar-logout-btn" onClick={handleLogout}>
            <i className="fa-solid fa-right-from-bracket" />
            <span>Logout</span>
          </button>
        )}
      </aside>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <div className="main">
        <header className="topbar">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle Navigation"
            >
              <i className="fa-solid fa-bars" />
            </button>
            <div>
              <h3 className="mb-0 fw-bold fs-4 text-dark">{title}</h3>
              <small className="text-muted">{subtitle}</small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {isUserAuthenticated ? (
              <>
                <Link
                  to="/"
                  className="btn btn-outline-secondary btn-sm rounded-pill px-3 d-none d-md-inline-flex align-items-center gap-1"
                >
                  <i className="fa-solid fa-house" />
                  <span>Home</span>
                </Link>

                <Link
                  to="/profile"
                  className="text-decoration-none shadow-sm"
                  style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: '30px',
                    padding: '6px 14px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span
                    className="d-inline-flex align-items-center justify-content-center text-white fw-bold"
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #2563eb, #3b82f6)',
                      fontSize: '12px',
                    }}
                  >
                    {initials}
                  </span>
                  <span className="fw-semibold text-dark" style={{ fontSize: '14px' }}>
                    {userName}
                  </span>
                </Link>

                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm rounded-pill px-3 d-flex align-items-center gap-1"
                  onClick={handleLogout}
                >
                  <i className="fa-solid fa-right-from-bracket" />
                  <span className="d-none d-sm-inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/"
                  className="btn btn-outline-secondary btn-sm rounded-pill px-3 d-none d-md-inline-flex align-items-center gap-1"
                >
                  <i className="fa-solid fa-house" /> Home
                </Link>
                <Link to="/login" className="btn btn-outline-primary btn-sm rounded-pill px-3 fw-bold">
                  <i className="fa-solid fa-right-to-bracket me-1" /> Login
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm rounded-pill px-3 fw-bold">
                  <i className="fa-solid fa-user-plus me-1" /> Register
                </Link>
              </>
            )}
          </div>
        </header>

        <main className="dashboard-page">{children}</main>

        <footer className="admin-footer">
          <h6 className="fw-bold text-dark mb-1">
            <i className="fa-solid fa-earth-americas text-primary me-2" />
            TravelAI — Smart Travel Recommendation Platform
          </h6>
          <p className="small mb-0">© 2026 TravelAI. Crafted for seamless travel discovery.</p>
        </footer>
      </div>
    </div>
  );
}
