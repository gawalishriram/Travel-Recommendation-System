import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AdminLayout({
  title = 'Admin Control Center',
  subtitle = 'TravelAI Management & Analytics',
  children,
}) {
  const { admin, logoutAdmin } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const adminName = (admin?.email || 'Administrator').split('@')[0];

  const handleLogout = () => {
    logoutAdmin();
    navigate('/login?role=admin', { replace: true });
  };

  return (
    <div>
      <aside className={`sidebar ${sidebarOpen ? 'active' : ''}`} id="adminSidebar">
        <div className="logo justify-content-between">
          <div className="d-flex align-items-center gap-2">
            <div className="logo-icon-box">
              <i className="fa-solid fa-plane-departure" />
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
          <span>Dashboard</span>
        </NavLink>

        <div className="sidebar-section">
          <div className="sidebar-section-title">
            <i className="fa-solid fa-location-dot" />
            <span>Destinations</span>
          </div>

          <NavLink
            to="/admin/destinations/add"
            className="sidebar-submenu"
            onClick={() => setSidebarOpen(false)}
          >
            <i className="fa-solid fa-plus" />
            <span>Add Destination</span>
          </NavLink>

          <NavLink
            to="/admin/destinations"
            end
            className="sidebar-submenu"
            onClick={() => setSidebarOpen(false)}
          >
            <i className="fa-solid fa-list" />
            <span>View Destinations</span>
          </NavLink>
        </div>

        <NavLink to="/admin/users" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-users" />
          <span>Users</span>
        </NavLink>

        <NavLink to="/admin/bookings" onClick={() => setSidebarOpen(false)}>
          <i className="fa-solid fa-ticket" />
          <span>Bookings</span>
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
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle Navigation Menu"
            >
              <i className="fa-solid fa-bars" />
            </button>
            <div>
              <h3 className="mb-0 fw-bold fs-5 text-dark">{title}</h3>
              <small className="text-muted d-none d-sm-inline">{subtitle}</small>
            </div>
          </div>

          <div className="d-flex align-items-center gap-3">
            <div
              className="d-none d-md-flex align-items-center gap-2 px-3 py-1 rounded-pill"
              style={{
                background: 'rgba(0,98,255,0.06)',
                border: '1px solid rgba(0,98,255,0.15)',
                fontSize: '0.8rem',
                fontWeight: 600,
                color: '#0062ff',
              }}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#10b981',
                  display: 'inline-block',
                  boxShadow: '0 0 6px #10b981',
                }}
              />
              <span>Live Server Active</span>
            </div>

            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '14px',
                padding: '6px 14px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '10px',
                  background: 'linear-gradient(135deg, #8b5cf6, #ec4899)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.85rem',
                }}
              >
                <i className="fa-solid fa-user-shield" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0f172a', lineHeight: 1.2 }}>
                  {adminName}
                </div>
                <small className="text-muted d-none d-sm-block" style={{ fontSize: '0.72rem' }}>
                  Administrator
                </small>
              </div>
            </div>
          </div>
        </header>

        <main className="dashboard-page">{children}</main>

        <footer className="admin-footer">
          <h6 className="fw-bold text-dark mb-1">
            <i className="fa-solid fa-plane-departure text-primary me-2" />
            TravelAI Admin Console
          </h6>
          <p className="small mb-0">© 2026 TravelAI Management System. All Rights Reserved.</p>
        </footer>
      </div>
    </div>
  );
}
