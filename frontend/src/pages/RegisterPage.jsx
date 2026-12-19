import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import AlertBanner from '../components/AlertBanner';
import GoogleSignInButton from '../components/GoogleSignInButton';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import '../styles/auth.css';

const DISPOSABLE_EMAIL_DOMAINS = [
  'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'mailinator.com',
  'yopmail.com', 'trashmail.com', 'fake.com', 'test.com', 'example.com',
  'dispostable.com', 'fakemailgenerator.com', 'throwawaymail.com', 'sharklasers.com',
  'getairmail.com', 'maildrop.cc', 'temp-mail.org', 'inboxbear.com', 'mytemp.email',
  'mytempmail.com', 'nada.ltd', 'mohmal.com', 'crazymailing.com', 'abc.com', 'xyz.com',
];

function validateGenuineEmail(email) {
  if (!email) return { valid: false, reason: 'Email is required.' };
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(email)) {
    return { valid: false, reason: 'Please enter a valid email format.' };
  }
  const [localPart, domainRaw] = email.split('@');
  const domain = domainRaw.toLowerCase();
  if (localPart.length < 2) {
    return { valid: false, reason: 'Email prefix is too short.' };
  }
  if (DISPOSABLE_EMAIL_DOMAINS.includes(domain)) {
    return { valid: false, reason: 'Disposable email services are not allowed.' };
  }
  return { valid: true };
}

