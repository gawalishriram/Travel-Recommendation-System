import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { contributorService } from '../services/contributorService';
import { packageService } from '../services/packageService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ContributorLayout from '../components/ContributorLayout';

const STATUS_BADGE = {
  APPROVED: 'bg-success-subtle text-success',
  PENDING: 'bg-warning-subtle text-warning-emphasis',
  REJECTED: 'bg-danger-subtle text-danger',
};

export default function ContributorPackagesPage() {
  const { contributor, logoutContributor } = useAuth();
  const { showToast } = useToast();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const data = await contributorService.getMyPackages(contributor?.token);
      setPackages(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutContributor();
        return;
      }
      showToast(err.message || 'Unable to load packages.', 'error');
    } finally {
      setLoading(false);
    }
  }, [contributor?.token, logoutContributor, showToast]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const handleDelete = async (pkgId) => {
    if (!window.confirm('Delete this unapproved package?')) return;
    try {
      await packageService.remove(pkgId, contributor.token);
      showToast('Package deleted.', 'info');
      await loadPackages();
    } catch (err) {
      showToast(err.message || 'Unable to delete package.', 'error');
    }
  };

  return (
    <ContributorLayout title="My Travel Packages" subtitle="Manage itineraries, departure capacity & approval status">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <span className="text-muted small">Total: {packages.length} package(s)</span>
        <Link to="/contributor/packages/add" className="btn btn-primary rounded-pill btn-sm px-3">
          <i className="fa-solid fa-plus me-1" /> Create Package
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : packages.length === 0 ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <h5 className="fw-bold">No Travel Packages Yet</h5>
          <p className="text-muted">Once your submitted destination is approved, create packages for travelers to book.</p>
          <Link to="/contributor/packages/add" className="btn btn-primary rounded-pill px-4">
            Create Travel Package
          </Link>
        </div>
      ) : (
        <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Package</th>
                  <th>Destination</th>
                  <th>Duration</th>
                  <th>Price</th>
                  <th>Departures</th>
                  <th>Status</th>
                  <th>Admin Feedback</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((p) => (
                  <tr key={p.packageId}>
                    <td className="fw-bold">
                      {p.name}
                      {p.hasPendingUpdate && (
                        <span className="badge bg-info-subtle text-info-emphasis ms-2">Update Pending</span>
                      )}
                    </td>
                    <td className="small">{p.destinationName}</td>
                    <td className="small">{p.days}D / {p.nights}N</td>
                    <td>₹{formatCurrency(p.pricePerPerson)}</td>
                    <td className="small">{(p.departures || []).length} date(s)</td>
                    <td>
                      <span className={`badge rounded-pill ${STATUS_BADGE[p.approvalStatus] || 'bg-secondary'}`}>
                        {p.approvalStatus}
                      </span>
                    </td>
                    <td className="small text-danger text-break" style={{ minWidth: 150 }}>{p.rejectionReason || '—'}</td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <Link
                          to={`/contributor/packages/edit/${p.packageId}`}
                          className="btn btn-outline-primary btn-sm rounded-pill"
                        >
                          {p.approvalStatus === 'REJECTED' ? 'Edit & Resubmit' : 'Edit'}
                        </Link>
                        {p.approvalStatus !== 'APPROVED' && (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm rounded-pill"
                            onClick={() => handleDelete(p.packageId)}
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
        </div>
      )}
    </ContributorLayout>
  );
}
