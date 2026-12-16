import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import AlertBanner from '../components/AlertBanner';
import GoogleSignInButton from '../components/GoogleSignInButton';
import '../styles/auth.css';

const ROLE_CONFIG = {
  USER: {
    tabLabel: 'Traveler',
    icon: 'fa-user',
    heading: 'Welcome Back',
    subtitle: 'Sign in to explore destinations, track trips, and manage bookings.',
    heroTitle: 'Discover Your Next Dream Destination',
    heroDesc:
      'Access curated destinations, personalized trip recommendations, live package availability, and secure Razorpay reservations.',
    emailLabel: 'Email Address',
    emailPlaceholder: 'traveler@example.com',
    buttonText: 'Login as Traveler',
    badgeClass: 'user',
    submitClass: '',
    features: [
      { icon: 'fa-wand-magic-sparkles', title: 'Tailored Trip Matches', text: 'Weighted by budget, season & duration' },
      { icon: 'fa-ticket', title: 'Instant Package Booking', text: 'Live departure seats & verified checkout' },
    ],
  },
  CONTRIBUTOR: {
    tabLabel: 'Contributor',
    icon: 'fa-compass',
    heading: 'Contributor Portal',
    subtitle: 'Submit destinations, craft travel packages, and track approvals.',
    heroTitle: 'Share Curated Places & Packages',
    heroDesc:
      'Publish multi-image destinations, design day-by-day package itineraries, set departure capacities, and review admin feedback.',
    emailLabel: 'Contributor Email',
    emailPlaceholder: 'contributor@example.com',
    buttonText: 'Login as Contributor',
    badgeClass: 'contributor',
    submitClass: 'contributor-submit',
    features: [
      { icon: 'fa-map-location-dot', title: 'Destination Submissions', text: 'Upload galleries, coordinates & attractions' },
      { icon: 'fa-clipboard-check', title: 'Approval Tracking', text: 'Transparent status & admin review notes' },
    ],
  },
  ADMIN: {
    tabLabel: 'Admin',
    icon: 'fa-shield-halved',
    heading: 'Admin Portal',
    subtitle: 'Secure administrator access',
    heroTitle: 'Enterprise Platform Administration',
    heroDesc:
      'Review contributor submissions, oversee traveler and contributor accounts, monitor payment captures, and process refunds.',
    emailLabel: 'Admin Email or Username',
    emailPlaceholder: 'admin@travelai.com',
    buttonText: 'Login as Admin',
    badgeClass: 'admin',
    submitClass: 'admin-submit',
    features: [
      { icon: 'fa-list-check', title: 'Approval Governance', text: 'Verify destinations & packages before publishing' },
      { icon: 'fa-chart-line', title: 'Live Revenue & Refunds', text: 'Real-time analytics, payments & booking control' },
    ],
  },
};

