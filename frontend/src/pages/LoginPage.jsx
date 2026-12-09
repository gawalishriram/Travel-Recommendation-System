import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AlertBanner from '../components/AlertBanner';
import '../styles/auth.css';

export default function LoginPage({ defaultRole = 'USER' }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { loginUserSession, loginAdminSession } = useAuth();

  const urlRole = (searchParams.get('role') || defaultRole).toUpperCase();
  const initialRole = urlRole === 'ADMIN' ? 'ADMIN' : 'USER';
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
    const paramRole = searchParams.get('role');
    if (paramRole && paramRole.toUpperCase() === 'ADMIN') {
      setRole('ADMIN');
    }
  }, [searchParams]);

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setAlert(null);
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
      const endpoint = role === 'ADMIN' ? '/admin/login' : '/users/login';
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: { email: trimmedEmail, password: trimmedPassword },
      });

      if (!data?.token) {
        throw new Error('Authentication succeeded but token was missing.');
      }

      const resolvedRole = (data.role || role).toUpperCase();

      if (resolvedRole === 'ADMIN') {
        loginAdminSession(data, trimmedEmail);
        setAlert({ type: 'success', text: data.message || 'Admin Login Successful! Redirecting...' });
        setTimeout(() => {
          navigate('/admin/dashboard', { replace: true });
        }, 400);
      } else {
        loginUserSession(data, trimmedEmail);
        setAlert({ type: 'success', text: data.message || 'Login Successful! Welcome back.' });
        setTimeout(() => {
          navigate(redirectTarget && redirectTarget.startsWith('/') ? redirectTarget : '/dashboard', {
            replace: true,
          });
        }, 400);
      }
    } catch (err) {
      setAlert({
        type: 'danger',
        text:
          err.message ||
          (role === 'ADMIN' ? 'Invalid admin email or password.' : 'Invalid email or password.'),
      });
    } finally {
      setLoading(false);
    }
  };

  const isAdmin = role === 'ADMIN';

  return (
    <div className="auth-page-wrapper">
      <div className="auth-super-wrapper">
        <div className="auth-container">
          {/* LEFT HERO SHOWCASE */}
          <div className="auth-hero-pane">
            <div className="d-flex align-items-center justify-content-between gap-2 flex-wrap">
              <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none text-white">
                <div className={`brand-pill-icon ${isAdmin ? 'admin-mode' : ''}`}>
                  <i className={`fa-solid ${isAdmin ? 'fa-shield-halved' : 'fa-earth-americas'}`} />
                </div>
                <span className="fs-4 fw-bold">TravelAI</span>
              </Link>
              <span className="badge rounded-pill px-3 py-2 bg-success bg-opacity-25 text-info">
                <i className="fa-solid fa-circle me-1" style={{ fontSize: 8 }} /> Live AI Platform
              </span>
            </div>

            <div className="my-4">
              <h2 className="fw-bold display-6 mb-3 text-white">
                Explore the World with <span className="text-info">Intelligent Travel</span>
              </h2>
              <p className="text-white-50 mb-4">
                Sign in to access personalized AI trip recommendations, curated destination guides,
                instant reservations, and full travel analytics.
              </p>

              <div className="d-flex flex-column gap-3">
                <div className="p-3 rounded-4 bg-white bg-opacity-10 d-flex align-items-center gap-3">
                  <i className="fa-solid fa-wand-magic-sparkles text-info fs-5" />
                  <div>
                    <div className="fw-bold small text-white">AI-Powered Matching</div>
                    <small className="text-white-50">Tailored by budget, season & vibe</small>
                  </div>
                </div>
                <div className="p-3 rounded-4 bg-white bg-opacity-10 d-flex align-items-center gap-3">
                  <i className="fa-solid fa-ticket text-warning fs-5" />
                  <div>
                    <div className="fw-bold small text-white">Instant Boarding Passes</div>
                    <small className="text-white-50">Track and manage bookings effortlessly</small>
                  </div>
                </div>
              </div>
            </div>

            <div className="small text-white-50">
              <Link to="/" className="text-info text-decoration-none fw-semibold">
                <i className="fa-solid fa-arrow-left me-1" /> Back to Home Portal
              </Link>
            </div>
          </div>

          {/* RIGHT FORM PANE */}
          <div className="auth-form-pane">
            <div className="role-switcher">
              <button
                type="button"
                className={`role-switch-btn ${!isAdmin ? 'active' : ''}`}
                onClick={() => handleRoleSwitch('USER')}
              >
                <i className="fa-solid fa-user me-1" /> Traveler
              </button>
              <button
                type="button"
                className={`role-switch-btn ${isAdmin ? 'active admin-active' : ''}`}
                onClick={() => handleRoleSwitch('ADMIN')}
              >
                <i className="fa-solid fa-shield-halved me-1" /> Admin
              </button>
            </div>

            <h2 className="fw-bold mb-1">{isAdmin ? 'Admin Portal' : 'Welcome Back'}</h2>
            <p className="text-muted mb-4">
              {isAdmin
                ? 'Sign in with administrator credentials'
                : 'Login to explore your dream destinations'}
            </p>

            <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  <i className={`fa-solid ${isAdmin ? 'fa-shield-halved' : 'fa-envelope'} me-2 text-primary`} />
                  {isAdmin ? 'Admin Email or Username' : 'Email'}
                </label>
                <input
                  type="text"
                  className="form-control form-control-lg rounded-3"
                  placeholder={isAdmin ? 'Enter Admin Email or Username' : 'Enter your email address'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <label className="form-label fw-semibold mb-0">
                    <i className="fa-solid fa-lock me-2 text-primary" /> Password
                  </label>
                  {!isAdmin && (
                    <Link to="/forgot-password" className="small text-decoration-none fw-semibold">
                      Forgot Password?
                    </Link>
                  )}
                </div>
                <div className="input-group">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-control form-control-lg"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label="Toggle password visibility"
                  >
                    <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className={`btn btn-auth-submit mt-2 ${isAdmin ? 'admin-submit' : ''}`}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Authenticating...
                  </>
                ) : isAdmin ? (
                  <>
                    <i className="fa-solid fa-shield-halved me-2" /> Login as Admin
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-right-to-bracket me-2" /> Login as User
                  </>
                )}
              </button>
            </form>

            {!isAdmin && (
              <div className="text-center mt-4">
                <span className="text-muted">Don&apos;t have an account? </span>
                <Link to="/register" className="fw-bold text-decoration-none">
                  Create Account
                </Link>
              </div>
            )}

            <div className="text-center mt-3 d-lg-none">
              <Link to="/" className="small text-muted text-decoration-none">
                <i className="fa-solid fa-arrow-left me-1" /> Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
