import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { bookingService } from '../services/bookingService';
import { destinationService } from '../services/destinationService';
import { packageService } from '../services/packageService';
import { reviewService } from '../services/reviewService';
import { wishlistService } from '../services/wishlistService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AlertBanner from '../components/AlertBanner';
import DestinationMap from '../components/DestinationMap';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

export default function DestinationDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isUserAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [destination, setDestination] = useState(null);
  const [packages, setPackages] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [eligibleBooking, setEligibleBooking] = useState(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [alert, setAlert] = useState(null);

  const [selectedRating, setSelectedRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const [destData, pkgData, revData, similarData] = await Promise.all([
        destinationService.getById(id, user?.token),
        packageService.getByDestination(id).catch(() => []),
        reviewService.getForDestination(id).catch(() => []),
        destinationService.getSimilar(id).catch(() => []),
      ]);

      setDestination(destData);
      setActiveImgIdx(0);
      setPackages(Array.isArray(pkgData) ? pkgData : []);
      setReviews(Array.isArray(revData) ? revData : []);
      setRelated(Array.isArray(similarData) ? similarData : []);

      if (isUserAuthenticated && user?.token) {
        destinationService.recordView(id, user.token).catch(() => {});
        const [favData, myBookings] = await Promise.all([
          wishlistService.getWishlist(user.token).catch(() => []),
          bookingService.getMyBookings(user.token).catch(() => []),
        ]);
        const favList = Array.isArray(favData) ? favData : [];
        setIsFavorite(favList.some((f) => Number(f.destinationId) === Number(destData.destinationId)));

        const bookingsList = Array.isArray(myBookings) ? myBookings : [];
        const completedUnreviewed = bookingsList.find(
          (b) =>
            Number(b.destinationId) === Number(destData.destinationId) &&
            b.status === 'COMPLETED' &&
            !b.reviewed
        );
        setEligibleBooking(completedUnreviewed || null);
      }
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [id, isUserAuthenticated, user?.token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const galleryImages = useMemo(() => {
    const imgs = (destination?.images || []).map((i) => i.imageUrl).filter(Boolean);
    if (destination?.imageUrl && !imgs.includes(destination.imageUrl)) {
      imgs.unshift(destination.imageUrl);
    }
    return imgs.length > 0 ? imgs : [DEFAULT_TRAVEL_FALLBACK];
  }, [destination]);

  const toggleFavorite = async () => {
    if (!isUserAuthenticated) {
      showToast('Sign in as a traveler to save destinations to your wishlist.', 'warning');
      return;
    }
    try {
      if (isFavorite) {
        await wishlistService.removeFromWishlist(destination.destinationId, user.token);
        setIsFavorite(false);
        showToast('Removed from wishlist.', 'info');
      } else {
        await wishlistService.addToWishlist(destination.destinationId, user.token);
        setIsFavorite(true);
        showToast('Added to wishlist!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Failed to update wishlist.', 'error');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!eligibleBooking) return;
    setSubmittingReview(true);
    setAlert(null);
    try {
      await reviewService.submitBookingReview(
        eligibleBooking.bookingId,
        { rating: selectedRating, comment: comment.trim() },
        user.token
      );
      setComment('');
      showToast('Review submitted! Thank you for sharing your experience.', 'success');
      await loadAll();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to submit review.' });
    } finally {
      setSubmittingReview(false);
    }
  };

  const hasCoordinates = destination?.latitude != null && destination?.longitude != null;

  return (
    <TravelerAdaptiveShell
      title={destination?.name || 'Destination Details'}
      subtitle="Gallery, highlights, map location, packages & verified reviews"
    >
      <div className="container py-4">
        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        {loading ? (
          <div className="bg-white rounded-4 p-5 text-center border">
            <div className="spinner-border text-primary mb-2" />
            <div className="text-muted">Loading destination details...</div>
          </div>
        ) : notFound || !destination ? (
          <div className="bg-white rounded-4 p-5 text-center border">
            <h4 className="fw-bold">Destination Not Found</h4>
            <p className="text-muted">This destination may be pending approval or unavailable.</p>
            <Link to="/destinations" className="btn btn-primary rounded-pill px-4">
              Browse Destinations
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-3">
              <Link to="/destinations" className="small text-decoration-none fw-semibold">
                <i className="fa-solid fa-arrow-left me-1" /> Back to Explore Destinations
              </Link>
            </div>

            {/* HEADER */}
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">
              <div>
                <div className="d-flex align-items-center gap-2 mb-2 flex-wrap">
                  {destination.category && (
                    <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                      {destination.category}
                    </span>
                  )}
                  {destination.season && (
                    <span className="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2">
                      {destination.season}
                    </span>
                  )}
                  <span className="badge bg-warning-subtle text-dark rounded-pill px-3 py-2">
                    <i className="fa-solid fa-star text-warning me-1" />
                    {Number(destination.rating || 0).toFixed(1)} ({reviews.length} reviews)
                  </span>
                </div>
                <h1 className="fw-bold mb-1">{destination.name}</h1>
                <p className="text-muted mb-0">
                  <i className="fa-solid fa-location-dot text-primary me-1" />
                  {[destination.city, destination.state, destination.country].filter(Boolean).join(', ') ||
                    destination.location ||
                    'India'}
                </p>
              </div>

              <div className="d-flex gap-2 flex-wrap">
                <button
                  type="button"
                  className={`btn ${isFavorite ? 'btn-danger' : 'btn-outline-danger'} rounded-pill px-4`}
                  onClick={toggleFavorite}
                >
                  <i className={`fa-${isFavorite ? 'solid' : 'regular'} fa-heart me-2`} />
                  {isFavorite ? 'Saved in Wishlist' : 'Add to Wishlist'}
                </button>
                {packages.length > 0 && (
                  <a href="#packagesSection" className="btn btn-primary rounded-pill px-4">
                    View Packages ({packages.length})
                  </a>
                )}
              </div>
            </div>

            {/* GALLERY + KEY INFO */}
            <div className="row g-4 mb-5">
              <div className="col-lg-8">
                <div className="bg-white rounded-4 border p-3 shadow-sm">
                  <img
                    src={getImageUrl(galleryImages[activeImgIdx])}
                    alt={destination.name}
                    className="w-100 rounded-3 detail-hero-img"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                    }}
                  />
                  {galleryImages.length > 1 && (
                    <div className="d-flex gap-2 mt-3 overflow-auto pb-1">
                      {galleryImages.map((imgUrl, idx) => (
                        <img
                          key={idx}
                          src={getImageUrl(imgUrl)}
                          alt={`${destination.name} ${idx + 1}`}
                          className={`gallery-thumb ${activeImgIdx === idx ? 'active' : ''}`}
                          onClick={() => setActiveImgIdx(idx)}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="col-lg-4">
                <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100 d-flex flex-column justify-content-between">
                  <div>
                    <small className="text-muted text-uppercase fw-semibold">Estimated Trip Budget</small>
                    <h2 className="fw-bold text-primary mt-1 mb-3">
                      ₹{formatCurrency(destination.budget)}
                    </h2>

                    <div className="d-flex flex-column gap-2 small mb-4">
                      <div className="d-flex justify-content-between gap-2 py-2 border-bottom">
                        <span className="text-muted">Best Time to Visit</span>
                        <span className="fw-semibold text-end">
                          {destination.bestTimeToVisit || destination.season || 'Year-round'}
                        </span>
                      </div>
                      <div className="d-flex justify-content-between gap-2 py-2 border-bottom">
                        <span className="text-muted">Country</span>
                        <span className="fw-semibold text-end">{destination.country || 'India'}</span>
                      </div>
                      <div className="d-flex justify-content-between gap-2 py-2 border-bottom">
                        <span className="text-muted">State / Region</span>
                        <span className="fw-semibold text-end">{destination.state || '—'}</span>
                      </div>
                      <div className="d-flex justify-content-between gap-2 py-2 border-bottom">
                        <span className="text-muted">City</span>
                        <span className="fw-semibold text-end">{destination.city || '—'}</span>
                      </div>
                      {destination.typicalDurationDays && (
                        <div className="d-flex justify-content-between gap-2 py-2 border-bottom">
                          <span className="text-muted">Suggested Duration</span>
                          <span className="fw-semibold text-end">{destination.typicalDurationDays} Days</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {packages.length > 0 ? (
                    <a href="#packagesSection" className="btn btn-primary rounded-pill py-2 fw-semibold w-100">
                      Book From {packages.length} Package{packages.length > 1 ? 's' : ''}
                    </a>
                  ) : (
                    <Link to={`/bookings?destinationId=${destination.destinationId}`} className="btn btn-outline-primary rounded-pill py-2 fw-semibold w-100">
                      Request / Book Destination Trip
                    </Link>
                  )}
                </div>
              </div>
            </div>

            {/* DESCRIPTION, ATTRACTIONS & INTERACTIVE LEAFLET MAP */}
            <div className="row g-4 mb-5">
              <div className="col-lg-7">
                <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                  <h4 className="fw-bold mb-3">About {destination.name}</h4>
                  <p className="text-secondary lh-lg mb-0">{destination.description}</p>
                </div>

                {(destination.highlights || destination.nearbyAttractions) && (
                  <div className="bg-white rounded-4 border p-4 shadow-sm">
                    {destination.highlights && (
                      <div className="mb-4">
                        <h5 className="fw-bold mb-2">
                          <i className="fa-solid fa-sparkles text-primary me-2" />
                          Highlights
                        </h5>
                        <p className="text-secondary mb-0">{destination.highlights}</p>
                      </div>
                    )}
                    {destination.nearbyAttractions && (
                      <div>
                        <h5 className="fw-bold mb-2">
                          <i className="fa-solid fa-binoculars text-primary me-2" />
                          Nearby Attractions
                        </h5>
                        <p className="text-secondary mb-0">{destination.nearbyAttractions}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="col-lg-5">
                <div className="bg-white rounded-4 border p-4 shadow-sm h-100">
                  <h5 className="fw-bold mb-3">
                    <i className="fa-solid fa-map-location-dot text-primary me-2" />
                    Interactive Location Map
                  </h5>
                  {hasCoordinates ? (
                    <>
                      <DestinationMap
                        destinations={[destination]}
                        height={290}
                        onSelectDestination={(destId) => navigate(`/destinations/${destId}`)}
                      />
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${destination.latitude}&mlon=${destination.longitude}#map=12/${destination.latitude}/${destination.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="small text-decoration-none d-inline-block mt-2"
                      >
                        Open full map on OpenStreetMap <i className="fa-solid fa-arrow-up-right-from-square ms-1" />
                      </a>
                    </>
                  ) : (
                    <div className="p-4 bg-light rounded-4 text-center">
                      <p className="text-muted small mb-2">
                        Exact map coordinates are not saved yet for this destination.
                      </p>
                      <a
                        href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(
                          destination.location || destination.name
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-outline-primary btn-sm rounded-pill px-3"
                      >
                        Search {destination.name} on OpenStreetMap
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* AVAILABLE PACKAGES */}
            <section id="packagesSection" className="mb-5">
              <h3 className="fw-bold mb-3">Available Travel Packages</h3>
              {packages.length === 0 ? (
                <div className="bg-white rounded-4 border p-4 text-muted">
                  No active travel packages are currently listed for {destination.name}. You can still reserve a custom trip via{' '}
                  <Link to={`/bookings?destinationId=${destination.destinationId}`}>Bookings & Payments</Link>.
                </div>
              ) : (
                <div className="row g-4">
                  {packages.map((pkg) => (
                    <div key={pkg.packageId} className="col-md-6 col-lg-4">
                      <div className="travel-card h-100 d-flex flex-column">
                        <img
                          src={getImageUrl(pkg.primaryImageUrl)}
                          alt={pkg.name}
                          className="travel-card-img"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                          }}
                        />
                        <div className="p-3 d-flex flex-column flex-grow-1">
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <span className="badge bg-primary-subtle text-primary rounded-pill">
                              {pkg.days}D / {pkg.nights}N
                            </span>
                            <small className="text-muted">
                              {(pkg.departures || []).length} upcoming departures
                            </small>
                          </div>
                          <h5 className="fw-bold mb-2">{pkg.name}</h5>
                          <p className="text-muted small flex-grow-1 mb-3">
                            {pkg.description?.length > 100 ? `${pkg.description.slice(0, 100)}...` : pkg.description}
                          </p>
                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-2 border-top">
                            <div>
                              <small className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                                Per person
                              </small>
                              <span className="fw-bold">₹{formatCurrency(pkg.pricePerPerson)}</span>
                            </div>
                            <Link to={`/packages/${pkg.packageId}`} className="btn btn-primary btn-sm rounded-pill px-3">
                              View & Book
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* REVIEWS */}
            <section className="mb-5">
              <div className="bg-white rounded-4 border p-4 shadow-sm">
                <h3 className="fw-bold mb-3">Verified Traveler Reviews ({reviews.length})</h3>

                {eligibleBooking && (
                  <form onSubmit={handleReviewSubmit} className="bg-light rounded-4 p-3 mb-4 border">
                    <h6 className="fw-bold mb-2">
                      Review your completed trip ({eligibleBooking.bookingReference})
                    </h6>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className="btn btn-link p-0 text-decoration-none fs-4"
                          onClick={() => setSelectedRating(star)}
                        >
                          <i className={`fa-solid fa-star ${star <= selectedRating ? 'text-warning' : 'text-secondary opacity-25'}`} />
                        </button>
                      ))}
                      <span className="small text-muted ms-2">{selectedRating} / 5</span>
                    </div>
                    <textarea
                      className="form-control mb-2"
                      rows={3}
                      placeholder="Share your experience with future travelers..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary btn-sm rounded-pill px-4" disabled={submittingReview}>
                      {submittingReview ? 'Submitting...' : 'Submit Verified Review'}
                    </button>
                  </form>
                )}

                {reviews.length === 0 ? (
                  <p className="text-muted mb-0">
                    No reviews yet. Reviews can be submitted after completing a booked trip here.
                  </p>
                ) : (
                  <div className="row g-3">
                    {reviews.map((rev) => (
                      <div key={rev.reviewId} className="col-md-6">
                        <div className="p-3 rounded-4 border bg-light bg-opacity-50 h-100">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <span className="fw-bold">{rev.userName}</span>
                            <span className="badge bg-warning-subtle text-dark rounded-pill">
                              <i className="fa-solid fa-star text-warning me-1" />
                              {rev.rating}/5
                            </span>
                          </div>
                          {rev.packageName && (
                            <small className="text-primary d-block mb-1">{rev.packageName}</small>
                          )}
                          <p className="text-muted small mb-0">{rev.comment || 'Great experience!'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* SIMILAR DESTINATIONS */}
            {related.length > 0 && (
              <section>
                <h3 className="fw-bold mb-3">Similar Destinations</h3>
                <div className="row g-4">
                  {related.map((item) => (
                    <div key={item.destinationId} className="col-md-6 col-lg-3">
                      <div className="travel-card h-100 d-flex flex-column">
                        <img
                          src={getImageUrl(item.imageUrl)}
                          alt={item.name}
                          className="travel-card-img"
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                          }}
                        />
                        <div className="p-3 d-flex flex-column flex-grow-1">
                          <h6 className="fw-bold mb-1">{item.name}</h6>
                          <small className="text-muted mb-2">{item.category} · {item.season}</small>
                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-auto pt-2 border-top">
                            <span className="fw-bold small">₹{formatCurrency(item.budget)}</span>
                            <Link to={`/destinations/${item.destinationId}`} className="btn btn-outline-primary btn-sm rounded-pill">
                              Explore
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </TravelerAdaptiveShell>
  );
}
