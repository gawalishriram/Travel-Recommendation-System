import { useCallback, useEffect, useState } from 'react';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function AdminRefundsPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalState, setModalState] = useState(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRefunds = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllRefunds(admin?.token);
      setRefunds(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load refunds.', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadRefunds();
  }, [loadRefunds]);

  const openModal = (refund, action) => {
    setModalState({
      refundId: refund.refundId,
      bookingReference: refund.bookingReference,
      action,
    });
    setAdminNotes(
      action === 'PROCESS' ? 'Eligible cancellation refund processed' : ''
    );
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!modalState) return;
    if (modalState.action === 'REJECT' && !adminNotes.trim()) return;
    setSubmitting(true);
    try {
      if (modalState.action === 'PROCESS') {
        await adminService.processRefund(modalState.refundId, adminNotes.trim(), admin.token);
        showToast('Refund processed via Razorpay!', 'success');
      } else {
        await adminService.rejectRefund(modalState.refundId, adminNotes.trim(), admin.token);
        showToast('Refund request rejected.', 'info');
      }
      setModalState(null);
      setAdminNotes('');
      await loadRefunds();
    } catch (err) {
      showToast(err.message || 'Refund update failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout title="Refund Management" subtitle="Review cancellation refund requests and process via Razorpay">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : refunds.length === 0 ? (
          <p className="text-muted mb-0">No refund requests found.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Booking</th>
                  <th>Traveler</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Gateway Refund ID</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((r) => (
                  <tr key={r.refundId}>
                    <td className="fw-semibold text-nowrap">{r.bookingReference}</td>
                    <td className="small">{r.userName}<br /><span className="text-muted text-break">{r.userEmail}</span></td>
                    <td className="fw-bold text-nowrap">₹{formatCurrency(r.amount)}</td>
                    <td className="small text-break">{r.reason}</td>
                    <td>
                      <span className={`badge rounded-pill ${r.status === 'PROCESSED' ? 'bg-success' : r.status === 'REJECTED' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td className="small text-break">{r.razorpayRefundId || '—'}</td>
                    <td>
                      {r.status === 'REQUESTED' ? (
                        <div className="d-flex flex-wrap gap-1" style={{ minWidth: 140 }}>
                          <button type="button" className="btn btn-success btn-sm rounded-pill" onClick={() => openModal(r, 'PROCESS')}>
                            Process Refund
                          </button>
                          <button type="button" className="btn btn-outline-danger btn-sm rounded-pill" onClick={() => openModal(r, 'REJECT')}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="small text-muted">{r.adminNotes || 'Handled'}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalState && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !submitting && setModalState(null)}
        >
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleConfirmAction} className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">
                  {modalState.action === 'PROCESS' ? 'Process Refund' : 'Reject Refund'} · {modalState.bookingReference}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={submitting}
                  onClick={() => setModalState(null)}
                />
              </div>
              <div className="modal-body pt-0">
                <label className="form-label small fw-semibold">
                  {modalState.action === 'PROCESS'
                    ? 'Admin processing notes'
                    : 'Rejection reason (required)'}
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  required={modalState.action === 'REJECT'}
                />
              </div>
              <div className="modal-footer border-0">
                <button
                  type="button"
                  className="btn btn-light rounded-pill px-3"
                  disabled={submitting}
                  onClick={() => setModalState(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`btn rounded-pill px-4 ${modalState.action === 'PROCESS' ? 'btn-success' : 'btn-danger'}`}
                  disabled={submitting || (modalState.action === 'REJECT' && !adminNotes.trim())}
                >
                  {submitting
                    ? 'Submitting...'
                    : modalState.action === 'PROCESS'
                    ? 'Confirm Process Refund'
                    : 'Confirm Reject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
