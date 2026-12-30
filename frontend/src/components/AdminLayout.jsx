import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LanguageSelector from './LanguageSelector';
import NotificationBell from './NotificationBell';

export default function AdminLayout({
  title = 'Admin Control Center',
  subtitle = 'TravelAI Platform Operations & Approvals',
  children,
}) {
  const { admin, logoutAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const adminName = (admin?.email || 'Administrator').split('@')[0];

  // Close mobile/tablet drawer automatically after route changes
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Prevent background scrolling when mobile/tablet drawer is open & support Escape key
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
    logoutAdmin();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="role-admin">
      <aside
        className={`sidebar ${sidebarOpen ? 'active' : ''} ${desktopCollapsed ? 'desktop-collapsed' : ''}`}
        id="adminSidebar"
        aria-label="Admin Navigation"
      >
        <div className="logo justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <div className="logo-icon-box">
              <i className="fa-solid fa-shield-halved" />
            </div>
            <div>
              <h2>TravelAI</h2>
              <span className="role-sidebar-badge">Admin Console</span>
            </div>
          </div>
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

        <nav className="sidebar-nav" aria-label="Admin navigation">
        <div className="sidebar-section-label">Overview</div>
        <NavLink to="/admin/dashboard" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-chart-line" />
          <span>Overview</span>
        </NavLink>

        <div className="sidebar-section-label">Users</div>
        <NavLink to="/admin/users" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-users" />
          <span>Manage Travelers</span>
        </NavLink>

        <NavLink to="/admin/contributors" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user-tie" />
          <span>Manage Contributors</span>
        </NavLink>

        <div className="sidebar-section-label">Catalog &amp; Moderation</div>
        <NavLink to="/admin/destinations" end onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-location-dot" />
          <span>Manage Destinations</span>
        </NavLink>

        <NavLink to="/admin/approvals/destinations" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-clipboard-check" />
          <span>Destination Approvals</span>
        </NavLink>

        <NavLink to="/admin/packages" end onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-suitcase" />
          <span>Manage Packages</span>
        </NavLink>

        <NavLink to="/admin/approvals/packages" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-list-check" />
          <span>Package Approvals</span>
        </NavLink>

        <NavLink to="/admin/approvals/videos" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-film" />
          <span>Video Moderation</span>
        </NavLink>

        <div className="sidebar-section-label">Commerce &amp; Support</div>
        <NavLink to="/admin/bookings" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-ticket" />
          <span>Manage Bookings</span>
        </NavLink>

        <NavLink to="/admin/payments" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-credit-card" />
          <span>Payment Transactions</span>
        </NavLink>

        <NavLink to="/admin/refunds" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-rotate-left" />
          <span>Refund Management</span>
        </NavLink>

        <NavLink to="/admin/reviews" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-star" />
          <span>Reviews</span>
        </NavLink>

        <NavLink to="/admin/inquiries" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-envelope-open-text" />
          <span>Support Inquiries</span>
        </NavLink>

        <div className="sidebar-section-label">System</div>
        <NavLink to="/admin/notifications" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-bell" />
          <span>Notifications</span>
        </NavLink>

        <NavLink to="/admin/reports" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-chart-pie" />
          <span>Reports &amp; Analytics</span>
        </NavLink>

        <NavLink to="/admin/audit-logs" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-clock-rotate-left" />
          <span>Admin Activity Logs</span>
        </NavLink>

        <NavLink to="/admin/settings" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-sliders" />
          <span>Platform Settings</span>
        </NavLink>

        <NavLink to="/admin/profile" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user-shield" />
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
              aria-label="Toggle Navigation Menu"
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
            <NotificationBell token={admin?.token} />
            <div className="admin-profile-pill" title={`${adminName} (Administrator)`}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '10px',
                  background: '#0f172a',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.8rem',
                  flexShrink: 0,
                }}
              >
                <i className="fa-solid fa-user-shield" />
              </div>
              <div className="d-none d-sm-block min-w-0">
                <div
                  className="text-truncate"
                  style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a', lineHeight: 1.2, maxWidth: 130 }}
                >
                  {adminName}
                </div>
                <small className="text-muted d-block" style={{ fontSize: '0.7rem' }}>
                  Administrator
                </small>
              </div>
            </div>
          </div>
        </header>

        <main className="dashboard-page">{children}</main>

        <footer className="admin-footer">
          <p className="small mb-0">© 2026 TravelAI Admin Console</p>
        </footer>
      </div>
    </div>
  );
}
