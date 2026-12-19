import { useCallback, useEffect, useState } from 'react';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function AdminApprovalsPage({ type = 'DESTINATIONS' }) {
  const isPackages = type === 'PACKAGES';
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPending = useCallback(async () => {
    setLoading(true);
    try {
      const data = isPackages
        ? await adminService.getPendingPackages(admin?.token)
        : await adminService.getPendingDestinations(admin?.token);
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load pending approvals.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isPackages, admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadPending();
  }, [loadPending]);

  const handleApprove = async (id) => {
    try {
      if (isPackages) {
        await adminService.approvePackage(id, admin.token);
      } else {
        await adminService.approveDestination(id, admin.token);
      }
      showToast(`${isPackages ? 'Package' : 'Destination'} approved!`, 'success');
      await loadPending();
    } catch (err) {
      showToast(err.message || 'Approval failed.', 'error');
    }
  };

  const openRejectModal = (id, name) => {
    setRejectTarget({ id, name });
    setRejectReason('');
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectTarget || !rejectReason.trim()) return;
    setSubmitting(true);
    try {
      if (isPackages) {
        await adminService.rejectPackage(rejectTarget.id, rejectReason.trim(), admin.token);
      } else {
        await adminService.rejectDestination(rejectTarget.id, rejectReason.trim(), admin.token);
      }
      showToast(`${isPackages ? 'Package' : 'Destination'} rejected with feedback.`, 'info');
      setRejectTarget(null);
      setRejectReason('');
      await loadPending();
    } catch (err) {
      showToast(err.message || 'Rejection failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title={isPackages ? 'Package Approval Queue' : 'Destination Approval Queue'}
      subtitle="Review contributor submissions and pending edits before publishing"
    >
      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <i className="fa-solid fa-circle-check fa-3x text-success mb-3" />
          <h5 className="fw-bold">All Caught Up!</h5>
          <p className="text-muted mb-0">
            No pending {isPackages ? 'travel packages' : 'destinations'} waiting for review.
          </p>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {items.map((item) => {
            const id = isPackages ? item.packageId : item.destinationId;
            return (
              <div key={id} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                  <div className="min-w-0 flex-grow-1">
                    <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                      <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill">
                        {item.hasPendingUpdate ? 'PENDING UPDATE' : item.approvalStatus}
                      </span>
                      <small className="text-muted">Submitted by: {item.createdByName || 'Contributor'}</small>
                    </div>
                    <h5 className="fw-bold mb-1 text-break">{item.name}</h5>
                    <p className="text-muted small mb-2 text-break">{item.description}</p>
                    <div className="small text-secondary">
                      {isPackages ? (
                        <>
                          Destination: <strong>{item.destinationName}</strong> ({item.destinationApprovalStatus}) · ₹
                          {formatCurrency(item.pricePerPerson)} · {item.days}D/{item.nights}N
                        </>
                      ) : (
                        <>
                          Location: <strong>{[item.city, item.state, item.country].filter(Boolean).join(', ') || item.location}</strong> ·
                          Category: {item.category} · Est. ₹{formatCurrency(item.budget)}
                        </>
                      )}
                    </div>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-success btn-sm rounded-pill px-3"
                      onClick={() => handleApprove(id)}
                    >
                      <i className="fa-solid fa-check me-1" /> Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm rounded-pill px-3"
                      onClick={() => openRejectModal(id, item.name)}
                    >
                      <i className="fa-solid fa-xmark me-1" /> Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !submitting && setRejectTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleConfirmReject} className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">
                  Reject {isPackages ? 'Package' : 'Destination'}: {rejectTarget.name}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={submitting}
                  onClick={() => setRejectTarget(null)}
                />
              </div>
              <div className="modal-body pt-0">
                <label className="form-label small fw-semibold">
                  Reason for contributor (required)
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="Provide clear feedback so the contributor can revise and resubmit..."
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  required
                />
              </div>
              <div className="modal-footer border-0">
                <button
                  type="button"
                  className="btn btn-light rounded-pill px-3"
                  disabled={submitting}
                  onClick={() => setRejectTarget(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-danger rounded-pill px-4"
                  disabled={submitting || !rejectReason.trim()}
                >
                  {submitting ? 'Rejecting...' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
