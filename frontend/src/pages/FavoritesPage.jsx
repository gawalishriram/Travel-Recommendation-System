import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { wishlistService } from '../services/wishlistService';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';
import RatingModal from '../components/RatingModal';

export default function FavoritesPage() {
  const { user, logoutUser } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState(null);
  const [alert, setAlert] = useState(null);
  const [ratingTarget, setRatingTarget] = useState(null);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    try {
      const data = await wishlistService.getWishlist(user?.token);
      setFavorites(Array.isArray(data) ? data : data?.data || []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to load wishlist.' });
    } finally {
      setLoading(false);
    }
  }, [user?.token, logoutUser]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const handleRemove = async (destinationId) => {
    setRemovingId(destinationId);
    try {
      await wishlistService.removeFromWishlist(destinationId, user?.token);
      setAlert({ type: 'info', text: 'Removed from wishlist.' });
      setFavorites((prev) => prev.filter((f) => f.destinationId !== destinationId));
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to remove from wishlist.' });
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <UserLayout
      title="Wishlist"
      subtitle="Your saved travel destinations wishlist"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-heart text-danger me-2" />
            Saved Wishlist
          </h2>
          <p className="text-muted mb-0">
            Revisit your dream places or book your next getaway directly.
          </p>
        </div>
        <Link to="/trip-finder" className="btn btn-primary rounded-pill px-4">
          <i className="fa-solid fa-wand-magic-sparkles me-2" /> Trip Finder
        </Link>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }} />
          <p className="mt-3 text-muted fw-semibold">Loading your saved wishlist...</p>
        </div>
      ) : favorites.length === 0 ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
          <i className="fa-regular fa-heart mb-3" style={{ fontSize: '4rem', color: '#cbd5e1' }} />
          <h5 className="text-muted fw-bold">Your wishlist is empty!</h5>
          <p className="text-muted mb-4">
            Start exploring destinations and tap the heart icon to save them here.
          </p>
          <div>
            <Link to="/destinations" className="btn btn-primary rounded-pill px-5">
              <i className="fa-solid fa-compass me-1" /> Explore Destinations
            </Link>
          </div>
        </div>
      ) : (
        <div className="row g-4">
          {favorites.map((place) => {
            const name = place.destinationName || place.name || 'Destination';
            const budget = place.budget ?? place.price ?? 0;
            return (
              <div className="col-lg-4 col-md-6" key={place.destinationId}>
                <div className="dest-card-box">
                  <Link to={`/destinations/${place.destinationId}`}>
                    <img
                      src={getImageUrl(place.imageUrl || place.image)}
                      alt={name}
                      loading="lazy"
                      decoding="async"
                      style={{ height: 210, width: '100%', objectFit: 'cover' }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                      }}
                    />
                  </Link>
                  <div className="p-3 p-sm-4 d-flex flex-column flex-grow-1">
                    <Link
                      to={`/destinations/${place.destinationId}`}
                      className="fw-bold fs-5 text-dark text-decoration-none mb-2"
                    >
                      {name}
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
                      {place.description || ''}
                    </p>

                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <span className="badge rounded-pill bg-success-subtle text-success px-2 py-1">
                        <i className="fa-solid fa-wallet me-1" /> ₹{formatCurrency(budget)}
                      </span>
                      {place.season && (
                        <span className="badge rounded-pill bg-info-subtle text-info-emphasis px-2 py-1">
                          <i className="fa-solid fa-cloud-sun me-1" /> {place.season}
                        </span>
                      )}
                      <span
                        role="button"
                        className="badge rounded-pill bg-warning-subtle text-warning-emphasis px-2 py-1 rating-pill-interactive"
                        onClick={() =>
                          setRatingTarget({
                            destinationId: place.destinationId,
                            name,
                            rating: place.rating,
                          })
                        }
                      >
                        <i className="fa-solid fa-star text-warning me-1" />
                        {place.rating != null ? Number(place.rating).toFixed(1) : '5.0'} · Rate
                      </span>
                      {place.category && (
                        <span className="badge rounded-pill bg-primary-subtle text-primary px-2 py-1">
                          <i className="fa-solid fa-tag me-1" /> {place.category}
                        </span>
                      )}
                    </div>

                    <div className="d-flex flex-wrap gap-2 mt-auto pt-2 border-top">
                      <button
                        type="button"
                        className="btn btn-outline-danger rounded-pill flex-fill btn-sm fw-semibold"
                        disabled={removingId === place.destinationId}
                        onClick={() => handleRemove(place.destinationId)}
                      >
                        {removingId === place.destinationId ? (
                          <i className="fa-solid fa-spinner fa-spin" />
                        ) : (
                          <>
                            <i className="fa-solid fa-heart-crack me-1" /> Remove
                          </>
                        )}
                      </button>
                      <Link
                        to={`/bookings?destinationId=${place.destinationId}`}
                        className="btn btn-primary rounded-pill flex-fill btn-sm fw-semibold"
                      >
                        <i className="fa-solid fa-ticket me-1" /> Book Now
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
        onRated={(destId, newRating) => {
          setFavorites((prev) =>
            prev.map((f) => (f.destinationId === destId ? { ...f, rating: newRating } : f))
          );
          setAlert({
            type: 'success',
            text: `⭐ Rating updated to ${Number(newRating).toFixed(1)} / 5.0`,
          });
        }}
      />
    </UserLayout>
  );
}
