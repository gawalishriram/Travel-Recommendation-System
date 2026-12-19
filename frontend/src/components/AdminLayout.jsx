import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

export default function AdminLayout({
  title = 'Admin Control Center',
  subtitle = 'TravelAI Platform Operations & Approvals',
  children,
}) {
  const { admin, logoutAdmin } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const adminName = (admin?.email || 'Administrator').split('@')[0];

  const handleLogout = () => {
    logoutAdmin();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div>
      <aside className={`sidebar ${sidebarOpen ? 'active' : ''}`} id="adminSidebar">
        <div className="logo justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <div className="logo-icon-box">
              <i className="fa-solid fa-shield-halved" />
            </div>
            <h2>TravelAI</h2>
          </div>
          <button
            type="button"
            className="btn btn-link text-white d-lg-none p-1"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close Sidebar"
          >
            <i className="fa-solid fa-xmark fs-5" />
          </button>
        </div>

        <NavLink to="/admin/dashboard" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-chart-line" />
          <span>Overview</span>
        </NavLink>

        <NavLink to="/admin/users" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-users" />
          <span>Manage Travelers</span>
        </NavLink>

        <NavLink to="/admin/contributors" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-user-tie" />
          <span>Manage Contributors</span>
        </NavLink>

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

        <NavLink to="/admin/notifications" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-bell" />
          <span>Notifications</span>
        </NavLink>

        <NavLink to="/admin/reports" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-chart-pie" />
          <span>Reports & Analytics</span>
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
              aria-label="Toggle Navigation Menu"
            >
              <i className="fa-solid fa-bars" />
            </button>
            <div className="min-w-0">
              <h3 className="mb-0 fw-bold fs-5 text-dark text-truncate">{title}</h3>
              <small className="text-muted d-none d-sm-block text-truncate">{subtitle}</small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <NotificationBell token={admin?.token} />
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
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
                }}
              >
                <i className="fa-solid fa-user-shield" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a', lineHeight: 1.2 }}>
                  {adminName}
                </div>
                <small className="text-muted d-none d-sm-block" style={{ fontSize: '0.7rem' }}>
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