export default function LoginPage({ defaultRole = 'USER' }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginUserSession, loginContributorSession, loginAdminSession } = useAuth();

  const urlRole = (searchParams.get('role') || defaultRole).toUpperCase();
  const initialRole =
    urlRole === 'ADMIN' ? 'ADMIN' : urlRole === 'CONTRIBUTOR' ? 'CONTRIBUTOR' : 'USER';
  const redirectTarget = searchParams.get('redirect');
  const msgParam = searchParams.get('msg');

  const [role, setRole] = useState(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(
    msgParam === 'auth_required'
      ? { type: 'warning', text: 'Please sign in to access this page.' }
      : null
  );

  useEffect(() => {
    const paramRole = (searchParams.get('role') || '').toUpperCase();
    if (paramRole === 'ADMIN' || paramRole === 'CONTRIBUTOR' || paramRole === 'USER') {
      setRole(paramRole);
    }
  }, [searchParams]);

  const config = ROLE_CONFIG[role] || ROLE_CONFIG.USER;
  const isAdmin = role === 'ADMIN';
  const isContributor = role === 'CONTRIBUTOR';

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setAlert(null);
  };

  const completeLoginNavigation = (data, fallbackEmail, successPrefix = '') => {
    if (!data?.token) {
      throw new Error('Authentication succeeded but token was missing.');
    }
    const resolvedRole = (data.role || '').toUpperCase();
    const prefix = successPrefix ? `${successPrefix} ` : '';

    if (resolvedRole === 'ROLE_ADMIN' || resolvedRole === 'ADMIN') {
      loginAdminSession(data, fallbackEmail);
      setAlert({ type: 'success', text: `${prefix}Admin login successful! Redirecting...` });
      navigate('/admin/dashboard', { replace: true });
    } else if (resolvedRole === 'ROLE_CONTRIBUTOR' || resolvedRole === 'CONTRIBUTOR') {
      loginContributorSession(data, fallbackEmail);
      setAlert({ type: 'success', text: `${prefix}Contributor login successful! Redirecting...` });
      navigate(
        redirectTarget && redirectTarget.startsWith('/contributor')
          ? redirectTarget
          : '/contributor/dashboard',
        { replace: true }
      );
    } else {
      loginUserSession(data, fallbackEmail);
      setAlert({
        type: 'success',
        text: data?.isNewUser
          ? 'Welcome to TravelAI! Your Google account has been created.'
          : `${prefix}Login successful! Welcome back.`,
      });
      const safeTravelerTarget =
        redirectTarget &&
        redirectTarget.startsWith('/') &&
        !redirectTarget.startsWith('/admin') &&
        !redirectTarget.startsWith('/contributor')
          ? redirectTarget
          : '/dashboard';
      navigate(safeTravelerTarget, { replace: true });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      setAlert({ type: 'danger', text: 'Email and password are required.' });
      return;
    }

    setLoading(true);
    setAlert(null);

    try {
      const data = await authService.login({
        email: trimmedEmail,
        password: trimmedPassword,
        role,
      });
      completeLoginNavigation(data, trimmedEmail);
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Invalid email or password.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = (data) => {
    setAlert(null);
    completeLoginNavigation(data, data?.email || '');
  };

  const handleGoogleError = (message) => {
    setAlert({
      type: 'danger',
      text: message || 'Google sign-in failed. Please try again.',
    });
  };

  return (
    <div className={`auth-page-wrapper ${isAdmin ? 'theme-admin' : ''}`}>
      <div className="auth-super-wrapper">
        <div
          className={`auth-container ${
            isAdmin ? 'mode-admin' : isContributor ? 'mode-contributor' : 'mode-user'
          }`}
        >
          {/* LEFT HERO PANE (Desktop) */}
          <div className="auth-hero-pane">
            <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
              <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none text-white">
                <div
                  className={`brand-pill-icon ${
                    isAdmin ? 'admin-mode' : isContributor ? 'contributor-mode' : ''
                  }`}
                >
                  <i className={`fa-solid ${isAdmin ? 'fa-shield-halved' : isContributor ? 'fa-compass' : 'fa-earth-americas'}`} />
                </div>
                <span className="fs-4 fw-bold">TravelAI</span>
              </Link>
              <span className="badge rounded-pill px-3 py-2 bg-white bg-opacity-10 text-white border border-white border-opacity-25">
                {isAdmin ? 'Enterprise Admin' : isContributor ? 'Creator Studio' : 'Travel Platform'}
              </span>
            </div>

            <div className="my-4">
              <h2 className="fw-bold mb-3 text-white" style={{ fontSize: '1.95rem', lineHeight: 1.25 }}>
                {config.heroTitle}
              </h2>
              <p className="text-white-50 mb-4" style={{ fontSize: '0.96rem', lineHeight: 1.6 }}>
                {config.heroDesc}
              </p>

              <div className="d-flex flex-column gap-3">
                {config.features.map((feat) => (
                  <div key={feat.title} className="auth-feature-card">
                    <i className={`fa-solid ${feat.icon} text-info fs-5`} />
                    <div>
                      <div className="fw-bold small text-white">{feat.title}</div>
                      <small className="text-white-50">{feat.text}</small>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="small">
              <Link to="/" className="text-info text-decoration-none fw-semibold">
                <i className="fa-solid fa-arrow-left me-1" /> Back to Home
              </Link>
            </div>
          </div>

          {/* RIGHT FORM PANE */}
          <div className="auth-form-pane">
            {/* Compact header visible on tablet/mobile */}
            <div className="auth-mobile-brand">
              <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none text-dark">
                <span
                  className={`brand-pill-icon ${
                    isAdmin ? 'admin-mode' : isContributor ? 'contributor-mode' : ''
                  }`}
                  style={{ width: 36, height: 36, fontSize: 16 }}
                >
                  <i className={`fa-solid ${isAdmin ? 'fa-shield-halved' : isContributor ? 'fa-compass' : 'fa-earth-americas'}`} />
                </span>
                <span className="fw-bold fs-5">TravelAI</span>
              </Link>
              <Link to="/" className="small text-muted text-decoration-none fw-semibold">
                <i className="fa-solid fa-house me-1" /> Home
              </Link>
            </div>

            {/* 3-ROLE SELECTOR */}
            <div className="role-switcher" role="tablist" aria-label="Select login role">
              <button
                type="button"
                role="tab"
                aria-selected={role === 'USER'}
                className={`role-switch-btn ${role === 'USER' ? 'active' : ''}`}
                onClick={() => handleRoleSwitch('USER')}
              >
                <i className="fa-solid fa-user" />
                <span>Traveler</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'CONTRIBUTOR'}
                className={`role-switch-btn ${role === 'CONTRIBUTOR' ? 'contributor-active' : ''}`}
                onClick={() => handleRoleSwitch('CONTRIBUTOR')}
              >
                <i className="fa-solid fa-compass" />
                <span>Contributor</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={role === 'ADMIN'}
                className={`role-switch-btn ${role === 'ADMIN' ? 'admin-active' : ''}`}
                onClick={() => handleRoleSwitch('ADMIN')}
              >
                <i className="fa-solid fa-shield-halved" />
                <span>Admin</span>
              </button>
            </div>

            {/* ROLE HEADING */}
            <div className="auth-portal-header">
              <div className={`auth-portal-badge ${config.badgeClass}`}>
                <i className={`fa-solid ${config.icon}`} />
              </div>
              <div>
                <h2 className="fw-bold mb-0 fs-3">{config.heading}</h2>
              </div>
            </div>
            <p className="text-muted small mb-4">{config.subtitle}</p>

            <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label htmlFor="loginEmail" className="form-label auth-input-label">
                  {config.emailLabel}
                </label>
                <input
                  id="loginEmail"
                  type="text"
                  className="form-control auth-input"
                  placeholder={config.emailPlaceholder}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label htmlFor="loginPassword" className="form-label auth-input-label mb-0">
                    Password
                  </label>
                  <Link to="/forgot-password" className="small text-decoration-none fw-semibold">
                    Forgot Password?
                  </Link>
                </div>
                <div className="input-group auth-password-group">
                  <input
                    id="loginPassword"
                    type={showPassword ? 'text' : 'password'}
                    className="form-control"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className={`btn btn-auth-submit mt-2 ${config.submitClass}`}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin me-2" />
                    Signing in...
                  </>
                ) : (
                  <>
                    <i className={`fa-solid ${config.icon} me-2`} />
                    {config.buttonText}
                  </>
                )}
              </button>
            </form>

            {role === 'USER' && (
              <div className="mt-3">
                <div className="d-flex align-items-center gap-2 my-3">
                  <hr className="flex-grow-1 m-0" />
                  <span className="small text-muted text-uppercase fw-semibold">or</span>
                  <hr className="flex-grow-1 m-0" />
                </div>
                <GoogleSignInButton
                  onSuccess={handleGoogleSuccess}
                  onError={handleGoogleError}
                  disabled={loading}
                  text="continue_with"
                />
              </div>
            )}

            {!isAdmin && (
              <div className="text-center mt-4 small">
                <span className="text-muted">Don&apos;t have an account? </span>
                <Link
                  to={isContributor ? '/register?role=contributor' : '/register'}
                  className="fw-bold text-decoration-none"
                >
                  Create {isContributor ? 'Contributor' : 'Traveler'} Account
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
