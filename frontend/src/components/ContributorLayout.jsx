import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';

export default function ContributorLayout({
  title = 'Contributor Studio',
  subtitle = 'Submit destinations & craft travel packages for approval',
  children,
}) {
  const { contributor, logoutContributor } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logoutContributor();
    navigate('/login?role=contributor', { replace: true });
  };

  return (
    <div>
      <aside className={`sidebar ${sidebarOpen ? 'active' : ''}`} id="contributorSidebar">
        <div className="logo justify-content-between">
          <Link to="/" className="d-flex align-items-center gap-2 text-white text-decoration-none">
            <div className="logo-icon-box" style={{ background: 'linear-gradient(135deg, #0ea5e9, #10b981)' }}>
              <i className="fa-solid fa-compass-drafting" />
            </div>
            <h2>Contributor</h2>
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

        <NavLink to="/contributor/profile" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user-gear" />
          <span>Profile</span>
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
