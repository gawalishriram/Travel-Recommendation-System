import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import AlertBanner from '../components/AlertBanner';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import '../styles/auth.css';

export default function ResetPasswordPage({ defaultPortal = '' }) {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();
  const portalParam = (searchParams.get('portal') || searchParams.get('role') || defaultPortal).toLowerCase();
  const isAdminPortal = portalParam === 'admin';
  const isContributorPortal = portalParam === 'contributor';

  const backLoginPath = isAdminPortal
    ? '/admin/login'
    : isContributorPortal
    ? '/login?role=contributor'
    : '/login';
  const forgotPath = portalParam ? `/forgot-password?portal=${portalParam}` : '/forgot-password';
  const submitClass = isAdminPortal
    ? 'admin-submit'
    : isContributorPortal
    ? 'contributor-submit'
    : '';

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    if (!token) {
      setTokenValid(false);
      setChecking(false);
      return;
    }
    authService
      .validateResetToken(token)
      .then((res) => {
        if (active) setTokenValid(Boolean(res?.valid));
      })
      .catch(() => {
        if (active) setTokenValid(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);
    if (newPassword.length < 6) {
      setAlert({ type: 'danger', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setAlert({ type: 'danger', text: 'Passwords do not match.' });
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword({ token, newPassword, confirmPassword });
      setDone(true);
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to reset password. The link may have expired.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className={`auth-page-wrapper ${
        isAdminPortal ? 'theme-admin' : isContributorPortal ? 'theme-contributor' : ''
      }`}
    >
      <div className="card border-0 shadow-lg rounded-4 auth-card text-dark">
        <div className="card-body p-4 p-md-5 auth-card-body">
          <div className="text-center mb-4">
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center text-white"
              style={{
                width: 60,
                height: 60,
                borderRadius: '18px',
                background: isAdminPortal
                  ? 'linear-gradient(135deg, #0f172a, #0f766e)'
                  : isContributorPortal
                  ? 'linear-gradient(135deg, #0284c7, #0d9488)'
                  : 'linear-gradient(135deg, #0062ff, #00c6ff)',
                fontSize: 24,
              }}
            >
              <i className={`fa-solid ${done ? 'fa-circle-check' : 'fa-shield-halved'}`} />
            </div>
            <h4 className="fw-bold mb-1">
              {isAdminPortal ? 'Admin Password Reset' : isContributorPortal ? 'Contributor Password Reset' : 'Reset Your Password'}
            </h4>
            <p className="text-muted small mb-0">TravelAI Account Recovery</p>
          </div>

          {checking ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" />
              <p className="text-muted small mt-2 mb-0">Validating reset link...</p>
            </div>
          ) : !tokenValid ? (
            <div className="text-center">
              <div className="alert alert-danger small" role="alert">
                This password reset link is invalid or has expired.
              </div>
              <Link to={forgotPath} className="btn btn-primary rounded-pill px-4 auth-mobile-full">
                Request a New Reset Link
              </Link>
            </div>
          ) : done ? (
            <div className="text-center">
              <div className="alert alert-success small" role="alert">
                Your password has been reset successfully. You can now sign in with your new password.
              </div>
              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <Link to={backLoginPath} className="btn btn-primary rounded-pill px-4 auth-mobile-full">
                  {isAdminPortal ? 'Proceed to Admin Login' : isContributorPortal ? 'Proceed to Contributor Login' : 'Proceed to Login'}
                </Link>
              </div>
            </div>
          ) : (
            <>
              <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />
              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <label className="form-label auth-input-label" htmlFor="newPass">
                    New Password
                  </label>
                  <div className="input-group auth-password-group">
                    <input
                      id="newPass"
                      type={showNew ? 'text' : 'password'}
                      className="form-control"
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      autoComplete="new-password"
                      required
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => setShowNew((v) => !v)}
                      aria-label={showNew ? 'Hide new password' : 'Show new password'}
                    >
                      <i className={`fa-solid ${showNew ? 'fa-eye-slash' : 'fa-eye'}`} />
                    </button>
                  </div>
                  <PasswordStrengthMeter password={newPassword} />
                </div>

                <div className="mb-3">
                  <label className="form-label auth-input-label" htmlFor="confirmPass">
                    Confirm New Password
                  </label>
                  <div className="input-group auth-password-group">
                    <input
                      id="confirmPass"
                      type={showConfirm ? 'text' : 'password'}
                      className="form-control"
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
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
                  {confirmPassword && confirmPassword !== newPassword && (
                    <small className="text-danger d-block mt-1">
                      Passwords do not match.
                    </small>
                  )}
                </div>

                <button
                  type="submit"
                  className={`btn btn-auth-submit ${submitClass}`}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" />
                      Resetting Password...
                    </>
                  ) : (
                    'Reset Password'
                  )}
                </button>
              </form>
            </>
          )}

          <div className="text-center mt-4 pt-3 border-top d-flex justify-content-center gap-3 flex-wrap">
            <Link to={backLoginPath} className="small text-muted text-decoration-none fw-semibold">
              {isAdminPortal ? 'Back to Admin Login' : isContributorPortal ? 'Back to Contributor Login' : 'Back to Login'}
            </Link>
            <Link to="/" className="small text-muted text-decoration-none">
              Home Portal
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
