import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function AdminReviewsPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [reviews, setReviews] = useState([]);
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

  const handleDelete = async (reviewId) => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await adminService.deleteReview(reviewId, admin.token);
      showToast('Review deleted.', 'info');
      await loadReviews();
    } catch (err) {
      showToast(err.message || 'Unable to delete review.', 'error');
    }
  };

  return (
    <AdminLayout title="Traveler Reviews" subtitle="Monitor verified booking reviews across all destinations">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : reviews.length === 0 ? (
          <p className="text-muted mb-0">No reviews submitted yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Traveler</th>
                  <th>Destination</th>
                  <th>Package</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((r) => (
                  <tr key={r.reviewId}>
                    <td className="fw-semibold">{r.userName}</td>
                    <td>{r.destinationName}</td>
                    <td className="small text-muted">{r.packageName || '—'}</td>
                    <td><span className="badge bg-warning-subtle text-dark">★ {r.rating}/5</span></td>
                    <td className="small text-break" style={{ minWidth: 160 }}>{r.comment}</td>
                    <td>
                      <button type="button" className="btn btn-outline-danger btn-sm rounded-pill" onClick={() => handleDelete(r.reviewId)}>
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
