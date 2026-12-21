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
    { label: 'Total Videos', value: data?.totalVideos ?? 0, icon: 'fa-film', color: 'primary' },
    { label: 'Approved Videos', value: data?.approvedVideos ?? 0, icon: 'fa-circle-play', color: 'success' },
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
          <Link to="/contributor/videos" className="btn btn-outline-primary rounded-pill btn-sm px-3">
            <i className="fa-solid fa-video me-1" /> Upload Video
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

          <div className="col-lg-6">
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h5 className="fw-bold mb-0">Recent Video Submissions</h5>
                <Link to="/contributor/videos" className="small fw-semibold">Manage Videos</Link>
              </div>
              {(data?.videos || []).length === 0 ? (
                <p className="text-muted small mb-0">
                  No destination videos submitted yet. Upload clips to showcase scenic highlights.
                </p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {data.videos.slice(0, 5).map((v) => (
                    <div key={v.videoId} className="p-3 rounded-3 border bg-light">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <div className="min-w-0">
                          <span className="fw-bold text-break">{v.title}</span>
                          <small className="text-muted d-block text-break">{v.destinationName}</small>
                        </div>
                        <span className={`badge rounded-pill ${STATUS_BADGE[v.approvalStatus] || 'bg-secondary'}`}>
                          {v.approvalStatus}
                        </span>
                      </div>
                      {v.rejectionReason && (
                        <div className="small text-danger mt-1 text-break">
                          <strong>Admin Feedback:</strong> {v.rejectionReason}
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
              <h5 className="fw-bold mb-3">Recent Traveler Reviews on Your Destinations</h5>
              {(data?.recentReviews || []).length === 0 ? (
                <p className="text-muted small mb-0">No traveler reviews on your destinations yet.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {data.recentReviews.slice(0, 5).map((rev) => (
                    <div key={rev.reviewId} className="p-3 rounded-3 border bg-light">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <span className="fw-semibold small">{rev.userName} · {rev.destinationName}</span>
                        <span className="badge bg-warning-subtle text-dark rounded-pill">★ {rev.rating}/5</span>
                      </div>
                      <p className="small text-muted mb-0 mt-1 text-break">{rev.comment || 'Rated destination.'}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="col-12">
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
              <h5 className="fw-bold mb-3">Submission Status Timeline</h5>
              {(() => {
                const timeline = [
                  ...(data?.destinations || []).map((d) => ({
                    key: `dest-${d.destinationId}`,
                    type: 'Destination',
                    title: d.name,
                    status: d.approvalStatus,
                    date: d.updatedAt || d.createdAt,
                  })),
                  ...(data?.packages || []).map((p) => ({
                    key: `pkg-${p.packageId}`,
                    type: 'Package',
                    title: p.name,
                    status: p.approvalStatus,
                    date: p.updatedAt || p.createdAt,
                  })),
                  ...(data?.videos || []).map((v) => ({
                    key: `vid-${v.videoId}`,
                    type: 'Video',
                    title: v.title,
                    status: v.approvalStatus,
                    date: v.updatedAt || v.createdAt,
                  })),
                ]
                  .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
                  .slice(0, 8);
                if (timeline.length === 0) {
                  return <p className="text-muted small mb-0">No submission activity recorded yet.</p>;
                }
                return (
                  <div className="d-flex flex-column gap-2">
                    {timeline.map((item) => (
                      <div key={item.key} className="d-flex justify-content-between align-items-center flex-wrap gap-2 py-2 border-bottom small">
                        <div>
                          <span className="badge bg-light text-dark border me-2">{item.type}</span>
                          <span className="fw-semibold">{item.title}</span>
                        </div>
                        <div className="d-flex align-items-center gap-2">
                          <span className="text-muted">{item.date ? new Date(item.date).toLocaleDateString() : ''}</span>
                          <span className={`badge rounded-pill ${STATUS_BADGE[item.status] || 'bg-secondary'}`}>
                            {item.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </ContributorLayout>
  );
}
