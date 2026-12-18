import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import AlertBanner from '../components/AlertBanner';
import '../styles/auth.css';

function evaluateStrength(password) {
  if (!password) return { label: '', color: 'secondary', pct: 0 };
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) return { label: 'Weak (use 8+ chars with numbers & symbols)', color: 'danger', pct: 33 };
  if (score <= 3) return { label: 'Fair (add uppercase/symbols to strengthen)', color: 'warning', pct: 66 };
  return { label: 'Strong password', color: 'success', pct: 100 };
}

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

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

  const strength = evaluateStrength(newPassword);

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
    <div className="auth-page-wrapper">
      <div className="card border-0 shadow-lg rounded-4 text-dark" style={{ maxWidth: 460, width: '100%' }}>
        <div className="card-body p-4 p-md-5">
          <div className="text-center mb-4">
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center text-white"
              style={{
                width: 60,
                height: 60,
                borderRadius: '18px',
                background: 'linear-gradient(135deg, #0062ff, #00c6ff)',
                fontSize: 24,
              }}
            >
              <i className={`fa-solid ${done ? 'fa-circle-check' : 'fa-shield-halved'}`} />
            </div>
            <h4 className="fw-bold mb-1">Reset Your Password</h4>
            <p className="text-muted small mb-0">TravelAI Account Recovery</p>
          </div>

          {checking ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" />
              <p className="text-muted small mt-2 mb-0">Validating reset link...</p>
            </div>
          ) : !tokenValid ? (
            <div className="text-center">
              <div className="alert alert-danger small">
                This password reset link is invalid or has expired.
              </div>
              <Link to="/forgot-password" className="btn btn-primary rounded-pill px-4">
                Request a New Reset Link
              </Link>
            </div>
          ) : done ? (
            <div className="text-center">
              <div className="alert alert-success small">
                Your password has been reset successfully. You can now sign in with your new password.
              </div>
              <div className="d-flex justify-content-center gap-2 flex-wrap">
                <Link to="/login" className="btn btn-primary rounded-pill px-4">
                  Proceed to Login
                </Link>
              </div>
            </div>
          ) : (
            <>
              <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />
              <form onSubmit={handleSubmit} noValidate>
                <div className="mb-3">
                  <label className="form-label fw-semibold small" htmlFor="newPass">
                    New Password
                  </label>
                  <div className="input-group">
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
                  {newPassword && (
                    <div className="mt-2">
                      <div className="progress" style={{ height: 5 }}>
                        <div
                          className={`progress-bar bg-${strength.color}`}
                          style={{ width: `${strength.pct}%` }}
                        />
                      </div>
                      <small className={`text-${strength.color} d-block mt-1`}>
                        {strength.label}
                      </small>
                    </div>
                  )}
                </div>

                <div className="mb-3">
                  <label className="form-label fw-semibold small" htmlFor="confirmPass">
                    Confirm New Password
                  </label>
                  <div className="input-group">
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
                  className="btn btn-primary w-100 rounded-pill py-2 fw-semibold"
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

          <div className="text-center mt-4 pt-3 border-top">
            <Link to="/login" className="small text-muted text-decoration-none">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
