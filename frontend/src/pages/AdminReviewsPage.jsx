import { useCallback, useEffect, useState } from 'react';
import { getImageUrl } from '../services/api';
import { adminService } from '../services/adminService';
import { reviewService } from '../services/reviewService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function AdminReviewsPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [reviews, setReviews] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllReviews(admin?.token);
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load reviews.', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminService.deleteReview(deleteTarget.reviewId, admin.token);
      showToast('Review removed.', 'info');
      setDeleteTarget(null);
      await loadReviews();
    } catch (err) {
      showToast(err.message || 'Unable to delete review.', 'error');
    }
  };

  const handleDismissReport = async (reviewId) => {
    try {
      await reviewService.dismissReportAdmin(reviewId, admin.token);
      showToast('Report dismissed.', 'success');
      await loadReviews();
    } catch (err) {
      showToast(err.message || 'Unable to dismiss report.', 'error');
    }
  };

  const handleRemoveReviewImage = async (reviewId, imageId) => {
    try {
      await reviewService.deleteReviewImageAdmin(reviewId, imageId, admin.token);
      showToast('Review photo removed.', 'info');
      await loadReviews();
    } catch (err) {
      showToast(err.message || 'Unable to remove review photo.', 'error');
    }
  };

  const reportedCount = reviews.filter((r) => r.reported).length;
  const visibleReviews = filter === 'REPORTED' ? reviews.filter((r) => r.reported) : reviews;

  return (
    <AdminLayout title="Traveler Reviews & Moderation" subtitle="Monitor reviews, recommendations, and reported content across destinations">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${filter === 'ALL' ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setFilter('ALL')}
          >
            All Reviews ({reviews.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${filter === 'REPORTED' ? 'btn-danger' : 'btn-outline-danger'}`}
            onClick={() => setFilter('REPORTED')}
          >
            Reported Only ({reportedCount})
          </button>
        </div>
      </div>

      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : visibleReviews.length === 0 ? (
          <p className="text-muted mb-0">
            {filter === 'REPORTED' ? 'No reported reviews awaiting moderation.' : 'No reviews submitted yet.'}
          </p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Traveler</th>
                  <th>Destination</th>
                  <th>Rating &amp; Rec.</th>
                  <th>Comment</th>
                  <th>Moderation</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleReviews.map((r) => (
                  <tr key={r.reviewId} className={r.reported ? 'table-danger bg-opacity-10' : ''}>
                    <td className="fw-semibold">
                      {r.userName}
                      <div className="small text-muted">
                        {r.verifiedVisit ? (
                          <span className="badge bg-success-subtle text-success">Verified Visit</span>
                        ) : (
                          <span className="badge bg-light text-secondary border">Traveler</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="fw-semibold">{r.destinationName}</div>
                      {r.packageName && <small className="text-muted">{r.packageName}</small>}
                    </td>
                    <td>
                      <span className="badge bg-warning-subtle text-dark me-1">★ {r.rating}/5</span>
                      <div className="mt-1">
                        <span className={`badge rounded-pill ${r.recommended !== false ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                          {r.recommended !== false ? 'Recommended' : 'Not Recommended'}
                        </span>
                      </div>
                    </td>
                    <td className="small text-break" style={{ minWidth: 180 }}>
                      <div>{r.comment || '—'}</div>
                      {r.recommendationReason && (
                        <div className="text-muted mt-1">
                          <strong>Why:</strong> {r.recommendationReason}
                        </div>
                      )}
                      {Array.isArray(r.images) && r.images.length > 0 && (
                        <div className="d-flex flex-wrap gap-2 mt-2">
                          {r.images.map((img) => (
                            <div key={img.imageId} className="position-relative">
                              <img
                                src={getImageUrl(img.imageUrl)}
                                alt="Review attachment"
                                className="rounded-2 border"
                                style={{ width: 48, height: 48, objectFit: 'cover' }}
                              />
                              <button
                                type="button"
                                className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0"
                                style={{ width: 18, height: 18, padding: 0, lineHeight: 1, fontSize: 11 }}
                                title="Remove photo"
                                onClick={() => handleRemoveReviewImage(r.reviewId, img.imageId)}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>
                      {r.reported ? (
                        <div>
                          <span className="badge bg-danger rounded-pill">
                            Reported ({r.reportCount || 1})
                          </span>
                          {r.reportReason && (
                            <div className="small text-danger text-break mt-1">{r.reportReason}</div>
                          )}
                        </div>
                      ) : (
                        <span className="badge bg-light text-muted border">Clean</span>
                      )}
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1" style={{ minWidth: 140 }}>
                        {r.reported && (
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-pill"
                            onClick={() => handleDismissReport(r.reviewId)}
                          >
                            Dismiss Report
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm rounded-pill"
                          onClick={() => setDeleteTarget(r)}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setDeleteTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">Remove Traveler Review</h5>
                <button type="button" className="btn-close" onClick={() => setDeleteTarget(null)} />
              </div>
              <div className="modal-body pt-0 small">
                Remove review by <strong>{deleteTarget.userName}</strong> for <strong>{deleteTarget.destinationName}</strong>?
                This will also recalculate the destination&apos;s average rating.
              </div>
              <div className="modal-footer border-0">
                <button type="button" className="btn btn-light rounded-pill px-3" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-danger rounded-pill px-4" onClick={handleConfirmDelete}>
                  Confirm Remove
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
