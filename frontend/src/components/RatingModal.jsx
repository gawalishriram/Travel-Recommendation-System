import { useEffect, useState } from 'react';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';

const RATING_DESCRIPTIONS = {
  1: '★☆☆☆☆ · Needs Improvement (1.0)',
  2: '★★☆☆☆ · Fair / Average (2.0)',
  3: '★★★☆☆ · Good Experience (3.0)',
  4: '★★★★☆ · Very Good / Recommended (4.0)',
  5: '★★★★★ · Incredible / Must Visit! (5.0)',
};

export default function RatingModal({
  isOpen,
  destination,
  onClose,
  onRated,
}) {
  const { user, logoutUser } = useAuth();
  const [selectedRating, setSelectedRating] = useState(5);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && destination) {
      const initial = Math.max(
        1,
        Math.min(5, Math.round(Number(destination.rating) || 5))
      );
      setSelectedRating(initial);
      setHoveredRating(0);
      setError('');
    }
  }, [isOpen, destination]);

  if (!isOpen || !destination) return null;

  const activeStar = hoveredRating || selectedRating;

  const handleSubmit = async () => {
    if (!user?.token) {
      setError('Please login to submit a rating.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const data = await destinationService.rate(
        destination.destinationId,
        selectedRating,
        user.token
      );
      const updatedRating =
        data?.rating ?? data?.destination?.rating ?? selectedRating;
      if (onRated) {
        onRated(destination.destinationId, Number(updatedRating));
      }
      onClose();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setError(err.message || 'Could not submit rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      role="dialog"
      style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
      onClick={onClose}
    >
      <div
        className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
        style={{ maxWidth: '440px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="modal-content border-0 shadow-lg"
          style={{ borderRadius: '24px', overflow: 'hidden', background: '#ffffff' }}
        >
          <div
            className="modal-header border-0 pb-0"
            style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #edf2f7 100%)' }}
          >
            <div className="d-flex align-items-center gap-2">
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#fff',
                  fontSize: '1.1rem',
                  boxShadow: '0 4px 12px rgba(245,158,11,0.3)',
                }}
              >
                <i className="fa-solid fa-star" />
              </div>
              <div>
                <h5 className="modal-title fw-bold mb-0 text-dark">Rate Destination</h5>
                <small className="text-muted">
                  {destination.name || `Destination #${destination.destinationId}`}
                </small>
              </div>
            </div>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
          </div>

          <div className="modal-body text-center py-4 px-4">
            <p className="text-muted small mb-2">
              How was your travel experience? Your feedback helps fellow travelers discover the best spots!
            </p>

            <div
              className="star-rating-container"
              onMouseLeave={() => setHoveredRating(0)}
            >
              {[1, 2, 3, 4, 5].map((val) => {
                const filled = val <= activeStar;
                return (
                  <i
                    key={val}
                    className={`${filled ? 'fa-solid selected' : 'fa-regular'} fa-star star-item ${
                      hoveredRating >= val ? 'hovered' : ''
                    }`}
                    onMouseEnter={() => setHoveredRating(val)}
                    onClick={() => setSelectedRating(val)}
                  />
                );
              })}
            </div>

            <div
              className="fw-semibold text-warning mb-3"
              style={{ fontSize: '0.95rem', minHeight: '24px' }}
            >
              {RATING_DESCRIPTIONS[activeStar] || `${activeStar} Stars`}
            </div>

            {error && (
              <div className="alert alert-danger py-2 px-3 small rounded-3 mb-0">
                {error}
              </div>
            )}
          </div>

          <div className="modal-footer border-0 pt-0 px-3 px-sm-4 pb-4 d-flex flex-wrap justify-content-between gap-2">
            <button
              type="button"
              className="btn btn-light rounded-pill px-4"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-warning text-dark fw-bold rounded-pill px-4 shadow-sm"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin me-1" /> Submitting...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-check me-1" /> Submit Rating
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
