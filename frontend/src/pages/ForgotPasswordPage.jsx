import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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

export default function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isAdminPortal = (searchParams.get('portal') || '').toLowerCase() === 'admin';
  const backLoginPath = isAdminPortal ? '/admin/login' : '/login';

  const [step, setStep] = useState(1); // 1: email, 2: verify OTP, 3: new password, 4: success
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (resendSeconds <= 0) return undefined;
    const timer = setInterval(() => {
      setResendSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const requestOtp = async (cleanEmail) => {
    setLoading(true);
    setAlert(null);
    try {
      const data = await authService.forgotPassword(cleanEmail);
      setEmail(cleanEmail);
      setStep(2);
      setResendSeconds(60);
      setAlert({
        type: 'success',
        text:
          data?.message ||
          'If an account exists with this email address, you will receive a verification code.',
      });
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Unable to process password reset request. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAlert({ type: 'danger', text: 'Please enter a valid registered email address.' });
      return;
    }
    await requestOtp(cleanEmail);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setAlert({ type: 'danger', text: 'Please enter the 6-digit verification code sent to your email.' });
      return;
    }
    setLoading(true);
    setAlert(null);
    try {
      await authService.validateOtp(email, cleanOtp);
      setStep(3);
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Invalid or expired verification code. Please try again or request a new code.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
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
      await authService.resetPassword({
        email,
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      });
      setStep(4);
      setTimeout(() => navigate(backLoginPath, { replace: true }), 1800);
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Unable to reset password. Your code may have expired.',
      });
    } finally {
      setLoading(false);
    }
  };

  const strength = evaluateStrength(newPassword);

  return (
    <div className={`auth-page-wrapper ${isAdminPortal ? 'theme-admin' : ''}`}>
      <div className="card border-0 shadow-lg rounded-4 p-4 p-md-5 text-dark" style={{ maxWidth: 480, width: '100%' }}>
        <div className="text-center mb-4">
          <div
            className="mx-auto mb-3 d-flex align-items-center justify-content-center text-white"
            style={{
              width: 68,
              height: 68,
              borderRadius: '20px',
              background: isAdminPortal
                ? 'linear-gradient(135deg, #0f172a, #0f766e)'
                : 'linear-gradient(135deg, #0062ff, #00c6ff)',
              fontSize: 28,
            }}
          >
            <i className={`fa-solid ${step === 4 ? 'fa-circle-check' : step === 2 ? 'fa-envelope-open-text' : 'fa-key'}`} />
          </div>
          <h3 className="fw-bold mb-1">Forgot Password</h3>
          <p className="text-muted small mb-0">
            {step === 1 && 'Enter your registered email to receive a 6-digit verification code'}
            {step === 2 && `Enter the 6-digit code sent to ${email}`}
            {step === 3 && 'Choose a strong new password for your account'}
            {step === 4 && 'Your password has been updated successfully'}
          </p>
        </div>

        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        {step === 1 && (
          <form onSubmit={handleRequestOtp} noValidate>
            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="forgotEmail">
                Registered Email Address
              </label>
              <input
                id="forgotEmail"
                type="email"
                className="form-control form-control-lg rounded-3"
                placeholder={isAdminPortal ? 'admin@travelai.com' : 'you@example.com'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <button type="submit" className="btn btn-auth-submit" disabled={loading}>
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin me-2" /> Sending Verification Code...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-paper-plane me-2" /> Send Verification Code
                </>
              )}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} noValidate>
            <div className="mb-3">
              <label className="form-label fw-semibold" htmlFor="otpInput">
                6-Digit Verification Code
              </label>
              <input
                id="otpInput"
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="form-control form-control-lg rounded-3 text-center fw-bold"
                style={{ letterSpacing: '6px' }}
                placeholder="000000"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
              />
              <small className="text-muted d-block mt-1">
                Code expires in 15 minutes and can only be used once.
              </small>
            </div>

            <button type="submit" className="btn btn-auth-submit mb-3" disabled={loading}>
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin me-2" /> Verifying Code...
                </>
              ) : (
                'Verify Code'
              )}
            </button>

            <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-link btn-sm text-decoration-none p-0"
                onClick={() => {
                  setStep(1);
                  setOtp('');
                  setAlert(null);
                }}
              >
                <i className="fa-solid fa-arrow-left me-1" /> Change Email
              </button>

              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-pill px-3"
                disabled={resendSeconds > 0 || loading}
                onClick={() => requestOtp(email)}
              >
                {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend Code'}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword} noValidate>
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

            <button type="submit" className="btn btn-auth-submit" disabled={loading}>
              {loading ? 'Resetting Password...' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="text-center py-2">
            <div className="alert alert-success small mb-3">
              Your password has been reset successfully. Redirecting to login...
            </div>
            <Link to={backLoginPath} className="btn btn-primary rounded-pill px-4">
              {isAdminPortal ? 'Proceed to Admin Login' : 'Proceed to Login'}
            </Link>
          </div>
        )}

        <div className="text-center mt-4 pt-3 border-top d-flex justify-content-center gap-3 flex-wrap">
          <Link to={backLoginPath} className="small text-decoration-none fw-semibold">
            {isAdminPortal ? 'Back to Admin Login' : 'Back to Login'}
          </Link>
          <Link to="/" className="small text-muted text-decoration-none">
            Home Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
