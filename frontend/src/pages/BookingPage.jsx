import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { bookingService } from '../services/bookingService';
import { destinationService } from '../services/destinationService';
import { packageService } from '../services/packageService';
import { reviewService } from '../services/reviewService';
import { openRazorpayCheckout } from '../api/razorpay';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';

const STATUS_BADGE = {
  PENDING_PAYMENT: 'bg-warning-subtle text-warning-emphasis',
  CONFIRMED: 'bg-success-subtle text-success',
  PAYMENT_FAILED: 'bg-danger-subtle text-danger',
  CANCELLED: 'bg-secondary-subtle text-secondary',
  COMPLETED: 'bg-primary-subtle text-primary',
  REFUND_PENDING: 'bg-info-subtle text-info-emphasis',
  REFUNDED: 'bg-dark text-white',
};

export default function BookingPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDestId = searchParams.get('destinationId') || '';

  const { user, logoutUser } = useAuth();
  const { showToast } = useToast();

  const [bookings, setBookings] = useState([]);
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [activeTab, setActiveTab] = useState(initialDestId ? 'new' : 'bookings');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [payingBookingId, setPayingBookingId] = useState(null);
  const [expandedBookingId, setExpandedBookingId] = useState(null);

  // Cancellation modal state
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('Plans changed');
  const [cancelling, setCancelling] = useState(false);

  // Review modal state
  const [reviewBooking, setReviewBooking] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Guided New Booking Wizard state
  const [allDestinations, setAllDestinations] = useState([]);
  const [destPackages, setDestPackages] = useState([]);
  const [wizDestId, setWizDestId] = useState(initialDestId);
  const [wizPkgId, setWizPkgId] = useState('');
  const [wizDepartureId, setWizDepartureId] = useState('');
  const [wizTravelDate, setWizTravelDate] = useState('');
  const [wizTravelersCount, setWizTravelersCount] = useState(1);
  const [wizContactName, setWizContactName] = useState(user?.name || '');
  const [wizContactEmail, setWizContactEmail] = useState(user?.email || '');
  const [wizContactPhone, setWizContactPhone] = useState('');
  const [wizRequests, setWizRequests] = useState('');
  const [wizTravelers, setWizTravelers] = useState([{ fullName: user?.name || '', age: '', gender: 'Male' }]);
  const [wizReviewMode, setWizReviewMode] = useState(false);
  const [wizSubmitting, setWizSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [bookData, payData, refData] = await Promise.all([
        bookingService.getMyBookings(user?.token),
        bookingService.getMyPayments(user?.token).catch(() => []),
        bookingService.getMyRefunds(user?.token).catch(() => []),
      ]);
      setBookings(Array.isArray(bookData) ? bookData : []);
      setPayments(Array.isArray(payData) ? payData : []);
      setRefunds(Array.isArray(refData) ? refData : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to load booking history.' });
    } finally {
      setLoading(false);
    }
  }, [user?.token, logoutUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (activeTab === 'new' && allDestinations.length === 0) {
      destinationService
        .getAll()
        .then((list) => setAllDestinations(Array.isArray(list) ? list : []))
        .catch(() => {});
    }
  }, [activeTab, allDestinations.length]);

  useEffect(() => {
    if (!wizDestId) {
      setDestPackages([]);
      setWizPkgId('');
      setWizDepartureId('');
      return;
    }
    packageService
      .getByDestination(wizDestId)
      .then((list) => {
        const pkgs = Array.isArray(list) ? list : [];
        setDestPackages(pkgs);
        if (pkgs.length > 0) {
          setWizPkgId(String(pkgs[0].packageId));
          const dep = (pkgs[0].departures || []).find((d) => d.active && d.availableSeats > 0);
          setWizDepartureId(dep ? String(dep.departureId) : '');
        } else {
          setWizPkgId('');
          setWizDepartureId('');
        }
      })
      .catch(() => setDestPackages([]));
  }, [wizDestId]);

  useEffect(() => {
    const count = Math.max(1, Number(wizTravelersCount) || 1);
    setWizTravelers((prev) => {
      if (prev.length === count) return prev;
      if (prev.length < count) {
        return [
          ...prev,
          ...Array.from({ length: count - prev.length }).map(() => ({
            fullName: '',
            age: '',
            gender: 'Male',
          })),
        ];
      }
      return prev.slice(0, count);
    });
  }, [wizTravelersCount]);

  const selectedWizDest = useMemo(
    () => allDestinations.find((d) => String(d.destinationId) === String(wizDestId)) || null,
    [allDestinations, wizDestId]
  );

  const selectedWizPkg = useMemo(
    () => destPackages.find((p) => String(p.packageId) === String(wizPkgId)) || null,
    [destPackages, wizPkgId]
  );

  const selectedWizDep = useMemo(
    () => (selectedWizPkg?.departures || []).find((d) => String(d.departureId) === String(wizDepartureId)) || null,
    [selectedWizPkg, wizDepartureId]
  );

  const wizUnitPrice = useMemo(() => {
    if (selectedWizPkg) {
      return Number(selectedWizDep?.priceOverride ?? selectedWizPkg.pricePerPerson ?? 0);
    }
    return Number(selectedWizDest?.budget ?? 0);
  }, [selectedWizPkg, selectedWizDep, selectedWizDest]);

  const wizTotalPrice = wizUnitPrice * Math.max(1, Number(wizTravelersCount) || 1);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'ALL') return bookings;
    return bookings.filter((b) => b.status === statusFilter);
  }, [bookings, statusFilter]);

  const startRazorpayForBooking = async (booking) => {
    setPayingBookingId(booking.bookingId);
    setAlert(null);
    try {
      const orderResp = await bookingService.createPaymentOrder(booking.bookingId, user.token);
      await openRazorpayCheckout(orderResp, {
        onSuccess: async (rzpResp) => {
          try {
            const verified = await bookingService.verifyPayment(
              {
                bookingId: booking.bookingId,
                razorpayOrderId: rzpResp.razorpay_order_id,
                razorpayPaymentId: rzpResp.razorpay_payment_id,
                razorpaySignature: rzpResp.razorpay_signature,
              },
              user.token
            );
            setConfirmedBooking(verified);
            showToast('Payment verified & booking confirmed!', 'success');
            await loadAll();
            setActiveTab('bookings');
          } catch (err) {
            setAlert({ type: 'danger', text: err.message || 'Signature verification failed.' });
            await loadAll();
          }
        },
        onFailure: async (errObj) => {
          await bookingService
            .recordPaymentFailure(
              {
                bookingId: booking.bookingId,
                razorpayOrderId: orderResp.razorpayOrderId,
                reason: errObj?.description || 'Payment failed',
              },
              user.token
            )
            .catch(() => {});
          showToast(errObj?.description || 'Payment failed.', 'error');
          await loadAll();
        },
        onDismiss: () => {
          showToast('Checkout dismissed before completing payment.', 'warning');
        },
      });
    } catch (err) {
      setAlert({ type: 'warning', text: err.message || 'Unable to initiate payment.' });
    } finally {
      setPayingBookingId(null);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await bookingService.cancelBooking(cancelTarget.bookingId, cancelReason.trim(), user.token);
      showToast('Booking cancelled.', 'info');
      setCancelTarget(null);
      await loadAll();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to cancel booking.' });
    } finally {
      setCancelling(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewBooking) return;
    try {
      await reviewService.submitBookingReview(
        reviewBooking.bookingId,
        { rating: reviewRating, comment: reviewComment.trim() },
        user.token
      );
      showToast('Thank you for your verified review!', 'success');
      setReviewBooking(null);
      setReviewComment('');
      await loadAll();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Failed to submit review.' });
    }
  };

  const handleWizardReview = (e) => {
    e.preventDefault();
    if (!wizDestId) {
      setAlert({ type: 'warning', text: 'Please select a destination.' });
      return;
    }
    if (selectedWizPkg && !wizDepartureId) {
      setAlert({ type: 'warning', text: 'Please select an available departure date for this package.' });
      return;
    }
    if (!selectedWizPkg && !wizTravelDate) {
      setAlert({ type: 'warning', text: 'Please select your travel date.' });
      return;
    }
    if (wizTravelers.some((t) => !t.fullName.trim())) {
      setAlert({ type: 'warning', text: 'Please enter the full name of each traveler.' });
      return;
    }
    setAlert(null);
    setWizReviewMode(true);
  };

  const handleWizardSubmitAndPay = async () => {
    setWizSubmitting(true);
    setAlert(null);
    try {
      const payload = {
        destinationId: Number(wizDestId),
        packageId: selectedWizPkg ? selectedWizPkg.packageId : null,
        departureId: selectedWizPkg && wizDepartureId ? Number(wizDepartureId) : null,
        travelDate: selectedWizPkg ? null : wizTravelDate,
        numberOfTravelers: Number(wizTravelersCount),
        contactName: wizContactName.trim(),
        contactEmail: wizContactEmail.trim(),
        contactPhone: wizContactPhone.trim(),
        specialRequests: wizRequests.trim(),
        travelers: wizTravelers.map((t) => ({
          fullName: t.fullName.trim(),
          age: t.age ? Number(t.age) : null,
          gender: t.gender,
        })),
      };
      const booking = await bookingService.createBooking(payload, user.token);
      showToast(`Reservation ${booking.bookingReference} created!`, 'success');
      setWizReviewMode(false);
      setSearchParams({});
      await loadAll();
      await startRazorpayForBooking(booking);
      setActiveTab('bookings');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Could not create reservation.' });
    } finally {
      setWizSubmitting(false);
    }
  };

  return (
    <UserLayout title="Bookings, Payments & Refunds" subtitle="Manage your trips, complete Razorpay payments, and track refunds">
      {confirmedBooking && (
        <div className="alert alert-success rounded-4 border-0 shadow-sm d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
          <div>
            <i className="fa-solid fa-circle-check me-2" />
            <strong>Booking Confirmed!</strong> Reference <strong>{confirmedBooking.bookingReference}</strong> · ₹
            {formatCurrency(confirmedBooking.totalAmount)} paid.
          </div>
          <button type="button" className="btn-close" onClick={() => setConfirmedBooking(null)} />
        </div>
      )}

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${activeTab === 'bookings' ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setActiveTab('bookings')}
          >
            Bookings ({bookings.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${activeTab === 'payments' ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setActiveTab('payments')}
          >
            Payment History ({payments.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${activeTab === 'refunds' ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => setActiveTab('refunds')}
          >
            Refunds ({refunds.length})
          </button>
          <button
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${activeTab === 'new' ? 'btn-primary' : 'btn-outline-success'}`}
            onClick={() => setActiveTab('new')}
          >
            <i className="fa-solid fa-plus me-1" /> New Booking
          </button>
        </div>

        <Link to="/packages" className="btn btn-outline-dark rounded-pill px-3 btn-sm">
          Browse All Packages
        </Link>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {activeTab === 'new' && (
        <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm mb-4" style={{ maxWidth: 860 }}>
          <h4 className="fw-bold mb-1">Book a Trip or Travel Package</h4>
          <p className="text-muted small mb-4">
            Select destination, choose an approved package & departure date, enter travelers, review summary, and pay securely.
          </p>

          {wizReviewMode ? (
            <div>
              <div className="p-4 rounded-4 bg-light border mb-3">
                <h6 className="fw-bold mb-3">Booking Review Summary</h6>
                <div className="row g-2 small">
                  <div className="col-sm-6"><strong>Destination:</strong> {selectedWizDest?.name}</div>
                  <div className="col-sm-6"><strong>Package:</strong> {selectedWizPkg ? selectedWizPkg.name : 'Custom Destination Trip'}</div>
                  <div className="col-sm-6"><strong>Travel Date:</strong> {selectedWizDep ? selectedWizDep.departureDate : wizTravelDate}</div>
                  <div className="col-sm-6"><strong>Travelers:</strong> {wizTravelersCount}</div>
                  <div className="col-12"><strong>Total Amount (Backend-Verified):</strong> <span className="text-primary fw-bold fs-5">₹{formatCurrency(wizTotalPrice)}</span></div>
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-outline-secondary rounded-pill px-4" onClick={() => setWizReviewMode(false)} disabled={wizSubmitting}>
                  Edit Details
                </button>
                <button type="button" className="btn btn-primary rounded-pill px-4 fw-bold" onClick={handleWizardSubmitAndPay} disabled={wizSubmitting}>
                  {wizSubmitting ? 'Processing...' : 'Confirm & Continue to Payment'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleWizardReview}>
              <div className="row g-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">1. Select Destination</label>
                  <select className="form-select" value={wizDestId} onChange={(e) => setWizDestId(e.target.value)} required>
                    <option value="">-- Choose Destination --</option>
                    {allDestinations.map((d) => (
                      <option key={d.destinationId} value={d.destinationId}>
                        {d.name} (Est. ₹{formatCurrency(d.budget)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-md-6">
                  <label className="form-label small fw-semibold">2. Select Travel Package</label>
                  <select
                    className="form-select"
                    value={wizPkgId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setWizPkgId(nextId);
                      const chosen = destPackages.find((p) => String(p.packageId) === nextId);
                      const dep = (chosen?.departures || []).find((d) => d.active && d.availableSeats > 0);
                      setWizDepartureId(dep ? String(dep.departureId) : '');
                    }}
                  >
                    {destPackages.length === 0 ? (
                      <option value="">Direct Destination Reservation (No packages listed)</option>
                    ) : (
                      destPackages.map((p) => (
                        <option key={p.packageId} value={p.packageId}>
                          {p.name} ({p.days}D/{p.nights}N · ₹{formatCurrency(p.pricePerPerson)}/person)
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {selectedWizPkg ? (
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">3. Choose Departure Date</label>
                    <select className="form-select" value={wizDepartureId} onChange={(e) => setWizDepartureId(e.target.value)} required>
                      <option value="">-- Select Departure --</option>
                      {(selectedWizPkg.departures || []).map((d) => (
                        <option key={d.departureId} value={d.departureId} disabled={!d.active || d.availableSeats < 1}>
                          {d.departureDate} ({d.availableSeats} seats left) — ₹{formatCurrency(d.priceOverride ?? selectedWizPkg.pricePerPerson)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="col-md-6">
                    <label className="form-label small fw-semibold">3. Travel Date</label>
                    <input
                      type="date"
                      className="form-control"
                      min={new Date().toISOString().split('T')[0]}
                      value={wizTravelDate}
                      onChange={(e) => setWizTravelDate(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="col-md-6">
                  <label className="form-label small fw-semibold">4. Number of Travelers</label>
                  <input
                    type="number"
                    className="form-control"
                    min={1}
                    max={selectedWizPkg ? Math.min(selectedWizPkg.maxTravelers || 10, selectedWizDep?.availableSeats || 10) : 15}
                    value={wizTravelersCount}
                    onChange={(e) => setWizTravelersCount(e.target.value)}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Contact Name</label>
                  <input type="text" className="form-control" value={wizContactName} onChange={(e) => setWizContactName(e.target.value)} required />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Contact Email</label>
                  <input type="email" className="form-control" value={wizContactEmail} onChange={(e) => setWizContactEmail(e.target.value)} required />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Contact Phone</label>
                  <input type="tel" className="form-control" value={wizContactPhone} onChange={(e) => setWizContactPhone(e.target.value)} required />
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">Traveler Names</label>
                  <div className="row g-2">
                    {wizTravelers.map((t, idx) => (
                      <div key={idx} className="col-md-6">
                        <div className="input-group input-group-sm">
                          <span className="input-group-text">#{idx + 1}</span>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Full Name"
                            value={t.fullName}
                            onChange={(e) =>
                              setWizTravelers((p) => p.map((x, i) => (i === idx ? { ...x, fullName: e.target.value } : x)))
                            }
                            required
                          />
                          <input
                            type="number"
                            className="form-control"
                            placeholder="Age"
                            style={{ maxWidth: 72 }}
                            value={t.age}
                            onChange={(e) =>
                              setWizTravelers((p) => p.map((x, i) => (i === idx ? { ...x, age: e.target.value } : x)))
                            }
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="col-12">
                  <label className="form-label small fw-semibold">Special Requests (Optional)</label>
                  <input type="text" className="form-control" value={wizRequests} onChange={(e) => setWizRequests(e.target.value)} />
                </div>
              </div>

              <div className="p-3 rounded-3 bg-primary-subtle d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <span className="fw-semibold">Estimated Total ({wizTravelersCount} traveler(s))</span>
                <span className="fw-bold fs-5">₹{formatCurrency(wizTotalPrice)}</span>
              </div>

              <button type="submit" className="btn btn-primary rounded-pill px-4 fw-semibold">
                Review Booking
              </button>
            </form>
          )}
        </div>
      )}

      {activeTab === 'bookings' && (
        <>
          <div className="d-flex gap-2 flex-wrap mb-3">
            {['ALL', 'PENDING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'PAYMENT_FAILED', 'REFUND_PENDING', 'REFUNDED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                className={`btn btn-sm rounded-pill ${statusFilter === st ? 'btn-dark' : 'btn-outline-secondary'}`}
                onClick={() => setStatusFilter(st)}
              >
                {st.replace('_', ' ')}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="bg-white rounded-4 p-5 text-center border">
              <div className="spinner-border text-primary" />
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="bg-white rounded-4 p-5 text-center border">
              <h5 className="fw-bold">No bookings found</h5>
              <p className="text-muted">Explore travel packages and reserve your next trip.</p>
              <button type="button" className="btn btn-primary rounded-pill px-4" onClick={() => setActiveTab('new')}>
                Create a Booking
              </button>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {filteredBookings.map((b) => {
                const isExpanded = expandedBookingId === b.bookingId;
                return (
                  <div key={b.bookingId} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
                    <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                      <div>
                        <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                          <span className="fw-bold text-primary small">{b.bookingReference}</span>
                          <span className={`badge rounded-pill ${STATUS_BADGE[b.status] || 'bg-secondary'}`}>
                            {b.status}
                          </span>
                        </div>
                        <h5 className="fw-bold mb-1">
                          {b.packageName || b.destinationName}
                        </h5>
                        <div className="small text-muted d-flex flex-wrap gap-3">
                          <span>
                            <i className="fa-solid fa-location-dot me-1" />
                            {b.destinationName}
                          </span>
                          <span>
                            <i className="fa-regular fa-calendar me-1" />
                            Travel: {b.travelDate}
                          </span>
                          <span>
                            <i className="fa-solid fa-users me-1" />
                            {b.numberOfTravelers} Traveler(s)
                          </span>
                        </div>
                      </div>

                      <div className="text-md-end">
                        <small className="text-muted d-block">Total Amount</small>
                        <h4 className="fw-bold mb-2">₹{formatCurrency(b.totalAmount)}</h4>
                        <div className="d-flex gap-2 justify-content-md-end flex-wrap">
                          <button
                            type="button"
                            className="btn btn-light btn-sm rounded-pill px-3 border"
                            onClick={() => setExpandedBookingId(isExpanded ? null : b.bookingId)}
                          >
                            {isExpanded ? 'Hide Details' : 'Details'}
                          </button>
                          {(b.status === 'PENDING_PAYMENT' || b.status === 'PAYMENT_FAILED') && (
                            <button
                              type="button"
                              className="btn btn-success btn-sm rounded-pill px-3"
                              disabled={payingBookingId === b.bookingId}
                              onClick={() => startRazorpayForBooking(b)}
                            >
                              {payingBookingId === b.bookingId ? 'Starting Checkout...' : 'Pay Now'}
                            </button>
                          )}
                          {(b.status === 'PENDING_PAYMENT' || b.status === 'CONFIRMED' || b.status === 'PAYMENT_FAILED') && (
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm rounded-pill px-3"
                              onClick={() => {
                                setCancelTarget(b);
                                setCancelReason('Plans changed');
                              }}
                            >
                              Cancel
                            </button>
                          )}
                          {b.status === 'COMPLETED' && !b.reviewed && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm rounded-pill px-3"
                              onClick={() => setReviewBooking(b)}
                            >
                              Write Review
                            </button>
                          )}
                          {b.reviewed && (
                            <span className="badge bg-success-subtle text-success rounded-pill px-3 py-2">
                              Reviewed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-top small text-secondary row g-2">
                        <div className="col-md-6">
                          <strong>Contact:</strong> {b.contactName} ({b.contactEmail}, {b.contactPhone})
                        </div>
                        {b.latestPayment && (
                          <div className="col-md-6">
                            <strong>Payment:</strong> {b.latestPayment.status} · Order {b.latestPayment.razorpayOrderId}
                            {b.latestPayment.razorpayPaymentId ? ` · PayID ${b.latestPayment.razorpayPaymentId}` : ''}
                          </div>
                        )}
                        {(b.travelers || []).length > 0 && (
                          <div className="col-12">
                            <strong>Travelers:</strong>{' '}
                            {b.travelers.map((t) => `${t.fullName}${t.age ? ` (${t.age})` : ''}`).join(', ')}
                          </div>
                        )}
                        {b.cancellationReason && (
                          <div className="col-12 text-danger">
                            <strong>Cancellation Reason:</strong> {b.cancellationReason}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {activeTab === 'payments' && (
        <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
          <h5 className="fw-bold mb-3">Payment Transactions</h5>
          {payments.length === 0 ? (
            <p className="text-muted mb-0">No payment transactions recorded yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Booking Ref</th>
                    <th>Package / Destination</th>
                    <th>Order ID</th>
                    <th>Payment ID</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.paymentId}>
                      <td className="fw-semibold text-nowrap">{p.bookingReference}</td>
                      <td>{p.packageName || p.destinationName}</td>
                      <td className="small text-muted text-break">{p.razorpayOrderId}</td>
                      <td className="small text-muted text-break">{p.razorpayPaymentId || '—'}</td>
                      <td className="fw-bold text-nowrap">₹{formatCurrency(p.amount)}</td>
                      <td>
                        <span className={`badge rounded-pill ${p.status === 'CAPTURED' ? 'bg-success' : p.status === 'FAILED' ? 'bg-danger' : 'bg-secondary'}`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'refunds' && (
        <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
          <h5 className="fw-bold mb-3">Refund Requests & History</h5>
          {refunds.length === 0 ? (
            <p className="text-muted mb-0">No refund records found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Booking Ref</th>
                    <th>Package</th>
                    <th>Amount</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Admin Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {refunds.map((r) => (
                    <tr key={r.refundId}>
                      <td className="fw-semibold text-nowrap">{r.bookingReference}</td>
                      <td>{r.packageName}</td>
                      <td className="fw-bold text-nowrap">₹{formatCurrency(r.amount)}</td>
                      <td className="small text-break">{r.reason}</td>
                      <td>
                        <span className={`badge rounded-pill ${r.status === 'PROCESSED' ? 'bg-success' : r.status === 'REJECTED' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="small text-muted text-break">{r.adminNotes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* CANCEL BOOKING MODAL */}
      {cancelTarget && (
        <div className="modal show d-block" style={{ background: 'rgba(15,23,42,0.5)' }} onClick={() => !cancelling && setCancelTarget(null)}>
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content rounded-4 border-0">
              <form onSubmit={handleConfirmCancel}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">Cancel Booking {cancelTarget.bookingReference}</h5>
                  <button type="button" className="btn-close" onClick={() => setCancelTarget(null)} />
                </div>
                <div className="modal-body">
                  <p className="small text-muted">
                    If this booking has a captured payment, a refund request will automatically be queued for admin processing.
                  </p>
                  <label className="form-label small fw-semibold">Cancellation Reason</label>
                  <textarea
                    className="form-control"
                    rows={3}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    required
                  />
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light rounded-pill" onClick={() => setCancelTarget(null)}>
                    Keep Booking
                  </button>
                  <button type="submit" className="btn btn-danger rounded-pill px-4" disabled={cancelling}>
                    {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* VERIFIED REVIEW MODAL */}
      {reviewBooking && (
        <div className="modal show d-block" style={{ background: 'rgba(15,23,42,0.5)' }} onClick={() => setReviewBooking(null)}>
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content rounded-4 border-0">
              <form onSubmit={handleSubmitReview}>
                <div className="modal-header">
                  <h5 className="modal-title fw-bold">
                    Review {reviewBooking.packageName || reviewBooking.destinationName}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setReviewBooking(null)} />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Rating</label>
                    <div className="d-flex gap-2">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="btn btn-link p-0 fs-3"
                          onClick={() => setReviewRating(s)}
                        >
                          <i className={`fa-solid fa-star ${s <= reviewRating ? 'text-warning' : 'text-secondary opacity-25'}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mb-2">
                    <label className="form-label fw-semibold">Comment</label>
                    <textarea
                      className="form-control"
                      rows={4}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="How was your trip?"
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light rounded-pill" onClick={() => setReviewBooking(null)}>
                    Close
                  </button>
                  <button type="submit" className="btn btn-primary rounded-pill px-4">
                    Submit Review
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </UserLayout>
  );
}
