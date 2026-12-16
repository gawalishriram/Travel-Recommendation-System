import { useState } from 'react';
import { Link } from 'react-router-dom';
import AlertBanner from '../components/AlertBanner';
import PublicFooter from '../components/PublicFooter';
import PublicNavbar from '../components/PublicNavbar';
import { useAuth } from '../context/AuthContext';
import { userService } from '../services/userService';

export default function ContactPage() {
  const { user, contributor } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || contributor?.name || '',
    email: user?.email || contributor?.email || '',
    topic: 'Booking & Payment Support',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState('');
  const [alert, setAlert] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || form.message.trim().length < 10) {
      setAlert({ type: 'danger', text: 'Please fill in your name, email, and at least 10 characters in your message.' });
      return;
    }
    setSubmitting(true);
    setAlert(null);
    try {
      const token = user?.token || contributor?.token || undefined;
      const res = await userService.submitContactInquiry(
        {
          name: form.name.trim(),
          email: form.email.trim(),
          topic: form.topic,
          message: form.message.trim(),
        },
        token
      );
      setSubmittedRef(res?.referenceNumber || 'INQ-SAVED');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to submit your inquiry right now. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-light min-vh-100 d-flex flex-column">
      <PublicNavbar />

      <main className="container py-5 flex-grow-1">
        <div className="row g-4 align-items-start">
          <div className="col-lg-5">
            <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2 mb-3">
              Traveler & Contributor Support
            </span>
            <h1 className="fw-bold mb-3">Contact TravelAI</h1>
            <p className="text-muted mb-4">
              Questions about an upcoming departure, refund status, or becoming a verified destination contributor? Reach our team anytime.
            </p>

            <div className="d-flex flex-column gap-3">
              <div className="bg-white rounded-4 border p-3 d-flex align-items-center gap-3">
                <span className="bg-primary-subtle text-primary rounded-3 p-3">
                  <i className="fa-solid fa-headset" />
                </span>
                <div>
                  <div className="fw-bold small">Booking & Refund Desk</div>
                  <div className="text-muted small">Track live bookings & refunds directly from Bookings & Payments</div>
                </div>
              </div>
              <div className="bg-white rounded-4 border p-3 d-flex align-items-center gap-3">
                <span className="bg-primary-subtle text-primary rounded-3 p-3">
                  <i className="fa-solid fa-compass-drafting" />
                </span>
                <div>
                  <div className="fw-bold small">Contributor Onboarding</div>
                  <div className="text-muted small">
                    <Link to="/register?role=contributor">Register as a Contributor</Link> to submit destinations & packages
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="bg-white rounded-4 border p-4 p-lg-5 shadow-sm">
              <h4 className="fw-bold mb-3">Send Us a Message</h4>
              <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

              {submittedRef ? (
                <div className="text-center py-4">
                  <i className="fa-solid fa-circle-check text-success fa-3x mb-3" />
                  <h5 className="fw-bold">Inquiry Submitted</h5>
                  <p className="text-muted mb-2">
                    Thank you, {form.name}. Your inquiry has been saved under reference{' '}
                    <span className="fw-bold text-primary">{submittedRef}</span>.
                  </p>
                  <p className="text-muted small mb-4">
                    Our admin team has been notified. For existing reservations, you can also check real-time status in your dashboard.
                  </p>
                  <div className="d-flex justify-content-center gap-2 flex-wrap">
                    <button
                      type="button"
                      className="btn btn-outline-primary rounded-pill px-4"
                      onClick={() => {
                        setSubmittedRef('');
                        setForm((p) => ({ ...p, message: '' }));
                      }}
                    >
                      Send Another Message
                    </button>
                    <Link to="/destinations" className="btn btn-primary rounded-pill px-4">
                      Explore Destinations
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Full Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={form.name}
                        onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-semibold">Email Address</label>
                      <input
                        type="email"
                        className="form-control"
                        value={form.email}
                        onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Topic</label>
                      <select
                        className="form-select"
                        value={form.topic}
                        onChange={(e) => setForm((p) => ({ ...p, topic: e.target.value }))}
                      >
                        <option value="Booking & Payment Support">Booking & Payment Support</option>
                        <option value="Cancellation & Refund Inquiry">Cancellation & Refund Inquiry</option>
                        <option value="Contributor Submissions">Contributor Submissions</option>
                        <option value="General Feedback">General Feedback</option>
                      </select>
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Message</label>
                      <textarea
                        className="form-control"
                        rows={4}
                        placeholder="Describe how our support team can help..."
                        value={form.message}
                        onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="col-12">
                      <button type="submit" className="btn btn-primary rounded-pill px-4 fw-semibold" disabled={submitting}>
                        {submitting ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin me-2" /> Submitting...
                          </>
                        ) : (
                          'Submit Inquiry'
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
