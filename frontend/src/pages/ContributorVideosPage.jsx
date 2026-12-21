import { useCallback, useEffect, useState } from 'react';
import { getImageUrl } from '../services/api';
import { contributorService } from '../services/contributorService';
import { destinationService } from '../services/destinationService';
import { mediaService } from '../services/mediaService';
import { videoService } from '../services/videoService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ContributorLayout from '../components/ContributorLayout';
import AlertBanner from '../components/AlertBanner';
import { optimizeImageFile } from '../utils/imageUtils';

const STATUS_BADGE = {
  APPROVED: 'bg-success-subtle text-success',
  PENDING: 'bg-warning-subtle text-warning-emphasis',
  REJECTED: 'bg-danger-subtle text-danger',
};

export default function ContributorVideosPage() {
  const { contributor, logoutContributor } = useAuth();
  const { showToast } = useToast();

  const [videos, setVideos] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [destinationId, setDestinationId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [videoMeta, setVideoMeta] = useState(null);
  const [thumbMeta, setThumbMeta] = useState(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewVideo, setPreviewVideo] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setAlert(null);
    try {
      const [myVids, myDests, approvedDests] = await Promise.all([
        videoService.getMyVideos(contributor?.token),
        contributorService.getMyDestinations(contributor?.token).catch(() => []),
        destinationService.getAll().catch(() => []),
      ]);
      setVideos(Array.isArray(myVids) ? myVids : []);
      const combined = new Map();
      (Array.isArray(myDests) ? myDests : []).forEach((d) => combined.set(d.destinationId, d));
      (Array.isArray(approvedDests) ? approvedDests : []).forEach((d) => {
        if (!combined.has(d.destinationId)) combined.set(d.destinationId, d);
      });
      const destList = Array.from(combined.values());
      setDestinations(destList);
      if (!destinationId && destList.length > 0) {
        setDestinationId(String(destList[0].destinationId));
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutContributor();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to load destination videos.' });
    } finally {
      setLoading(false);
    }
  }, [contributor?.token, logoutContributor, destinationId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setVideoMeta(null);
    setThumbMeta(null);
  };

  const handleVideoFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['video/mp4', 'video/webm'].includes(file.type)) {
      setAlert({ type: 'danger', text: 'Only MP4 and WebM video files are supported.' });
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setAlert({ type: 'danger', text: 'Video file size must not exceed 50 MB.' });
      return;
    }
    setUploadingVideo(true);
    setAlert(null);
    try {
      const uploaded = await mediaService.uploadFile(file, 'destination_video', contributor.token);
      setVideoMeta(uploaded);
      showToast('Video file uploaded! Save the form to submit for review.', 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Video upload failed.' });
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleThumbFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingThumb(true);
    setAlert(null);
    try {
      const optimized = await optimizeImageFile(file);
      const uploaded = await mediaService.uploadFile(optimized, 'video_thumbnail', contributor.token);
      setThumbMeta(uploaded);
      showToast('Thumbnail uploaded!', 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Thumbnail upload failed.' });
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!destinationId || !title.trim() || !videoMeta?.url) {
      setAlert({ type: 'danger', text: 'Destination, video title, and uploaded video file are required.' });
      return;
    }
    setSaving(true);
    setAlert(null);
    const payload = {
      destinationId: Number(destinationId),
      title: title.trim(),
      description: description.trim() || null,
      videoUrl: videoMeta.url,
      storageKey: videoMeta.storageKey || null,
      storageProvider: videoMeta.storageProvider || 'LOCAL',
      thumbnailUrl: thumbMeta?.url || null,
      contentType: videoMeta.contentType || null,
      fileSize: videoMeta.fileSize || null,
      durationSeconds: videoMeta.durationSeconds || null,
    };
    try {
      if (editingId) {
        await videoService.updateVideo(editingId, payload, contributor.token);
        showToast('Video updated and re-queued for administrator review.', 'success');
      } else {
        await videoService.createVideo(payload, contributor.token);
        showToast('Video submitted for administrator approval!', 'success');
      }
      resetForm();
      await loadData();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to save video.' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (v) => {
    setEditingId(v.videoId);
    setDestinationId(String(v.destinationId));
    setTitle(v.title || '');
    setDescription(v.description || '');
    setVideoMeta({
      url: v.videoUrl,
      storageProvider: v.storageProvider || 'LOCAL',
      contentType: v.contentType || 'video/mp4',
      fileSize: v.fileSize || 0,
      durationSeconds: v.durationSeconds || null,
    });
    setThumbMeta(v.thumbnailUrl ? { url: v.thumbnailUrl } : null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (videoId) => {
    try {
      await videoService.deleteVideo(videoId, contributor.token);
      showToast('Video deleted.', 'info');
      if (editingId === videoId) resetForm();
      await loadData();
    } catch (err) {
      showToast(err.message || 'Unable to delete video.', 'error');
    }
  };

  return (
    <ContributorLayout
      title="Destination Videos"
      subtitle="Upload travel video clips, manage thumbnails, and track admin approval"
    >
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      <div className="row g-4">
        <div className="col-lg-5">
          <form onSubmit={handleSubmit} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">{editingId ? 'Edit / Replace Video' : 'Upload Destination Video'}</h5>
              {editingId && (
                <button type="button" className="btn btn-link btn-sm p-0" onClick={resetForm}>
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Destination *</label>
              <select
                className="form-select"
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                required
              >
                <option value="">Select destination...</option>
                {destinations.map((d) => (
                  <option key={d.destinationId} value={d.destinationId}>
                    {d.name} ({d.approvalStatus})
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Video Title *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Sunrise at Arthur's Seat"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                required
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Description (Optional)</label>
              <textarea
                className="form-control"
                rows={2}
                placeholder="Brief context about what travelers see in this clip..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold d-block">Video File (MP4 or WebM, max 50 MB) *</label>
              <label className={`btn btn-outline-primary btn-sm rounded-pill px-3 ${uploadingVideo ? 'disabled' : ''}`}>
                <i className={`fa-solid ${uploadingVideo ? 'fa-spinner fa-spin' : 'fa-video'} me-1`} />
                {uploadingVideo ? 'Uploading Video...' : videoMeta?.url ? 'Replace Video File' : 'Select Video File'}
                <input
                  type="file"
                  accept="video/mp4,video/webm"
                  hidden
                  disabled={uploadingVideo}
                  onChange={handleVideoFileChange}
                />
              </label>
              {videoMeta?.url && (
                <div className="mt-2">
                  <video
                    src={getImageUrl(videoMeta.url)}
                    controls
                    preload="metadata"
                    className="w-100 rounded-3 border"
                    style={{ maxHeight: 190, background: '#000' }}
                  />
                </div>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold d-block">Custom Thumbnail (Optional)</label>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <label className={`btn btn-outline-secondary btn-sm rounded-pill px-3 ${uploadingThumb ? 'disabled' : ''}`}>
                  <i className={`fa-solid ${uploadingThumb ? 'fa-spinner fa-spin' : 'fa-image'} me-1`} />
                  {uploadingThumb ? 'Uploading...' : thumbMeta?.url ? 'Replace Thumbnail' : 'Upload Thumbnail'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    disabled={uploadingThumb}
                    onChange={handleThumbFileChange}
                  />
                </label>
                {thumbMeta?.url && (
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-danger p-0"
                    onClick={() => setThumbMeta(null)}
                  >
                    Remove Thumbnail
                  </button>
                )}
              </div>
              {thumbMeta?.url && (
                <img
                  src={getImageUrl(thumbMeta.url)}
                  alt="Video thumbnail preview"
                  className="rounded-3 border mt-2"
                  style={{ width: 120, height: 74, objectFit: 'cover' }}
                />
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary rounded-pill px-4 w-100"
              disabled={saving || uploadingVideo || uploadingThumb}
            >
              {saving ? 'Submitting...' : editingId ? 'Save & Resubmit Video' : 'Submit Video for Approval'}
            </button>
          </form>
        </div>

        <div className="col-lg-7">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <h5 className="fw-bold mb-3">My Uploaded Videos ({videos.length})</h5>
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" />
              </div>
            ) : videos.length === 0 ? (
              <p className="text-muted small mb-0">
                No videos uploaded yet. Share scenic destination walkthroughs or activity previews for travelers!
              </p>
            ) : (
              <div className="d-flex flex-column gap-3">
                {videos.map((v) => (
                  <div key={v.videoId} className="p-3 rounded-4 border bg-light">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                      <div>
                        <h6 className="fw-bold mb-1 text-break">{v.title}</h6>
                        <small className="text-muted d-block">
                          Destination: <strong>{v.destinationName}</strong> · Provider: {v.storageProvider}
                        </small>
                      </div>
                      <span className={`badge rounded-pill ${STATUS_BADGE[v.approvalStatus] || 'bg-secondary'}`}>
                        {v.approvalStatus}
                      </span>
                    </div>

                    {v.description && <p className="small text-secondary mt-2 mb-2 text-break">{v.description}</p>}

                    {v.rejectionReason && (
                      <div className="small text-danger mb-2 text-break">
                        <strong>Admin Feedback:</strong> {v.rejectionReason}
                      </div>
                    )}

                    <div className="d-flex flex-wrap gap-2 mt-2">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm rounded-pill px-3"
                        onClick={() => setPreviewVideo(v)}
                      >
                        <i className="fa-solid fa-play me-1" /> Preview
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                        onClick={() => startEdit(v)}
                      >
                        <i className="fa-solid fa-pen me-1" /> Edit / Replace
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm rounded-pill px-3"
                        onClick={() => handleDelete(v.videoId)}
                      >
                        <i className="fa-solid fa-trash me-1" /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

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
    </ContributorLayout>
  );
}
