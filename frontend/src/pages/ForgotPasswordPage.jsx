import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authService } from '../services/authService';
import AlertBanner from '../components/AlertBanner';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import '../styles/auth.css';

function maskEmailAddress(rawEmail) {
  if (!rawEmail || !rawEmail.includes('@')) return '***';
  const [local, domain] = rawEmail.split('@', 2);
  if (local.length <= 2) return `${local.slice(0, 1)}***@${domain}`;
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(3, local.length - 2)))}@${domain}`;
}

export default function ForgotPasswordPage({ defaultPortal = '' }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const portalParam = (searchParams.get('portal') || searchParams.get('role') || defaultPortal).toLowerCase();
  const isAdminPortal = portalParam === 'admin';
  const isContributorPortal = portalParam === 'contributor';
  const backLoginPath = isAdminPortal
    ? '/admin/login'
    : isContributorPortal
    ? '/login?role=contributor'
    : '/login';
  const submitClass = isAdminPortal
    ? 'admin-submit'
    : isContributorPortal
    ? 'contributor-submit'
    : '';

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
                width: 64,
                height: 64,
                borderRadius: '18px',
                background: isAdminPortal
                  ? 'linear-gradient(135deg, #0f172a, #0f766e)'
                  : isContributorPortal
                  ? 'linear-gradient(135deg, #0284c7, #0d9488)'
                  : 'linear-gradient(135deg, #0062ff, #00c6ff)',
                fontSize: 26,
              }}
            >
              <i className={`fa-solid ${step === 4 ? 'fa-circle-check' : step === 2 ? 'fa-envelope-open-text' : 'fa-key'}`} />
            </div>
            <h3 className="fw-bold mb-1">
              {isAdminPortal ? 'Admin Password Recovery' : isContributorPortal ? 'Contributor Recovery' : 'Forgot Password'}
            </h3>
            <p className="text-muted small mb-0 text-break">
              {step === 1 && 'Enter your registered email to receive a 6-digit OTP'}
              {step === 2 && `Enter the 6-digit OTP sent to ${maskEmailAddress(email)}`}
              {step === 3 && 'Choose a strong new password for your account'}
              {step === 4 && 'Your password has been updated successfully'}
            </p>
          </div>

          <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

          {step === 1 && (
            <form onSubmit={handleRequestOtp} noValidate>
              <div className="mb-3">
                <label className="form-label auth-input-label" htmlFor="forgotEmail">
                  Registered Email Address
                </label>
                <input
                  id="forgotEmail"
                  type="email"
                  className="form-control auth-input"
                  placeholder={isAdminPortal ? 'admin@travelai.com' : 'you@example.com'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>

              <button type="submit" className={`btn btn-auth-submit ${submitClass}`} disabled={loading}>
                {loading ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Sending OTP...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-paper-plane me-2" /> Send OTP
                  </>
                )}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleVerifyOtp} noValidate>
              <div className="mb-3">
                <label className="form-label auth-input-label" htmlFor="otpInput">
                  6-Digit Verification Code (OTP)
                </label>
                <input
                  id="otpInput"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="form-control form-control-lg rounded-3 text-center fw-bold auth-otp-input"
                  placeholder="000000"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  autoComplete="one-time-code"
                  required
                />
                <small className="text-muted d-block mt-1">
                  This code expires after 5 minutes and can only be used once (up to 5 attempts).
                </small>
              </div>

              <button type="submit" className={`btn btn-auth-submit ${submitClass} mb-3`} disabled={loading}>
                {loading ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Verifying OTP...
                  </>
                ) : (
                  'Verify OTP'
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
                  {resendSeconds > 0 ? `Resend in ${resendSeconds}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={handleResetPassword} noValidate>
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

              <button type="submit" className={`btn btn-auth-submit ${submitClass}`} disabled={loading}>
                {loading ? 'Resetting Password...' : 'Reset Password'}
              </button>
            </form>
          )}

          {step === 4 && (
            <div className="text-center py-2">
              <div className="alert alert-success small mb-3">
                Your password has been reset successfully. Redirecting to login...
              </div>
              <Link to={backLoginPath} className="btn btn-primary rounded-pill px-4 auth-mobile-full">
                {isAdminPortal ? 'Proceed to Admin Login' : isContributorPortal ? 'Proceed to Contributor Login' : 'Proceed to Login'}
              </Link>
            </div>
          )}

          <div className="text-center mt-4 pt-3 border-top d-flex justify-content-center gap-3 flex-wrap">
            <Link to={backLoginPath} className="small text-decoration-none fw-semibold">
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
