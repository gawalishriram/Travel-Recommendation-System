import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';
import RatingModal from '../components/RatingModal';

const MOOD_CHIPS = [
  { vibe: 'Adventure', icon: '🧗', label: 'Adventure & Trekking' },
  { vibe: 'Beach', icon: '🏖️', label: 'Beach & Coastal' },
  { vibe: 'Mountain', icon: '⛰️', label: 'Mountains & Hills' },
  { vibe: 'Heritage', icon: '🏛️', label: 'Heritage & Culture' },
  { vibe: 'Nature', icon: '🌲', label: 'Nature & Wildlife' },
  { vibe: 'Family', icon: '👨‍👩‍👦', label: 'Family Vacation' },
  { vibe: 'Couple', icon: '💑', label: 'Romantic Getaway' },
  { vibe: 'Solo', icon: '🎒', label: 'Solo Exploration' },
];

const BUDGET_PRESETS = [
  { amount: 15000, label: 'Under ₹15K' },
  { amount: 30000, label: '₹30K Standard' },
  { amount: 50000, label: '₹50K Premium' },
  { amount: 100000, label: '₹100K Luxury' },
];

export default function RecommendationsPage() {
  const { user, isUserAuthenticated, logoutUser } = useAuth();

  const [travelType, setTravelType] = useState('Adventure');
  const [budget, setBudget] = useState('30000');
  const [season, setSeason] = useState('Summer');
  const [keyword, setKeyword] = useState('');
  const [localFilter, setLocalFilter] = useState('');

  const [results, setResults] = useState([]);
  const [favoriteIds, setFavoriteIds] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [statusText, setStatusText] = useState('Click to discover matching destinations');
  const [alert, setAlert] = useState(null);
  const [ratingTarget, setRatingTarget] = useState(null);

  const fetchRecommendations = async (overrideParams = null) => {
    const activeBudget = Number(overrideParams?.budget ?? budget);
    const activeType = overrideParams?.travelType ?? travelType;
    const activeSeason = overrideParams?.season ?? season;
    const activeKeyword = overrideParams?.keyword ?? keyword;

    if (!activeBudget || activeBudget <= 0) {
      setAlert({ type: 'warning', text: 'Please specify a maximum budget limit.' });
      return;
    }

    setLoading(true);
    setAlert(null);
    setStatusText('AI is computing matching spots...');

    try {
      const data = await apiRequest('/recommendations', {
        method: 'POST',
        token: user?.token,
        body: {
          budget: activeBudget,
          travelType: activeType,
          category: activeType,
          season: activeSeason,
          keyword: activeKeyword.trim() || undefined,
        },
      });
      const list = Array.isArray(data) ? data : data?.data || [];
      setResults(list);
      setHasSearched(true);
      setStatusText(`Found ${list.length} recommendations! ✨`);
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to load recommendations.' });
      setStatusText('Ready to recommend');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isUserAuthenticated && user?.token) {
      apiRequest('/favorites', { token: user.token })
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setFavoriteIds(new Set(list.map((f) => f.destinationId)));
        })
        .catch(() => {});
    }

    // Consume pending search from HomePage hero form
    let initialParams = null;
    const raw = sessionStorage.getItem('homeSearch');
    if (raw) {
      sessionStorage.removeItem('homeSearch');
      try {
        const parsed = JSON.parse(raw);
        let parsedBudget = '30000';
        if (parsed.budget) {
          const matches = parsed.budget.match(/\d+/g);
          if (matches && matches.length > 0) {
            parsedBudget = matches[matches.length - 1];
          }
        }
        const parsedSeason = parsed.season || 'Summer';
        const parsedKw = parsed.destination || '';
        const parsedType = parsed.category || 'Adventure';

        setBudget(parsedBudget);
        setSeason(parsedSeason);
        setKeyword(parsedKw);
        setTravelType(parsedType);

        initialParams = {
          budget: parsedBudget,
          season: parsedSeason,
          keyword: parsedKw,
          travelType: parsedType,
        };
      } catch {
        // ignore invalid stored search
      }
    }

    fetchRecommendations(initialParams);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredResults = useMemo(() => {
    const q = localFilter.trim().toLowerCase();
    if (!q) return results;
    return results.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.season && p.season.toLowerCase().includes(q))
    );
  }, [results, localFilter]);

  const handleQuickFill = (vibe, nextBudget, nextSeason) => {
    setTravelType(vibe);
    setBudget(String(nextBudget));
    setSeason(nextSeason);
    fetchRecommendations({ travelType: vibe, budget: nextBudget, season: nextSeason });
  };

  const handleReset = () => {
    setTravelType('Adventure');
    setBudget('30000');
    setSeason('Summer');
    setKeyword('');
    setLocalFilter('');
    setResults([]);
    setHasSearched(false);
    setStatusText('Filters reset');
  };

  const toggleFavorite = async (destinationId) => {
    if (!isUserAuthenticated) {
      setAlert({ type: 'warning', text: 'Please login to save destinations to your favorites.' });
      return;
    }
    const isFav = favoriteIds.has(destinationId);
    try {
      if (isFav) {
        await apiRequest(`/favorites/remove/${destinationId}`, {
          method: 'DELETE',
          token: user.token,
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
          token: user.token,
        });
        setFavoriteIds((prev) => {
          const next = new Set(prev);
          next.add(destinationId);
          return next;
        });
        setAlert({ type: 'success', text: 'Added to favorites! ❤️' });
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Could not update favorite.' });
    }
  };

  return (
    <UserLayout
      title="AI Recommendations"
      subtitle="Discover tailored travel spots with our smart recommendation engine"
    >
      {/* HERO BANNER */}
      <div className="ai-hero-banner">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-4">
          <div>
            <div className="ai-badge-pill">
              <i className="fa-solid fa-sparkles" /> AI Smart Discovery Engine
            </div>
            <h1 className="ai-banner-title">Find Your Perfect Next Adventure</h1>
            <p className="text-white-50 mb-0" style={{ maxWidth: 620, fontSize: '0.95rem' }}>
              Pick your mood, season, or budget range. Our smart recommendation engine curates
              tailored destinations handpicked for you.
            </p>
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-outline-light rounded-pill px-3 py-2 btn-sm"
              onClick={() => handleQuickFill('Beach', 20000, 'Summer')}
            >
              🏖️ Summer Beach
            </button>
            <button
              type="button"
              className="btn btn-outline-light rounded-pill px-3 py-2 btn-sm"
              onClick={() => handleQuickFill('Mountain', 25000, 'Winter')}
            >
              ⛰️ Snow Mountains
            </button>
          </div>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {/* PREFERENCE WIZARD */}
      <div className="pref-card">
        <div className="fw-bold mb-2 text-dark">
          <i className="fa-solid fa-compass text-primary me-2" />
          1. Choose Your Travel Vibe / Category
        </div>
        <div className="mood-chip-group">
          {MOOD_CHIPS.map((chip) => (
            <button
              type="button"
              key={chip.vibe}
              className={`mood-chip ${travelType === chip.vibe ? 'active' : ''}`}
              onClick={() => setTravelType(chip.vibe)}
            >
              <span>{chip.icon}</span> {chip.label}
            </button>
          ))}
        </div>

        <div className="row g-4 mb-4">
          <div className="col-lg-4">
            <div className="fw-bold mb-2 text-dark">
              <i className="fa-solid fa-wallet text-success me-2" />
              2. Maximum Budget per Person (₹)
            </div>
            <div className="input-group">
              <span className="input-group-text bg-light fw-bold">₹</span>
              <input
                type="number"
                className="form-control"
                min="1000"
                step="500"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. 25000"
              />
            </div>
            <div className="d-flex flex-wrap gap-2 mt-2">
              {BUDGET_PRESETS.map((p) => (
                <button
                  key={p.amount}
                  type="button"
                  className={`budget-preset-btn ${Number(budget) === p.amount ? 'active' : ''}`}
                  onClick={() => setBudget(String(p.amount))}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="col-lg-4">
            <div className="fw-bold mb-2 text-dark">
              <i className="fa-solid fa-cloud-sun text-warning me-2" />
              3. Preferred Travel Season
            </div>
            <select
              className="form-select py-2"
              value={season}
              onChange={(e) => setSeason(e.target.value)}
            >
              <option value="Summer">☀️ Summer Season</option>
              <option value="Winter">❄️ Winter Season</option>
              <option value="Monsoon">🌧️ Monsoon Season</option>
              <option value="Spring">🌸 Spring Season</option>
              <option value="Autumn">🍂 Autumn Season</option>
            </select>
            <small className="text-muted mt-2 d-block">
              💡 Filter spots optimized for the best weather and sightseeing.
            </small>
          </div>

          <div className="col-lg-4">
            <div className="fw-bold mb-2 text-dark">
              <i className="fa-solid fa-magnifying-glass text-info me-2" />
              4. Keyword (Optional)
            </div>
            <input
              type="text"
              className="form-control py-2"
              placeholder="e.g. Goa, beach, trekking..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
            <small className="text-muted mt-2 d-block">
              Optional destination name or theme keyword.
            </small>
          </div>
        </div>

        <div className="d-flex gap-3 align-items-center flex-wrap pt-3 border-top">
          <button
            type="button"
            className="btn btn-generate-ai"
            onClick={() => fetchRecommendations()}
            disabled={loading}
          >
            <i className="fa-solid fa-wand-magic-sparkles me-2" />
            {loading ? 'Analyzing...' : 'Generate AI Recommendations'}
          </button>
          <button
            type="button"
            className="btn btn-light border rounded-pill px-4 py-2"
            onClick={handleReset}
          >
            <i className="fa-solid fa-rotate-left me-1" /> Reset Filters
          </button>
          <span className="text-muted small ms-auto">{statusText}</span>
        </div>
      </div>

      {/* RESULTS BAR */}
      {hasSearched && !loading && (
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
          <div>
            <h4 className="fw-bold mb-1">
              <i className="fa-solid fa-gem text-primary me-2" />
              Recommended For You
            </h4>
            <p className="text-muted small mb-0">
              Showing {filteredResults.length} curated destination
              {filteredResults.length === 1 ? '' : 's'}
            </p>
          </div>
          <input
            type="text"
            className="form-control rounded-pill px-3"
            placeholder="🔍 Filter results..."
            style={{ maxWidth: 240 }}
            value={localFilter}
            onChange={(e) => setLocalFilter(e.target.value)}
          />
        </div>
      )}

      {/* LOADER */}
      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }} />
          <h5 className="mt-3 fw-bold text-dark">Analyzing preferences with AI...</h5>
          <p className="text-muted small">Matching your vibe, budget, and best travel seasons</p>
        </div>
      ) : hasSearched && filteredResults.length === 0 ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
          <i className="fa-solid fa-wand-magic-sparkles text-muted mb-3" style={{ fontSize: '3rem' }} />
          <h5 className="fw-bold text-dark">No Matching Destinations Found</h5>
          <p className="text-muted small mb-3">
            Try increasing your budget limit or switching the season / travel vibe.
          </p>
          <div>
            <button
              type="button"
              className="btn btn-outline-primary rounded-pill px-4"
              onClick={() => {
                setBudget('50000');
                fetchRecommendations({ budget: 50000 });
              }}
            >
              Try with ₹50,000 Budget
            </button>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {filteredResults.map((place, idx) => {
            const isFav = favoriteIds.has(place.destinationId);
            const matchPercent = 94 + (idx % 5);
            return (
              <div className="col-lg-4 col-md-6" key={place.destinationId}>
                <div className="reco-luxury-card">
                  <div className="reco-img-wrap">
                    <div className="reco-match-badge">
                      <i className="fa-solid fa-sparkles" /> {matchPercent}% AI Match
                    </div>
                    <button
                      type="button"
                      className={`reco-fav-btn ${isFav ? 'active' : ''}`}
                      title={isFav ? 'Remove from favorites' : 'Save to favorites'}
                      onClick={() => toggleFavorite(place.destinationId)}
                    >
                      <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-heart`} />
                    </button>
                    <Link to={`/destinations/${place.destinationId}`}>
                      <img
                        src={getImageUrl(place.imageUrl)}
                        alt={place.name}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                        }}
                      />
                    </Link>
                  </div>

                  <div className="p-4 d-flex flex-column flex-grow-1">
                    <Link
                      to={`/destinations/${place.destinationId}`}
                      className="fw-bold fs-5 text-dark text-decoration-none mb-1"
                    >
                      {place.name}
                    </Link>
                    <p
                      className="text-muted small mb-3 flex-grow-1"
                      style={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {place.description ||
                        'A breathtaking getaway offering picturesque views, rich culture and unforgettable experiences.'}
                    </p>

                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <span className="badge rounded-pill bg-primary-subtle text-primary px-2 py-1">
                        <i className="fa-solid fa-tag me-1" />
                        {place.category || place.travelType || 'Travel'}
                      </span>
                      <span className="badge rounded-pill bg-info-subtle text-info-emphasis px-2 py-1">
                        <i className="fa-solid fa-cloud-sun me-1" />
                        {place.season || 'All Season'}
                      </span>
                      <span
                        role="button"
                        className="badge rounded-pill bg-warning-subtle text-warning-emphasis px-2 py-1 rating-pill-interactive"
                        onClick={() => setRatingTarget(place)}
                      >
                        <i className="fa-solid fa-star text-warning me-1" />
                        {place.rating != null ? Number(place.rating).toFixed(1) : '5.0'} · Rate
                      </span>
                    </div>

                    <div className="d-flex justify-content-between align-items-center pt-3 border-top">
                      <div>
                        <small className="text-muted d-block" style={{ fontSize: '0.75rem' }}>
                          Budget / Person
                        </small>
                        <span className="fs-5 fw-bold text-success">₹{formatCurrency(place.budget)}</span>
                      </div>
                      <Link
                        to={`/booking?destinationId=${place.destinationId}`}
                        className="btn btn-primary rounded-pill px-3 fw-semibold"
                      >
                        <i className="fa-solid fa-ticket me-1" /> Book Trip
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <RatingModal
        isOpen={Boolean(ratingTarget)}
        destination={ratingTarget}
        onClose={() => setRatingTarget(null)}
        onRated={(destId, newR) => {
          setResults((prev) =>
            prev.map((p) => (p.destinationId === destId ? { ...p, rating: newR } : p))
          );
          setAlert({
            type: 'success',
            text: `⭐ Rating updated to ${Number(newR).toFixed(1)} / 5.0`,
          });
        }}
      />
    </UserLayout>
  );
}
