import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { contributorService } from '../services/contributorService';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ContributorLayout from '../components/ContributorLayout';

const STATUS_BADGE = {
  APPROVED: 'bg-success-subtle text-success',
  PENDING: 'bg-warning-subtle text-warning-emphasis',
  REJECTED: 'bg-danger-subtle text-danger',
};

export default function ContributorDestinationsPage({ approvalsView = false }) {
  const { status } = useParams();
  const { contributor, logoutContributor } = useAuth();
  const { showToast } = useToast();

  const [destinations, setDestinations] = useState([]);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const filterStatus = approvalsView ? (status || 'PENDING').toUpperCase() : 'ALL';

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dests, pkgs] = await Promise.all([
        contributorService.getMyDestinations(contributor?.token),
        approvalsView ? contributorService.getMyPackages(contributor?.token) : Promise.resolve([]),
      ]);
      setDestinations(Array.isArray(dests) ? dests : []);
      setPackages(Array.isArray(pkgs) ? pkgs : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutContributor();
        return;
      }
      showToast(err.message || 'Unable to load submissions.', 'error');
    } finally {
      setLoading(false);
    }
  }, [contributor?.token, approvalsView, logoutContributor, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDeleteDestination = async (id) => {
    if (!window.confirm('Delete this unapproved destination submission?')) return;
    try {
      await destinationService.remove(id, contributor.token);
      showToast('Destination removed.', 'info');
      await loadData();
    } catch (err) {
      showToast(err.message || 'Cannot delete destination.', 'error');
    }
  };

  const visibleDests =
    filterStatus === 'ALL' ? destinations : destinations.filter((d) => d.approvalStatus === filterStatus);
  const visiblePkgs =
    filterStatus === 'ALL' ? [] : packages.filter((p) => p.approvalStatus === filterStatus);

  const title = approvalsView
    ? `${filterStatus.charAt(0) + filterStatus.slice(1).toLowerCase()} Submissions`
    : 'My Destinations';

  return (
    <ContributorLayout title={title} subtitle="Manage your submitted destinations and review feedback">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <span className="text-muted small">
          Showing {visibleDests.length} destination(s){approvalsView ? ` and ${visiblePkgs.length} package(s)` : ''}
        </span>
        <Link to="/contributor/destinations/add" className="btn btn-primary rounded-pill btn-sm px-3">
          <i className="fa-solid fa-plus me-1" /> Submit New Destination
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <>
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm mb-4">
            <h5 className="fw-bold mb-3">Destinations</h5>
            {visibleDests.length === 0 ? (
              <p className="text-muted mb-0">No destinations found in this view.</p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Name</th>
                      <th>Location</th>
                      <th>Category</th>
                      <th>Budget</th>
                      <th>Status</th>
                      <th>Admin Feedback</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDests.map((d) => (
                      <tr key={d.destinationId}>
                        <td className="fw-bold">
                          {d.name}
                          {d.hasPendingUpdate && (
                            <span className="badge bg-info-subtle text-info-emphasis ms-2">Update Pending</span>
                          )}
                        </td>
                        <td className="small">{[d.city, d.state, d.country].filter(Boolean).join(', ') || d.location || '—'}</td>
                        <td className="small">{d.category}</td>
                        <td>₹{formatCurrency(d.budget)}</td>
                        <td>
                          <span className={`badge rounded-pill ${STATUS_BADGE[d.approvalStatus] || 'bg-secondary'}`}>
                            {d.approvalStatus}
                          </span>
                        </td>
                        <td className="small text-danger text-break" style={{ minWidth: 150 }}>{d.rejectionReason || '—'}</td>
                        <td>
                          <div className="d-flex flex-wrap gap-1">
                            <Link
                              to={`/contributor/destinations/edit/${d.destinationId}`}
                              className="btn btn-outline-primary btn-sm rounded-pill"
                            >
                              {d.approvalStatus === 'REJECTED' ? 'Edit & Resubmit' : 'Edit'}
                            </Link>
                            {d.approvalStatus !== 'APPROVED' && (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm rounded-pill"
                                onClick={() => handleDeleteDestination(d.destinationId)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {approvalsView && (
            <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
              <h5 className="fw-bold mb-3">Packages ({filterStatus})</h5>
              {visiblePkgs.length === 0 ? (
                <p className="text-muted mb-0">No packages found with {filterStatus} status.</p>
              ) : (
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Package</th>
                        <th>Destination</th>
                        <th>Price</th>
                        <th>Status</th>
                        <th>Admin Feedback</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visiblePkgs.map((p) => (
                        <tr key={p.packageId}>
                          <td className="fw-bold">{p.name}</td>
                          <td className="small">{p.destinationName}</td>
                          <td>₹{formatCurrency(p.pricePerPerson)}</td>
                          <td>
                            <span className={`badge rounded-pill ${STATUS_BADGE[p.approvalStatus] || 'bg-secondary'}`}>
                              {p.approvalStatus}
                            </span>
                          </td>
                          <td className="small text-danger text-break" style={{ minWidth: 150 }}>{p.rejectionReason || '—'}</td>
                          <td>
                            <Link
                              to={`/contributor/packages/edit/${p.packageId}`}
                              className="btn btn-outline-primary btn-sm rounded-pill"
                            >
                              Edit
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </ContributorLayout>
  );
}