export default function RegisterPage({ defaultRole = 'USER' }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginUserSession, loginContributorSession } = useAuth();
  const paramRole = (searchParams.get('role') || defaultRole).toUpperCase();
  const initialRole = paramRole === 'CONTRIBUTOR' ? 'CONTRIBUTOR' : 'USER';

  const [accountRole, setAccountRole] = useState(initialRole);
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    gender: '',
    password: '',
    confirmPassword: '',
    address: '',
    organizationName: '',
    bio: '',
  });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    const param = (searchParams.get('role') || defaultRole).toUpperCase();
    if (param === 'CONTRIBUTOR') setAccountRole('CONTRIBUTOR');
    else if (param === 'USER') setAccountRole('USER');
  }, [searchParams, defaultRole]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const isContributor = accountRole === 'CONTRIBUTOR';

  const handleSubmit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    const mobile = form.mobile.trim();
    const address = form.address.trim();

    if (name.length < 3) {
      setAlert({ type: 'danger', text: 'Name must contain at least 3 characters.' });
      return;
    }
    const emailCheck = validateGenuineEmail(email);
    if (!emailCheck.valid) {
      setAlert({ type: 'danger', text: emailCheck.reason });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      setAlert({ type: 'danger', text: 'Enter a valid 10-digit Indian mobile number.' });
      return;
    }
    if (!form.gender) {
      setAlert({ type: 'danger', text: 'Please select gender.' });
      return;
    }
    if (form.password.length < 6) {
      setAlert({ type: 'danger', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (form.password !== form.confirmPassword) {
      setAlert({ type: 'danger', text: 'Passwords do not match.' });
      return;
    }
    if (!address) {
      setAlert({ type: 'danger', text: 'Address is required.' });
      return;
    }
    if (!acceptedTerms) {
      setAlert({ type: 'danger', text: 'Please agree to the Terms of Service and Privacy Policy to continue.' });
      return;
    }

    setLoading(true);
    setAlert(null);

    try {
      const body = {
        name,
        email,
        mobile,
        gender: form.gender,
        password: form.password,
        address,
        ...(isContributor
          ? {
              organizationName: form.organizationName.trim() || undefined,
              bio: form.bio.trim() || undefined,
            }
          : {}),
      };

      const data = isContributor
        ? await authService.registerContributor(body)
        : await authService.registerTraveler(body);
      setAlert({
        type: 'success',
        text: data?.message || 'Registration successful! Redirecting to login...',
      });
      const nextLogin = isContributor ? '/login?role=contributor' : '/login';
      setTimeout(() => navigate(nextLogin, { replace: true }), 1100);
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Registration failed. Please check your details.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`register-bg-wrapper ${isContributor ? 'theme-contributor' : ''}`}>
      <div className="register-glass-box">
        <div className={`register-logo-circle ${isContributor ? 'contributor' : ''}`}>
          <i className={`fa-solid ${isContributor ? 'fa-compass-drafting' : 'fa-user-plus'}`} />
        </div>
        <h2 className="text-center fw-bold mt-3 mb-2">
          {isContributor ? 'Become a Destination Contributor' : 'Create Traveler Account'}
        </h2>
        <p className="text-center text-muted small mb-3">
          {isContributor
            ? 'Submit destinations and craft curated packages for approval.'
            : 'Discover destinations, save wishlists, and book verified packages.'}
        </p>

        <div className="role-switcher mb-3" role="tablist" aria-label="Select registration role">
          <button
            type="button"
            role="tab"
            aria-selected={!isContributor}
            className={`role-switch-btn ${!isContributor ? 'active' : ''}`}
            onClick={() => {
              setAccountRole('USER');
              setAlert(null);
            }}
          >
            <i className="fa-solid fa-user" />
            <span>Traveler</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isContributor}
            className={`role-switch-btn ${isContributor ? 'contributor-active' : ''}`}
            onClick={() => {
              setAccountRole('CONTRIBUTOR');
              setAlert(null);
            }}
          >
            <i className="fa-solid fa-compass-drafting" />
            <span>Contributor</span>
          </button>
        </div>

        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        <form onSubmit={handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label className="form-label auth-input-label" htmlFor="regName">
                Full Name
              </label>
              <input
                id="regName"
                type="text"
                className="form-control auth-input"
                placeholder="John Doe"
                value={form.name}
                onChange={handleChange('name')}
                autoComplete="name"
                required
              />
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label auth-input-label" htmlFor="regEmail">
                Email Address
              </label>
              <input
                id="regEmail"
                type="email"
                className="form-control auth-input"
                placeholder="you@gmail.com"
                value={form.email}
                onChange={handleChange('email')}
                autoComplete="email"
                required
              />
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label auth-input-label" htmlFor="regMobile">
                Mobile Number
              </label>
              <input
                id="regMobile"
                type="tel"
                inputMode="numeric"
                className="form-control auth-input"
                placeholder="10-digit mobile"
                value={form.mobile}
                onChange={handleChange('mobile')}
                autoComplete="tel"
                required
              />
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label auth-input-label" htmlFor="regGender">
                Gender
              </label>
              <select
                id="regGender"
                className="form-select auth-input"
                value={form.gender}
                onChange={handleChange('gender')}
                required
              >
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label auth-input-label" htmlFor="regPassword">
                Password
              </label>
              <div className="input-group auth-password-group">
                <input
                  id="regPassword"
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={handleChange('password')}
                  autoComplete="new-password"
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
              <PasswordStrengthMeter password={form.password} />
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label auth-input-label" htmlFor="regConfirmPassword">
                Confirm Password
              </label>
              <div className="input-group auth-password-group">
                <input
                  id="regConfirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange('confirmPassword')}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                >
                  <i className={`fa-solid ${showConfirm ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
              {form.confirmPassword && form.confirmPassword !== form.password && (
                <small className="text-danger d-block mt-1">
                  Passwords do not match.
                </small>
              )}
            </div>

            <div className="col-12">
              <label className="form-label auth-input-label" htmlFor="regAddress">
                Address
              </label>
              <input
                id="regAddress"
                type="text"
                className="form-control auth-input"
                placeholder="City, State"
                value={form.address}
                onChange={handleChange('address')}
                autoComplete="street-address"
                required
              />
            </div>

            {isContributor && (
              <>
                <div className="col-12 col-md-6">
                  <label className="form-label auth-input-label" htmlFor="regOrg">
                    Travel Agency / Brand (Optional)
                  </label>
                  <input
                    id="regOrg"
                    type="text"
                    className="form-control auth-input"
                    placeholder="e.g. Himalayan Trails Co."
                    value={form.organizationName}
                    onChange={handleChange('organizationName')}
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label auth-input-label" htmlFor="regBio">
                    Short Bio (Optional)
                  </label>
                  <input
                    id="regBio"
                    type="text"
                    className="form-control auth-input"
                    placeholder="Destination specialist in..."
                    value={form.bio}
                    onChange={handleChange('bio')}
                  />
                </div>
              </>
            )}

            <div className="col-12">
              <div className="form-check d-flex align-items-start gap-2">
                <input
                  id="acceptTerms"
                  type="checkbox"
                  className="form-check-input mt-1 flex-shrink-0"
                  style={{ width: 18, height: 18, marginLeft: 0 }}
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                />
                <label className="form-check-label small text-muted" htmlFor="acceptTerms">
                  I agree to the{' '}
                  <Link to="/about" className="text-decoration-none fw-semibold">
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link to="/contact" className="text-decoration-none fw-semibold">
                    Privacy Policy
                  </Link>{' '}
                  for using TravelAI.
                </label>
              </div>
            </div>
          </div>

          <button
            type="submit"
            className={`btn btn-auth-submit mt-4 w-100 ${isContributor ? 'contributor-submit' : ''}`}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" />
                Creating account...
              </>
            ) : isContributor ? (
              'Register as Contributor'
            ) : (
              'Create Traveler Account'
            )}
          </button>
        </form>

        {!isContributor && (
          <div className="mt-3">
            <div className="d-flex align-items-center gap-2 my-3">
              <hr className="flex-grow-1 m-0" />
              <span className="small text-muted text-uppercase fw-semibold">or</span>
              <hr className="flex-grow-1 m-0" />
            </div>
            <GoogleSignInButton
              text="signup_with"
              disabled={loading}
              onSuccess={(data) => {
                const resolvedRole = (data?.role || '').toUpperCase();
                if (resolvedRole === 'ROLE_CONTRIBUTOR' || resolvedRole === 'CONTRIBUTOR') {
                  loginContributorSession(data, data?.email || '');
                  navigate('/contributor/dashboard', { replace: true });
                } else {
                  loginUserSession(data, data?.email || '');
                  navigate('/dashboard', { replace: true });
                }
              }}
              onError={(msg) => setAlert({ type: 'danger', text: msg || 'Google sign-up failed.' })}
            />
          </div>
        )}

        <div className="text-center mt-4 small d-flex justify-content-center flex-wrap gap-1">
          <span className="text-muted">Already have an account?</span>
          <Link to={isContributor ? '/login?role=contributor' : '/login'} className="fw-bold text-decoration-none">
            Sign In
          </Link>
        </div>
        <div className="text-center mt-2">
          <Link to="/" className="small text-muted text-decoration-none">
            <i className="fa-solid fa-arrow-left me-1" /> Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
