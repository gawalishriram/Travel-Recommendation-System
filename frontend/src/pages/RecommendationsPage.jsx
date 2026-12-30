import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { recommendationService } from '../services/recommendationService';
import { wishlistService } from '../services/wishlistService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { SkeletonGrid } from '../components/SkeletonCard';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

const DESTINATION_TYPES = [
  'Any',
  'Mountains',
  'Beaches',
  'Adventure',
  'Historical Places',
  'Nature',
  'Weekend Getaways',
  'City',
  'Religious',
];
const SEASONS = ['Any', 'Summer', 'Winter', 'Monsoon', 'Spring', 'Autumn'];
const INTEREST_TAGS = ['Trekking', 'Beaches', 'Heritage', 'Temple & Culture', 'Photography', 'Wildlife', 'Snow', 'Relaxation'];

export default function RecommendationsPage() {
  const { user, isUserAuthenticated } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [startingLocation, setStartingLocation] = useState('');
  const [category, setCategory] = useState('Any');
  const [groupType, setGroupType] = useState('');
  const [budget, setBudget] = useState('35000');
  const [durationDays, setDurationDays] = useState('');
  const [numberOfTravelers, setNumberOfTravelers] = useState('2');
  const [season, setSeason] = useState('Any');
  const [interests, setInterests] = useState([]);
  const [keyword, setKeyword] = useState('');

  const [results, setResults] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isUserAuthenticated && user?.token) {
      wishlistService
        .getWishlist(user.token)
        .then((list) => setFavoriteIds(new Set((Array.isArray(list) ? list : []).map((f) => f.destinationId))))
        .catch(() => {});
    }
  }, [isUserAuthenticated, user?.token]);

  const toggleInterest = (tag) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const fetchMatches = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    try {
      const data = await recommendationService.findTrips(
        {
          startingLocation: startingLocation.trim() || null,
          budget: budget ? Number(budget) : null,
          category,
          travelType: category,
          season,
          groupType: groupType || null,
          durationDays: durationDays ? Number(durationDays) : null,
          numberOfTravelers: numberOfTravelers ? Number(numberOfTravelers) : 1,
          interests,
          keyword: keyword.trim() || null,
        },
        user?.token
      );
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      showToast(err.message || 'Unable to compute recommendations.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleWishlist = async (destId) => {
    if (!isUserAuthenticated) {
      showToast('Please sign in as a traveler to save destinations.', 'warning');
      return;
    }
    const isFav = favoriteIds.has(destId);
    try {
      if (isFav) {
        await wishlistService.removeFromWishlist(destId, user.token);
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(destId);
          return next;
        });
        showToast('Removed from wishlist.', 'info');
      } else {
        await wishlistService.addToWishlist(destId, user.token);
        setFavoriteIds((prev) => new Set(prev).add(destId));
        showToast('Saved to wishlist!', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Could not update wishlist.', 'error');
    }
  };

  return (
    <TravelerAdaptiveShell
      title="Trip Finder"
      subtitle="Personalized destination & package matching powered by your preferences"
    >
      <div className="container py-4">
        <div className="mb-4">
          <h2 className="fw-bold mb-1">Interactive Trip Finder</h2>
          <p className="text-muted mb-0">
            Weighted recommendations based on budget, destination type, travel season, duration, starting city, and interests
            {isUserAuthenticated ? ' (personalized using your wishlist, search history & reviews)' : ''}.
          </p>
        </div>

        <form onSubmit={fetchMatches} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm mb-4">
          <div className="row g-3">
            <div className="col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">Starting Location</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Pune, Mumbai, Delhi"
                value={startingLocation}
                onChange={(e) => setStartingLocation(e.target.value)}
              />
            </div>

            <div className="col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">Preferred Destination Type</label>
              <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {DESTINATION_TYPES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">Total Budget (₹)</label>
              <input
                type="number"
                className="form-control"
                min={500}
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>

            <div className="col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">Duration (Days)</label>
              <input
                type="number"
                className="form-control"
                placeholder="e.g. 4"
                min={1}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
              />
            </div>

            <div className="col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">Travelers</label>
              <input
                type="number"
                className="form-control"
                min={1}
                max={20}
                value={numberOfTravelers}
                onChange={(e) => setNumberOfTravelers(e.target.value)}
              />
            </div>

            <div className="col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">{t('tripFinder.groupType', 'Travel Group')}</label>
              <select className="form-select" value={groupType} onChange={(e) => setGroupType(e.target.value)}>
                <option value="">{t('tripFinder.groups.any', 'Any Group')}</option>
                <option value="solo">{t('tripFinder.groups.solo', 'Solo Traveler')}</option>
                <option value="couple">{t('tripFinder.groups.couple', 'Couple')}</option>
                <option value="family">{t('tripFinder.groups.family', 'Family')}</option>
                <option value="friends">{t('tripFinder.groups.friends', 'Friends')}</option>
              </select>
            </div>

            <div className="col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">Travel Season</label>
              <select className="form-select" value={season} onChange={(e) => setSeason(e.target.value)}>
                {SEASONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">Keyword (Optional)</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. waterfall, temple, beaches, snow..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>

            <div className="col-lg-3 d-flex align-items-end">
              <button type="submit" className="btn btn-primary w-100 fw-semibold py-2" disabled={loading}>
                <i className="fa-solid fa-wand-magic-sparkles me-2" />
                {loading ? 'Finding Best Matches...' : t('tripFinder.findBtn', 'Find Matching Trips')}
              </button>
            </div>

            <div className="col-12">
              <label className="form-label small fw-semibold d-block mb-2">Interests</label>
              <div className="d-flex flex-wrap gap-2">
                {INTEREST_TAGS.map((tag) => {
                  const active = interests.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`category-chip ${active ? 'active' : ''}`}
                      onClick={() => toggleInterest(tag)}
                    >
                      {active && <i className="fa-solid fa-check me-1" />}
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </form>

        {loading ? (
          <SkeletonGrid count={6} />
        ) : results.length === 0 ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <h5 className="fw-bold">No matching destinations</h5>
            <p className="text-muted mb-0">Try broadening your keyword or increasing your budget limit.</p>
          </div>
        ) : (
          <div className="row g-4">
            {results.map((d) => {
              const isFav = favoriteIds.has(d.destinationId);
              const matchingPkgs = d.matchingPackages || [];
              return (
                <div key={d.destinationId} className="col-md-6 col-lg-4">
                  <div className="travel-card h-100 d-flex flex-column">
                    <div className="position-relative">
                      <img
                        src={getImageUrl(d.imageUrl)}
                        alt={d.name}
                        loading="lazy"
                        decoding="async"
                        className="travel-card-img"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                        }}
                      />
                      <span className="badge bg-success position-absolute top-0 start-0 m-3 rounded-pill px-3 py-2 shadow-sm">
                        {d.matchScore ?? 80}% Match
                      </span>
                      <button
                        type="button"
                        className="btn btn-light btn-sm rounded-circle position-absolute top-0 end-0 m-3 shadow-sm"
                        onClick={() => handleToggleWishlist(d.destinationId)}
                        aria-label="Toggle wishlist"
                      >
                        <i className={`fa-${isFav ? 'solid text-danger' : 'regular'} fa-heart`} />
                      </button>
                    </div>

                    <div className="p-3 d-flex flex-column flex-grow-1">
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                        <h5 className="fw-bold mb-0">{d.name}</h5>
                        <div className="d-flex align-items-center gap-1 flex-shrink-0">
                          {d.rating > 0 && (
                            <span className="badge bg-light text-dark border rounded-pill text-nowrap">
                              <i className="fa-solid fa-star text-warning me-1" />
                              {Number(d.rating).toFixed(1)}
                              {d.reviewCount > 0 ? ` (${d.reviewCount})` : ''}
                            </span>
                          )}
                          {d.distanceKm != null && (
                            <span className="badge bg-info-subtle text-info-emphasis rounded-pill text-nowrap">
                              ~{Math.round(d.distanceKm)} km
                            </span>
                          )}
                        </div>
                      </div>
                      <small className="text-muted mb-2">
                        {d.category} · {d.season} · ₹{formatCurrency(d.budget)}/person
                        {d.estimatedTotalCost != null && Number(numberOfTravelers) > 1
                          ? ` (Est. ₹${formatCurrency(d.estimatedTotalCost)} total)`
                          : ''}
                      </small>

                      <p className="small text-primary bg-primary-subtle rounded-3 p-2 mb-3">
                        <i className="fa-solid fa-circle-info me-1" />
                        {d.matchExplanation}
                      </p>

                      {matchingPkgs.length > 0 && (
                        <div className="mb-3">
                          <div className="small fw-bold text-dark mb-1">
                            Matching Package{matchingPkgs.length > 1 ? 's' : ''}:
                          </div>
                          {matchingPkgs.slice(0, 2).map((pkg) => (
                            <Link
                              key={pkg.packageId}
                              to={`/packages/${pkg.packageId}`}
                              className="d-flex justify-content-between align-items-center p-2 rounded-3 border bg-light text-dark mb-1 small"
                            >
                              <span className="fw-semibold text-truncate me-2">{pkg.name}</span>
                              <span className="text-primary fw-bold text-nowrap">₹{formatCurrency(pkg.pricePerPerson)}</span>
                            </Link>
                          ))}
                        </div>
                      )}

                      <div className="d-flex flex-wrap gap-2 mt-auto pt-2 border-top">
                        <Link
                          to={`/destinations/${d.destinationId}`}
                          className="btn btn-outline-primary btn-sm rounded-pill flex-fill"
                        >
                          View Details
                        </Link>
                        <Link
                          to={matchingPkgs[0] ? `/packages/${matchingPkgs[0].packageId}` : `/bookings?destinationId=${d.destinationId}`}
                          className="btn btn-primary btn-sm rounded-pill flex-fill"
                        >
                          Book Now
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </TravelerAdaptiveShell>
  );
}
