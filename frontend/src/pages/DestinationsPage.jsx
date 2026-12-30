import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { wishlistService } from '../services/wishlistService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import DestinationMap from '../components/DestinationMap';
import { SkeletonGrid } from '../components/SkeletonCard';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

const CATEGORY_PRESETS = [
  'Mountains',
  'Beaches',
  'Adventure',
  'Historical Places',
  'Nature',
  'Weekend Getaways',
];

const MANUAL_CITIES = [
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
  { name: 'New Delhi', lat: 28.6139, lng: 77.2090 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Goa', lat: 15.2993, lng: 74.1240 },
  { name: 'Manali', lat: 32.2432, lng: 77.1892 },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { name: 'Shimla', lat: 31.1048, lng: 77.1734 },
  { name: 'Kochi', lat: 9.9312, lng: 76.2673 },
  { name: 'Shirdi', lat: 19.7645, lng: 74.4762 },
  { name: 'Varanasi', lat: 25.3176, lng: 82.9739 },
  { name: 'Hyderabad', lat: 17.3850, lng: 78.4867 },
];

export default function DestinationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isUserAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get('q') || '');
  const [country, setCountry] = useState(searchParams.get('country') || '');
  const [stateFilter, setStateFilter] = useState(searchParams.get('state') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [season, setSeason] = useState(searchParams.get('season') || '');
  const [maxBudget, setMaxBudget] = useState(searchParams.get('maxBudget') || '');
  const [maxDuration, setMaxDuration] = useState(searchParams.get('maxDuration') || '');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'popularity');
  const [page, setPage] = useState(Number(searchParams.get('page') || 0));

  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [filterOptions, setFilterOptions] = useState({ countries: [], states: [], categories: [], seasons: [] });
  const [data, setData] = useState({ destinations: [], totalPages: 1, totalElements: 0, currentPage: 0 });
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [wakingUp, setWakingUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const requestSeqRef = useRef(0);
  const suggestionSeqRef = useRef(0);

  // Explore Near Me + Interactive Map state
  const [nearMeOpen, setNearMeOpen] = useState(false);
  const [selectedCity, setSelectedCity] = useState('');
  const [originCoords, setOriginCoords] = useState(null);
  const [nearbyDestinations, setNearbyDestinations] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');

  // Sync URL query params on filter change so back/forward & reload preserve filters
  useEffect(() => {
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (country) next.set('country', country);
    if (stateFilter) next.set('state', stateFilter);
    if (category) next.set('category', category);
    if (season) next.set('season', season);
    if (maxBudget) next.set('maxBudget', maxBudget);
    if (maxDuration) next.set('maxDuration', maxDuration);
    if (minRating) next.set('minRating', minRating);
    if (sortBy && sortBy !== 'popularity') next.set('sortBy', sortBy);
    if (page > 0) next.set('page', String(page));
    setSearchParams(next, { replace: true });
  }, [q, country, stateFilter, category, season, maxBudget, maxDuration, minRating, sortBy, page, setSearchParams]);

  useEffect(() => {
    destinationService
      .getFilters()
      .then((res) => setFilterOptions(res || { countries: [], states: [], categories: [], seasons: [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isUserAuthenticated && user?.token) {
      wishlistService
        .getWishlist(user.token)
        .then((list) => setFavoriteIds(new Set((Array.isArray(list) ? list : []).map((f) => f.destinationId))))
        .catch(() => {});
    }
  }, [isUserAuthenticated, user?.token]);

  useEffect(() => {
    const trimmed = q.trim();
    const seq = ++suggestionSeqRef.current;
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      destinationService
        .getSuggestions(trimmed)
        .then((res) => {
          if (seq === suggestionSeqRef.current) {
            setSuggestions(Array.isArray(res) ? res : []);
          }
        })
        .catch(() => {
          if (seq === suggestionSeqRef.current) {
            setSuggestions([]);
          }
        });
    }, 220);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q);
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const loadDestinations = useCallback(async (abortSignal) => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setWakingUp(false);
    setLoadError('');
    try {
      const res = await destinationService.getPaginated(
        {
          q: debouncedQ.trim(),
          country,
          state: stateFilter,
          category,
          season,
          maxBudget,
          maxDuration,
          minRating,
          sortBy,
          page,
          size: 9,
        },
        {
          signal: abortSignal,
          onRetry: () => {
            if (seq === requestSeqRef.current && !abortSignal?.aborted) {
              setWakingUp(true);
            }
          },
        }
      );
      if (seq !== requestSeqRef.current || abortSignal?.aborted) return;
      setData(res || { destinations: [], totalPages: 1, totalElements: 0, currentPage: 0 });
    } catch (err) {
      if (seq !== requestSeqRef.current || abortSignal?.aborted || err?.name === 'AbortError') return;
      const msg = err.message || 'Failed to load destinations.';
      setLoadError(msg);
      showToast(msg, 'error');
    } finally {
      if (seq === requestSeqRef.current && !abortSignal?.aborted) {
        setWakingUp(false);
        setLoading(false);
      }
    }
  }, [debouncedQ, country, stateFilter, category, season, maxBudget, maxDuration, minRating, sortBy, page, showToast]);

  useEffect(() => {
    const controller = new AbortController();
    loadDestinations(controller.signal);
    return () => controller.abort();
  }, [loadDestinations]);

  const handleToggleFavorite = async (destId) => {
    if (!isUserAuthenticated) {
      showToast('Please sign in as a traveler to save to wishlist.', 'warning');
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

  const handleUseMyLocation = () => {
    setLocationNotice('');
    if (!navigator.geolocation) {
      setLocationNotice('Geolocation is not supported by this browser. Choose a city manually below.');
      return;
    }
    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setOriginCoords({ latitude: lat, longitude: lng, label: 'Your Current Location' });
        setSelectedCity('');
        try {
          const list = await destinationService.getNearby({ lat, lng, radiusKm: 1500 });
          setNearbyDestinations(Array.isArray(list) ? list : []);
          if (!list || list.length === 0) {
            setLocationNotice('No destinations with map coordinates found within 1,500 km yet.');
          }
        } catch (err) {
          setLocationNotice(err.message || 'Failed to find nearby destinations.');
        } finally {
          setNearbyLoading(false);
        }
      },
      (err) => {
        setNearbyLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationNotice('Location access was denied. Please select a city manually below to explore nearby places.');
        } else {
          setLocationNotice('Unable to determine your location right now. Please select a city manually.');
        }
      },
      { timeout: 10000 }
    );
  };

  const handleSelectCity = async (cityName) => {
    setSelectedCity(cityName);
    setLocationNotice('');
    if (!cityName) {
      setNearbyDestinations([]);
      setOriginCoords(null);
      return;
    }
    const preset = MANUAL_CITIES.find((c) => c.name === cityName);
    if (preset) {
      setOriginCoords({ latitude: preset.lat, longitude: preset.lng, label: preset.name });
    }
    setNearbyLoading(true);
    try {
      const list = await destinationService.getNearby({ city: cityName, radiusKm: 1500 });
      setNearbyDestinations(Array.isArray(list) ? list : []);
      if (!list || list.length === 0) {
        setLocationNotice(`No destinations with coordinates found near ${cityName} yet.`);
      }
    } catch (err) {
      setLocationNotice(err.message || 'Unable to load nearby destinations.');
    } finally {
      setNearbyLoading(false);
    }
  };

  const resetFilters = () => {
    setQ('');
    setCountry('');
    setStateFilter('');
    setCategory('');
    setSeason('');
    setMaxBudget('');
    setMaxDuration('');
    setMinRating('');
    setSortBy('popularity');
    setPage(0);
    setSearchParams({});
  };

  const allCategoryChips = Array.from(
    new Set([...CATEGORY_PRESETS, ...(filterOptions.categories || [])])
  );

  const items = data.destinations || [];
  const mapDestinations = nearbyDestinations.length > 0
    ? nearbyDestinations
    : items.filter((d) => d.latitude != null && d.longitude != null);

  return (
    <TravelerAdaptiveShell
      title="Explore Destinations"
      subtitle="Search verified places by category, budget, season, rating & nearby distance"
    >
      <div className="container py-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h2 className="fw-bold mb-1">Explore Destinations</h2>
            <p className="text-muted mb-0">
              Showing {data.totalElements || 0} approved destinations
            </p>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <button
              type="button"
              className={`btn btn-sm rounded-pill px-3 fw-semibold ${nearMeOpen ? 'btn-primary' : 'btn-outline-primary'}`}
              onClick={() => setNearMeOpen((v) => !v)}
            >
              <i className="fa-solid fa-map-location-dot me-1" />
              {nearMeOpen ? 'Hide Map & Near Me' : 'Explore Near Me & Map'}
            </button>
            <Link to="/trip-finder" className="btn btn-outline-dark rounded-pill btn-sm px-3 fw-semibold">
              <i className="fa-solid fa-wand-magic-sparkles me-1" /> Trip Finder
            </Link>
          </div>
        </div>

        {/* CATEGORY QUICK CHIPS */}
        <div className="d-flex gap-2 flex-wrap mb-3">
          <button
            type="button"
            className={`category-chip ${category === '' ? 'active' : ''}`}
            onClick={() => {
              setCategory('');
              setPage(0);
            }}
          >
            All Categories
          </button>
          {allCategoryChips.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`category-chip ${category === cat ? 'active' : ''}`}
              onClick={() => {
                setCategory(cat);
                setPage(0);
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* OPTIONAL EXPLORE NEAR ME + LEAFLET MAP */}
        {nearMeOpen && (
          <div className="bg-white rounded-4 border p-3 p-lg-4 mb-4 shadow-sm fade-in-up">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
              <div>
                <h5 className="fw-bold mb-1">
                  <i className="fa-solid fa-location-crosshairs text-primary me-2" />
                  Explore Near Me & Interactive Map
                </h5>
                <small className="text-muted">
                  Location access is optional — use GPS on click or pick any starting city manually.
                </small>
              </div>
              <div className="d-flex gap-2 flex-wrap align-items-center">
                <button
                  type="button"
                  className="btn btn-primary btn-sm rounded-pill px-3"
                  onClick={handleUseMyLocation}
                  disabled={nearbyLoading}
                >
                  <i className="fa-solid fa-location-arrow me-1" />
                  {nearbyLoading ? 'Locating...' : 'Use My Current Location'}
                </button>
                <select
                  className="form-select form-select-sm rounded-pill"
                  style={{ width: 'auto', minWidth: 160, maxWidth: '100%' }}
                  value={selectedCity}
                  onChange={(e) => handleSelectCity(e.target.value)}
                  aria-label="Select city manually"
                >
                  <option value="">Or select a city...</option>
                  {MANUAL_CITIES.map((c) => (
                    <option key={c.name} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {locationNotice && (
              <div className="alert alert-info py-2 px-3 small rounded-3 mb-3">
                <i className="fa-solid fa-circle-info me-2" />
                {locationNotice}
              </div>
            )}

            <div className="row g-3 align-items-start">
              <div className={nearbyDestinations.length > 0 ? 'col-lg-7' : 'col-12'}>
                <DestinationMap
                  destinations={mapDestinations}
                  origin={originCoords}
                  height={330}
                  onSelectDestination={(id) => navigate(`/destinations/${id}`)}
                />
              </div>
              {nearbyDestinations.length > 0 && (
                <div className="col-lg-5">
                  <div className="fw-bold small text-muted text-uppercase mb-2">
                    Nearest Destinations ({nearbyDestinations.length})
                  </div>
                  <div className="d-flex flex-column gap-2" style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {nearbyDestinations.map((nd) => (
                      <Link
                        key={`near-${nd.destinationId}`}
                        to={`/destinations/${nd.destinationId}`}
                        className="p-2 px-3 rounded-3 border bg-light text-dark d-flex justify-content-between align-items-center gap-2"
                      >
                        <div className="min-w-0">
                          <div className="fw-bold small text-break">{nd.name}</div>
                          <small className="text-muted">{nd.category} · ₹{formatCurrency(nd.budget)}</small>
                        </div>
                        {nd.distanceKm != null && (
                          <span className="badge bg-primary rounded-pill flex-shrink-0">
                            {Number(nd.distanceKm).toFixed(1)} km
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* FILTER BAR */}
        <div className="bg-white rounded-4 border p-3 p-lg-4 mb-4 shadow-sm">
          <div className="row g-3">
            <div className="col-12 col-lg-4 position-relative">
              <label className="form-label small fw-semibold">Search Name, City, State, Country</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Manali, Pune, Rajasthan..."
                value={q}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                  setShowSuggestions(true);
                }}
              />
              {showSuggestions && suggestions.length > 0 && (
                <div className="search-suggestions-dropdown">
                  {suggestions.map((s, idx) => (
                    <button
                      key={`${s.type}-${s.label}-${idx}`}
                      type="button"
                      className="search-suggestion-item"
                      onMouseDown={() => {
                        setQ(s.value);
                        setPage(0);
                        setShowSuggestions(false);
                      }}
                    >
                      <span className="fw-semibold text-dark small">{s.label}</span>
                      <span className="badge bg-primary-subtle text-primary rounded-pill">{s.type}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="col-12 col-sm-6 col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">Country</label>
              <select
                className="form-select"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All Countries</option>
                {(filterOptions.countries || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="col-12 col-sm-6 col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">State</label>
              <select
                className="form-select"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All States</option>
                {(filterOptions.states || []).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="col-12 col-sm-6 col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">Season</label>
              <select
                className="form-select"
                value={season}
                onChange={(e) => {
                  setSeason(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">Any Season</option>
                {Array.from(new Set(['Summer', 'Winter', 'Monsoon', 'Spring', 'Autumn', ...(filterOptions.seasons || [])])).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="col-12 col-sm-6 col-md-4 col-lg-2">
              <label className="form-label small fw-semibold">Min Rating</label>
              <select
                className="form-select"
                value={minRating}
                onChange={(e) => {
                  setMinRating(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">Any Rating</option>
                <option value="4.5">4.5★ & above</option>
                <option value="4">4.0★ & above</option>
                <option value="3">3.0★ & above</option>
              </select>
            </div>

            <div className="col-12 col-sm-6 col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">Max Budget (₹)</label>
              <input
                type="number"
                className="form-control"
                placeholder="e.g. 30000"
                value={maxBudget}
                onChange={(e) => {
                  setMaxBudget(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="col-12 col-sm-6 col-md-4 col-lg-3">
              <label className="form-label small fw-semibold">Max Duration (Days)</label>
              <input
                type="number"
                className="form-control"
                placeholder="e.g. 5"
                min={1}
                value={maxDuration}
                onChange={(e) => {
                  setMaxDuration(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="col-12 col-sm-6 col-md-6 col-lg-3">
              <label className="form-label small fw-semibold">Sort By</label>
              <select
                className="form-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(0);
                }}
              >
                <option value="popularity">Popularity</option>
                <option value="rating">Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest</option>
              </select>
            </div>

            <div className="col-12 col-sm-6 col-md-6 col-lg-3 d-flex align-items-end">
              <button type="button" className="btn btn-outline-secondary w-100" onClick={resetFilters}>
                Reset All Filters
              </button>
            </div>
          </div>
        </div>

        {/* RESULTS */}
        {loading ? (
          <>
            {wakingUp && (
              <div className="alert alert-info d-flex align-items-center gap-2 rounded-4 mb-3" role="status">
                <span className="spinner-border spinner-border-sm text-primary" aria-hidden="true" />
                <span className="small fw-semibold">
                  Waking up TravelAI server... This may take up to a minute on the first visit.
                </span>
              </div>
            )}
            <SkeletonGrid count={6} />
          </>
        ) : loadError ? (
          <div className="bg-white rounded-4 border border-danger-subtle p-5 text-center">
            <i className="fa-solid fa-cloud-exclamation fa-3x text-danger mb-3" />
            <h5 className="fw-bold">Unable to load destinations</h5>
            <p className="text-muted">{loadError}</p>
            <button type="button" className="btn btn-primary rounded-pill px-4" onClick={() => loadDestinations()}>
              <i className="fa-solid fa-rotate-right me-1" /> Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <i className="fa-solid fa-compass fa-3x text-muted mb-3" />
            <h5 className="fw-bold">No destinations match these filters</h5>
            <p className="text-muted">Try adjusting your category, budget, rating, or search keywords.</p>
            <button type="button" className="btn btn-primary rounded-pill px-4" onClick={resetFilters}>
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="row g-4">
            {items.map((d) => {
              const isFav = favoriteIds.has(d.destinationId);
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
                      <button
                        type="button"
                        className="btn btn-light btn-sm rounded-circle position-absolute top-0 end-0 m-3 shadow-sm"
                        onClick={() => handleToggleFavorite(d.destinationId)}
                        aria-label={isFav ? 'Remove from wishlist' : 'Add to wishlist'}
                        title={isFav ? 'Saved in Wishlist' : 'Add to Wishlist'}
                      >
                        <i className={`fa-${isFav ? 'solid text-danger' : 'regular'} fa-heart`} />
                      </button>
                      {d.category && (
                        <span className="badge bg-white text-dark position-absolute top-0 start-0 m-3 rounded-pill px-3 py-2 shadow-sm">
                          {d.category}
                        </span>
                      )}
                    </div>

                    <div className="p-3 d-flex flex-column flex-grow-1">
                      <div className="d-flex justify-content-between align-items-start mb-1 gap-2">
                        <h5 className="fw-bold mb-0">{d.name}</h5>
                        {d.rating > 0 && (
                          <span className="small fw-semibold text-nowrap">
                            <i className="fa-solid fa-star text-warning me-1" />
                            {Number(d.rating).toFixed(1)}
                            {d.reviewCount > 0 && (
                              <span className="text-muted fw-normal ms-1">({d.reviewCount})</span>
                            )}
                          </span>
                        )}
                      </div>
                      <div className="small text-muted mb-2">
                        <i className="fa-solid fa-location-dot text-primary me-1" />
                        {d.location || [d.city, d.state, d.country].filter(Boolean).join(', ') || 'India'}
                      </div>
                      <p className="text-muted small flex-grow-1 mb-3">
                        {d.shortDescription
                          ? d.shortDescription
                          : d.description?.length > 100
                          ? `${d.description.slice(0, 100)}...`
                          : d.description}
                      </p>
                      <div className="d-flex justify-content-between align-items-center pt-2 border-top gap-2 flex-wrap">
                        <div>
                          <small className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                            Est. budget
                          </small>
                          <span className="fw-bold">₹{formatCurrency(d.budget)}</span>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill px-3 ${isFav ? 'btn-outline-danger' : 'btn-outline-secondary'}`}
                            onClick={() => handleToggleFavorite(d.destinationId)}
                          >
                            <i className={`fa-${isFav ? 'solid' : 'regular'} fa-heart me-1`} />
                            {isFav ? 'Saved' : 'Wishlist'}
                          </button>
                          <Link
                            to={`/destinations/${d.destinationId}`}
                            className="btn btn-primary btn-sm rounded-pill px-3"
                          >
                            View Details
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* PAGINATION */}
        {data.totalPages > 1 && (
          <nav className="mt-4 d-flex justify-content-center" aria-label="Destinations pagination">
            <ul className="pagination flex-wrap justify-content-center gap-1">
              <li className={`page-item ${page === 0 ? 'disabled' : ''}`}>
                <button type="button" className="page-link" onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  Previous
                </button>
              </li>
              {Array.from({ length: data.totalPages }).map((_, idx) => (
                <li key={idx} className={`page-item ${page === idx ? 'active' : ''}`}>
                  <button type="button" className="page-link" onClick={() => setPage(idx)}>
                    {idx + 1}
                  </button>
                </li>
              ))}
              <li className={`page-item ${page >= data.totalPages - 1 ? 'disabled' : ''}`}>
                <button
                  type="button"
                  className="page-link"
                  onClick={() => setPage((p) => Math.min(data.totalPages - 1, p + 1))}
                >
                  Next
                </button>
              </li>
            </ul>
          </nav>
        )}
      </div>
    </TravelerAdaptiveShell>
  );
}
