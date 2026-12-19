import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { contributorService } from '../services/contributorService';
import { useAuth } from '../context/AuthContext';
import ContributorLayout from '../components/ContributorLayout';
import AlertBanner from '../components/AlertBanner';

const STATUS_BADGE = {
  APPROVED: 'bg-success-subtle text-success',
  PENDING: 'bg-warning-subtle text-warning-emphasis',
  REJECTED: 'bg-danger-subtle text-danger',
};

export default function ContributorDashboardPage() {
  const { contributor, logoutContributor } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const fetchDashboard = useCallback(() => {
    setLoading(true);
    setAlert(null);
    contributorService
      .getDashboard(contributor?.token)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) {
          logoutContributor();
          return;
        }
        setAlert({ type: 'danger', text: err.message || 'Unable to load dashboard.' });
      })
      .finally(() => {
        setLoading(false);
      });
  }, [contributor?.token, logoutContributor]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const stats = [
    { label: 'Total Destinations', value: data?.totalDestinations ?? 0, icon: 'fa-earth-asia', color: 'primary' },
    { label: 'Approved Destinations', value: data?.approvedDestinations ?? 0, icon: 'fa-circle-check', color: 'success' },
    { label: 'Pending Destinations', value: data?.pendingDestinations ?? 0, icon: 'fa-hourglass-half', color: 'warning' },
    { label: 'Rejected Destinations', value: data?.rejectedDestinations ?? 0, icon: 'fa-circle-xmark', color: 'danger' },
    { label: 'Total Packages', value: data?.totalPackages ?? 0, icon: 'fa-suitcase-rolling', color: 'info' },
    { label: 'Approved Packages', value: data?.approvedPackages ?? 0, icon: 'fa-badge-check', color: 'success' },
  ];

  return (
    <ContributorLayout title="Contributor Dashboard" subtitle="Track your submissions, approval status, and packages">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <h3 className="fw-bold mb-1">Welcome, {contributor?.name}</h3>
          <p className="text-muted small mb-0">
            All new destinations and packages require administrator review before going live.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link to="/contributor/destinations/add" className="btn btn-outline-primary rounded-pill btn-sm px-3">
            <i className="fa-solid fa-plus me-1" /> Add Destination
          </Link>
          <Link to="/contributor/packages/add" className="btn btn-primary rounded-pill btn-sm px-3">
            <i className="fa-solid fa-suitcase-rolling me-1" /> Add Travel Package
          </Link>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />
      {alert && (
        <div className="mb-4">
          <button type="button" className="btn btn-outline-primary btn-sm rounded-pill" onClick={fetchDashboard}>
            <i className="fa-solid fa-rotate-right me-1" /> Retry Loading Dashboard
          </button>
        </div>
      )}

      <div className="contributor-kpi-grid mb-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white rounded-4 border p-3 shadow-sm h-100">
            <div className={`text-${s.color} mb-2`}>
              <i className={`fa-solid ${s.icon} fs-5`} />
            </div>
            <div className="fs-3 fw-bold">{s.value}</div>
            <small className="text-muted d-block">{s.label}</small>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-4 border p-4 p-sm-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="row g-4">
          <div className="col-lg-6">
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h5 className="fw-bold mb-0">Recent Destination Submissions</h5>
                <Link to="/contributor/destinations" className="small fw-semibold">View All</Link>
              </div>
              {(data?.destinations || []).length === 0 ? (
                <p className="text-muted small mb-0">You haven&apos;t submitted any destinations yet.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {data.destinations.slice(0, 5).map((d) => (
                    <div key={d.destinationId} className="p-3 rounded-3 border bg-light">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <span className="fw-bold text-break">{d.name}</span>
                        <span className={`badge rounded-pill ${STATUS_BADGE[d.approvalStatus] || 'bg-secondary'}`}>
                          {d.approvalStatus}
                        </span>
                      </div>
                      {d.rejectionReason && (
                        <div className="small text-danger mt-1 text-break">
                          <strong>Admin Feedback:</strong> {d.rejectionReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="col-lg-6">
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h5 className="fw-bold mb-0">Recent Package Submissions</h5>
                <Link to="/contributor/packages" className="small fw-semibold">View All</Link>
              </div>
              {(data?.packages || []).length === 0 ? (
                <p className="text-muted small mb-0">
                  Submit and get a destination approved first, then create travel packages for it.
                </p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {data.packages.slice(0, 5).map((p) => (
                    <div key={p.packageId} className="p-3 rounded-3 border bg-light">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div className="min-w-0">
                          <span className="fw-bold text-break">{p.name}</span>
                          <small className="text-muted d-block text-break">{p.destinationName}</small>
                        </div>
                        <span className={`badge rounded-pill ${STATUS_BADGE[p.approvalStatus] || 'bg-secondary'}`}>
                          {p.approvalStatus}
                        </span>
                      </div>
                      {p.rejectionReason && (
                        <div className="small text-danger mt-1 text-break">
                          <strong>Admin Feedback:</strong> {p.rejectionReason}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </ContributorLayout>
  );
}
