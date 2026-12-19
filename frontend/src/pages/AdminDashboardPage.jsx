import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

function SimpleBarChart({ title, items, labelKey, valueKey, color = '#2563eb', formatVal = (v) => v }) {
  const max = Math.max(1, ...(items || []).map((i) => Number(i[valueKey] || 0)));
  return (
    <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
      <h6 className="fw-bold mb-3">{title}</h6>
      {!items || items.length === 0 ? (
        <p className="text-muted small mb-0">No recorded data yet.</p>
      ) : (
        <div className="d-flex flex-column gap-3">
          {items.map((item, idx) => {
            const val = Number(item[valueKey] || 0);
            const pct = Math.max(4, Math.round((val / max) * 100));
            return (
              <div key={idx}>
                <div className="d-flex justify-content-between align-items-baseline gap-2 small mb-1">
                  <span className="fw-semibold text-dark text-break min-w-0">{item[labelKey]}</span>
                  <span className="fw-bold flex-shrink-0">{formatVal(val)}</span>
                </div>
                <div className="progress" style={{ height: 10 }}>
                  <div className="progress-bar rounded-pill" style={{ width: `${pct}%`, background: color }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminDashboardPage() {
  const { admin, logoutAdmin } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminService
      .getDashboardSummary(admin?.token)
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        if (active) setAlert({ type: 'danger', text: err.message || 'Unable to load dashboard analytics.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [admin?.token, logoutAdmin]);

  const metrics = [
    { label: 'Total Travelers', value: summary?.totalTravelers ?? 0, icon: 'fa-users', color: 'primary' },
    { label: 'Total Contributors', value: summary?.totalContributors ?? 0, icon: 'fa-user-tie', color: 'info' },
    { label: 'Total Destinations', value: summary?.totalDestinations ?? 0, icon: 'fa-location-dot', color: 'dark' },
    { label: 'Approved Destinations', value: summary?.totalApprovedDestinations ?? 0, icon: 'fa-circle-check', color: 'success' },
    { label: 'Pending Destinations', value: summary?.pendingDestinations ?? 0, icon: 'fa-hourglass-half', color: 'warning' },
    { label: 'Rejected Destinations', value: summary?.rejectedDestinations ?? 0, icon: 'fa-circle-xmark', color: 'danger' },
    { label: 'Total Packages', value: summary?.totalPackages ?? 0, icon: 'fa-suitcase', color: 'primary' },
    { label: 'Approved Packages', value: summary?.approvedPackages ?? 0, icon: 'fa-badge-check', color: 'success' },
    { label: 'Pending Packages', value: summary?.pendingPackages ?? 0, icon: 'fa-clock', color: 'warning' },
    { label: 'Total Bookings', value: summary?.totalBookings ?? 0, icon: 'fa-ticket', color: 'info' },
    { label: 'Successful Payments', value: summary?.successfulPayments ?? 0, icon: 'fa-check-double', color: 'success' },
    { label: 'Pending Payments', value: summary?.pendingPayments ?? 0, icon: 'fa-spinner', color: 'warning' },
    { label: 'Failed Payments', value: summary?.failedPayments ?? 0, icon: 'fa-triangle-exclamation', color: 'danger' },
    { label: 'Total Revenue', value: `₹${formatCurrency(summary?.totalRevenue ?? 0)}`, icon: 'fa-indian-rupee-sign', color: 'success' },
    { label: 'Pending Refunds', value: summary?.pendingRefunds ?? 0, icon: 'fa-rotate-left', color: 'danger' },
  ];

  return (
    <AdminLayout title="Admin Analytics Overview" subtitle="Real-time database statistics, revenue & approvals">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Platform Overview</h3>
          <p className="text-muted small mb-0">Live metrics calculated directly from MySQL records.</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/admin/approvals/destinations" className="btn btn-warning btn-sm rounded-pill px-3 fw-semibold">
            Review Approvals ({summary?.pendingApprovals ?? 0})
          </Link>
          <Link to="/admin/destinations/add" className="btn btn-primary btn-sm rounded-pill px-3">
            + Add Destination
          </Link>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {loading ? (
        <div className="bg-white rounded-4 border p-4 p-sm-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <>
          <div className="admin-kpi-grid mb-4">
            {metrics.map((m) => (
              <div key={m.label} className="bg-white rounded-4 border p-3 shadow-sm h-100">
                <div className={`text-${m.color} mb-2`}>
                  <i className={`fa-solid ${m.icon} fs-5`} />
                </div>
                <div className="fs-4 fw-bold text-dark text-break">{m.value}</div>
                <small className="text-muted d-block">{m.label}</small>
              </div>
            ))}
          </div>

          {/* 4 ANALYTICS CHARTS */}
          <div className="row g-4 mb-4">
            <div className="col-lg-6">
              <SimpleBarChart
                title="Monthly Bookings"
                items={summary?.monthlyBookings || []}
                labelKey="month"
                valueKey="count"
                color="#2563eb"
              />
            </div>
            <div className="col-lg-6">
              <SimpleBarChart
                title="Monthly Revenue (₹)"
                items={summary?.monthlyRevenue || []}
                labelKey="month"
                valueKey="revenue"
                color="#10b981"
                formatVal={(v) => `₹${formatCurrency(v)}`}
              />
            </div>
            <div className="col-lg-6">
              <SimpleBarChart
                title="Popular Destinations (Confirmed / Completed Bookings)"
                items={summary?.popularDestinations || []}
                labelKey="name"
                valueKey="bookingsCount"
                color="#8b5cf6"
              />
            </div>
            <div className="col-lg-6">
              <SimpleBarChart
                title="Booking Status Distribution"
                items={summary?.bookingStatusDistribution || []}
                labelKey="status"
                valueKey="count"
                color="#f59e0b"
              />
            </div>
          </div>

          {/* RECENT LOGGED-IN USERS */}
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
            <h5 className="fw-bold mb-3">Recent Active Accounts</h5>
            {(summary?.loggedInUsers || []).length === 0 ? (
              <p className="text-muted mb-0">No login activity recorded yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.loggedInUsers.map((u) => (
                      <tr key={u.userId}>
                        <td className="fw-semibold">{u.name}</td>
                        <td>{u.email}</td>
                        <td><span className="badge bg-light text-dark border">{u.role}</span></td>
                        <td>
                          <span className={`badge ${u.active !== false ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                            {u.active !== false ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </AdminLayout>
  );
}
