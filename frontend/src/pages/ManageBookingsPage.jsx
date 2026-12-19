import { useCallback, useEffect, useState } from 'react';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function ManageBookingsPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('Cancelled by administrator');
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllBookings(admin?.token);
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleComplete = async (bookingId) => {
    try {
      await adminService.completeBooking(bookingId, admin.token);
      showToast('Booking marked as COMPLETED. Traveler can now leave a verified review.', 'success');
      await loadBookings();
    } catch (err) {
      showToast(err.message || 'Failed to update booking.', 'error');
    }
  };

  const openCancelModal = (booking) => {
    setCancelTarget(booking);
    setCancelReason('Cancelled by administrator');
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await adminService.cancelBooking(
        cancelTarget.bookingId,
        cancelReason.trim() || 'Cancelled by administrator',
        admin.token
      );
      showToast('Booking cancelled.', 'info');
      setCancelTarget(null);
      await loadBookings();
    } catch (err) {
      showToast(err.message || 'Cancellation failed.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AdminLayout title="Manage Bookings" subtitle="Monitor reservations, complete trips, and handle cancellations">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : bookings.length === 0 ? (
          <p className="text-muted mb-0">No bookings recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Reference</th>
                  <th>Traveler</th>
                  <th>Package / Destination</th>
                  <th>Travel Date</th>
                  <th>Travelers</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b.bookingId}>
                    <td className="fw-semibold text-nowrap">{b.bookingReference}</td>
                    <td className="small">{b.userName}<br /><span className="text-muted text-break">{b.userEmail}</span></td>
                    <td className="small">{b.packageName || b.destinationName}</td>
                    <td className="small text-nowrap">{b.travelDate}</td>
                    <td>{b.numberOfTravelers}</td>
                    <td className="fw-bold text-nowrap">₹{formatCurrency(b.totalAmount)}</td>
                    <td><span className="badge bg-light text-dark border">{b.status}</span></td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        {b.status === 'CONFIRMED' && (
                          <button type="button" className="btn btn-success btn-sm rounded-pill" onClick={() => handleComplete(b.bookingId)}>
                            Complete
                          </button>
                        )}
                        {(b.status === 'PENDING_PAYMENT' || b.status === 'CONFIRMED' || b.status === 'PAYMENT_FAILED') && (
                          <button type="button" className="btn btn-outline-danger btn-sm rounded-pill" onClick={() => openCancelModal(b)}>
                            Cancel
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

      {cancelTarget && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !cancelling && setCancelTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleConfirmCancel} className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">Cancel Booking · {cancelTarget.bookingReference}</h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                />
              </div>
              <div className="modal-body pt-0">
                <label className="form-label small fw-semibold">Cancellation Reason</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  required
                />
              </div>
              <div className="modal-footer border-0">
                <button
                  type="button"
                  className="btn btn-light rounded-pill px-3"
                  disabled={cancelling}
                  onClick={() => setCancelTarget(null)}
                >
                  Keep Booking
                </button>
                <button type="submit" className="btn btn-danger rounded-pill px-4" disabled={cancelling}>
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
