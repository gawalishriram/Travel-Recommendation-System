import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';
import DestinationMap from '../components/DestinationMap';

export default function AdminApprovalsPage({ type = 'DESTINATIONS' }) {
  const isPackages = type === 'PACKAGES';
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [previewItem, setPreviewItem] = useState(null);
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
      setPreviewItem(null);
      await loadPending();
    } catch (err) {
      showToast(err.message || 'Approval failed.', 'error');
    }
  };

  const openRejectModal = (id, name) => {
    setPreviewItem(null);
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

  const getItemImages = (item) => {
    if (!item) return [];
    if (isPackages) {
      const urls = [...(item.imageUrls || [])];
      if (item.primaryImageUrl && !urls.includes(item.primaryImageUrl)) {
        urls.unshift(item.primaryImageUrl);
      }
      return urls;
    }
    const imgs = (item.images || []).map((i) => i.imageUrl).filter(Boolean);
    if (item.imageUrl && !imgs.includes(item.imageUrl)) imgs.unshift(item.imageUrl);
    return imgs;
  };

  return (
    <AdminLayout
      title={isPackages ? 'Package Approval Queue' : 'Destination Approval Queue'}
      subtitle="Inspect cover photos, galleries, map coordinates & details before publishing"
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
            const gallery = getItemImages(item);
            const cover = isPackages ? item.primaryImageUrl : (item.primaryImageUrl || item.imageUrl || gallery[0]);
            return (
              <div key={id} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                  <div className="d-flex gap-3 align-items-start flex-wrap flex-sm-nowrap min-w-0 flex-grow-1">
                    {cover && (
                      <img
                        src={getImageUrl(cover)}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="rounded-3 border flex-shrink-0"
                        style={{ width: 96, height: 72, objectFit: 'cover' }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                        }}
                      />
                    )}
                    <div className="min-w-0 flex-grow-1">
                      <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
                        <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill">
                          {item.hasPendingUpdate ? 'PENDING UPDATE' : item.approvalStatus}
                        </span>
                        <small className="text-muted">Submitted by: {item.createdByName || 'Contributor'}</small>
                        {gallery.length > 0 && (
                          <span className="badge bg-light text-dark border rounded-pill">
                            <i className="fa-regular fa-images me-1" />
                            {gallery.length} photo{gallery.length > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                      <h5 className="fw-bold mb-1 text-break">{item.name}</h5>
                      <p className="text-muted small mb-2 text-break">
                        {item.shortDescription || item.description}
                      </p>
                      <div className="small text-secondary text-break">
                        {isPackages ? (
                          <>
                            Destination: <strong>{item.destinationName}</strong> ({item.destinationApprovalStatus}) · ₹
                            {formatCurrency(item.pricePerPerson)} · {item.days}D/{item.nights}N
                          </>
                        ) : (
                          <>
                            Location: <strong>{[item.city, item.state, item.country].filter(Boolean).join(', ') || item.location}</strong> ·
                            Category: {item.category} · Est. ₹{formatCurrency(item.budget)}
                            {item.latitude != null && item.longitude != null && (
                              <span className="ms-2 text-primary">
                                <i className="fa-solid fa-location-dot me-1" />
                                GPS Pin Set
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm rounded-pill px-3"
                      onClick={() => setPreviewItem(item)}
                    >
                      <i className="fa-solid fa-eye me-1" /> Preview
                    </button>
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

      {/* PREVIEW MODAL (GALLERY + MAIN COVER + MAP + RICH DETAILS) */}
      {previewItem && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setPreviewItem(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-bottom">
                <h5 className="modal-title fw-bold text-break">{previewItem.name}</h5>
                <button type="button" className="btn-close" onClick={() => setPreviewItem(null)} />
              </div>
              <div className="modal-body">
                {(() => {
                  const imgs = getItemImages(previewItem);
                  const mainCover = isPackages
                    ? previewItem.primaryImageUrl
                    : (previewItem.primaryImageUrl || previewItem.imageUrl || imgs[0]);
                  return (
                    <>
                      {imgs.length > 0 && (
                        <div className="mb-3">
                          <div className="small fw-bold text-muted mb-2">
                            Main Cover & Uploaded Gallery ({imgs.length})
                          </div>
                          <div className="row g-2">
                            {imgs.map((url, idx) => (
                              <div key={idx} className="col-6 col-sm-4">
                                <div className={`position-relative rounded-3 overflow-hidden border ${url === mainCover ? 'border-primary border-2' : ''}`}>
                                  <img
                                    src={getImageUrl(url)}
                                    alt=""
                                    className="w-100"
                                    style={{ height: 110, objectFit: 'cover' }}
                                    onError={(e) => {
                                      e.currentTarget.onerror = null;
                                      e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                                    }}
                                  />
                                  {url === mainCover && (
                                    <span className="badge bg-primary position-absolute top-0 start-0 m-1">
                                      Main Cover
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <p className="small text-secondary text-break mb-3">{previewItem.description}</p>

                      {!isPackages && (
                        <div className="row g-2 small mb-3">
                          {previewItem.highlights && (
                            <div className="col-md-6"><div className="p-2 bg-light rounded-3"><strong>Highlights:</strong> {previewItem.highlights}</div></div>
                          )}
                          {previewItem.nearbyAttractions && (
                            <div className="col-md-6"><div className="p-2 bg-light rounded-3"><strong>Attractions:</strong> {previewItem.nearbyAttractions}</div></div>
                          )}
                          {previewItem.activities && (
                            <div className="col-md-6"><div className="p-2 bg-light rounded-3"><strong>Activities:</strong> {previewItem.activities}</div></div>
                          )}
                          {previewItem.accommodationInfo && (
                            <div className="col-md-6"><div className="p-2 bg-light rounded-3"><strong>Accommodation:</strong> {previewItem.accommodationInfo}</div></div>
                          )}
                          {previewItem.travelTips && (
                            <div className="col-md-6"><div className="p-2 bg-light rounded-3"><strong>Travel Tips:</strong> {previewItem.travelTips}</div></div>
                          )}
                          {previewItem.safetyInfo && (
                            <div className="col-md-6"><div className="p-2 bg-light rounded-3"><strong>Safety Info:</strong> {previewItem.safetyInfo}</div></div>
                          )}
                        </div>
                      )}

                      {!isPackages && previewItem.latitude != null && previewItem.longitude != null && (
                        <div>
                          <div className="small fw-bold text-muted mb-2">
                            Map Location ({previewItem.latitude}, {previewItem.longitude})
                          </div>
                          <DestinationMap destinations={[previewItem]} height={240} />
                          {previewItem.fullAddress && (
                            <div className="small text-muted mt-2 text-break">
                              <i className="fa-solid fa-location-dot text-primary me-1" />
                              {previewItem.fullAddress}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
              <div className="modal-footer border-top">
                <button type="button" className="btn btn-light rounded-pill px-3" onClick={() => setPreviewItem(null)}>
                  Close
                </button>
                <button
                  type="button"
                  className="btn btn-outline-danger rounded-pill px-3"
                  onClick={() => openRejectModal(isPackages ? previewItem.packageId : previewItem.destinationId, previewItem.name)}
                >
                  Reject
                </button>
                <button
                  type="button"
                  className="btn btn-success rounded-pill px-4"
                  onClick={() => handleApprove(isPackages ? previewItem.packageId : previewItem.destinationId)}
                >
                  Approve & Publish
                </button>
              </div>
            </div>
          </div>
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
