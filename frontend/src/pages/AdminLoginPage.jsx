import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import { useAuth } from '../context/AuthContext';
import AlertBanner from '../components/AlertBanner';
import '../styles/auth.css';

export default function AdminLoginPage() {
  const { isAdminAuthenticated, loginAdminSession } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const redirectTarget = searchParams.get('redirect');
  const msgParam = searchParams.get('msg');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(
    msgParam === 'auth_required'
      ? { type: 'warning', text: 'Please sign in as an administrator to access that page.' }
      : null
  );

  if (isAdminAuthenticated) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAlert({ type: 'danger', text: 'Please enter a valid administrator email address.' });
      return;
    }
    if (!password || password.length < 6) {
      setAlert({ type: 'danger', text: 'Please enter your administrator password (at least 6 characters).' });
      return;
    }

    setLoading(true);
    setAlert(null);
    try {
      const data = await authService.adminLogin(trimmedEmail, password);
      if (!data?.token) {
        throw new Error('Authentication succeeded but token was missing.');
      }
      loginAdminSession(
        {
          userId: data.adminId ?? data.userId,
          email: data.email || trimmedEmail,
          role: data.role || 'ROLE_ADMIN',
          token: data.token,
        },
        trimmedEmail
      );
      const safeTarget =
        redirectTarget && redirectTarget.startsWith('/admin') && redirectTarget !== '/admin/login'
          ? redirectTarget
          : '/admin/dashboard';
      navigate(safeTarget, { replace: true });
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Invalid administrator credentials or unauthorized account.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-wrapper theme-admin">
      <div className="card border-0 shadow-lg rounded-4 auth-card text-dark">
        <div className="card-body p-4 p-md-5 auth-card-body">
          <div className="text-center mb-4">
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
              style={{ width: 60, height: 60, background: 'rgba(15, 118, 110, 0.12)', color: '#0f766e' }}
            >
              <i className="fa-solid fa-shield-halved fs-3" />
            </div>
            <h4 className="fw-bold mb-1">TravelAI Admin Portal</h4>
            <p className="text-muted small mb-0">
              Restricted to authorized platform administrators
            </p>
          </div>

          <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label className="form-label auth-input-label" htmlFor="adminEmail">
                Administrator Email
              </label>
              <div className="input-group auth-icon-group">
                <span className="input-group-text bg-light">
                  <i className="fa-solid fa-envelope text-muted" />
                </span>
                <input
                  id="adminEmail"
                  type="email"
                  className="form-control"
                  placeholder="admin@travelai.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="mb-3">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-1">
                <label className="form-label auth-input-label mb-0" htmlFor="adminPassword">
                  Password
                </label>
                <Link to="/forgot-password?portal=admin" className="small text-decoration-none fw-semibold">
                  Forgot password?
                </Link>
              </div>
              <div className="input-group auth-icon-group">
                <span className="input-group-text bg-light">
                  <i className="fa-solid fa-lock text-muted" />
                </span>
                <input
                  id="adminPassword"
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
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-auth-submit admin-submit mt-2"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner-border spinner-border-sm me-2" />
                  Authenticating...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-right-to-bracket me-2" />
                  Sign In to Admin Console
                </>
              )}
            </button>
          </form>

          <hr className="my-4" />

          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 small text-muted">
            <Link to="/login" className="text-decoration-none fw-semibold">
              <i className="fa-solid fa-arrow-left me-1" />
              Traveler / Contributor Login
            </Link>
            <span>
              <i className="fa-solid fa-lock me-1 text-success" />
              JWT Protected
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
