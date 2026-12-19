import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { userService } from '../services/userService';
import { recommendationService } from '../services/recommendationService';
import { wishlistService } from '../services/wishlistService';
import { bookingService } from '../services/bookingService';
import { reviewService } from '../services/reviewService';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import { SkeletonGrid } from '../components/SkeletonCard';

export default function DashboardPage() {
  const { user, logoutUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      setLoading(true);
      const token = user?.token;
      const results = await Promise.allSettled([
        userService.getProfile(user.userId, token),
        recommendationService.getPersonalizedFeed(token),
        wishlistService.getWishlist(token),
        bookingService.getMyBookings(token),
        bookingService.getMyPayments(token),
        bookingService.getMyRefunds(token),
        reviewService.getMyReviews(token),
      ]);

      if (!active) return;

      const rejectedAuth = results.find(
        (r) => r.status === 'rejected' && (r.reason?.status === 401 || r.reason?.status === 403)
      );
      if (rejectedAuth) {
        logoutUser();
        return;
      }

      if (results[0].status === 'fulfilled') setProfile(results[0].value);
      if (results[1].status === 'fulfilled') setRecommendations(Array.isArray(results[1].value) ? results[1].value : []);
      if (results[2].status === 'fulfilled') setFavorites(Array.isArray(results[2].value) ? results[2].value : []);
      if (results[3].status === 'fulfilled') setBookings(Array.isArray(results[3].value) ? results[3].value : []);
      if (results[4].status === 'fulfilled') setPayments(Array.isArray(results[4].value) ? results[4].value : []);
      if (results[5].status === 'fulfilled') setRefunds(Array.isArray(results[5].value) ? results[5].value : []);
      if (results[6].status === 'fulfilled') setReviews(Array.isArray(results[6].value) ? results[6].value : []);

      setLoading(false);
    }

    if (user?.token && user?.userId) {
      loadDashboard();
    }
    return () => {
      active = false;
    };
  }, [user?.token, user?.userId, logoutUser]);

  const upcomingBookings = useMemo(
    () =>
      bookings.filter(
        (b) => b.status === 'CONFIRMED' || b.status === 'PENDING_PAYMENT' || b.status === 'PAYMENT_FAILED'
      ),
    [bookings]
  );

  const pastBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          b.status === 'COMPLETED' ||
          b.status === 'CANCELLED' ||
          b.status === 'REFUND_PENDING' ||
          b.status === 'REFUNDED'
      ),
    [bookings]
  );

  return (
    <UserLayout title="Traveler Dashboard" subtitle="Your trips, recommendations, saved destinations & payments">
      {/* KPI CARDS */}
      <div className="traveler-kpi-grid mb-4">
        {[
          { label: 'Upcoming Trips', value: upcomingBookings.length, icon: 'fa-plane-departure', color: 'primary' },
          { label: 'Past & Cancelled', value: pastBookings.length, icon: 'fa-clock-rotate-left', color: 'secondary' },
          { label: 'Saved Wishlist', value: favorites.length, icon: 'fa-heart', color: 'danger' },
          { label: 'Verified Reviews', value: reviews.length, icon: 'fa-star', color: 'warning' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-4 border p-3 shadow-sm d-flex align-items-center justify-content-between gap-2 h-100">
            <div className="min-w-0">
              <small className="text-muted fw-semibold d-block">{kpi.label}</small>
              <h3 className="fw-bold mb-0">{kpi.value}</h3>
            </div>
            <div className={`bg-${kpi.color}-subtle text-${kpi.color} rounded-3 p-2 p-sm-3 flex-shrink-0`}>
              <i className={`fa-solid ${kpi.icon} fs-5`} />
            </div>
          </div>
        ))}
      </div>

      {/* PROFILE SUMMARY + PREFERENCES */}
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div className="min-w-0">
            <h4 className="fw-bold mb-1">Welcome back, {profile?.name || user?.name}</h4>
            <p className="text-muted small mb-0 text-break">
              {profile?.email || user?.email} · {profile?.address || 'Traveler'}
              {profile?.preferredCategory ? ` · Prefers ${profile.preferredCategory}` : ''}
              {profile?.preferredBudget ? ` · Budget ₹${formatCurrency(profile.preferredBudget)}` : ''}
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link to="/profile" className="btn btn-outline-primary btn-sm rounded-pill px-3">
              Update Preferences
            </Link>
            <Link to="/destinations" className="btn btn-primary btn-sm rounded-pill px-3">
              Explore Destinations
            </Link>
          </div>
        </div>
      </div>

      {/* PERSONALIZED RECOMMENDATIONS */}
      <div className="mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h4 className="fw-bold mb-0">Personalized Recommendations</h4>
          <Link to="/trip-finder" className="btn btn-outline-primary btn-sm rounded-pill px-3">
            Customize Preferences
          </Link>
        </div>
        {loading ? (
          <SkeletonGrid count={3} />
        ) : recommendations.length === 0 ? (
          <div className="bg-white rounded-4 border p-4 text-muted">
            Save your travel preferences in your profile to get tailored destination matches.
          </div>
        ) : (
          <div className="row g-4">
            {recommendations.slice(0, 3).map((d) => (
              <div key={d.destinationId} className="col-md-6 col-lg-4">
                <div className="travel-card h-100 d-flex flex-column">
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
                  <div className="p-3 d-flex flex-column flex-grow-1">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <h5 className="fw-bold mb-0">{d.name}</h5>
                      {d.matchScore != null && (
                        <span className="badge bg-success-subtle text-success rounded-pill">
                          {d.matchScore}% Match
                        </span>
                      )}
                    </div>
                    <p className="small text-primary mb-2">{d.matchExplanation}</p>
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-auto pt-2 border-top">
                      <span className="fw-bold">₹{formatCurrency(d.budget)}</span>
                      <Link to={`/destinations/${d.destinationId}`} className="btn btn-primary btn-sm rounded-pill">
                        Explore
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* UPCOMING & PREVIOUS BOOKINGS */}
      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="fw-bold mb-0">Upcoming Bookings</h5>
              <Link to="/bookings" className="small fw-semibold">Manage All</Link>
            </div>
            {upcomingBookings.length === 0 ? (
              <p className="text-muted small mb-0">No upcoming bookings yet.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {upcomingBookings.slice(0, 4).map((b) => (
                  <div key={b.bookingId} className="p-3 rounded-3 border bg-light d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="min-w-0">
                      <div className="fw-bold small text-break">{b.packageName || b.destinationName}</div>
                      <small className="text-muted">{b.travelDate} · {b.numberOfTravelers} traveler(s)</small>
                    </div>
                    <div className="text-sm-end">
                      <div className="fw-bold small">₹{formatCurrency(b.totalAmount)}</div>
                      <span className="badge bg-primary-subtle text-primary">{b.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="fw-bold mb-0">Previous Bookings & Cancellations</h5>
              <Link to="/bookings" className="small fw-semibold">View History</Link>
            </div>
            {pastBookings.length === 0 ? (
              <p className="text-muted small mb-0">No completed or cancelled bookings yet.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {pastBookings.slice(0, 4).map((b) => (
                  <div key={b.bookingId} className="p-3 rounded-3 border bg-light d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="min-w-0">
                      <div className="fw-bold small text-break">{b.packageName || b.destinationName}</div>
                      <small className="text-muted text-break">
                        {b.travelDate} {b.cancellationReason ? `· ${b.cancellationReason}` : ''}
                      </small>
                    </div>
                    <span className="badge bg-secondary">{b.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SAVED DESTINATIONS, PAYMENTS & REVIEWS */}
      <div className="row g-4">
        <div className="col-lg-4">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <h5 className="fw-bold mb-0">Saved Wishlist</h5>
              <Link to="/wishlist" className="small fw-semibold">View All</Link>
            </div>
            {favorites.length === 0 ? (
              <p className="text-muted small mb-0">No saved destinations yet.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {favorites.slice(0, 4).map((f) => (
                  <Link
                    key={f.destinationId}
                    to={`/destinations/${f.destinationId}`}
                    className="p-2 rounded-3 border text-dark d-flex justify-content-between align-items-center gap-2"
                  >
                    <span className="fw-semibold small text-truncate">{f.name}</span>
                    <span className="small text-primary flex-shrink-0">₹{formatCurrency(f.budget)}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <h5 className="fw-bold mb-3">Payments & Refunds</h5>
            {payments.length === 0 && refunds.length === 0 ? (
              <p className="text-muted small mb-0">No payment or refund transactions yet.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {payments.slice(0, 3).map((p) => (
                  <div key={p.paymentId} className="p-2 rounded-3 border small d-flex justify-content-between flex-wrap gap-1">
                    <span className="text-break">{p.bookingReference}</span>
                    <span className="fw-bold">₹{formatCurrency(p.amount)} ({p.status})</span>
                  </div>
                ))}
                {refunds.slice(0, 2).map((r) => (
                  <div key={r.refundId} className="p-2 rounded-3 border bg-info-subtle bg-opacity-25 small d-flex justify-content-between flex-wrap gap-1">
                    <span className="text-break">Refund {r.bookingReference}</span>
                    <span className="fw-bold">{r.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <h5 className="fw-bold mb-3">My Reviews</h5>
            {reviews.length === 0 ? (
              <p className="text-muted small mb-0">Complete a booked trip to write your first review.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {reviews.slice(0, 3).map((r) => (
                  <div key={r.reviewId} className="p-2 rounded-3 border small">
                    <div className="d-flex justify-content-between fw-bold">
                      <span>{r.destinationName}</span>
                      <span>★ {r.rating}/5</span>
                    </div>
                    <div className="text-muted text-truncate">{r.comment}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </UserLayout>
  );
}
