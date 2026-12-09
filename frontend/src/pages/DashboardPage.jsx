import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';
import RatingModal from '../components/RatingModal';

const ITEMS_PER_PAGE = 10;

const CATEGORIES = [
  { key: 'all', label: '🌍 All' },
  { key: 'Beach', label: '🏖️ Beach' },
  { key: 'Mountain', label: '⛰️ Mountains' },
  { key: 'Heritage', label: '🏛️ Heritage' },
  { key: 'Adventure', label: '🧗 Adventure' },
  { key: 'Nature', label: '🌲 Nature' },
  { key: 'City', label: '🌆 City' },
];

export default function DashboardPage() {
  const { user, logoutUser } = useAuth();
  const [destinations, setDestinations] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [bookingCount, setBookingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [currentPage, setCurrentPage] = useState(1);

  const [ratingTarget, setRatingTarget] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      try {
        const [destRes, favRes, bookRes] = await Promise.allSettled([
          apiRequest('/destinations', { token: user?.token }),
          apiRequest('/favorites', { token: user?.token }),
          apiRequest('/bookings', { token: user?.token }),
        ]);

        if (!active) return;

        if (destRes.status === 'fulfilled') {
          setDestinations(Array.isArray(destRes.value) ? destRes.value : []);
        } else {
          setAlert({ type: 'danger', text: 'Failed to load destinations from server.' });
        }

        if (favRes.status === 'fulfilled') {
          const favList = Array.isArray(favRes.value) ? favRes.value : [];
          setFavoriteIds(new Set(favList.map((f) => f.destinationId)));
        }

        if (bookRes.status === 'fulfilled') {
          const bookList = Array.isArray(bookRes.value) ? bookRes.value : [];
          setBookingCount(bookList.length);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [user?.token]);

  const filteredDestinations = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const list = destinations.filter((d) => {
      const matchesCat =
        selectedCategory === 'all' ||
        (d.category && d.category.toLowerCase().includes(selectedCategory.toLowerCase()));
      const matchesKw =
        !keyword ||
        (d.name && d.name.toLowerCase().includes(keyword)) ||
        (d.description && d.description.toLowerCase().includes(keyword)) ||
        (d.category && d.category.toLowerCase().includes(keyword)) ||
        (d.season && d.season.toLowerCase().includes(keyword));
      return matchesCat && matchesKw;
    });

    const sorted = [...list];
    if (sortBy === 'rating-desc') {
      sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    } else if (sortBy === 'budget-asc') {
      sorted.sort((a, b) => (a.budget || 0) - (b.budget || 0));
    } else if (sortBy === 'budget-desc') {
      sorted.sort((a, b) => (b.budget || 0) - (a.budget || 0));
    } else if (sortBy === 'name-asc') {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }
    return sorted;
  }, [destinations, searchQuery, selectedCategory, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredDestinations.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const pageItems = filteredDestinations.slice(startIdx, startIdx + ITEMS_PER_PAGE);

  const toggleFavorite = async (destinationId) => {
    const isFav = favoriteIds.has(destinationId);
    try {
      if (isFav) {
        await apiRequest(`/favorites/remove/${destinationId}`, {
          method: 'DELETE',
          token: user?.token,
        });
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.delete(destinationId);
          return next;
        });
        setAlert({ type: 'info', text: 'Removed from favorites.' });
      } else {
        await apiRequest(`/favorites/add/${destinationId}`, {
          method: 'POST',
          token: user?.token,
        });
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.add(destinationId);
          return next;
        });
        setAlert({ type: 'success', text: 'Destination added to favorites! ❤️' });
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Could not update favorite status.' });
    }
  };

  const handleRated = (destId, newRating) => {
    setDestinations((prev) =>
      prev.map((d) => (d.destinationId === destId ? { ...d, rating: newRating } : d))
    );
    setAlert({
      type: 'success',
      text: `⭐ Rating submitted successfully! Current average: ${Number(newRating).toFixed(1)} / 5.0`,
    });
  };

  const goToPage = (page) => {
    if (page < 1 || page > totalPages) return;
    setCurrentPage(page);
    window.scrollTo({ top: 320, behavior: 'smooth' });
  };

  return (
    <UserLayout
      title="User Dashboard"
      subtitle="Explore and book your next dream vacation"
    >
      <div className="mb-4">
        <h2 className="fw-bold mb-1">
          Welcome, <span className="text-primary">{user?.name || 'Traveler'}</span>! ✈️
        </h2>
        <p className="text-muted mb-0">
          Discover handpicked destinations, manage your travel bookings and recommendations.
        </p>
      </div>

      {/* STAT CARDS */}
      <div className="row g-4 mb-4">
        <div className="col-lg-3 col-md-6">
          <a href="#destinationsSection" className="user-stat-card card-destinations">
            <div className="dashboard-stat-icon">
              <i className="fa-solid fa-earth-americas" />
            </div>
            <div>
              <div className="dashboard-stat-value">{destinations.length}</div>
              <div className="dashboard-stat-label">Destinations</div>
            </div>
          </a>
        </div>

        <div className="col-lg-3 col-md-6">
          <Link to="/favorites" className="user-stat-card card-favorites">
            <div className="dashboard-stat-icon">
              <i className="fa-solid fa-heart" />
            </div>
            <div>
              <div className="dashboard-stat-value">{favoriteIds.size}</div>
              <div className="dashboard-stat-label">Saved Favorites</div>
            </div>
          </Link>
        </div>

        <div className="col-lg-3 col-md-6">
          <Link to="/booking" className="user-stat-card card-bookings">
            <div className="dashboard-stat-icon">
              <i className="fa-solid fa-ticket" />
            </div>
            <div>
              <div className="dashboard-stat-value">{bookingCount}</div>
              <div className="dashboard-stat-label">My Bookings</div>
            </div>
          </Link>
        </div>

        <div className="col-lg-3 col-md-6">
          <Link to="/recommendations" className="user-stat-card card-recommend">
            <div className="dashboard-stat-icon">
              <i className="fa-solid fa-wand-magic-sparkles" />
            </div>
            <div>
              <div className="dashboard-stat-value">AI</div>
              <div className="dashboard-stat-label">Recommendations</div>
            </div>
          </Link>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {/* EXPLORE DESTINATIONS */}
      <div className="card border-0 shadow-sm rounded-4 p-4 mb-4" id="destinationsSection">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-3">
          <div>
            <h4 className="fw-bold mb-1">
              <i className="fa-solid fa-map-location-dot text-primary me-2" />
              Explore Destinations
            </h4>
            <p className="text-muted mb-0 small">
              Browse all available destinations with pagination (10 per page)
            </p>
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <input
              type="text"
              className="form-control rounded-pill px-3"
              placeholder="🔍 Search destinations..."
              style={{ maxWidth: 240 }}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
            <select
              className="form-select rounded-pill px-3"
              style={{ width: 'auto', fontSize: '0.88rem' }}
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value="featured">✨ Featured</option>
              <option value="rating-desc">⭐ Top Rated</option>
              <option value="budget-asc">💰 Budget: Low to High</option>
              <option value="budget-desc">💎 Budget: High to Low</option>
              <option value="name-asc">🔤 Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* CATEGORY CHIPS */}
        <div className="d-flex align-items-center gap-2 flex-wrap mb-4">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              type="button"
              className={`btn btn-sm rounded-pill px-3 ${
                selectedCategory === cat.key ? 'btn-primary' : 'btn-outline-secondary'
              }`}
              onClick={() => {
                setSelectedCategory(cat.key);
                setCurrentPage(1);
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }} />
            <p className="mt-3 text-muted fw-semibold">Loading destinations...</p>
          </div>
        ) : pageItems.length === 0 ? (
          <div className="alert alert-info text-center my-4">
            <i className="fa-solid fa-circle-info me-2" /> No destinations found matching your search query.
          </div>
        ) : (
          <>
            <div className="row g-4">
              {pageItems.map((d) => {
                const isFav = favoriteIds.has(d.destinationId);
                return (
                  <div className="col-lg-4 col-md-6" key={d.destinationId}>
                    <div className="dest-card-box">
                      <button
                        type="button"
                        title={isFav ? 'Remove Favorite' : 'Save Favorite'}
                        onClick={() => toggleFavorite(d.destinationId)}
                        style={{
                          position: 'absolute',
                          top: 12,
                          right: 12,
                          width: 38,
                          height: 38,
                          borderRadius: '50%',
                          background: 'rgba(255,255,255,0.95)',
                          border: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 16,
                          cursor: 'pointer',
                          boxShadow: '0 2px 10px rgba(0,0,0,0.15)',
                          color: isFav ? '#ef4444' : '#94a3b8',
                          zIndex: 10,
                        }}
                      >
                        <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-heart`} />
                      </button>

                      <Link to={`/destinations/${d.destinationId}`}>
                        <img
                          src={getImageUrl(d.imageUrl)}
                          alt={d.name}
                          style={{ height: 200, width: '100%', objectFit: 'cover' }}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                          }}
                        />
                      </Link>

                      <div className="p-3 d-flex flex-column flex-grow-1">
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          <span
                            style={{
                              background: '#ede9fe',
                              color: '#7c3aed',
                              borderRadius: '20px',
                              fontSize: '.75rem',
                              fontWeight: 600,
                              padding: '3px 10px',
                            }}
                          >
                            {d.category || 'Travel'}
                          </span>
                          <span
                            style={{
                              background: '#dcfce7',
                              color: '#16a34a',
                              borderRadius: '20px',
                              fontSize: '.75rem',
                              fontWeight: 600,
                              padding: '3px 10px',
                            }}
                          >
                            {d.season || 'Any Season'}
                          </span>
                          <span
                            role="button"
                            className="rating-pill-interactive"
                            title="Click to rate this destination"
                            onClick={() => setRatingTarget(d)}
                            style={{
                              background: '#fef9c3',
                              color: '#a16207',
                              borderRadius: '20px',
                              fontSize: '.75rem',
                              fontWeight: 600,
                              padding: '3px 10px',
                              border: '1px dashed #fde047',
                            }}
                          >
                            <i className="fa-solid fa-star text-warning me-1" />
                            {d.rating != null ? Number(d.rating).toFixed(1) : '5.0'}{' '}
                            <small style={{ fontSize: '0.7rem', opacity: 0.8 }}>· Rate</small>
                          </span>
                        </div>

                        <Link
                          to={`/destinations/${d.destinationId}`}
                          className="fw-bold text-dark fs-6 mb-1 text-decoration-none"
                        >
                          {d.name}
                        </Link>
                        <p
                          className="text-muted small flex-grow-1 mb-3"
                          style={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {d.description}
                        </p>

                        <div className="d-flex justify-content-between align-items-center pt-2 border-top">
                          <strong style={{ fontSize: '1.1rem', color: '#059669' }}>
                            ₹{formatCurrency(d.budget)}
                          </strong>
                          <div className="d-flex gap-2">
                            <Link
                              to={`/destinations/${d.destinationId}`}
                              className="btn btn-outline-primary btn-sm rounded-pill px-3"
                            >
                              Details
                            </Link>
                            <Link
                              to={`/booking?destinationId=${d.destinationId}`}
                              className="btn btn-sm text-white rounded-pill px-3"
                              style={{
                                background: 'linear-gradient(135deg,#667eea,#764ba2)',
                              }}
                            >
                              <i className="fa-solid fa-ticket me-1" /> Book
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* PAGINATION */}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-4 pt-3 border-top">
              <small className="text-muted fw-semibold">
                Showing {startIdx + 1}–{Math.min(startIdx + ITEMS_PER_PAGE, filteredDestinations.length)} of{' '}
                {filteredDestinations.length} destinations (Page {safePage} of {totalPages})
              </small>
              {totalPages > 1 && (
                <nav>
                  <ul className="pagination pagination-sm mb-0">
                    <li className={`page-item ${safePage === 1 ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => goToPage(safePage - 1)}>
                        <i className="fa-solid fa-angle-left" /> Prev
                      </button>
                    </li>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <li key={p} className={`page-item ${p === safePage ? 'active' : ''}`}>
                        <button className="page-link" onClick={() => goToPage(p)}>
                          {p}
                        </button>
                      </li>
                    ))}
                    <li className={`page-item ${safePage === totalPages ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => goToPage(safePage + 1)}>
                        Next <i className="fa-solid fa-angle-right" />
                      </button>
                    </li>
                  </ul>
                </nav>
              )}
            </div>
          </>
        )}
      </div>

      <RatingModal
        isOpen={Boolean(ratingTarget)}
        destination={ratingTarget}
        onClose={() => setRatingTarget(null)}
        onRated={handleRated}
      />
    </UserLayout>
  );
}
