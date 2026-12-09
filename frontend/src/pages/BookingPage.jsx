import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest, DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';

export default function BookingPage() {
  const [searchParams] = useSearchParams();
  const { user, logoutUser } = useAuth();

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const [destinations, setDestinations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [alert, setAlert] = useState(null);

  const [destinationId, setDestinationId] = useState(searchParams.get('destinationId') || '');
  const [travelDate, setTravelDate] = useState(todayStr);
  const [numberOfTravelers, setNumberOfTravelers] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoadingBookings(true);
    try {
      const data = await apiRequest('/bookings', { token: user?.token });
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to load bookings.' });
    } finally {
      setLoadingBookings(false);
    }
  }, [user?.token, logoutUser]);

  useEffect(() => {
    apiRequest('/destinations', { token: user?.token })
      .then((data) => setDestinations(Array.isArray(data) ? data : []))
      .catch(() => {});
    loadBookings();
  }, [user?.token, loadBookings]);

  useEffect(() => {
    const paramId = searchParams.get('destinationId');
    if (paramId) setDestinationId(paramId);
  }, [searchParams]);

  const selectedDestination = useMemo(
    () => destinations.find((d) => String(d.destinationId) === String(destinationId)) || null,
    [destinations, destinationId]
  );

  const liveTotal = selectedDestination
    ? Number(selectedDestination.budget || 0) * Number(numberOfTravelers || 1)
    : 0;

  const kpis = useMemo(() => {
    const activeTrips = bookings.filter((b) => b.status === 'CONFIRMED').length;
    const totalSpent = bookings
      .filter((b) => b.status === 'CONFIRMED')
      .reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
    return { totalBookings: bookings.length, activeTrips, totalSpent };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'ALL') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    if (!destinationId || !travelDate || !numberOfTravelers) {
      setAlert({ type: 'warning', text: 'Please fill all booking details.' });
      return;
    }

    setSubmitting(true);
    setAlert(null);
    try {
      await apiRequest('/bookings', {
        method: 'POST',
        token: user?.token,
        body: {
          destinationId: Number(destinationId),
          travelDate,
          numberOfTravelers: Number(numberOfTravelers),
        },
      });
      setAlert({
        type: 'success',
        text: '🎉 Trip Reserved Successfully! Have an incredible journey!',
      });
      setDestinationId('');
      setTravelDate(todayStr);
      setNumberOfTravelers(1);
      await loadBookings();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Booking failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking?')) return;
    setCancellingId(bookingId);
    try {
      await apiRequest(`/bookings/cancel/${bookingId}`, {
        method: 'PUT',
        token: user?.token,
      });
      setAlert({ type: 'info', text: 'Booking cancelled successfully.' });
      await loadBookings();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Error cancelling booking.' });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <UserLayout
      title="My Bookings"
      subtitle="Reserve trips and manage your digital boarding passes"
    >
      {/* HERO */}
      <div className="booking-hero">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h2 className="fw-bold mb-1">
              <i className="fa-solid fa-ticket text-primary me-2" />
              Travel Bookings & Tickets
            </h2>
            <p className="text-white-50 mb-0 small">
              Manage your trip reservations, view digital boarding passes, and plan new trips.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline-light rounded-pill px-4 btn-sm"
            onClick={loadBookings}
          >
            <i className="fa-solid fa-rotate-right me-1" /> Refresh History
          </button>
        </div>
      </div>

      {/* KPI SUMMARY */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="booking-kpi-card">
            <div className="kpi-icon-box bg-primary-subtle text-primary">
              <i className="fa-solid fa-suitcase-rolling" />
            </div>
            <div>
              <small className="text-muted fw-semibold d-block">Total Reservations</small>
              <h4 className="fw-bold mb-0">{kpis.totalBookings}</h4>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="booking-kpi-card">
            <div className="kpi-icon-box bg-success-subtle text-success">
              <i className="fa-solid fa-plane-circle-check" />
            </div>
            <div>
              <small className="text-muted fw-semibold d-block">Active Confirmed Trips</small>
              <h4 className="fw-bold mb-0">{kpis.activeTrips}</h4>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="booking-kpi-card">
            <div className="kpi-icon-box bg-info-subtle text-info">
              <i className="fa-solid fa-indian-rupee-sign" />
            </div>
            <div>
              <small className="text-muted fw-semibold d-block">Active Trip Value</small>
              <h4 className="fw-bold mb-0">₹{formatCurrency(kpis.totalSpent)}</h4>
            </div>
          </div>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      <div className="row g-4">
        {/* LEFT: BOOKING FORM */}
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm rounded-4 p-4">
            <h5 className="fw-bold mb-3">
              <i className="fa-solid fa-calendar-plus text-primary me-2" />
              Book a New Destination
            </h5>

            <form onSubmit={handleCreateBooking}>
              <div className="mb-3">
                <label className="form-label fw-semibold small">Select Destination</label>
                <select
                  className="form-select rounded-3"
                  value={destinationId}
                  onChange={(e) => setDestinationId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Destination --</option>
                  {destinations.map((d) => (
                    <option key={d.destinationId} value={d.destinationId}>
                      {d.name} (₹{formatCurrency(d.budget)}/person)
                    </option>
                  ))}
                </select>
              </div>

              {selectedDestination && (
                <div
                  className="p-3 rounded-4 mb-3 d-flex align-items-center gap-3"
                  style={{
                    background: 'linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%)',
                    border: '1.5px solid #c7d2fe',
                  }}
                >
                  <img
                    src={getImageUrl(selectedDestination.imageUrl)}
                    alt={selectedDestination.name}
                    style={{ width: 68, height: 68, borderRadius: 12, objectFit: 'cover' }}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                    }}
                  />
                  <div>
                    <div className="fw-bold text-dark">{selectedDestination.name}</div>
                    <div className="small text-muted">
                      <span className="badge bg-primary bg-opacity-10 text-primary me-1">
                        {selectedDestination.category || 'Travel'}
                      </span>
                      ₹{formatCurrency(selectedDestination.budget)} / person •{' '}
                      {selectedDestination.season || 'All season'}
                    </div>
                  </div>
                </div>
              )}

              <div className="mb-3">
                <label className="form-label fw-semibold small">Travel Date</label>
                <input
                  type="date"
                  className="form-control rounded-3"
                  min={todayStr}
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold small">Number of Travelers</label>
                <div className="input-group">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setNumberOfTravelers((n) => Math.max(1, n - 1))}
                  >
                    <i className="fa-solid fa-minus" />
                  </button>
                  <input
                    type="number"
                    className="form-control text-center fw-bold"
                    min={1}
                    max={50}
                    value={numberOfTravelers}
                    onChange={(e) =>
                      setNumberOfTravelers(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                    }
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setNumberOfTravelers((n) => Math.min(50, n + 1))}
                  >
                    <i className="fa-solid fa-plus" />
                  </button>
                </div>
              </div>

              <div
                className="p-3 rounded-3 mb-3 d-flex justify-content-between align-items-center"
                style={{ background: '#f0fdf4', border: '1px solid #bbf7d0' }}
              >
                <span className="fw-semibold text-success-emphasis">Estimated Total</span>
                <span className="fs-4 fw-bold text-success">
                  {liveTotal > 0 ? `₹${formatCurrency(liveTotal)}` : '—'}
                </span>
              </div>

              <button
                type="submit"
                className="btn btn-primary w-100 rounded-pill py-2 fw-bold"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Reserving...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check me-2" /> Confirm & Reserve Trip
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT: TICKET HISTORY */}
        <div className="col-lg-7">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <div>
              <h5 className="fw-bold mb-0">My Boarding Passes</h5>
              <small className="text-muted">
                Showing {filteredBookings.length} of {bookings.length} trips
              </small>
            </div>
            <div className="d-flex gap-2">
              {['ALL', 'CONFIRMED', 'CANCELLED'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`filter-tab-btn ${statusFilter === tab ? 'active' : ''}`}
                  onClick={() => setStatusFilter(tab)}
                >
                  {tab === 'ALL' ? 'All' : tab === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
                </button>
              ))}
            </div>
          </div>

          {loadingBookings ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" />
              <p className="mt-3 text-muted fw-semibold">Loading your reservations...</p>
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="card border-0 shadow-sm rounded-4 p-5 text-center text-muted">
              <i className="fa-solid fa-plane-slash mb-3" style={{ fontSize: '3rem', color: '#cbd5e1' }} />
              <h6 className="fw-bold text-dark">
                No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} bookings found
              </h6>
              <p className="small mb-0">
                Select a destination on the left to make your next reservation.
              </p>
            </div>
          ) : (
            filteredBookings.map((b) => {
              const isConfirmed = b.status === 'CONFIRMED';
              return (
                <div
                  key={b.bookingId}
                  className={`ticket-card ${isConfirmed ? 'confirmed' : 'cancelled'}`}
                >
                  <div className="ticket-left-strip">
                    <i className="fa-solid fa-plane-departure text-primary fs-3 mb-2" />
                    <small className="fw-bold text-muted" style={{ fontSize: '0.7rem' }}>
                      BOOKING
                    </small>
                    <span className="fw-bold text-dark" style={{ fontSize: '0.85rem' }}>
                      #{b.bookingId}
                    </span>
                  </div>

                  <div className="ticket-main">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                      <div>
                        <h5 className="fw-bold text-dark mb-1">
                          <i className="fa-solid fa-location-dot text-primary me-2" />
                          {b.destinationName || 'Destination'}
                        </h5>
                        <div className="d-flex flex-wrap gap-3 small text-muted mt-2">
                          <span>
                            <i className="fa-solid fa-calendar-day me-1" />
                            <strong>{b.travelDate}</strong>
                          </span>
                          <span>
                            <i className="fa-solid fa-users me-1" />
                            {b.numberOfTravelers} Traveler{b.numberOfTravelers > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                      <span
                        className={
                          isConfirmed ? 'status-pill-confirmed' : 'status-pill-cancelled'
                        }
                      >
                        <i className="fa-solid fa-circle" style={{ fontSize: 6 }} /> {b.status}
                      </span>
                    </div>

                    <div className="d-flex justify-content-between align-items-center mt-3 pt-3 border-top">
                      <div>
                        <small className="text-muted d-block" style={{ fontSize: '0.75rem' }}>
                          Total Amount
                        </small>
                        <span className="fs-5 fw-bold text-success">
                          ₹{formatCurrency(b.totalAmount)}
                        </span>
                      </div>
                      <div>
                        {isConfirmed ? (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm rounded-pill px-3"
                            disabled={cancellingId === b.bookingId}
                            onClick={() => handleCancelBooking(b.bookingId)}
                          >
                            {cancellingId === b.bookingId ? (
                              <>
                                <i className="fa-solid fa-spinner fa-spin me-1" /> Cancelling...
                              </>
                            ) : (
                              <>
                                <i className="fa-solid fa-xmark me-1" /> Cancel Reservation
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="badge bg-danger bg-opacity-10 text-danger px-3 py-2 rounded-pill">
                            Cancelled
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </UserLayout>
  );
}
