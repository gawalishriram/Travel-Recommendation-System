import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { bookingService } from '../services/bookingService';
import { destinationService } from '../services/destinationService';
import { itineraryService } from '../services/itineraryService';
import { mediaService } from '../services/mediaService';
import { packageService } from '../services/packageService';
import { reviewService } from '../services/reviewService';
import { videoService } from '../services/videoService';
import { wishlistService } from '../services/wishlistService';
import { optimizeImageFiles } from '../utils/imageUtils';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import AlertBanner from '../components/AlertBanner';
import Avatar from '../components/Avatar';
import DestinationMap from '../components/DestinationMap';
import DirectionsPanel from '../components/DirectionsPanel';
import ExploreNearbyPanel from '../components/ExploreNearbyPanel';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

const EXPERIENCE_TAG_KEYS = [
  'naturalBeauty',
  'cleanliness',
  'food',
  'safety',
  'accessibility',
  'accommodation',
  'activities',
  'valueForMoney',
];

const REPORT_REASON_KEYS = ['spam', 'fake', 'offensive', 'irrelevant', 'other'];

function parseAspects(raw) {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export default function DestinationDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isUserAuthenticated } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [destination, setDestination] = useState(null);
  const [packages, setPackages] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [reviewSummary, setReviewSummary] = useState(null);
  const [reviewSort, setReviewSort] = useState('recent');
  const [reviewFilterRating, setReviewFilterRating] = useState(null);
  const [reviewFilterRecommended, setReviewFilterRecommended] = useState(null);
  const [reviewFilterWithPhotos, setReviewFilterWithPhotos] = useState(false);
  const [reviewPage, setReviewPage] = useState(0);
  const [reviewTotalFiltered, setReviewTotalFiltered] = useState(0);
  const [reviewHasMore, setReviewHasMore] = useState(false);
  const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
  const [videos, setVideos] = useState([]);
  const [activeVideo, setActiveVideo] = useState(null);
  const [weather, setWeather] = useState(null);
  const [related, setRelated] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [eligibleBooking, setEligibleBooking] = useState(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [routeOrigin, setRouteOrigin] = useState(null);
  const [routeOptions, setRouteOptions] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);

  const [loading, setLoading] = useState(true);
  const [wakingUp, setWakingUp] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [alert, setAlert] = useState(null);

  // Review form state (no preselected star rating or recommendation)
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [selectedRating, setSelectedRating] = useState(0);
  const [recommended, setRecommended] = useState(null);
  const [recommendationReason, setRecommendationReason] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [comment, setComment] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [lightboxState, setLightboxState] = useState(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Report modal state
  const [reportTarget, setReportTarget] = useState(null);
  const [reportCategory, setReportCategory] = useState('spam');
  const [reportReason, setReportReason] = useState('');
  const [reporting, setReporting] = useState(false);

  const loadReviewsAndSummary = useCallback(
    async (overrides = {}, pageNum = 0, append = false) => {
      const sortMode = overrides.sortBy ?? reviewSort;
      const ratingFilter = overrides.rating !== undefined ? overrides.rating : reviewFilterRating;
      const recFilter = overrides.recommended !== undefined ? overrides.recommended : reviewFilterRecommended;
      const photosFilter = overrides.withPhotos !== undefined ? overrides.withPhotos : reviewFilterWithPhotos;
      const [revPageData, sumData] = await Promise.all([
        reviewService
          .getPageForDestination(
            id,
            {
              sortBy: sortMode,
              rating: ratingFilter,
              recommended: recFilter,
              withPhotos: photosFilter,
              page: pageNum,
              size: 6,
            },
            user?.token
          )
          .catch(() => null),
        reviewService.getSummaryForDestination(id).catch(() => null),
      ]);
      const list = Array.isArray(revPageData?.content) ? revPageData.content : [];
      setReviews((prev) => (append ? [...prev, ...list] : list));
      setReviewPage(pageNum);
      setReviewTotalFiltered(Number(revPageData?.totalElements ?? list.length));
      setReviewHasMore(Boolean(revPageData && revPageData.last === false));
      if (sumData) setReviewSummary(sumData);
    },
    [id, reviewSort, reviewFilterRating, reviewFilterRecommended, reviewFilterWithPhotos, user?.token]
  );

  const loadAll = useCallback(async (abortSignal) => {
    setLoading(true);
    setWakingUp(false);
    setNotFound(false);
    setLoadError('');
    setRouteOrigin(null);
    setRouteOptions([]);
    setSelectedRouteIndex(0);
    setActiveVideo(null);
    setWeather(null);
    try {
      const [destData, pkgData, revPageData, sumData, videoData, similarData] = await Promise.all([
        destinationService.getById(id, user?.token, {
          signal: abortSignal,
          onRetry: () => {
            if (!abortSignal?.aborted) setWakingUp(true);
          },
        }),
        packageService.getByDestination(id).catch(() => []),
        reviewService.getPageForDestination(id, { sortBy: 'recent', page: 0, size: 6 }, user?.token).catch(() => null),
        reviewService.getSummaryForDestination(id).catch(() => null),
        videoService.getPublicForDestination(id).catch(() => []),
        destinationService.getSimilar(id).catch(() => []),
      ]);

      setDestination(destData);
      if (destData?.name) {
        document.title = `${destData.name} | TravelAI`;
      }
      setActiveImgIdx(0);
      setPackages(Array.isArray(pkgData) ? pkgData : []);
      setReviews(Array.isArray(revPageData?.content) ? revPageData.content : []);
      setReviewPage(0);
      setReviewTotalFiltered(Number(revPageData?.totalElements ?? 0));
      setReviewHasMore(Boolean(revPageData && revPageData.last === false));
      setReviewSummary(sumData);
      setVideos(Array.isArray(videoData) ? videoData : []);
      setRelated(Array.isArray(similarData) ? similarData : []);

      if (destData?.latitude != null && destData?.longitude != null) {
        destinationService.getWeather(destData.latitude, destData.longitude)
          .then((w) => setWeather(w))
          .catch(() => setWeather({ available: false }));
      }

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
    } catch (err) {
      if (abortSignal?.aborted || err?.name === 'AbortError') return;
      if (err?.status === 404) {
        setNotFound(true);
      } else {
        setLoadError(err?.message || 'Unable to reach the TravelAI server. Please try again.');
      }
    } finally {
      if (!abortSignal?.aborted) {
        setWakingUp(false);
        setLoading(false);
      }
    }
  }, [id, isUserAuthenticated, user?.token]);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const handleSortChange = async (nextSort) => {
    setReviewSort(nextSort);
    await loadReviewsAndSummary({ sortBy: nextSort }, 0, false);
  };

  const handleFilterChange = async (next) => {
    if (next.rating !== undefined) setReviewFilterRating(next.rating);
    if (next.recommended !== undefined) setReviewFilterRecommended(next.recommended);
    if (next.withPhotos !== undefined) setReviewFilterWithPhotos(next.withPhotos);
    await loadReviewsAndSummary(next, 0, false);
  };

  const clearReviewFilters = async () => {
    setReviewFilterRating(null);
    setReviewFilterRecommended(null);
    setReviewFilterWithPhotos(false);
    await loadReviewsAndSummary({ rating: null, recommended: null, withPhotos: false }, 0, false);
  };

  const handleLoadMoreReviews = async () => {
    if (loadingMoreReviews || !reviewHasMore) return;
    setLoadingMoreReviews(true);
    try {
      await loadReviewsAndSummary({}, reviewPage + 1, true);
    } finally {
      setLoadingMoreReviews(false);
    }
  };

  const myReview = useMemo(() => {
    if (!isUserAuthenticated || !user?.userId) return null;
    return reviews.find((r) => Number(r.userId) === Number(user.userId)) || null;
  }, [reviews, isUserAuthenticated, user?.userId]);

  const galleryImages = useMemo(() => {
    const imgs = (destination?.images || []).map((i) => i.imageUrl).filter(Boolean);
    const cover = destination?.primaryImageUrl || destination?.imageUrl;
    if (cover) {
      const rest = imgs.filter((u) => u !== cover);
      return [cover, ...rest];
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

  const startEditReview = (rev) => {
    setEditingReviewId(rev.reviewId);
    setSelectedRating(rev.rating || 0);
    setRecommended(rev.recommended !== false);
    setRecommendationReason(rev.recommendationReason || '');
    setComment(rev.comment || '');
    const parsed = parseAspects(rev.aspectNotes);
    setSelectedTags(Array.isArray(parsed?.tags) ? parsed.tags : []);
    setReviewPhotos(
      Array.isArray(rev.images)
        ? rev.images.map((img) => ({
            imageUrl: img.imageUrl,
            storageKey: img.storageKey || null,
            storageProvider: img.storageProvider || 'LOCAL',
            fileName: img.fileName || '',
            contentType: img.contentType || '',
            fileSize: img.fileSize || 0,
          }))
        : []
    );
  };

  const resetReviewForm = () => {
    setEditingReviewId(null);
    setSelectedRating(0);
    setRecommended(null);
    setRecommendationReason('');
    setSelectedTags([]);
    setComment('');
    setReviewPhotos([]);
  };

  const toggleExperienceTag = (tagKey) => {
    setSelectedTags((prev) =>
      prev.includes(tagKey) ? prev.filter((k) => k !== tagKey) : [...prev, tagKey]
    );
  };

  const handleReviewPhotosUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remaining = 5 - reviewPhotos.length;
    if (remaining <= 0) {
      showToast('Maximum 5 photos allowed per review.', 'warning');
      return;
    }

    setUploadingPhotos(true);
    setAlert(null);
    try {
      const selected = files.slice(0, remaining);
      const optimized = await optimizeImageFiles(selected);
      const uploaded = [];
      for (const file of optimized) {
        const res = await mediaService.uploadFile(file, 'review_image', user.token);
        uploaded.push({
          imageUrl: res.url,
          storageKey: res.storageKey || null,
          storageProvider: res.storageProvider || 'LOCAL',
          fileName: res.fileName || file.name,
          contentType: res.contentType || file.type,
          fileSize: res.fileSize || file.size,
        });
      }
      setReviewPhotos((prev) => [...prev, ...uploaded].slice(0, 5));
      showToast(`${uploaded.length} review photo(s) attached.`, 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Could not upload review photos.' });
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (submittingReview) return;
    if (!selectedRating || selectedRating < 1 || selectedRating > 5) {
      setAlert({ type: 'danger', text: t('reviews.validationRating', 'Please select a star rating from 1 to 5.') });
      return;
    }
    if (recommended !== true && recommended !== false) {
      setAlert({
        type: 'danger',
        text: t('reviews.validationRecommend', 'Please choose Yes or No for whether you recommend this destination.'),
      });
      return;
    }
    if (!comment.trim()) {
      setAlert({ type: 'danger', text: t('reviews.validationComment', 'Please write a brief review of your experience.') });
      return;
    }
    setSubmittingReview(true);
    setAlert(null);

    const payload = {
      rating: selectedRating,
      comment: comment.trim(),
      recommended,
      recommendationReason: recommendationReason.trim() || null,
      aspectNotes: selectedTags.length > 0 ? JSON.stringify({ tags: selectedTags }) : null,
      bookingId: !editingReviewId && eligibleBooking ? eligibleBooking.bookingId : null,
      images: reviewPhotos.map((p, idx) => ({
        imageUrl: p.imageUrl,
        storageKey: p.storageKey || null,
        storageProvider: p.storageProvider || 'LOCAL',
        fileName: p.fileName || null,
        contentType: p.contentType || null,
        fileSize: p.fileSize || null,
        displayOrder: idx,
      })),
    };

    try {
      if (editingReviewId) {
        await reviewService.updateReviewById(editingReviewId, payload, user.token);
        showToast('Your review has been updated!', 'success');
      } else {
        await reviewService.submitDestinationReview(destination.destinationId, payload, user.token);
        showToast('Thank you! Your review has been published.', 'success');
      }
      resetReviewForm();
      await loadAll();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to submit review.' });
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteOwnReview = async (reviewId) => {
    if (!window.confirm(t('reviews.deleteConfirm', 'Are you sure you want to delete your review? This cannot be undone.'))) {
      return;
    }
    try {
      await reviewService.deleteReview(reviewId, user.token);
      showToast('Your review was deleted.', 'info');
      resetReviewForm();
      await loadAll();
    } catch (err) {
      showToast(err.message || 'Unable to delete review.', 'error');
    }
  };

  const handleToggleHelpful = async (reviewId) => {
    if (!isUserAuthenticated) {
      showToast('Sign in as a traveler to vote reviews helpful.', 'warning');
      return;
    }
    try {
      const res = await reviewService.toggleHelpful(reviewId, user.token);
      setReviews((prev) =>
        prev.map((item) =>
          item.reviewId === reviewId
            ? {
                ...item,
                helpfulCount: res.helpfulCount ?? item.helpfulCount,
                votedByCurrentUser: Boolean(res.voted),
              }
            : item
        )
      );
    } catch (err) {
      showToast(err.message || 'Unable to update helpful vote.', 'error');
    }
  };

  const handleConfirmReport = async (e) => {
    e.preventDefault();
    if (!reportTarget || reporting) return;
    setReporting(true);
    const categoryLabel = t(`reviews.reportReasons.${reportCategory}`, reportCategory);
    const finalReason = reportReason.trim()
      ? `${categoryLabel}: ${reportReason.trim()}`
      : categoryLabel;
    try {
      await reviewService.reportReview(reportTarget.reviewId, finalReason, user.token);
      showToast('Review reported for administrator moderation.', 'info');
      setReportTarget(null);
      setReportReason('');
      await loadReviewsAndSummary();
    } catch (err) {
      showToast(err.message || 'Could not submit report.', 'error');
    } finally {
      setReporting(false);
    }
  };

  const hasCoordinates = destination?.latitude != null && destination?.longitude != null;
  const totalReviews = reviewSummary?.totalReviews ?? reviews.length;
  const avgRating = reviewSummary?.averageRating ?? Number(destination?.rating || 0);
  const recommendedPct = totalReviews > 0
    ? Math.round(((reviewSummary?.recommendedCount ?? 0) / totalReviews) * 100)
    : null;

  return (
    <TravelerAdaptiveShell
      title={destination?.name || 'Destination Details'}
      subtitle="Gallery, highlights, map location, packages & traveler reviews"
    >
      <div className="container py-4">
        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        {loading ? (
          <div className="bg-white rounded-4 p-5 text-center border">
            <div className="spinner-border text-primary mb-2" />
            <div className="text-muted">
              {wakingUp
                ? 'Waking up TravelAI server... This may take up to a minute on the first visit.'
                : 'Loading destination details...'}
            </div>
          </div>
        ) : loadError ? (
          <div className="bg-white rounded-4 p-5 text-center border border-danger-subtle">
            <i className="fa-solid fa-cloud-exclamation fa-3x text-danger mb-3" />
            <h4 className="fw-bold">Unable to Load Destination</h4>
            <p className="text-muted">{loadError}</p>
            <div className="d-flex justify-content-center gap-2 flex-wrap">
              <button type="button" className="btn btn-primary rounded-pill px-4" onClick={() => loadAll()}>
                <i className="fa-solid fa-rotate-right me-1" /> Retry
              </button>
              <Link to="/destinations" className="btn btn-outline-secondary rounded-pill px-4">
                Browse Destinations
              </Link>
            </div>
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
                    {Number(avgRating || 0).toFixed(1)} ({totalReviews} reviews)
                  </span>
                  {recommendedPct != null && (
                    <span className="badge bg-success-subtle text-success rounded-pill px-3 py-2">
                      <i className="fa-solid fa-thumbs-up me-1" />
                      {recommendedPct}% Recommend
                    </span>
                  )}
                </div>
                <h1 className="fw-bold mb-1">{destination.name}</h1>
                {destination.shortDescription && (
                  <p className="text-secondary mb-1">{destination.shortDescription}</p>
                )}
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
                <button
                  type="button"
                  onClick={async () => {
                    if (!isUserAuthenticated || !user?.token) {
                      showToast('Sign in as a traveler to add destinations to your Trip Planner.', 'warning');
                      navigate(`/login?redirect=/destinations/${destination.destinationId}`);
                      return;
                    }
                    try {
                      await itineraryService.create(
                        {
                          title: `${destination.name} Trip`,
                          notes: `Planned from ${destination.name} details page`,
                          destinationIds: [destination.destinationId],
                        },
                        user.token
                      );
                      showToast(`Added "${destination.name}" to a new Trip Planner itinerary!`, 'success');
                      navigate('/trip-planner');
                    } catch (err) {
                      showToast(err?.message || 'Could not add to Trip Planner.', 'error');
                    }
                  }}
                  className="btn btn-outline-primary rounded-pill px-4"
                >
                  <i className="fa-solid fa-route me-2" />
                  Add to Trip Planner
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
                    fetchPriority="high"
                    decoding="async"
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
                          loading="lazy"
                          decoding="async"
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

            {/* DESCRIPTION, RICH DETAILS & INTERACTIVE LEAFLET MAP */}
            <div className="row g-4 mb-5">
              <div className="col-lg-7">
                <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm mb-4">
                  <h4 className="fw-bold mb-3">About {destination.name}</h4>
                  <p className="text-secondary lh-lg mb-0">{destination.description}</p>
                </div>

                {(destination.highlights || destination.nearbyAttractions || destination.activities || destination.accommodationInfo || destination.travelTips || destination.safetyInfo) && (
                  <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
                    <div className="row g-3">
                      {destination.highlights && (
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-1">
                            <i className="fa-solid fa-sparkles text-primary me-2" />Highlights
                          </h6>
                          <p className="small text-secondary mb-0">{destination.highlights}</p>
                        </div>
                      )}
                      {destination.nearbyAttractions && (
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-1">
                            <i className="fa-solid fa-binoculars text-primary me-2" />Popular Attractions
                          </h6>
                          <p className="small text-secondary mb-0">{destination.nearbyAttractions}</p>
                        </div>
                      )}
                      {destination.activities && (
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-1">
                            <i className="fa-solid fa-person-hiking text-primary me-2" />Activities
                          </h6>
                          <p className="small text-secondary mb-0">{destination.activities}</p>
                        </div>
                      )}
                      {destination.accommodationInfo && (
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-1">
                            <i className="fa-solid fa-hotel text-primary me-2" />Accommodation
                          </h6>
                          <p className="small text-secondary mb-0">{destination.accommodationInfo}</p>
                        </div>
                      )}
                      {destination.travelTips && (
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-1">
                            <i className="fa-solid fa-lightbulb text-warning me-2" />Travel Tips
                          </h6>
                          <p className="small text-secondary mb-0">{destination.travelTips}</p>
                        </div>
                      )}
                      {destination.safetyInfo && (
                        <div className="col-md-6">
                          <h6 className="fw-bold mb-1">
                            <i className="fa-solid fa-shield-halved text-success me-2" />Safety Information
                          </h6>
                          <p className="small text-secondary mb-0">{destination.safetyInfo}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* PRACTICAL VISITOR INFORMATION & WEATHER */}
                <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm mt-4">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <h5 className="fw-bold mb-0">
                      <i className="fa-solid fa-circle-info text-primary me-2" />
                      Practical Visitor Details
                    </h5>
                    {weather?.available ? (
                      <span className="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2">
                        <i className="fa-solid fa-cloud-sun me-1" />
                        {Math.round(weather.temperatureC)}°C · {weather.condition} · Humidity {weather.humidityPercent}%
                      </span>
                    ) : (
                      <span className="badge bg-light text-muted border rounded-pill px-3 py-2">
                        Weather: Not provided
                      </span>
                    )}
                  </div>
                  <div className="row g-3 small">
                    <div className="col-sm-6">
                      <div className="p-3 rounded-3 bg-light h-100">
                        <div className="fw-bold text-dark mb-1">
                          <i className="fa-solid fa-ticket text-primary me-1" /> Entry Fee
                        </div>
                        <div className="text-secondary text-break">{destination.entryFee || 'Not provided'}</div>
                      </div>
                    </div>
                    <div className="col-sm-6">
                      <div className="p-3 rounded-3 bg-light h-100">
                        <div className="fw-bold text-dark mb-1">
                          <i className="fa-regular fa-clock text-primary me-1" /> Opening Hours
                        </div>
                        <div className="text-secondary text-break">{destination.openingHours || 'Not provided'}</div>
                      </div>
                    </div>
                    <div className="col-sm-6">
                      <div className="p-3 rounded-3 bg-light h-100">
                        <div className="fw-bold text-dark mb-1">
                          <i className="fa-solid fa-train-subway text-primary me-1" /> Transportation
                        </div>
                        <div className="text-secondary text-break">{destination.transportationInfo || 'Not provided'}</div>
                      </div>
                    </div>
                    <div className="col-sm-6">
                      <div className="p-3 rounded-3 bg-light h-100">
                        <div className="fw-bold text-dark mb-1">
                          <i className="fa-solid fa-square-parking text-primary me-1" /> Parking
                        </div>
                        <div className="text-secondary text-break">{destination.parkingInfo || 'Not provided'}</div>
                      </div>
                    </div>
                    <div className="col-12">
                      <div className="p-3 rounded-3 bg-light">
                        <div className="fw-bold text-dark mb-1">
                          <i className="fa-solid fa-wheelchair text-primary me-1" /> Accessibility
                        </div>
                        <div className="text-secondary text-break">{destination.accessibilityInfo || 'Not provided'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-lg-5">
                <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
                  <h5 className="fw-bold mb-3">
                    <i className="fa-solid fa-map-location-dot text-primary me-2" />
                    Interactive Location Map
                  </h5>
                  {hasCoordinates ? (
                    <>
                      <DestinationMap
                        destinations={[destination]}
                        origin={routeOrigin}
                        routes={routeOptions}
                        selectedRouteIndex={selectedRouteIndex}
                        height={290}
                        onSelectDestination={(destId) => navigate(`/destinations/${destId}`)}
                        onSelectRoute={setSelectedRouteIndex}
                      />
                      {destination.fullAddress && (
                        <div className="small text-muted mt-2 text-break">
                          <i className="fa-solid fa-location-dot text-primary me-1" />
                          {destination.fullAddress}
                        </div>
                      )}
                      <DirectionsPanel
                        destination={destination}
                        origin={routeOrigin}
                        onOriginChange={setRouteOrigin}
                        routes={routeOptions}
                        selectedRouteIndex={selectedRouteIndex}
                        onRoutesChange={setRouteOptions}
                        onSelectRoute={setSelectedRouteIndex}
                      />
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

            {/* EXPLORE NEARBY PLACES (OpenStreetMap Overpass) */}
            <ExploreNearbyPanel
              destination={destination}
              onDirectionsToPlace={(place) => {
                if (place?.latitude != null && place?.longitude != null) {
                  setRouteOrigin({
                    lat: Number(place.latitude),
                    lng: Number(place.longitude),
                    label: place.name,
                  });
                  showToast(`Origin set to "${place.name}". Click Route & Fare Estimator above to view directions.`, 'info');
                }
              }}
            />

            {/* DESTINATION VIDEO GALLERY (Lazy Loaded Player) */}
            {videos.length > 0 && (
              <section id="videosSection" className="mb-5">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                  <div>
                    <h3 className="fw-bold mb-1">
                      <i className="fa-solid fa-film text-primary me-2" />
                      Destination Videos ({videos.length})
                    </h3>
                    <p className="text-muted small mb-0">Approved travel clips from verified contributors</p>
                  </div>
                </div>
                <div className="row g-3">
                  {videos.map((v) => (
                    <div key={v.videoId} className="col-sm-6 col-lg-4">
                      <div className="bg-white rounded-4 border overflow-hidden shadow-sm h-100 d-flex flex-column">
                        <div
                          className="position-relative bg-dark d-flex align-items-center justify-content-center"
                          style={{ height: 185, cursor: 'pointer' }}
                          onClick={() => setActiveVideo(v)}
                        >
                          {v.thumbnailUrl ? (
                            <img
                              src={getImageUrl(v.thumbnailUrl)}
                              alt={v.title}
                              loading="lazy"
                              className="w-100 h-100 object-fit-cover opacity-75"
                            />
                          ) : (
                            <div className="text-white-50 text-center px-3">
                              <i className="fa-solid fa-video fa-2x mb-2" />
                              <div className="small">{v.title}</div>
                            </div>
                          )}
                          <button
                            type="button"
                            className="btn btn-primary rounded-circle position-absolute shadow"
                            style={{ width: 52, height: 52 }}
                            aria-label={`Play ${v.title}`}
                          >
                            <i className="fa-solid fa-play" />
                          </button>
                        </div>
                        <div className="p-3 d-flex flex-column flex-grow-1">
                          <h6 className="fw-bold mb-1 text-break">{v.title}</h6>
                          {v.description && (
                            <p className="text-muted small mb-2 text-break">
                              {v.description.length > 100 ? `${v.description.slice(0, 100)}...` : v.description}
                            </p>
                          )}
                          <div className="mt-auto d-flex justify-content-between align-items-center small text-muted pt-2 border-top">
                            <span>By {v.contributorName || 'Contributor'}</span>
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm rounded-pill px-3"
                              onClick={() => setActiveVideo(v)}
                            >
                              Watch Video
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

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
                          loading="lazy"
                          decoding="async"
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

            {/* TRAVELER REVIEWS, RATINGS & RECOMMENDATIONS */}
            <section className="mb-5" id="reviewsSection">
              <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
                  <div>
                    <h3 className="fw-bold mb-1">
                      {t('reviews.title', 'Traveler Reviews & Ratings')} ({totalReviews})
                    </h3>
                    <p className="text-muted small mb-0">
                      {t('reviews.subtitle', 'Honest ratings, travel experience notes, and visit recommendations from travelers')}
                    </p>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <label htmlFor="reviewSortSelect" className="small fw-semibold text-muted text-nowrap">Sort by:</label>
                    <select
                      id="reviewSortSelect"
                      className="form-select form-select-sm rounded-pill"
                      value={reviewSort}
                      onChange={(e) => handleSortChange(e.target.value)}
                    >
                      <option value="recent">{t('reviews.sortRecent', 'Most Recent')}</option>
                      <option value="highest">{t('reviews.sortHighest', 'Highest Rated')}</option>
                      <option value="lowest">{t('reviews.sortLowest', 'Lowest Rated')}</option>
                      <option value="helpful">{t('reviews.sortHelpful', 'Most Helpful')}</option>
                    </select>
                  </div>
                </div>

                {/* SUMMARY & CLICKABLE RATING DISTRIBUTION */}
                {totalReviews > 0 && (
                  <div className="row g-3 mb-4 p-3 rounded-4 bg-light border">
                    <div className="col-md-4 d-flex flex-column justify-content-center align-items-center text-center border-end-md">
                      <div className="display-5 fw-bold text-dark">{Number(avgRating || 0).toFixed(1)}</div>
                      <div className="text-warning mb-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <i key={s} className={`fa-${s <= Math.round(avgRating) ? 'solid' : 'regular'} fa-star`} />
                        ))}
                      </div>
                      <div className="small text-muted">{totalReviews} review{totalReviews === 1 ? '' : 's'}</div>
                      {recommendedPct != null && (
                        <div className="badge bg-success-subtle text-success rounded-pill mt-2 px-3 py-1">
                          {recommendedPct}% Recommend Visiting ({reviewSummary?.recommendedCount ?? 0}/{totalReviews})
                        </div>
                      )}
                    </div>
                    <div className="col-md-8">
                      <div className="d-flex flex-column gap-2">
                        {[5, 4, 3, 2, 1].map((star) => {
                          const count = reviewSummary?.distribution?.[String(star)] ?? 0;
                          const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                          const activeStar = reviewFilterRating === star;
                          return (
                            <button
                              key={star}
                              type="button"
                              onClick={() => handleFilterChange({ rating: activeStar ? null : star })}
                              className={`btn btn-link text-decoration-none p-1 rounded-3 d-flex align-items-center gap-2 small ${
                                activeStar ? 'bg-warning-subtle' : ''
                              }`}
                              aria-pressed={activeStar}
                            >
                              <span className="fw-semibold text-dark text-nowrap" style={{ width: 42 }}>{star} ★</span>
                              <div className="progress flex-grow-1" style={{ height: 8 }}>
                                <div className="progress-bar bg-warning" style={{ width: `${pct}%` }} />
                              </div>
                              <span className="text-muted text-end" style={{ width: 32 }}>{count}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* WRITE OR EDIT REVIEW FORM (Traveler Role) */}
                {isUserAuthenticated ? (
                  (!myReview || editingReviewId) && (
                    <form onSubmit={handleReviewSubmit} noValidate className="bg-light rounded-4 p-3 p-sm-4 mb-4 border">
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                        <h6 className="fw-bold mb-0">
                          {editingReviewId
                            ? t('reviews.editTitle', 'Edit Your Review')
                            : eligibleBooking
                            ? `${t('reviews.verifiedWriteTitle', 'Write a Verified Review')} (${eligibleBooking.bookingReference})`
                            : t('reviews.writeTitle', 'Rate & Review This Destination')}
                        </h6>
                        {editingReviewId && (
                          <button type="button" className="btn btn-link btn-sm p-0" onClick={resetReviewForm}>
                            {t('reviews.cancelEdit', 'Cancel Edit')}
                          </button>
                        )}
                      </div>

                      {/* A. STAR RATING (No auto-selection) */}
                      <div className="mb-3">
                        <label className="form-label small fw-semibold d-block mb-1">
                          {t('reviews.starLabel', 'Your Star Rating *')}
                        </label>
                        <div className="d-flex align-items-center flex-wrap gap-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              className="btn btn-link p-1 text-decoration-none fs-3"
                              style={{ minWidth: 40, minHeight: 40 }}
                              aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                              aria-pressed={selectedRating === star}
                              onClick={() => setSelectedRating(star)}
                            >
                              <i className={`fa-solid fa-star ${star <= selectedRating ? 'text-warning' : 'text-secondary opacity-25'}`} />
                            </button>
                          ))}
                          <span className="small fw-semibold text-dark ms-1">
                            {selectedRating >= 1 && selectedRating <= 5
                              ? t(`reviews.star${selectedRating}`, `${selectedRating}/5`)
                              : t('reviews.selectStarHint', 'Tap a star to rate (1–5)')}
                          </span>
                        </div>
                      </div>

                      {/* B. TRAVEL EXPERIENCE CATEGORIES */}
                      <div className="mb-3">
                        <label className="form-label small fw-semibold d-block mb-2">
                          {t('reviews.tagsLabel', 'Experience Highlights (Optional)')}
                        </label>
                        <div className="d-flex flex-wrap gap-2">
                          {EXPERIENCE_TAG_KEYS.map((tagKey) => {
                            const active = selectedTags.includes(tagKey);
                            return (
                              <button
                                key={tagKey}
                                type="button"
                                onClick={() => toggleExperienceTag(tagKey)}
                                className={`category-chip ${active ? 'active' : ''}`}
                                aria-pressed={active}
                              >
                                {t(`reviews.tags.${tagKey}`, tagKey)}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* C. RECOMMENDATION (No preselection) */}
                      <div className="mb-3">
                        <label className="form-label small fw-semibold d-block mb-1">
                          {t('reviews.recommendPrompt', 'Would you recommend visiting this destination? *')}
                        </label>
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill px-4 ${recommended === true ? 'btn-success' : 'btn-outline-success'}`}
                            aria-pressed={recommended === true}
                            onClick={() => setRecommended(true)}
                          >
                            <i className="fa-solid fa-thumbs-up me-1" /> {t('reviews.yes', 'Yes')}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill px-4 ${recommended === false ? 'btn-danger' : 'btn-outline-danger'}`}
                            aria-pressed={recommended === false}
                            onClick={() => setRecommended(false)}
                          >
                            <i className="fa-solid fa-thumbs-down me-1" /> {t('reviews.no', 'No')}
                          </button>
                        </div>
                      </div>

                      <div className="mb-3">
                        <label className="form-label small fw-semibold">{t('reviews.reasonLabel', 'Recommendation Explanation (Optional)')}</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder={t('reviews.reasonPlaceholder', 'Why should (or shouldn’t) travelers visit this place?')}
                          value={recommendationReason}
                          onChange={(e) => setRecommendationReason(e.target.value)}
                          maxLength={600}
                        />
                      </div>

                      {/* D. WRITTEN REVIEW */}
                      <div className="mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-1">
                          <label className="form-label small fw-semibold mb-0">{t('reviews.commentLabel', 'Your Review *')}</label>
                          <small className="text-muted">{comment.length}/2000</small>
                        </div>
                        <textarea
                          className="form-control"
                          rows={3}
                          placeholder={t(
                            'reviews.commentPlaceholder',
                            'Share what you loved, tips for other travelers, food, safety, or stay experience...'
                          )}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          maxLength={2000}
                          required
                        />
                      </div>

                      {/* E. TRAVEL PHOTOGRAPHS */}
                      <div className="mb-3">
                        <label className="form-label small fw-semibold d-block mb-1">
                          {t('reviews.photosLabel', 'Travel Photographs (Optional, up to 5 photos)')}
                        </label>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <label className="btn btn-outline-primary btn-sm rounded-pill mb-0">
                            <i className="fa-solid fa-camera me-1" />
                            {uploadingPhotos ? t('reviews.uploadingPhotos', 'Uploading Photos...') : t('reviews.addPhotos', 'Add Photos')}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              multiple
                              hidden
                              disabled={uploadingPhotos || reviewPhotos.length >= 5}
                              onChange={handleReviewPhotosUpload}
                            />
                          </label>
                          <small className="text-muted">{reviewPhotos.length}/5 attached</small>
                        </div>
                        {reviewPhotos.length > 0 && (
                          <div className="d-flex flex-wrap gap-2 mt-2">
                            {reviewPhotos.map((photo, idx) => (
                              <div key={`${photo.imageUrl}-${idx}`} className="position-relative">
                                <img
                                  src={getImageUrl(photo.imageUrl)}
                                  alt={`Review attachment ${idx + 1}`}
                                  className="rounded-3 border"
                                  style={{ width: 68, height: 68, objectFit: 'cover' }}
                                />
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0"
                                  style={{ width: 22, height: 22, padding: 0, lineHeight: 1, fontSize: 12 }}
                                  aria-label="Remove photo"
                                  onClick={() =>
                                    setReviewPhotos((prev) => prev.filter((_, pIdx) => pIdx !== idx))
                                  }
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <button type="submit" className="btn btn-primary btn-sm rounded-pill px-4 fw-semibold" disabled={submittingReview || uploadingPhotos}>
                        {submittingReview
                          ? t('reviews.savingBtn', 'Saving Review...')
                          : editingReviewId
                          ? t('reviews.updateBtn', 'Save Updated Review')
                          : t('reviews.submitBtn', 'Submit Review')}
                      </button>
                    </form>
                  )
                ) : (
                  <div className="alert alert-light border d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                    <span className="small text-muted">
                      {t('reviews.signInPrompt', `Have you visited ${destination.name}? Sign in as a Traveler to share your review.`)}
                    </span>
                    <Link to="/login" className="btn btn-outline-primary btn-sm rounded-pill px-3">
                      {t('reviews.signInBtn', 'Sign In to Review')}
                    </Link>
                  </div>
                )}

                {/* FILTER CHIPS (Recommended, Not Recommended, With Photos, 1-5 Stars) */}
                {totalReviews > 0 && (
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-3 pb-3 border-bottom">
                    <button
                      type="button"
                      onClick={clearReviewFilters}
                      className={`nearby-cat-pill ${
                        reviewFilterRating == null && reviewFilterRecommended == null && !reviewFilterWithPhotos ? 'active' : ''
                      }`}
                    >
                      {t('reviews.filterAll', 'All')} ({totalReviews})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange({ recommended: reviewFilterRecommended === true ? null : true })}
                      className={`nearby-cat-pill ${reviewFilterRecommended === true ? 'active' : ''}`}
                    >
                      <i className="fa-solid fa-thumbs-up" /> {t('reviews.filterRecommended', 'Recommended')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange({ recommended: reviewFilterRecommended === false ? null : false })}
                      className={`nearby-cat-pill ${reviewFilterRecommended === false ? 'active' : ''}`}
                    >
                      <i className="fa-solid fa-thumbs-down" /> {t('reviews.filterNotRecommended', 'Not Recommended')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFilterChange({ withPhotos: !reviewFilterWithPhotos })}
                      className={`nearby-cat-pill ${reviewFilterWithPhotos ? 'active' : ''}`}
                    >
                      <i className="fa-solid fa-camera" /> {t('reviews.filterWithPhotos', 'With Photos')}
                      {reviewSummary?.withPhotosCount != null ? ` (${reviewSummary.withPhotosCount})` : ''}
                    </button>
                    {[5, 4, 3, 2, 1].map((star) => (
                      <button
                        key={`filter-star-${star}`}
                        type="button"
                        onClick={() => handleFilterChange({ rating: reviewFilterRating === star ? null : star })}
                        className={`nearby-cat-pill ${reviewFilterRating === star ? 'active' : ''}`}
                      >
                        {star} ★
                      </button>
                    ))}
                  </div>
                )}

                {reviews.length === 0 ? (
                  <div className="text-center py-4 bg-light rounded-4 border">
                    <i className="fa-regular fa-comment-dots fs-2 text-muted mb-2 d-block" />
                    {totalReviews === 0 ? (
                      <p className="text-muted mb-0 fw-semibold">
                        {t('reviews.emptyState', 'Be the first traveler to review this destination.')}
                      </p>
                    ) : (
                      <>
                        <p className="text-muted mb-2">{t('reviews.emptyFiltered', 'No reviews match the selected filters.')}</p>
                        <button type="button" className="btn btn-outline-primary btn-sm rounded-pill px-3" onClick={clearReviewFilters}>
                          {t('reviews.clearFilters', 'Clear Review Filters')}
                        </button>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="row g-3">
                    {reviews.map((rev) => {
                      const isMine = isUserAuthenticated && Number(rev.userId) === Number(user?.userId);
                      const parsedAspects = parseAspects(rev.aspectNotes);
                      return (
                        <div key={rev.reviewId} className="col-md-6">
                          <div className={`p-3 rounded-4 border h-100 d-flex flex-column ${isMine ? 'bg-primary-subtle bg-opacity-10 border-primary' : 'bg-light bg-opacity-50'}`}>
                            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2">
                              <div className="d-flex align-items-center gap-2 min-w-0">
                                <Avatar name={rev.userName || 'Traveler'} imageUrl={rev.userProfileImageUrl} size={38} />
                                <div className="min-w-0">
                                  <div className="d-flex align-items-center flex-wrap gap-1">
                                    <span className="fw-bold text-break">{rev.userName}</span>
                                    {rev.verifiedVisit && (
                                      <span className="badge bg-success-subtle text-success rounded-pill">
                                        <i className="fa-solid fa-circle-check me-1" />
                                        {t('reviews.verifiedVisit', 'Verified Visit')}
                                      </span>
                                    )}
                                  </div>
                                  <div className="small text-muted">
                                    {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : ''}
                                  </div>
                                </div>
                              </div>
                              <span className="badge bg-warning-subtle text-dark rounded-pill px-2 py-1">
                                <i className="fa-solid fa-star text-warning me-1" />
                                {rev.rating}/5
                              </span>
                            </div>

                            <div className="mb-2 d-flex flex-wrap gap-1">
                              <span className={`badge rounded-pill ${rev.recommended !== false ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                                <i className={`fa-solid ${rev.recommended !== false ? 'fa-thumbs-up' : 'fa-thumbs-down'} me-1`} />
                                {rev.recommended !== false
                                  ? t('reviews.recommendedBadge', 'Recommended')
                                  : t('reviews.notRecommendedBadge', 'Not Recommended')}
                              </span>
                              {rev.packageName && (
                                <span className="badge bg-light text-primary border rounded-pill">
                                  {rev.packageName}
                                </span>
                              )}
                            </div>

                            {rev.recommendationReason && (
                              <div className="small fw-semibold text-dark mb-1 text-break">
                                &ldquo;{rev.recommendationReason}&rdquo;
                              </div>
                            )}

                            <p className="text-muted small mb-2 text-break">{rev.comment || 'Shared a rating.'}</p>

                            {Array.isArray(parsedAspects?.tags) && parsedAspects.tags.length > 0 && (
                              <div className="d-flex flex-wrap gap-1 mb-2">
                                {parsedAspects.tags.map((tagKey) => (
                                  <span key={tagKey} className="badge bg-white text-secondary border rounded-pill" style={{ fontSize: '0.72rem' }}>
                                    {t(`reviews.tags.${tagKey}`, tagKey)}
                                  </span>
                                ))}
                              </div>
                            )}

                            {Array.isArray(rev.images) && rev.images.length > 0 && (
                              <div className="d-flex flex-wrap gap-2 mb-2">
                                {rev.images.map((img, imgIdx) => (
                                  <button
                                    key={img.imageId || `${img.imageUrl}-${imgIdx}`}
                                    type="button"
                                    className="btn p-0 border rounded-3 overflow-hidden"
                                    style={{ width: 64, height: 64 }}
                                    onClick={() => setLightboxState({ images: rev.images, index: imgIdx, reviewer: rev.userName })}
                                    aria-label={`View review photo ${imgIdx + 1}`}
                                  >
                                    <img
                                      src={getImageUrl(img.imageUrl)}
                                      alt={`Traveler review photo ${imgIdx + 1}`}
                                      loading="lazy"
                                      className="w-100 h-100 object-fit-cover"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}

                            {parsedAspects && !Array.isArray(parsedAspects.tags) && (
                              <div className="small bg-white border rounded-3 p-2 mb-2 d-flex flex-wrap gap-2">
                                {parsedAspects.naturalBeauty && <span><strong>Beauty:</strong> {parsedAspects.naturalBeauty}</span>}
                                {parsedAspects.cleanliness && <span><strong>Cleanliness:</strong> {parsedAspects.cleanliness}</span>}
                                {parsedAspects.accessibility && <span><strong>Access:</strong> {parsedAspects.accessibility}</span>}
                                {parsedAspects.accommodationFood && <span><strong>Stay/Food:</strong> {parsedAspects.accommodationFood}</span>}
                                {parsedAspects.safety && <span><strong>Safety:</strong> {parsedAspects.safety}</span>}
                                {parsedAspects.activitiesExpenses && <span><strong>Activities/Cost:</strong> {parsedAspects.activitiesExpenses}</span>}
                              </div>
                            )}

                            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-auto pt-2 border-top">
                              <button
                                type="button"
                                disabled={isMine}
                                className={`btn btn-sm rounded-pill border ${
                                  rev.votedByCurrentUser ? 'btn-primary text-white border-primary' : 'btn-light'
                                }`}
                                onClick={() => handleToggleHelpful(rev.reviewId)}
                              >
                                <i className={`fa-${rev.votedByCurrentUser ? 'solid' : 'regular'} fa-thumbs-up me-1`} />
                                {t('reviews.helpful', 'Helpful')} ({rev.helpfulCount || 0})
                              </button>

                              <div className="d-flex gap-2">
                                {isMine ? (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-outline-primary btn-sm rounded-pill"
                                      onClick={() => startEditReview(rev)}
                                    >
                                      {t('reviews.edit', 'Edit')}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline-danger btn-sm rounded-pill"
                                      onClick={() => handleDeleteOwnReview(rev.reviewId)}
                                    >
                                      {t('reviews.delete', 'Delete')}
                                    </button>
                                  </>
                                ) : isUserAuthenticated ? (
                                  <button
                                    type="button"
                                    className="btn btn-link btn-sm text-muted text-decoration-none p-0"
                                    onClick={() => {
                                      setReportTarget(rev);
                                      setReportCategory('spam');
                                      setReportReason('');
                                    }}
                                  >
                                    <i className="fa-regular fa-flag me-1" />{t('reviews.report', 'Report')}
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {reviewHasMore && (
                  <div className="text-center mt-4">
                    <button
                      type="button"
                      className="btn btn-outline-primary rounded-pill px-4"
                      disabled={loadingMoreReviews}
                      onClick={handleLoadMoreReviews}
                    >
                      {loadingMoreReviews
                        ? 'Loading...'
                        : `${t('reviews.loadMore', 'Load More Reviews')} (${reviews.length} of ${reviewTotalFiltered})`}
                    </button>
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
                          loading="lazy"
                          decoding="async"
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

      {/* REPORT REVIEW MODAL */}
      {reportTarget && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !reporting && setReportTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleConfirmReport} className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">{t('reviews.reportTitle', 'Report Review')}</h5>
                <button type="button" className="btn-close" disabled={reporting} onClick={() => setReportTarget(null)} />
              </div>
              <div className="modal-body pt-0">
                <label className="form-label small fw-semibold d-block mb-2">
                  {t('reviews.reportReasonLabel', 'Select a reason')}
                </label>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {REPORT_REASON_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReportCategory(key)}
                      className={`nearby-cat-pill ${reportCategory === key ? 'active' : ''}`}
                    >
                      {t(`reviews.reportReasons.${key}`, key)}
                    </button>
                  ))}
                </div>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Optional additional details..."
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  maxLength={400}
                />
              </div>
              <div className="modal-footer border-0">
                <button type="button" className="btn btn-light rounded-pill px-3" disabled={reporting} onClick={() => setReportTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-danger rounded-pill px-4" disabled={reporting}>
                  {reporting ? 'Reporting...' : t('reviews.reportSubmit', 'Submit Report')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW PHOTO LIGHTBOX MODAL */}
      {lightboxState && lightboxState.images?.[lightboxState.index] && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
          onClick={() => setLightboxState(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark text-white rounded-4 border-0 overflow-hidden">
              <div className="modal-header border-secondary">
                <h6 className="modal-title fw-bold mb-0">
                  Photo by {lightboxState.reviewer} ({lightboxState.index + 1}/{lightboxState.images.length})
                </h6>
                <button type="button" className="btn-close btn-close-white" onClick={() => setLightboxState(null)} />
              </div>
              <div className="modal-body text-center p-2 p-sm-3">
                <img
                  src={getImageUrl(lightboxState.images[lightboxState.index].imageUrl)}
                  alt="Traveler review gallery"
                  className="img-fluid rounded-3"
                  style={{ maxHeight: '70vh', objectFit: 'contain' }}
                />
              </div>
              {lightboxState.images.length > 1 && (
                <div className="modal-footer border-secondary justify-content-between">
                  <button
                    type="button"
                    className="btn btn-outline-light btn-sm rounded-pill px-3"
                    onClick={() =>
                      setLightboxState((prev) => ({
                        ...prev,
                        index: (prev.index - 1 + prev.images.length) % prev.images.length,
                      }))
                    }
                  >
                    <i className="fa-solid fa-chevron-left me-1" /> Previous
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-light btn-sm rounded-pill px-3"
                    onClick={() =>
                      setLightboxState((prev) => ({
                        ...prev,
                        index: (prev.index + 1) % prev.images.length,
                      }))
                    }
                  >
                    Next <i className="fa-solid fa-chevron-right ms-1" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LAZY VIDEO PLAYER MODAL */}
      {activeVideo && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
          onClick={() => setActiveVideo(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content bg-dark text-white rounded-4 border-0 overflow-hidden">
              <div className="modal-header border-secondary">
                <h6 className="modal-title fw-bold mb-0">{activeVideo.title}</h6>
                <button type="button" className="btn-close btn-close-white" onClick={() => setActiveVideo(null)} />
              </div>
              <div className="modal-body p-2 p-sm-3">
                <video
                  src={getImageUrl(activeVideo.videoUrl)}
                  poster={activeVideo.thumbnailUrl ? getImageUrl(activeVideo.thumbnailUrl) : undefined}
                  controls
                  autoPlay
                  preload="metadata"
                  className="w-100 rounded-3"
                  style={{ maxHeight: '70vh', background: '#000' }}
                />
                {activeVideo.description && (
                  <p className="small text-white-50 mt-2 mb-0">{activeVideo.description}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </TravelerAdaptiveShell>
  );
}
