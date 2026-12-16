import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import AlertBanner from '../components/AlertBanner';
import GoogleSignInButton from '../components/GoogleSignInButton';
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

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginUserSession, loginContributorSession } = useAuth();
  const initialRole =
    (searchParams.get('role') || '').toUpperCase() === 'CONTRIBUTOR' ? 'CONTRIBUTOR' : 'USER';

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
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    const param = (searchParams.get('role') || '').toUpperCase();
    if (param === 'CONTRIBUTOR') setAccountRole('CONTRIBUTOR');
    else if (param === 'USER') setAccountRole('USER');
  }, [searchParams]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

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
        ...(accountRole === 'CONTRIBUTOR'
          ? {
              organizationName: form.organizationName.trim() || undefined,
              bio: form.bio.trim() || undefined,
            }
          : {}),
      };

      const data =
        accountRole === 'CONTRIBUTOR'
          ? await authService.registerContributor(body)
          : await authService.registerTraveler(body);
      setAlert({
        type: 'success',
        text: data?.message || 'Registration successful! Redirecting to login...',
      });
      const nextLogin = accountRole === 'CONTRIBUTOR' ? '/login?role=contributor' : '/login';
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
    <div className="register-bg-wrapper">
      <div className="register-glass-box">
        <div className="register-logo-circle">
          <i className={`fa-solid ${accountRole === 'CONTRIBUTOR' ? 'fa-compass-drafting' : 'fa-user-plus'}`} />
        </div>
        <h2 className="text-center fw-bold mt-3 mb-2">
          {accountRole === 'CONTRIBUTOR' ? 'Become a Destination Contributor' : 'Create Traveler Account'}
        </h2>
        <p className="text-center text-muted small mb-3">
          {accountRole === 'CONTRIBUTOR'
            ? 'Submit destinations and craft curated packages for approval.'
            : 'Discover destinations, save wishlists, and book verified packages.'}
        </p>

        <div className="role-switcher mb-3">
          <button
            type="button"
            className={`role-switch-btn ${accountRole === 'USER' ? 'active' : ''}`}
            onClick={() => {
              setAccountRole('USER');
              setAlert(null);
            }}
          >
            <i className="fa-solid fa-user me-1" /> Traveler
          </button>
          <button
            type="button"
            className={`role-switch-btn ${accountRole === 'CONTRIBUTOR' ? 'active' : ''}`}
            onClick={() => {
              setAccountRole('CONTRIBUTOR');
              setAlert(null);
            }}
          >
            <i className="fa-solid fa-compass-drafting me-1" /> Destination Contributor
          </button>
        </div>

        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold small">Full Name</label>
              <input
                type="text"
                className="form-control rounded-3"
                placeholder="John Doe"
                value={form.name}
                onChange={handleChange('name')}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold small">Email Address</label>
              <input
                type="email"
                className="form-control rounded-3"
                placeholder="you@gmail.com"
                value={form.email}
                onChange={handleChange('email')}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold small">Mobile Number</label>
              <input
                type="tel"
                className="form-control rounded-3"
                placeholder="10-digit mobile"
                value={form.mobile}
                onChange={handleChange('mobile')}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold small">Gender</label>
              <select className="form-select rounded-3" value={form.gender} onChange={handleChange('gender')} required>
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold small">Password</label>
              <div className="input-group">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Min 6 characters"
                  value={form.password}
                  onChange={handleChange('password')}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowPassword((v) => !v)}
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold small">Confirm Password</label>
              <div className="input-group">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  className="form-control"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange('confirmPassword')}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  <i className={`fa-solid ${showConfirm ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold small">Address</label>
              <input
                type="text"
                className="form-control rounded-3"
                placeholder="City, State"
                value={form.address}
                onChange={handleChange('address')}
                required
              />
            </div>

            {accountRole === 'CONTRIBUTOR' && (
              <>
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Travel Agency / Brand (Optional)</label>
                  <input
                    type="text"
                    className="form-control rounded-3"
                    placeholder="e.g. Himalayan Trails Co."
                    value={form.organizationName}
                    onChange={handleChange('organizationName')}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label fw-semibold small">Short Bio (Optional)</label>
                  <input
                    type="text"
                    className="form-control rounded-3"
                    placeholder="Destination specialist in..."
                    value={form.bio}
                    onChange={handleChange('bio')}
                  />
                </div>
              </>
            )}
          </div>

          <button type="submit" className="btn btn-auth-submit mt-4 w-100" disabled={loading}>
            {loading
              ? 'Creating account...'
              : accountRole === 'CONTRIBUTOR'
              ? 'Register as Contributor'
              : 'Create Traveler Account'}
          </button>
        </form>

        {accountRole === 'USER' && (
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

        <div className="text-center mt-4 small">
          <span className="text-muted">Already have an account? </span>
          <Link to={accountRole === 'CONTRIBUTOR' ? '/login?role=contributor' : '/login'} className="fw-bold">
            Sign In
          </Link>
        </div>
        <div className="text-center mt-2">
          <Link to="/" className="small text-muted">
            <i className="fa-solid fa-arrow-left me-1" /> Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
