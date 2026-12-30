import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { packageService } from '../services/packageService';
import { recommendationService } from '../services/recommendationService';
import { reviewService } from '../services/reviewService';
import { wishlistService } from '../services/wishlistService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import MobileBottomNav from '../components/MobileBottomNav';
import PublicFooter from '../components/PublicFooter';
import PublicNavbar from '../components/PublicNavbar';
import { SkeletonGrid } from '../components/SkeletonCard';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

const QUICK_CATEGORIES = [
  { label: 'Mountains', icon: 'fa-mountain-sun' },
  { label: 'Beaches', icon: 'fa-umbrella-beach' },
  { label: 'Adventure', icon: 'fa-person-hiking' },
  { label: 'Historical Places', icon: 'fa-landmark' },
  { label: 'Nature', icon: 'fa-tree' },
  { label: 'Weekend Getaways', icon: 'fa-compass' },
];

function DestinationCard({ item, isFav, onToggleWishlist, showWishlistBtn = false }) {
  return (
    <div className="travel-card h-100 d-flex flex-column fade-in-up">
      <div className="position-relative">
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
        {item.category && (
          <span className="badge bg-white text-dark position-absolute top-0 start-0 m-3 rounded-pill px-3 py-2 shadow-sm">
            {item.category}
          </span>
        )}
        <div className="position-absolute top-0 end-0 m-3 d-flex align-items-center gap-2">
          {item.rating > 0 && (
            <span className="badge bg-dark bg-opacity-75 text-white rounded-pill px-2 py-2">
              <i className="fa-solid fa-star text-warning me-1" />
              {Number(item.rating).toFixed(1)}
              {item.reviewCount > 0 ? ` (${item.reviewCount})` : ''}
            </span>
          )}
          {showWishlistBtn && (
            <button
              type="button"
              className="btn btn-light btn-sm rounded-circle shadow-sm"
              onClick={() => onToggleWishlist(item.destinationId)}
              aria-label="Toggle wishlist"
            >
              <i className={`fa-${isFav ? 'solid text-danger' : 'regular'} fa-heart`} />
            </button>
          )}
        </div>
      </div>

      <div className="p-3 d-flex flex-column flex-grow-1">
        <h5 className="fw-bold mb-1 text-dark">{item.name}</h5>
        {(item.location || item.city || item.state || item.country) && (
          <div className="small text-muted mb-2">
            <i className="fa-solid fa-location-dot text-primary me-1" />
            {item.location || [item.city, item.state, item.country].filter(Boolean).join(', ')}
          </div>
        )}
        <p className="text-muted small flex-grow-1 mb-3">
          {item.shortDescription
            ? item.shortDescription
            : item.description?.length > 105
            ? `${item.description.slice(0, 105)}...`
            : item.description}
        </p>

        {item.matchExplanation && (
          <div className="small text-primary bg-primary-subtle rounded-3 px-2 py-1 mb-2">
            <i className="fa-solid fa-sparkles me-1" />
            {item.matchExplanation}
          </div>
        )}

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-2 border-top">
          <div>
            <small className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
              Est. budget
            </small>
            <span className="fw-bold text-dark fs-6">₹{formatCurrency(item.budget)}</span>
          </div>
          <Link to={`/destinations/${item.destinationId}`} className="btn btn-primary btn-sm rounded-pill px-3">
            View Details
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function HomePage({ publicHome = false }) {
  const { user, isUserAuthenticated } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [sections, setSections] = useState(null);
  const [packages, setPackages] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [wakingUp, setWakingUp] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [activeTab, setActiveTab] = useState('trending');

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchSeason, setSearchSeason] = useState('');
  const [searchBudget, setSearchBudget] = useState('');
  const suggestionSeqRef = useRef(0);
  const homeSeqRef = useRef(0);

  const loadHomeData = async (signal = { active: true, abortController: null }) => {
    const seq = ++homeSeqRef.current;
    setLoading(true);
    setWakingUp(false);
    setLoadError('');
    const token = isUserAuthenticated ? user?.token : null;
    const reqOpts = {
      signal: signal.abortController?.signal,
      onRetry: () => {
        if (signal.active && seq === homeSeqRef.current) {
          setWakingUp(true);
        }
      },
    };

    // Optimized: single discovery sections call (no full destination dump) + only 3 packages
    const [secRes, pkgRes, revRes, recentRes, favRes] = await Promise.allSettled([
      recommendationService.getSections(token, reqOpts),
      packageService.getPaginated({ page: 0, size: 3 }),
      reviewService.getRecentPublic(),
      token ? destinationService.getRecentlyViewed(token) : Promise.resolve([]),
      token ? wishlistService.getWishlist(token) : Promise.resolve([]),
    ]);

    if (!signal.active || seq !== homeSeqRef.current || signal.abortController?.signal?.aborted) return;

    if (secRes.status === 'fulfilled' && secRes.value) {
      setSections(secRes.value);
    } else {
      setSections(null);
      setLoadError(
        secRes.reason?.message ||
          'Unable to reach the TravelAI server. It may be waking up—please try again.'
      );
    }
    const pkgVal = pkgRes.status === 'fulfilled' ? pkgRes.value : null;
    const pkgList = Array.isArray(pkgVal?.content)
      ? pkgVal.content
      : Array.isArray(pkgVal)
      ? pkgVal
      : [];
    setPackages(pkgList);
    setReviews(revRes.status === 'fulfilled' && Array.isArray(revRes.value) ? revRes.value : []);
    setRecentlyViewed(recentRes.status === 'fulfilled' && Array.isArray(recentRes.value) ? recentRes.value : []);
    if (favRes.status === 'fulfilled' && Array.isArray(favRes.value)) {
      setFavoriteIds(new Set(favRes.value.map((f) => f.destinationId)));
    }
    setWakingUp(false);
    setLoading(false);
  };

  useEffect(() => {
    const abortController = new AbortController();
    const signal = { active: true, abortController };
    loadHomeData(signal);
    return () => {
      signal.active = false;
      abortController.abort();
    };
  }, [isUserAuthenticated, user?.token]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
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
  }, [searchQuery]);

  const trendingDestinations = useMemo(
    () => (sections?.trending || []).slice(0, 6),
    [sections]
  );

  const recommendedDestinations = useMemo(
    () => (sections?.recommendedForYou || []).slice(0, 6),
    [sections]
  );

  const budgetDestinations = useMemo(
    () => (sections?.budgetFriendly || []).slice(0, 6),
    [sections]
  );

  const weekendDestinations = useMemo(
    () => (sections?.weekendGetaways || []).slice(0, 6),
    [sections]
  );

  const latestDestinations = useMemo(
    () => (sections?.latest || []).slice(0, 6),
    [sections]
  );

  const topRatedDestinations = useMemo(
    () =>
      (
        sections?.topRated ||
        [...(sections?.trending || []), ...(sections?.recommendedForYou || [])]
          .filter((d, i, arr) => arr.findIndex((x) => x.destinationId === d.destinationId) === i)
          .sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))
      ).slice(0, 6),
    [sections]
  );

  const discoveryTabs = useMemo(
    () => [
      { id: 'trending', label: t('home.tabs.trending', 'Trending Now'), icon: 'fa-fire', items: trendingDestinations, cta: '/destinations?sortBy=popularity' },
      { id: 'latest', label: t('home.tabs.latest', 'Newly Added'), icon: 'fa-bolt', items: latestDestinations, cta: '/destinations?sortBy=newest' },
      { id: 'topRated', label: t('home.tabs.topRated', 'Top Rated'), icon: 'fa-star', items: topRatedDestinations, cta: '/destinations?sortBy=rating' },
      { id: 'recommended', label: isUserAuthenticated ? t('home.tabs.recommended', 'For You') : t('home.tabs.recommended', 'Recommended'), icon: 'fa-sparkles', items: recommendedDestinations, cta: '/trip-finder' },
      { id: 'budget', label: t('home.tabs.budget', 'Budget-Friendly'), icon: 'fa-wallet', items: budgetDestinations, cta: '/destinations?sortBy=price_asc' },
      { id: 'weekend', label: t('home.tabs.weekend', 'Weekend Escapes'), icon: 'fa-compass', items: weekendDestinations, cta: '/destinations?category=Weekend%20Getaways' },
    ],
    [trendingDestinations, latestDestinations, topRatedDestinations, recommendedDestinations, budgetDestinations, weekendDestinations, isUserAuthenticated, t]
  );

  const currentTab = discoveryTabs.find((t) => t.id === activeTab) || discoveryTabs[0];

  const handleToggleWishlist = async (destId) => {
    if (!isUserAuthenticated) {
      showToast('Sign in as a traveler to save destinations to your wishlist.', 'warning');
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
      showToast(err.message || 'Unable to update wishlist.', 'error');
    }
  };

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (searchSeason) params.set('season', searchSeason);
    if (searchBudget) params.set('maxBudget', searchBudget);
    setShowSuggestions(false);
    navigate(`/destinations?${params.toString()}`);
  };

  const content = (
    <>
      {/* BLUE-AND-WHITE TRAVEL HERO (with priority img for faster LCP) */}
      <section className="position-relative text-white py-5 rounded-bottom-4 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1600&q=80"
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          decoding="sync"
          className="position-absolute top-0 start-0 w-100 h-100"
          style={{ objectFit: 'cover', zIndex: 0 }}
        />
        <div
          aria-hidden="true"
          className="position-absolute top-0 start-0 w-100 h-100"
          style={{
            background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.72) 0%, rgba(29, 78, 216, 0.65) 100%)',
            zIndex: 1,
          }}
        />
        <div className="container py-lg-5 position-relative" style={{ zIndex: 2 }}>
          <div className="row justify-content-center text-center">
            <div className="col-lg-10">
              <span className="badge bg-white text-primary fw-semibold rounded-pill px-3 py-2 mb-3 shadow-sm">
                <i className="fa-solid fa-compass me-1" />
                {t('hero.badge', 'Verified Destinations & Curated Travel Packages')}
              </span>
              <h1 className="display-5 fw-bold mb-3">
                {t('hero.title', 'Discover Your Next Adventure')}
              </h1>
              <p className="lead text-white mb-4 mx-auto opacity-90" style={{ maxWidth: 680 }}>
                {t(
                  'hero.subtitle',
                  'Search approved destinations, explore nearby getaways on an interactive map, compare verified travel packages, and book securely with Razorpay.'
                )}
              </p>

              {/* SEARCH BAR WITH LIVE SUGGESTIONS */}
              <form
                onSubmit={handleHeroSearch}
                className="bg-white text-dark p-3 rounded-4 shadow-lg text-start position-relative"
              >
                <div className="row g-2 align-items-end">
                  <div className="col-md-5 position-relative">
                    <label className="form-label small fw-bold text-muted mb-1">Where to?</label>
                    <input
                      type="text"
                      className="form-control border-0 bg-light rounded-3"
                      placeholder="Destination, city, state, or country..."
                      value={searchQuery}
                      onFocus={() => setShowSuggestions(true)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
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
                              if (s.destinationId) {
                                navigate(`/destinations/${s.destinationId}`);
                              } else {
                                setSearchQuery(s.value);
                                setShowSuggestions(false);
                              }
                            }}
                          >
                            <span className="fw-semibold text-dark small">{s.label}</span>
                            <span className="badge bg-primary-subtle text-primary rounded-pill">
                              {s.type}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-bold text-muted mb-1">Travel Season</label>
                    <select
                      className="form-select border-0 bg-light rounded-3"
                      value={searchSeason}
                      onChange={(e) => setSearchSeason(e.target.value)}
                    >
                      <option value="">Any Season</option>
                      <option value="Summer">Summer</option>
                      <option value="Winter">Winter</option>
                      <option value="Monsoon">Monsoon</option>
                      <option value="Spring">Spring</option>
                      <option value="Autumn">Autumn</option>
                    </select>
                  </div>
                  <div className="col-md-2">
                    <label className="form-label small fw-bold text-muted mb-1">Max Budget</label>
                    <select
                      className="form-select border-0 bg-light rounded-3"
                      value={searchBudget}
                      onChange={(e) => setSearchBudget(e.target.value)}
                    >
                      <option value="">Any</option>
                      <option value="5000">₹5,000</option>
                      <option value="15000">₹15,000</option>
                      <option value="30000">₹30,000</option>
                      <option value="50000">₹50,000</option>
                      <option value="100000">₹1,00,000</option>
                    </select>
                  </div>
                  <div className="col-md-2 d-grid">
                    <button type="submit" className="btn btn-primary fw-semibold rounded-3 py-2">
                      <i className="fa-solid fa-magnifying-glass me-1" /> Search
                    </button>
                  </div>
                </div>
              </form>

              {/* CATEGORY QUICK PILLS & PRIMARY CTAs */}
              <div className="d-flex flex-wrap justify-content-center gap-2 mt-4">
                {QUICK_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.label}
                    to={`/destinations?category=${encodeURIComponent(cat.label)}`}
                    className="btn btn-sm hero-category-pill rounded-pill px-3 py-2"
                  >
                    <i className={`fa-solid ${cat.icon} me-1`} />
                    {cat.label}
                  </Link>
                ))}
              </div>
              <div className="d-flex flex-wrap justify-content-center gap-3 mt-4">
                <Link to="/destinations" className="btn btn-light text-primary fw-semibold rounded-pill px-4 py-2 shadow-sm">
                  <i className="fa-solid fa-earth-americas me-2" />
                  {t('hero.exploreAll', 'Explore All Destinations')}
                </Link>
                <Link to="/trip-finder" className="btn btn-outline-light fw-semibold rounded-pill px-4 py-2">
                  <i className="fa-solid fa-wand-magic-sparkles me-2" />
                  {t('hero.smartFinder', 'Smart Trip Finder')}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container py-5">
        {/* RECENTLY VIEWED DESTINATIONS (Authenticated travelers) */}
        {recentlyViewed.length > 0 && (
          <section className="mb-5">
            <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
              <div>
                <h2 className="fw-bold mb-1">Recently Viewed Destinations</h2>
                <p className="text-muted mb-0">Pick up right where you left off</p>
              </div>
              <Link to="/destinations" className="btn btn-outline-primary rounded-pill btn-sm px-3">
                Explore More
              </Link>
            </div>
            <div className="row g-4">
              {recentlyViewed.slice(0, 3).map((d) => (
                <div key={`recent-${d.destinationId}`} className="col-md-6 col-lg-4">
                  <DestinationCard
                    item={d}
                    isFav={favoriteIds.has(d.destinationId)}
                    onToggleWishlist={handleToggleWishlist}
                    showWishlistBtn={isUserAuthenticated}
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TABBED DISCOVERY SHOWCASE (Replaces 4 repetitive stacked rows) */}
        <section className="mb-5">
          <div className="d-flex justify-content-between align-items-end mb-3 flex-wrap gap-3">
            <div>
              <h2 className="fw-bold mb-1">{t('home.exploreTitle', 'Explore Destinations')}</h2>
              <p className="text-muted mb-0">
                {t('home.exploreSubtitle', 'Handpicked approved destinations tailored to your style and budget')}
              </p>
            </div>
            <Link to={currentTab.cta} className="btn btn-outline-primary rounded-pill btn-sm px-3">
              {t('home.viewAll', 'View All')} <i className="fa-solid fa-arrow-right ms-1" />
            </Link>
          </div>

          <div className="d-flex flex-wrap gap-2 mb-4" role="tablist" aria-label="Destination collections">
            {discoveryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`btn btn-sm rounded-pill px-3 py-2 fw-semibold ${
                  activeTab === tab.id
                    ? 'btn-primary shadow-sm'
                    : 'btn-light border text-dark'
                }`}
              >
                <i className={`fa-solid ${tab.icon} me-1`} />
                {tab.label}
              </button>
            ))}
          </div>

          {loading ? (
            <>
              {wakingUp && (
                <div className="alert alert-info d-flex align-items-center gap-2 rounded-4 mb-3" role="status">
                  <span className="spinner-border spinner-border-sm text-primary" aria-hidden="true" />
                  <span className="small fw-semibold">
                    {t('home.wakingUp', 'Waking up TravelAI server... This may take up to a minute on the first visit.')}
                  </span>
                </div>
              )}
              <SkeletonGrid count={6} />
            </>
          ) : loadError ? (
            <div className="bg-white rounded-4 p-4 text-center border border-danger-subtle">
              <i className="fa-solid fa-cloud-exclamation text-danger fs-3 mb-2 d-block" />
              <p className="fw-semibold text-dark mb-1">{t('home.loadErrorTitle', 'Could not load destinations')}</p>
              <p className="text-muted small mb-3">{loadError}</p>
              <button
                type="button"
                className="btn btn-primary btn-sm rounded-pill px-4"
                onClick={() => loadHomeData({ active: true })}
              >
                <i className="fa-solid fa-rotate-right me-1" /> {t('home.retry', 'Retry')}
              </button>
            </div>
          ) : currentTab.items.length === 0 ? (
            <div className="bg-white rounded-4 p-4 text-center text-muted border">
              No approved destinations available in this collection yet.
            </div>
          ) : (
            <div className="row g-4">
              {currentTab.items.map((d) => (
                <div key={`${currentTab.id}-${d.destinationId}`} className="col-md-6 col-lg-4">
                  <DestinationCard
                    item={d}
                    isFav={favoriteIds.has(d.destinationId)}
                    onToggleWishlist={handleToggleWishlist}
                    showWishlistBtn={isUserAuthenticated}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* HOW TRAVELAI WORKS */}
        <section className="mb-5">
          <div className="bg-white rounded-4 border p-4 p-lg-5 shadow-sm">
            <div className="text-center mb-4">
              <h2 className="fw-bold mb-1">Plan Smarter with TravelAI</h2>
              <p className="text-muted mb-0">From discovery to confirmed itinerary in three simple steps</p>
            </div>
            <div className="row g-4 text-center">
              {[
                { icon: 'fa-compass', title: 'Discover & Filter', desc: 'Search approved destinations by season, budget, rating, and interactive maps.' },
                { icon: 'fa-route', title: 'Plan Your Trip', desc: 'Save wishlists, compare curated packages, and build day-by-day shareable itineraries.' },
                { icon: 'fa-shield-halved', title: 'Book Securely', desc: 'Confirm trips with live availability, Razorpay checkout, and verified traveler reviews.' },
              ].map((step) => (
                <div key={step.title} className="col-md-4">
                  <div
                    className="rounded-circle bg-primary-subtle text-primary d-inline-flex align-items-center justify-content-center mb-3"
                    style={{ width: 52, height: 52 }}
                  >
                    <i className={`fa-solid ${step.icon} fs-5`} />
                  </div>
                  <h6 className="fw-bold mb-1">{step.title}</h6>
                  <p className="text-muted small mb-0">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* POPULAR TRAVEL PACKAGES */}
        <section className="mb-5">
          <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
            <div>
              <h2 className="fw-bold mb-1">Popular Travel Packages</h2>
              <p className="text-muted mb-0">Curated itineraries with live departure dates & verified pricing</p>
            </div>
            <Link to="/packages" className="btn btn-outline-primary rounded-pill btn-sm px-3">
              All Packages
            </Link>
          </div>
          {packages.length === 0 ? (
            <div className="bg-white rounded-4 p-4 text-center text-muted border">
              Approved travel packages published by contributors and admins will appear here.
            </div>
          ) : (
            <div className="row g-4">
              {packages.slice(0, 3).map((pkg) => (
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
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="badge bg-primary-subtle text-primary rounded-pill">
                          {pkg.days}D / {pkg.nights}N
                        </span>
                        <small className="text-muted">{pkg.destinationName}</small>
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
                          <span className="fw-bold fs-6">₹{formatCurrency(pkg.pricePerPerson)}</span>
                        </div>
                        <Link to={`/packages/${pkg.packageId}`} className="btn btn-primary btn-sm rounded-pill px-3">
                          View Package
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* CUSTOMER REVIEWS */}
        <section className="mb-2">
          <div className="mb-4">
            <h2 className="fw-bold mb-1">Customer Reviews</h2>
            <p className="text-muted mb-0">Verified feedback from travelers who completed their trips</p>
          </div>
          {reviews.length === 0 ? (
            <div className="bg-white rounded-4 border p-4 text-center text-muted">
              Verified traveler reviews will appear here as trips are completed and reviewed.
            </div>
          ) : (
            <div className="row g-4">
              {reviews.slice(0, 3).map((r) => (
                <div key={r.reviewId} className="col-md-6 col-lg-4">
                  <div className="bg-white rounded-4 border p-4 h-100 shadow-sm">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fw-bold">{r.userName}</span>
                      <span className="badge bg-warning-subtle text-dark rounded-pill">
                        <i className="fa-solid fa-star text-warning me-1" />
                        {r.rating}/5
                      </span>
                    </div>
                    <small className="text-primary d-block mb-2">{r.destinationName}</small>
                    <p className="text-muted small mb-0">{r.comment || 'Wonderful travel experience!'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );

  if (publicHome) {
    return (
      <div className={`bg-light min-vh-100 d-flex flex-column ${isUserAuthenticated ? 'has-mobile-bottom-nav' : ''}`}>
        <PublicNavbar />
        <main className="flex-grow-1">{content}</main>
        <PublicFooter />
        <MobileBottomNav />
      </div>
    );
  }

  return (
    <TravelerAdaptiveShell
      title="Traveler Home"
      subtitle="Explore destinations, personalized recommendations & travel packages"
    >
      {content}
    </TravelerAdaptiveShell>
  );
}
