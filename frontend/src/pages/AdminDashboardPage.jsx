import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

export default function AdminDashboardPage() {
  const { admin, logoutAdmin } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadSummary() {
      setLoading(true);
      try {
        const data = await apiRequest('/admin/dashboard/summary', {
          token: admin?.token,
        });
        if (active) setSummary(data);
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        if (active) {
          setAlert({ type: 'danger', text: err.message || 'Failed to connect to server backend.' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSummary();
    return () => {
      active = false;
    };
  }, [admin?.token, logoutAdmin]);

  const loggedInUsers = Array.isArray(summary?.loggedInUsers) ? summary.loggedInUsers : [];

  return (
    <AdminLayout
      title="Admin Control Center"
      subtitle="TravelAI Management & Analytics"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">Admin Dashboard Overview</h2>
          <p className="text-muted mb-0">
            Real-time platform analytics, user demographics, and quick management launchers.
          </p>
        </div>
        <Link to="/admin/destinations/add" className="btn btn-primary rounded-pill px-4">
          <i className="fa-solid fa-plus me-2" /> Add Destination
        </Link>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {/* STAT CARDS */}
      <div className="row g-4 mb-4">
        <div className="col-lg-3 col-md-6">
          <div className="stat-card-modern stat-card-users">
            <div>
              <div className="text-muted small fw-semibold mb-1">Total Users</div>
              <div className="fs-2 fw-bold text-dark">{summary?.totalUsers ?? 0}</div>
              <span className="badge bg-success-subtle text-success rounded-pill mt-1">
                <i className="fa-solid fa-arrow-trend-up me-1" /> Registered
              </span>
            </div>
            <div className="stat-icon-wrapper bg-primary-subtle text-primary">
              <i className="fa-solid fa-users" />
            </div>
          </div>
        </div>

        <div className="col-lg-3 col-md-6">
          <div className="stat-card-modern stat-card-destinations">
            <div>
              <div className="text-muted small fw-semibold mb-1">Destinations</div>
              <div className="fs-2 fw-bold text-dark">{summary?.totalDestinations ?? 0}</div>
              <span className="badge bg-success-subtle text-success rounded-pill mt-1">
                <i className="fa-solid fa-map-pin me-1" /> Active Spots
              </span>
            </div>
            <div className="stat-icon-wrapper bg-success-subtle text-success">
              <i className="fa-solid fa-location-dot" />
            </div>
          </div>
        </div>

        <div className="col-lg-3 col-md-6">
          <div className="stat-card-modern stat-card-bookings">
            <div>
              <div className="text-muted small fw-semibold mb-1">Total Bookings</div>
              <div className="fs-2 fw-bold text-dark">{summary?.totalBookings ?? 0}</div>
              <span className="badge bg-primary-subtle text-primary rounded-pill mt-1">
                <i className="fa-solid fa-ticket me-1" /> Reservations
              </span>
            </div>
            <div className="stat-icon-wrapper bg-info-subtle text-info">
              <i className="fa-solid fa-suitcase-rolling" />
            </div>
          </div>
        </div>

        <div className="col-lg-3 col-md-6">
          <div className="stat-card-modern stat-card-health">
            <div>
              <div className="text-muted small fw-semibold mb-1">Active Logins</div>
              <div className="fs-2 fw-bold text-dark">{loggedInUsers.length}</div>
              <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill mt-1">
                <i className="fa-solid fa-bolt me-1" /> Tracked
              </span>
            </div>
            <div className="stat-icon-wrapper bg-warning-subtle text-warning">
              <i className="fa-solid fa-shield-halved" />
            </div>
          </div>
        </div>
      </div>

      {/* GENDER DEMOGRAPHICS */}
      <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
        <h5 className="fw-bold mb-3">
          <i className="fa-solid fa-chart-pie text-primary me-2" />
          User Gender Demographics
        </h5>
        <div className="row g-3">
          <div className="col-md-4">
            <div className="p-3 rounded-4 border bg-primary bg-opacity-10 d-flex align-items-center gap-3">
              <div className="bg-primary text-white rounded-3 p-3">
                <i className="fa-solid fa-mars fs-5" />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Male Users</div>
                <h4 className="fw-bold mb-0">{summary?.maleCount ?? 0}</h4>
              </div>
            </div>
          </div>

          <div className="col-md-4">
            <div className="p-3 rounded-4 border bg-danger bg-opacity-10 d-flex align-items-center gap-3">
              <div className="bg-danger text-white rounded-3 p-3">
                <i className="fa-solid fa-venus fs-5" />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Female Users</div>
                <h4 className="fw-bold mb-0">{summary?.femaleCount ?? 0}</h4>
              </div>
            </div>
          </div>

          <div className="col-md-4">
            <div className="p-3 rounded-4 border bg-info bg-opacity-10 d-flex align-items-center gap-3">
              <div className="bg-info text-white rounded-3 p-3">
                <i className="fa-solid fa-genderless fs-5" />
              </div>
              <div>
                <div className="small text-muted fw-semibold">Other</div>
                <h4 className="fw-bold mb-0">{summary?.otherGenderCount ?? 0}</h4>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* QUICK LAUNCHERS */}
      <div className="row g-4 mb-4">
        <div className="col-md-4">
          <Link to="/admin/destinations" className="card border-0 shadow-sm rounded-4 p-4 text-decoration-none text-dark h-100">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <h5 className="fw-bold mb-1">Manage Destinations</h5>
                <small className="text-muted">Add, edit, or delete travel places</small>
              </div>
              <div className="bg-primary-subtle text-primary p-3 rounded-3">
                <i className="fa-solid fa-map-location-dot fs-4" />
              </div>
            </div>
          </Link>
        </div>

        <div className="col-md-4">
          <Link to="/admin/users" className="card border-0 shadow-sm rounded-4 p-4 text-decoration-none text-dark h-100">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <h5 className="fw-bold mb-1">Manage Users</h5>
                <small className="text-muted">Inspect and moderate user accounts</small>
              </div>
              <div className="bg-warning-subtle text-warning p-3 rounded-3">
                <i className="fa-solid fa-users fs-4" />
              </div>
            </div>
          </Link>
        </div>

        <div className="col-md-4">
          <Link to="/admin/bookings" className="card border-0 shadow-sm rounded-4 p-4 text-decoration-none text-dark h-100">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <h5 className="fw-bold mb-1">Manage Bookings</h5>
                <small className="text-muted">Review reservations & revenue</small>
              </div>
              <div className="bg-success-subtle text-success p-3 rounded-3">
                <i className="fa-solid fa-ticket fs-4" />
              </div>
            </div>
          </Link>
        </div>
      </div>

      {/* RECENT LOGGED-IN USERS */}
      <div className="card border-0 shadow-sm rounded-4 p-4">
        <h5 className="fw-bold mb-3">
          <i className="fa-solid fa-clock-rotate-left text-primary me-2" />
          Recent Logged-In Users
        </h5>

        {loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary" />
            <p className="mt-2 text-muted small">Loading activity...</p>
          </div>
        ) : loggedInUsers.length === 0 ? (
          <p className="text-muted mb-0">No recent user logins recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Gender</th>
                  <th>Mobile</th>
                  <th>Address</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {loggedInUsers.map((u) => {
                  const gender = u.gender || '—';
                  const gLower = gender.toLowerCase();
                  const badgeColor =
                    gLower === 'male' ? 'primary' : gLower === 'female' ? 'danger' : 'secondary';
                  const dateStr = u.createdAt
                    ? new Date(u.createdAt).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—';

                  return (
                    <tr key={u.userId}>
                      <td>
                        <span className="badge bg-light text-dark border">#{u.userId}</span>
                      </td>
                      <td>
                        <strong className="text-dark">{u.name}</strong>
                      </td>
                      <td className="text-muted">{u.email}</td>
                      <td>
                        <span className={`badge bg-${badgeColor}`}>{gender}</span>
                      </td>
                      <td>{u.mobile || '—'}</td>
                      <td>
                        <small className="text-muted">{u.address || '—'}</small>
                      </td>
                      <td>
                        <small className="text-secondary">{dateStr}</small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
