import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { bookingService } from '../services/bookingService';
import { packageService } from '../services/packageService';
import { openRazorpayCheckout } from '../api/razorpay';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AlertBanner from '../components/AlertBanner';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

export default function PackageDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isUserAuthenticated } = useAuth();
  const { showToast } = useToast();

  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [alert, setAlert] = useState(null);
  const [razorpayConfigured, setRazorpayConfigured] = useState(true);

  const [step, setStep] = useState('FORM'); // FORM -> REVIEW -> CONFIRMED
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const [selectedDepartureId, setSelectedDepartureId] = useState('');
  const [numberOfTravelers, setNumberOfTravelers] = useState(1);
  const [contactName, setContactName] = useState(user?.name || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [travelers, setTravelers] = useState([
    { fullName: user?.name || '', age: '', gender: 'Male', idType: 'Aadhaar', idNumber: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);

  const loadPackage = useCallback(async () => {
    setLoading(true);
    try {
      const [data, payCfg] = await Promise.all([
        packageService.getById(id, user?.token),
        bookingService.getPaymentConfig().catch(() => ({ configured: false })),
      ]);
      setPkg(data);
      setRazorpayConfigured(Boolean(payCfg?.configured));
      const firstDep = (data.departures || []).find((d) => d.active && d.availableSeats > 0);
      if (firstDep) {
        setSelectedDepartureId(String(firstDep.departureId));
      }
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Package could not be loaded.' });
    } finally {
      setLoading(false);
    }
  }, [id, user?.token]);

  useEffect(() => {
    loadPackage();
  }, [loadPackage]);

  useEffect(() => {
    const count = Math.max(1, Number(numberOfTravelers) || 1);
    setTravelers((prev) => {
      if (prev.length === count) return prev;
      if (prev.length < count) {
        const extra = Array.from({ length: count - prev.length }).map(() => ({
          fullName: '',
          age: '',
          gender: 'Male',
          idType: 'Aadhaar',
          idNumber: '',
        }));
        return [...prev, ...extra];
      }
      return prev.slice(0, count);
    });
  }, [numberOfTravelers]);

  const selectedDeparture = useMemo(
    () => (pkg?.departures || []).find((d) => String(d.departureId) === String(selectedDepartureId)) || null,
    [pkg, selectedDepartureId]
  );

  const unitPrice = useMemo(() => {
    if (!pkg) return 0;
    return Number(selectedDeparture?.priceOverride ?? pkg.pricePerPerson ?? 0);
  }, [pkg, selectedDeparture]);

  const totalPrice = unitPrice * Math.max(1, Number(numberOfTravelers) || 1);

  const gallery = useMemo(() => {
    const list = (pkg?.images || []).map((i) => i.imageUrl).filter(Boolean);
    if (pkg?.primaryImageUrl && !list.includes(pkg.primaryImageUrl)) list.unshift(pkg.primaryImageUrl);
    return list.length > 0 ? list : [DEFAULT_TRAVEL_FALLBACK];
  }, [pkg]);

  const updateTraveler = (idx, field, value) => {
    setTravelers((prev) => prev.map((t, i) => (i === idx ? { ...t, [field]: value } : t)));
  };

  const handleProceedToReview = (e) => {
    e.preventDefault();
    if (!isUserAuthenticated) {
      navigate(`/login?msg=auth_required&redirect=${encodeURIComponent(`/packages/${id}`)}`);
      return;
    }
    if (!selectedDeparture) {
      setAlert({ type: 'warning', text: 'Please select an available departure date.' });
      return;
    }
    if (!contactName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
      setAlert({ type: 'warning', text: 'Please complete contact name, email, and phone.' });
      return;
    }
    if (travelers.some((t) => !t.fullName.trim())) {
      setAlert({ type: 'warning', text: 'Please enter the full name of every traveler.' });
      return;
    }
    setAlert(null);
    setStep('REVIEW');
  };

  const handleConfirmAndPay = async () => {
    setSubmitting(true);
    setAlert(null);

    try {
      const booking = await bookingService.createBooking(
        {
          packageId: pkg.packageId,
          destinationId: pkg.destinationId,
          departureId: Number(selectedDepartureId),
          numberOfTravelers: Number(numberOfTravelers),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          specialRequests: specialRequests.trim(),
          travelers: travelers.map((t) => ({
            fullName: t.fullName.trim(),
            age: t.age ? Number(t.age) : null,
            gender: t.gender,
            idType: t.idType,
            idNumber: t.idNumber.trim(),
          })),
        },
        user.token
      );

      showToast(`Reservation ${booking.bookingReference} created. Opening payment...`, 'info');

      try {
        const orderResp = await bookingService.createPaymentOrder(booking.bookingId, user.token);

        await openRazorpayCheckout(orderResp, {
          onSuccess: async (rzpResponse) => {
            try {
              const verified = await bookingService.verifyPayment(
                {
                  bookingId: booking.bookingId,
                  razorpayOrderId: rzpResponse.razorpay_order_id,
                  razorpayPaymentId: rzpResponse.razorpay_payment_id,
                  razorpaySignature: rzpResponse.razorpay_signature,
                },
                user.token
              );
              setConfirmedBooking(verified);
              setStep('CONFIRMED');
              showToast('Payment verified & booking confirmed!', 'success');
            } catch (verifyErr) {
              setAlert({
                type: 'danger',
                text: verifyErr.message || 'Payment verification failed. Check Bookings & Payments.',
              });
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
            showToast(errObj?.description || 'Payment failed. You can retry from Bookings & Payments.', 'error');
            navigate('/bookings');
          },
          onDismiss: () => {
            showToast('Payment window closed. Complete payment from Bookings & Payments before reservation expires.', 'warning');
            navigate('/bookings');
          },
        });
      } catch (payErr) {
        setAlert({
          type: 'warning',
          text: `Reservation ${booking.bookingReference} created (status: Pending Payment), but Razorpay checkout did not start: ${payErr.message}. You can complete payment later from Bookings & Payments.`,
        });
        setStep('FORM');
      }
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Booking failed.' });
      setStep('FORM');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <TravelerAdaptiveShell
      title={pkg?.name || 'Package Details'}
      subtitle="Day-wise itinerary, inclusions, departure seats & Razorpay checkout"
    >
      <div className="container py-4">
        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        {loading ? (
          <div className="bg-white rounded-4 p-5 text-center border">
            <div className="spinner-border text-primary" />
          </div>
        ) : !pkg ? (
          <div className="bg-white rounded-4 p-5 text-center border">
            <h4>Package Not Found</h4>
            <Link to="/packages" className="btn btn-primary rounded-pill mt-2">
              Back to Packages
            </Link>
          </div>
        ) : step === 'CONFIRMED' && confirmedBooking ? (
          <div className="bg-white rounded-4 border p-3 p-sm-4 p-lg-5 shadow-sm mx-auto" style={{ maxWidth: 720 }}>
            <div className="text-center mb-4">
              <i className="fa-solid fa-circle-check text-success fa-4x mb-3" />
              <h2 className="fw-bold text-success mb-1">Booking Confirmed!</h2>
              <p className="text-muted mb-0 text-break">
                Reference: <strong>{confirmedBooking.bookingReference}</strong>
              </p>
            </div>
            <div className="bg-light rounded-4 p-3 p-sm-4 border mb-4">
              <div className="row g-3 small">
                <div className="col-sm-6">
                  <div className="text-muted">Package</div>
                  <div className="fw-bold">{confirmedBooking.packageName || pkg.name}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Destination</div>
                  <div className="fw-bold">{confirmedBooking.destinationName}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Travel Date</div>
                  <div className="fw-bold">{confirmedBooking.travelDate}</div>
                </div>
                <div className="col-sm-6">
                  <div className="text-muted">Travelers & Amount Paid</div>
                  <div className="fw-bold">
                    {confirmedBooking.numberOfTravelers} guest(s) · ₹{formatCurrency(confirmedBooking.totalAmount)}
                  </div>
                </div>
                {confirmedBooking.latestPayment?.razorpayPaymentId && (
                  <div className="col-12">
                    <div className="text-muted">Razorpay Payment ID</div>
                    <div className="fw-semibold text-break">{confirmedBooking.latestPayment.razorpayPaymentId}</div>
                  </div>
                )}
              </div>
            </div>
            <div className="d-flex justify-content-center gap-2 flex-wrap">
              <Link to="/bookings" className="btn btn-primary rounded-pill px-4">
                View in Bookings & Payments
              </Link>
              <Link to="/destinations" className="btn btn-outline-primary rounded-pill px-4">
                Explore More Destinations
              </Link>
            </div>
          </div>
        ) : (
          <div className="row g-4">
            {/* LEFT: PACKAGE DETAILS */}
            <div className="col-lg-7">
              <div className="mb-3">
                <Link to="/packages" className="small text-decoration-none fw-semibold">
                  <i className="fa-solid fa-arrow-left me-1" /> Back to Travel Packages
                </Link>
              </div>
              <div className="bg-white rounded-4 border p-3 p-lg-4 shadow-sm mb-4">
                <img
                  src={getImageUrl(gallery[activeImgIdx])}
                  alt={pkg.name}
                  className="w-100 rounded-3 mb-3 package-hero-img"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                  }}
                />
                {gallery.length > 1 && (
                  <div className="d-flex gap-2 mb-3 overflow-auto">
                    {gallery.map((u, i) => (
                      <img
                        key={i}
                        src={getImageUrl(u)}
                        alt=""
                        className={`gallery-thumb ${activeImgIdx === i ? 'active' : ''}`}
                        onClick={() => setActiveImgIdx(i)}
                      />
                    ))}
                  </div>
                )}

                <div className="d-flex gap-2 flex-wrap mb-2">
                  <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                    {pkg.days} Days / {pkg.nights} Nights
                  </span>
                  <span className="badge bg-light text-dark border rounded-pill px-3 py-2">
                    Max {pkg.maxTravelers} Travelers
                  </span>
                  <Link
                    to={`/destinations/${pkg.destinationId}`}
                    className="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2 text-decoration-none"
                  >
                    <i className="fa-solid fa-location-dot me-1" />
                    {pkg.destinationName}
                  </Link>
                </div>

                <h2 className="fw-bold mb-2">{pkg.name}</h2>
                <p className="text-secondary lh-lg">{pkg.description}</p>

                {pkg.accommodationDetails && (
                  <div className="mt-3 p-3 bg-light rounded-3">
                    <h6 className="fw-bold mb-1">
                      <i className="fa-solid fa-hotel text-primary me-2" />
                      Accommodation
                    </h6>
                    <p className="small text-muted mb-0">{pkg.accommodationDetails}</p>
                  </div>
                )}
              </div>

              {/* INCLUSIONS & EXCLUSIONS */}
              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <div className="bg-white rounded-4 border p-4 h-100">
                    <h6 className="fw-bold text-success mb-2">
                      <i className="fa-solid fa-circle-check me-2" />
                      Included Services
                    </h6>
                    <p className="small text-secondary mb-0" style={{ whiteSpace: 'pre-line' }}>
                      {pkg.includedServices || 'Standard guided sightseeing & transfers'}
                    </p>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="bg-white rounded-4 border p-4 h-100">
                    <h6 className="fw-bold text-danger mb-2">
                      <i className="fa-solid fa-circle-xmark me-2" />
                      Excluded Services
                    </h6>
                    <p className="small text-secondary mb-0" style={{ whiteSpace: 'pre-line' }}>
                      {pkg.excludedServices || 'Personal expenses & optional activities'}
                    </p>
                  </div>
                </div>
              </div>

              {/* DAY-WISE ITINERARY */}
              <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
                <h4 className="fw-bold mb-3">Day-by-Day Itinerary</h4>
                {(pkg.itineraries || []).length === 0 ? (
                  <p className="text-muted mb-0">Detailed itinerary provided upon confirmation.</p>
                ) : (
                  <div className="d-flex flex-column gap-3">
                    {pkg.itineraries.map((day) => (
                      <div key={day.itineraryId || day.dayNumber} className="p-3 rounded-4 border bg-light">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
                          <span className="badge bg-primary rounded-pill">Day {day.dayNumber}</span>
                          {day.stayLocation && (
                            <small className="text-muted">
                              <i className="fa-solid fa-bed me-1" />
                              {day.stayLocation}
                            </small>
                          )}
                        </div>
                        <h6 className="fw-bold mt-2 mb-1">{day.title}</h6>
                        <p className="small text-secondary mb-1">{day.description}</p>
                        {(day.activities || day.mealsIncluded) && (
                          <div className="small text-muted">
                            {day.activities && <span className="me-3">Activities: {day.activities}</span>}
                            {day.mealsIncluded && <span>Meals: {day.mealsIncluded}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* CANCELLATION POLICY */}
              <div className="bg-white rounded-4 border p-4 shadow-sm">
                <h6 className="fw-bold mb-2">
                  <i className="fa-solid fa-rotate-left text-primary me-2" />
                  Cancellation Policy
                </h6>
                <p className="small text-muted mb-0">
                  {pkg.cancellationPolicy ||
                    'Cancel before the departure date to request a refund reviewed by our support team.'}
                </p>
              </div>
            </div>

            {/* RIGHT: BOOKING WORKFLOW (DETAILS -> REVIEW -> PAYMENT) */}
            <div className="col-lg-5" id="bookSection">
              <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm sticky-lg-top" style={{ top: 82 }}>
                <div className="d-flex justify-content-between align-items-baseline mb-3 pb-3 border-bottom">
                  <div>
                    <small className="text-muted d-block">Price per person</small>
                    <h3 className="fw-bold text-primary mb-0">₹{formatCurrency(unitPrice)}</h3>
                  </div>
                  <span className="badge bg-success-subtle text-success rounded-pill px-3 py-2">
                    {step === 'REVIEW' ? 'Step 2: Review Booking' : 'Step 1: Details'}
                  </span>
                </div>

                {step === 'REVIEW' ? (
                  <div>
                    <h5 className="fw-bold mb-3">Review Your Booking</h5>
                    <div className="p-3 rounded-3 bg-light border small d-flex flex-column gap-2 mb-3">
                      <div className="d-flex justify-content-between gap-2">
                        <span className="text-muted">Package</span>
                        <span className="fw-bold text-end text-break">{pkg.name}</span>
                      </div>
                      <div className="d-flex justify-content-between gap-2">
                        <span className="text-muted">Departure Date</span>
                        <span className="fw-bold text-end">{selectedDeparture?.departureDate}</span>
                      </div>
                      <div className="d-flex justify-content-between gap-2">
                        <span className="text-muted">Travelers</span>
                        <span className="fw-bold text-end">{numberOfTravelers}</span>
                      </div>
                      <div className="d-flex justify-content-between gap-2">
                        <span className="text-muted">Lead Contact</span>
                        <span className="fw-semibold text-end text-break">{contactName} · {contactPhone}</span>
                      </div>
                      <div className="border-top pt-2 mt-1">
                        <div className="text-muted mb-1">Traveler Roster:</div>
                        {travelers.map((t, i) => (
                          <div key={i} className="fw-semibold">
                            {i + 1}. {t.fullName} ({t.gender}{t.age ? `, ${t.age}y` : ''})
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3 rounded-3 bg-primary-subtle mb-3">
                      <div className="d-flex justify-content-between small mb-1">
                        <span>₹{formatCurrency(unitPrice)} × {numberOfTravelers} traveler(s)</span>
                        <span>₹{formatCurrency(totalPrice)}</span>
                      </div>
                      <div className="d-flex justify-content-between fw-bold fs-5 text-dark">
                        <span>Total Payable</span>
                        <span>₹{formatCurrency(totalPrice)}</span>
                      </div>
                    </div>

                    {!razorpayConfigured && (
                      <div className="alert alert-warning small py-2 px-3 mb-3">
                        <i className="fa-solid fa-triangle-exclamation me-1" />
                        Razorpay test keys are not configured on the server yet. Your seat reservation can still be created as Pending Payment.
                      </div>
                    )}

                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-secondary rounded-pill px-3"
                        onClick={() => setStep('FORM')}
                        disabled={submitting}
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary flex-grow-1 rounded-pill py-2 fw-bold"
                        onClick={handleConfirmAndPay}
                        disabled={submitting}
                      >
                        {submitting ? 'Reserving & Starting Payment...' : 'Continue to Razorpay Payment'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleProceedToReview}>
                    <div className="mb-3">
                      <label className="form-label small fw-bold">Select Departure Date</label>
                      <select
                        className="form-select"
                        value={selectedDepartureId}
                        onChange={(e) => setSelectedDepartureId(e.target.value)}
                        required
                      >
                        <option value="">-- Choose an available departure --</option>
                        {(pkg.departures || []).map((d) => (
                          <option
                            key={d.departureId}
                            value={d.departureId}
                            disabled={!d.active || d.availableSeats < 1}
                          >
                            {d.departureDate} ({d.availableSeats} seats left) — ₹
                            {formatCurrency(d.priceOverride ?? pkg.pricePerPerson)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-bold">Number of Travelers</label>
                      <input
                        type="number"
                        className="form-control"
                        min={1}
                        max={Math.min(
                          pkg.maxTravelers || 10,
                          selectedDeparture?.availableSeats || pkg.maxTravelers || 10
                        )}
                        value={numberOfTravelers}
                        onChange={(e) => setNumberOfTravelers(e.target.value)}
                        required
                      />
                    </div>

                    <div className="row g-2 mb-3">
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Contact Name</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label small fw-semibold">Contact Phone</label>
                        <input
                          type="tel"
                          className="form-control form-control-sm"
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label small fw-semibold">Contact Email</label>
                        <input
                          type="email"
                          className="form-control form-control-sm"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-bold">Traveler Details</label>
                      <div className="d-flex flex-column gap-2" style={{ maxHeight: 230, overflowY: 'auto' }}>
                        {travelers.map((t, idx) => (
                          <div key={idx} className="p-2 rounded-3 bg-light border">
                            <div className="small fw-semibold text-muted mb-1">Traveler {idx + 1}</div>
                            <div className="row g-2">
                              <div className="col-12 col-sm-6">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Full Name"
                                  value={t.fullName}
                                  onChange={(e) => updateTraveler(idx, 'fullName', e.target.value)}
                                  required
                                />
                              </div>
                              <div className="col-6 col-sm-3">
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  placeholder="Age"
                                  min={0}
                                  max={120}
                                  value={t.age}
                                  onChange={(e) => updateTraveler(idx, 'age', e.target.value)}
                                />
                              </div>
                              <div className="col-6 col-sm-3">
                                <select
                                  className="form-select form-select-sm"
                                  value={t.gender}
                                  onChange={(e) => updateTraveler(idx, 'gender', e.target.value)}
                                >
                                  <option value="Male">M</option>
                                  <option value="Female">F</option>
                                  <option value="Other">Other</option>
                                </select>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="form-label small fw-semibold">Special Requests (Optional)</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Dietary preference, pickup request..."
                        value={specialRequests}
                        onChange={(e) => setSpecialRequests(e.target.value)}
                      />
                    </div>

                    <div className="p-3 rounded-3 bg-primary-subtle mb-3">
                      <div className="d-flex justify-content-between small mb-1">
                        <span>₹{formatCurrency(unitPrice)} × {numberOfTravelers} traveler(s)</span>
                        <span>₹{formatCurrency(totalPrice)}</span>
                      </div>
                      <div className="d-flex justify-content-between fw-bold fs-5 text-dark">
                        <span>Total Estimate</span>
                        <span>₹{formatCurrency(totalPrice)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary w-100 rounded-pill py-2 fw-bold"
                      disabled={(pkg.departures || []).length === 0}
                    >
                      {isUserAuthenticated ? 'Review Booking & Proceed' : 'Sign In to Book Package'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </TravelerAdaptiveShell>
  );
}
