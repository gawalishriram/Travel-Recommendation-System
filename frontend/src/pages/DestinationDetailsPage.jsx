import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest, DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';

const RATING_LABELS = {
  1: '1 Star — Poor',
  2: '2 Stars — Fair',
  3: '3 Stars — Good',
  4: '4 Stars — Great',
  5: '5 Stars — Outstanding',
};

export default function DestinationDetailsPage() {
  const { id } = useParams();
  const { user, logoutUser } = useAuth();

  const [destination, setDestination] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [alert, setAlert] = useState(null);

  const [selectedRating, setSelectedRating] = useState(5);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      let targetId = id;
      const allDests = await apiRequest('/destinations', { token: user?.token }).catch(() => []);
      if (!targetId && Array.isArray(allDests) && allDests.length > 0) {
        targetId = String(allDests[0].destinationId);
      }
      if (!targetId) {
        setNotFound(true);
        return;
      }

      const [destData, revData, favData] = await Promise.all([
        apiRequest(`/destinations/${targetId}`, { token: user?.token }),
        apiRequest(`/destinations/${targetId}/reviews`).catch(() => []),
        apiRequest('/favorites', { token: user?.token }).catch(() => []),
      ]);

      setDestination(destData);
      setReviews(Array.isArray(revData) ? revData : []);

      const favList = Array.isArray(favData) ? favData : [];
      setIsFavorite(
        favList.some((f) => Number(f.destinationId) === Number(destData.destinationId))
      );

      if (Array.isArray(allDests)) {
        setRelated(
          allDests
            .filter(
              (d) =>
                d.destinationId !== destData.destinationId &&
                (d.category === destData.category || d.season === destData.season)
            )
            .slice(0, 3)
        );
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [id, user?.token, logoutUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleFavorite = async () => {
    if (!destination) return;
    try {
      if (isFavorite) {
        await apiRequest(`/favorites/remove/${destination.destinationId}`, {
          method: 'DELETE',
          token: user?.token,
        });
        setIsFavorite(false);
        setAlert({ type: 'info', text: 'Removed from favorites.' });
      } else {
        await apiRequest(`/favorites/add/${destination.destinationId}`, {
          method: 'POST',
          token: user?.token,
        });
        setIsFavorite(true);
        setAlert({ type: 'success', text: 'Added to favorites!' });
      }
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Failed to update favorite.' });
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!destination) return;
    setSubmittingReview(true);
    setAlert(null);

    try {
      await apiRequest(`/destinations/${destination.destinationId}/review`, {
        method: 'POST',
        token: user?.token,
        body: { rating: selectedRating, comment: comment.trim() },
      });
      setComment('');
      setAlert({ type: 'success', text: 'Thank you! Your rating and experience have been saved.' });
      await loadAll();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to submit review.' });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async () => {
    if (!destination || !window.confirm('Are you sure you want to remove your review?')) return;
    try {
      await apiRequest(`/destinations/${destination.destinationId}/review`, {
        method: 'DELETE',
        token: user?.token,
      });
      setAlert({ type: 'info', text: 'Your review has been removed.' });
      await loadAll();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to delete review.' });
    }
  };

  const averageRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + (r.rating || 5), 0) / reviews.length).toFixed(1)
      : destination?.rating != null
      ? Number(destination.rating).toFixed(1)
      : '5.0';

  const activeStar = hoveredRating || selectedRating;

  return (
    <UserLayout
      title={destination?.name || 'Destination Details'}
      subtitle="Explore destination highlights, traveler reviews & book your trip"
    >
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {loading ? (
        <div className="text-center py-5">
          <i className="fa-solid fa-spinner fa-spin fa-3x text-primary mb-3" />
          <h5 className="text-muted fw-semibold">Discovering destination details...</h5>
        </div>
      ) : notFound || !destination ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center my-4">
          <i className="fa-solid fa-map-location-dot fa-3x text-muted mb-3" />
          <h4 className="fw-bold">Destination Not Found</h4>
          <p className="text-muted mb-4">
            The requested destination could not be loaded or may have been removed.
          </p>
          <div>
            <Link to="/dashboard" className="btn btn-primary rounded-pill px-4 me-2">
              Back to Dashboard
            </Link>
            <Link to="/recommendations" className="btn btn-outline-primary rounded-pill px-4">
              AI Recommendations
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* HERO DESTINATION CARD */}
          <div className="card border-0 shadow-sm rounded-4 overflow-hidden mb-4">
            <div className="row g-0">
              <div className="col-lg-6">
                <img
                  src={getImageUrl(destination.imageUrl)}
                  alt={destination.name}
                  className="w-100 h-100"
                  style={{ minHeight: 380, objectFit: 'cover' }}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                  }}
                />
              </div>

              <div className="col-lg-6 p-4 p-lg-5 d-flex flex-column justify-content-between">
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
                    <span className="badge rounded-pill bg-primary-subtle text-primary px-3 py-2">
                      {destination.category || 'Travel'}
                    </span>
                    <span className="badge rounded-pill bg-success-subtle text-success px-3 py-2">
                      {destination.season || 'All Season'}
                    </span>
                    <span className="badge rounded-pill bg-warning-subtle text-dark px-3 py-2 fw-bold">
                      <i className="fa-solid fa-star text-warning me-1" />
                      {averageRating} ({reviews.length || destination.reviewCount || 0} reviews)
                    </span>
                  </div>

                  <h2 className="fw-bold text-dark mb-2">{destination.name}</h2>

                  {destination.location && (
                    <p className="text-primary fw-semibold mb-3">
                      <i className="fa-solid fa-location-dot me-1" /> {destination.location}
                    </p>
                  )}

                  <p className="text-muted mb-4" style={{ lineHeight: 1.75 }}>
                    {destination.description ||
                      'A breathtaking getaway offering picturesque views, rich culture and unforgettable experiences.'}
                  </p>
                </div>

                <div className="pt-4 border-top">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
                    <div>
                      <small className="text-muted d-block fw-semibold">
                        Estimated Budget / Person
                      </small>
                      <h3 className="fw-bold text-success mb-0">
                        ₹{formatCurrency(destination.budget)}
                      </h3>
                    </div>

                    <div className="d-flex gap-2 flex-wrap">
                      <button
                        type="button"
                        className="btn btn-outline-danger rounded-pill px-3 py-2 fw-semibold"
                        onClick={toggleFavorite}
                      >
                        <i className={`${isFavorite ? 'fa-solid' : 'fa-regular'} fa-heart me-1`} />
                        {isFavorite ? 'Favorited' : 'Save Favorite'}
                      </button>
                      <a
                        href="#reviewsSection"
                        className="btn btn-outline-primary rounded-pill px-3 py-2 fw-semibold"
                      >
                        <i className="fa-solid fa-comment-dots me-1" /> Reviews
                      </a>
                      <Link
                        to={`/booking?destinationId=${destination.destinationId}`}
                        className="btn btn-primary rounded-pill px-4 py-2 fw-semibold shadow-sm"
                      >
                        <i className="fa-solid fa-ticket me-1" /> Book Trip Now
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* HIGHLIGHTS GRID */}
          <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
            <h4 className="fw-bold mb-4">
              <i className="fa-solid fa-circle-info text-primary me-2" />
              Destination Reality & Highlights
            </h4>
            <div className="row g-3">
              <div className="col-md-4">
                <div className="p-3 bg-light rounded-4 h-100 d-flex align-items-center gap-3">
                  <div className="bg-primary-subtle text-primary p-3 rounded-3">
                    <i className="fa-solid fa-map-location-dot fs-5" />
                  </div>
                  <div>
                    <small className="text-muted d-block fw-semibold">Exact Location / Region</small>
                    <span className="fw-bold text-dark">
                      {destination.location || `${destination.category || 'Popular'} Destination`}
                    </span>
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="p-3 bg-light rounded-4 h-100 d-flex align-items-center gap-3">
                  <div className="bg-warning-subtle text-warning p-3 rounded-3">
                    <i className="fa-solid fa-calendar-check fs-5" />
                  </div>
                  <div>
                    <small className="text-muted d-block fw-semibold">Best Time to Visit</small>
                    <span className="fw-bold text-dark">
                      {destination.bestTimeToVisit || destination.season || 'All year round'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="p-3 bg-light rounded-4 h-100 d-flex align-items-center gap-3">
                  <div className="bg-success-subtle text-success p-3 rounded-3">
                    <i className="fa-solid fa-sparkles fs-5" />
                  </div>
                  <div>
                    <small className="text-muted d-block fw-semibold">Key Highlights</small>
                    <span className="fw-bold text-dark">
                      {destination.highlights ||
                        'Scenic landscapes, historical heritage & authentic local cuisine'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* REVIEWS SECTION */}
          <div className="row g-4 mb-4" id="reviewsSection">
            <div className="col-lg-5">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <h5 className="fw-bold mb-3">
                  <i className="fa-solid fa-pen-to-square text-primary me-2" />
                  Write or Update Your Review
                </h5>
                <form onSubmit={handleReviewSubmit}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold small text-muted">Your Rating</label>
                    <div
                      className="d-flex gap-2 fs-3 mb-1"
                      onMouseLeave={() => setHoveredRating(0)}
                    >
                      {[1, 2, 3, 4, 5].map((val) => (
                        <i
                          key={val}
                          role="button"
                          className={`fa-solid fa-star ${
                            val <= activeStar ? 'text-warning' : 'text-secondary opacity-25'
                          }`}
                          onMouseEnter={() => setHoveredRating(val)}
                          onClick={() => setSelectedRating(val)}
                        />
                      ))}
                    </div>
                    <small className="text-warning fw-semibold">
                      {RATING_LABELS[activeStar]}
                    </small>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold small text-muted">
                      Share Your Experience
                    </label>
                    <textarea
                      className="form-control rounded-3"
                      rows={4}
                      placeholder="What did you love about this destination?"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary rounded-pill px-4 fw-semibold w-100"
                    disabled={submittingReview}
                  >
                    {submittingReview ? (
                      <>
                        <i className="fa-solid fa-spinner fa-spin me-2" /> Submitting...
                      </>
                    ) : (
                      <>
                        <i className="fa-solid fa-paper-plane me-2" /> Submit Review
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            <div className="col-lg-7">
              <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h5 className="fw-bold mb-0">
                    <i className="fa-solid fa-comments text-primary me-2" />
                    Traveler Reviews ({reviews.length})
                  </h5>
                  <span className="badge bg-warning-subtle text-dark px-3 py-2 rounded-pill fw-bold">
                    ⭐ {averageRating} Avg
                  </span>
                </div>

                {reviews.length === 0 ? (
                  <div className="text-center py-4 text-muted">
                    <i className="fa-regular fa-comment-dots fa-2x mb-2 d-block" />
                    <span>No reviews yet. Be the first to share your experience!</span>
                  </div>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {reviews.map((r) => {
                      const initials = r.userName
                        ? r.userName.trim().substring(0, 2).toUpperCase()
                        : 'U';
                      const isOwn = user?.userId && String(r.userId) === String(user.userId);
                      const dateStr = r.createdAt
                        ? new Date(r.createdAt).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'Recently';

                      return (
                        <div key={r.reviewId} className="p-3 border rounded-4 bg-light bg-opacity-50">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div className="d-flex align-items-center gap-3">
                              <div className="reviewer-avatar">{initials}</div>
                              <div>
                                <h6 className="fw-bold mb-0 text-dark">
                                  {r.userName || 'Traveler'}
                                </h6>
                                <small className="text-muted">{dateStr}</small>
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <div>
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <i
                                    key={star}
                                    className={`fa-solid fa-star small me-1 ${
                                      star <= (r.rating || 5)
                                        ? 'text-warning'
                                        : 'text-muted opacity-25'
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="badge bg-warning-subtle text-dark fw-bold">
                                {Number(r.rating || 5).toFixed(1)}
                              </span>
                              {isOwn && (
                                <button
                                  type="button"
                                  className="btn btn-link text-danger p-0 ms-1"
                                  title="Delete your review"
                                  onClick={handleDeleteReview}
                                >
                                  <i className="fa-regular fa-trash-can" />
                                </button>
                              )}
                            </div>
                          </div>
                          {r.comment && r.comment.trim() ? (
                            <p className="text-secondary mt-3 mb-0 small" style={{ lineHeight: 1.6 }}>
                              {r.comment}
                            </p>
                          ) : (
                            <p className="text-muted mt-2 mb-0 fst-italic small">
                              Rated without comment.
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RELATED DESTINATIONS */}
          <div className="card border-0 shadow-sm rounded-4 p-4">
            <h5 className="fw-bold mb-3">
              <i className="fa-solid fa-compass text-primary me-2" />
              Similar Destinations You Might Like
            </h5>
            {related.length === 0 ? (
              <p className="text-muted small mb-0">No other similar destinations found.</p>
            ) : (
              <div className="row g-3">
                {related.map((d) => (
                  <div className="col-md-4" key={d.destinationId}>
                    <Link
                      to={`/destinations/${d.destinationId}`}
                      className="card h-100 border-0 shadow-sm rounded-4 overflow-hidden text-decoration-none"
                    >
                      <img
                        src={getImageUrl(d.imageUrl)}
                        alt={d.name}
                        style={{ height: 160, objectFit: 'cover' }}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                        }}
                      />
                      <div className="p-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <span className="badge bg-primary-subtle text-primary rounded-pill small">
                            {d.category || 'Travel'}
                          </span>
                          <span className="text-warning small fw-bold">
                            <i className="fa-solid fa-star me-1" />
                            {d.rating != null ? Number(d.rating).toFixed(1) : '5.0'}
                          </span>
                        </div>
                        <h6 className="fw-bold mb-2 text-dark">{d.name}</h6>
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="fw-bold text-success">₹{formatCurrency(d.budget)}</span>
                          <span className="text-primary small fw-semibold">View Details →</span>
                        </div>
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </UserLayout>
  );
}
