import { useEffect, useState } from 'react';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../context/AuthContext';
import { adminService } from '../services/adminService';
import { formatCurrency } from '../services/api';

export default function AdminReportsPage() {
  const { admin, logoutAdmin } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminService
      .getDashboardSummary(admin?.token)
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        if (active) setAlert({ type: 'danger', text: err.message || 'Unable to load reports.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [admin?.token, logoutAdmin]);

  return (
    <AdminLayout title="Reports & Analytics" subtitle="Revenue, booking, and platform growth summary">
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />
      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-md-6">
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
              <h6 className="fw-bold mb-3">Financial Summary</h6>
              <dl className="row mb-0 small g-2">
                <dt className="col-7 text-muted">Total Verified Revenue</dt>
                <dd className="col-5 text-end fw-bold text-success text-break">₹{formatCurrency(summary?.totalRevenue ?? 0)}</dd>
                <dt className="col-7 text-muted">Successful Payments</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.successfulPayments ?? 0}</dd>
                <dt className="col-7 text-muted">Pending Payments</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.pendingPayments ?? 0}</dd>
                <dt className="col-7 text-muted">Failed Payments</dt>
                <dd className="col-5 text-end fw-semibold text-danger">{summary?.failedPayments ?? 0}</dd>
                <dt className="col-7 text-muted">Pending Refunds</dt>
                <dd className="col-5 text-end fw-semibold text-warning">{summary?.pendingRefunds ?? 0}</dd>
              </dl>
            </div>
          </div>
          <div className="col-md-6">
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
              <h6 className="fw-bold mb-3">Platform Content Summary</h6>
              <dl className="row mb-0 small g-2">
                <dt className="col-7 text-muted">Total Travelers</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.totalTravelers ?? 0}</dd>
                <dt className="col-7 text-muted">Total Contributors</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.totalContributors ?? 0}</dd>
                <dt className="col-7 text-muted">Approved Destinations</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.totalApprovedDestinations ?? 0}</dd>
                <dt className="col-7 text-muted">Approved Packages</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.approvedPackages ?? 0}</dd>
                <dt className="col-7 text-muted">Total Bookings</dt>
                <dd className="col-5 text-end fw-semibold">{summary?.totalBookings ?? 0}</dd>
              </dl>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
