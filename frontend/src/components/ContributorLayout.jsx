import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import LanguageSelector from './LanguageSelector';
import NotificationBell from './NotificationBell';

export default function ContributorLayout({
  title = 'Contributor Studio',
  subtitle = 'Submit destinations & craft travel packages for approval',
  children,
}) {
  const { contributor, logoutContributor } = useAuth();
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
    logoutContributor();
    navigate('/login?role=contributor', { replace: true });
  };

  return (
    <div className="role-contributor">
      <aside
        className={`sidebar ${sidebarOpen ? 'active' : ''} ${desktopCollapsed ? 'desktop-collapsed' : ''}`}
        id="contributorSidebar"
        aria-label="Contributor Navigation"
      >
        <div className="logo justify-content-between">
          <Link to="/" className="d-flex align-items-center gap-2 text-white text-decoration-none">
            <div className="logo-icon-box">
              <i className="fa-solid fa-compass-drafting" />
            </div>
            <div>
              <h2>TravelAI</h2>
              <span className="role-sidebar-badge">Creator Studio</span>
            </div>
          </Link>
          <button
            type="button"
            className="btn btn-link text-white p-1"
            onClick={() => {
              if (window.innerWidth <= 1024) setSidebarOpen(false);
              else setDesktopCollapsed(true);
            }}
            aria-label="Close Sidebar"
          >
            <i className="fa-solid fa-xmark fs-5" />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Contributor navigation">
        <div className="sidebar-section-label">Studio</div>
        <NavLink to="/contributor/dashboard" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-gauge" />
          <span>Dashboard</span>
        </NavLink>

        <NavLink to="/contributor/destinations/add" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-map-pin" />
          <span>Add Destination</span>
        </NavLink>

        <NavLink to="/contributor/destinations" end onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-earth-asia" />
          <span>My Destinations</span>
        </NavLink>

        <NavLink to="/contributor/packages/add" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-suitcase-rolling" />
          <span>Add Travel Package</span>
        </NavLink>

        <NavLink to="/contributor/packages" end onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-boxes-stacked" />
          <span>My Packages</span>
        </NavLink>

        <NavLink to="/contributor/videos" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-film" />
          <span>Destination Videos</span>
        </NavLink>

        <div className="sidebar-section-label">Submission Status</div>
        <NavLink to="/contributor/approvals/pending" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-hourglass-half" />
          <span>Pending Approvals</span>
        </NavLink>

        <NavLink to="/contributor/approvals/approved" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-circle-check" />
          <span>Approved Submissions</span>
        </NavLink>

        <NavLink to="/contributor/approvals/rejected" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-circle-xmark" />
          <span>Rejected Submissions</span>
        </NavLink>

        <div className="sidebar-section-label">Account</div>
        <NavLink to="/contributor/profile" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user-gear" />
          <span>Profile</span>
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
            <NotificationBell token={contributor?.token} />
            <Link to="/" className="btn btn-outline-secondary btn-sm rounded-pill px-3 d-none d-md-inline-flex">
              Public Site
            </Link>
            <Link
              to="/contributor/profile"
              className="d-inline-flex align-items-center gap-2 px-2 py-1 rounded-pill bg-light border text-dark text-decoration-none"
            >
              <Avatar name={contributor?.name || 'Contributor'} imageUrl={contributor?.profileImageUrl} size={28} />
              <span className="small fw-semibold d-none d-sm-inline pe-1">
                {contributor?.name || 'Contributor'}
              </span>
            </Link>
          </div>
        </header>

        <main className="dashboard-page">{children}</main>

        <footer className="admin-footer">
          <p className="small mb-0">© 2026 TravelAI Contributor Studio</p>
        </footer>
      </div>
    </div>
  );
}
