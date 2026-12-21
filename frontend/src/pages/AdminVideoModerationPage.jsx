import { useCallback, useEffect, useState } from 'react';
import { getImageUrl } from '../services/api';
import { videoService } from '../services/videoService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

const STATUS_BADGE = {
  APPROVED: 'bg-success-subtle text-success',
  PENDING: 'bg-warning-subtle text-warning-emphasis',
  REJECTED: 'bg-danger-subtle text-danger',
};

export default function AdminVideoModerationPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();

  const [videos, setVideos] = useState([]);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [loading, setLoading] = useState(true);
  const [previewVideo, setPreviewVideo] = useState(null);
  const [actionTarget, setActionTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadVideos = useCallback(async () => {
    setLoading(true);
    try {
      const data = await videoService.getAllVideosAdmin(statusFilter, admin?.token);
      setVideos(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load destination videos.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  const handleApprove = async (videoId) => {
    try {
      await videoService.approveVideo(videoId, admin.token);
      showToast('Destination video approved!', 'success');
      setPreviewVideo(null);
      await loadVideos();
    } catch (err) {
      showToast(err.message || 'Unable to approve video.', 'error');
    }
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionTarget) return;
    setSubmitting(true);
    try {
      if (actionTarget.mode === 'REJECT') {
        await videoService.rejectVideo(actionTarget.video.videoId, reason.trim(), admin.token);
        showToast('Video rejected with reason.', 'info');
      } else {
        await videoService.deleteVideoAdmin(actionTarget.video.videoId, reason.trim(), admin.token);
        showToast('Video removed from platform.', 'info');
      }
      setActionTarget(null);
      setReason('');
      setPreviewVideo(null);
      await loadVideos();
    } catch (err) {
      showToast(err.message || 'Moderation action failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title="Video Moderation Queue"
      subtitle="Review contributor destination videos, inspect playback, approve, reject, or remove"
    >
      <div className="d-flex flex-wrap gap-2 mb-3">
        {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map((st) => (
          <button
            key={st}
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${statusFilter === st ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setStatusFilter(st)}
          >
            {st}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <i className="fa-solid fa-film fa-2x text-muted mb-2" />
          <p className="text-muted mb-0">No videos matching filter: {statusFilter}</p>
        </div>
      ) : (
        <div className="row g-3">
          {videos.map((v) => (
            <div key={v.videoId} className="col-md-6">
              <div className="bg-white rounded-4 border p-3 shadow-sm h-100 d-flex flex-column">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <div>
                    <h6 className="fw-bold mb-1 text-break">{v.title}</h6>
                    <small className="text-muted d-block">
                      {v.destinationName} · By {v.contributorName}
                    </small>
                  </div>
                  <span className={`badge rounded-pill ${STATUS_BADGE[v.approvalStatus] || 'bg-secondary'}`}>
                    {v.approvalStatus}
                  </span>
                </div>

                {v.description && <p className="small text-secondary mb-2 text-break">{v.description}</p>}
                {v.rejectionReason && (
                  <div className="small text-danger mb-2 text-break">
                    <strong>Rejection Reason:</strong> {v.rejectionReason}
                  </div>
                )}

                <div className="mt-auto d-flex flex-wrap gap-2 pt-2 border-top">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm rounded-pill px-3"
                    onClick={() => setPreviewVideo(v)}
                  >
                    <i className="fa-solid fa-play me-1" /> Watch
                  </button>
                  {v.approvalStatus !== 'APPROVED' && (
                    <button
                      type="button"
                      className="btn btn-success btn-sm rounded-pill px-3"
                      onClick={() => handleApprove(v.videoId)}
                    >
                      Approve
                    </button>
                  )}
                  {v.approvalStatus !== 'REJECTED' && (
                    <button
                      type="button"
                      className="btn btn-outline-warning btn-sm rounded-pill px-3"
                      onClick={() => {
                        setActionTarget({ mode: 'REJECT', video: v });
                        setReason('');
                      }}
                    >
                      Reject
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm rounded-pill px-3"
                    onClick={() => {
                      setActionTarget({ mode: 'REMOVE', video: v });
                      setReason('');
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewVideo && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
          onClick={() => setPreviewVideo(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark text-white rounded-4 border-0 overflow-hidden">
              <div className="modal-header border-secondary">
                <h6 className="modal-title fw-bold mb-0">{previewVideo.title}</h6>
                <button type="button" className="btn-close btn-close-white" onClick={() => setPreviewVideo(null)} />
              </div>
              <div className="modal-body p-3">
                <video
                  src={getImageUrl(previewVideo.videoUrl)}
                  poster={previewVideo.thumbnailUrl ? getImageUrl(previewVideo.thumbnailUrl) : undefined}
                  controls
                  autoPlay
                  preload="metadata"
                  className="w-100 rounded-3"
                  style={{ maxHeight: '70vh', background: '#000' }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {actionTarget && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !submitting && setActionTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleConfirmAction} className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">
                  {actionTarget.mode === 'REJECT' ? 'Reject Video' : 'Remove Video'}
                </h5>
                <button type="button" className="btn-close" disabled={submitting} onClick={() => setActionTarget(null)} />
              </div>
              <div className="modal-body pt-0">
                <p className="small text-muted">
                  Video: <strong>{actionTarget.video.title}</strong>
                </p>
                <label className="form-label small fw-semibold">Reason *</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </div>
              <div className="modal-footer border-0">
                <button type="button" className="btn btn-light rounded-pill px-3" disabled={submitting} onClick={() => setActionTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger rounded-pill px-4" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
