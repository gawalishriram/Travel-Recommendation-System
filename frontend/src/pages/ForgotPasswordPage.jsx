import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import AlertBanner from '../components/AlertBanner';
import '../styles/auth.css';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1); // 1: request OTP, 2: reset password, 3: done
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [alert, setAlert] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setAlert(null);
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAlert({ type: 'danger', text: 'Please enter a valid registered email address.' });
      return;
    }

    setLoading(true);
    try {
      await apiRequest('/users/forgot-password', {
        method: 'POST',
        body: { email: cleanEmail },
      });
      setEmail(cleanEmail);
      setStep(2);
      setResendSeconds(60);
      setAlert({
        type: 'success',
        text: `A 6-digit verification code has been dispatched to ${cleanEmail}. Check your inbox or spam folder.`,
      });
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'No account found with this email address.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendSeconds > 0 || !email) return;
    setAlert(null);
    setLoading(true);
    try {
      await apiRequest('/users/forgot-password', {
        method: 'POST',
        body: { email },
      });
      setResendSeconds(60);
      setAlert({
        type: 'success',
        text: 'A new verification code has been dispatched to your email.',
      });
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Failed to resend verification code.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setAlert(null);

    const cleanToken = token.trim();
    if (!cleanToken || cleanToken.length < 4) {
      setAlert({
        type: 'danger',
        text: 'Please enter the valid verification code received on your email.',
      });
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setAlert({ type: 'danger', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setAlert({ type: 'danger', text: 'Passwords do not match. Please re-enter.' });
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest('/users/reset-password', {
        method: 'POST',
        body: { email, token: cleanToken, newPassword },
      });
      setSuccessMessage(
        data?.message ||
          'Your password has been changed. You can now log in with your new password.'
      );
      setStep(3);
      setAlert(null);
    } catch (err) {
      setAlert({
        type: 'danger',
        text: err.message || 'Invalid or expired verification code.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="card border-0 shadow-lg rounded-4 p-4 p-md-5 text-dark" style={{ maxWidth: 480, width: '100%' }}>
        <div className="text-center mb-4">
          <div
            className="mx-auto mb-3 d-flex align-items-center justify-content-center text-white"
            style={{
              width: 68,
              height: 68,
              borderRadius: '20px',
              background: 'linear-gradient(135deg, #0062ff, #00c6ff)',
              fontSize: 28,
            }}
          >
            <i className="fa-solid fa-key" />
          </div>
          <h3 className="fw-bold mb-1">Reset Your Password</h3>
          <p className="text-muted small mb-0">
            {step === 1 && 'Enter your registered email to receive a 6-digit OTP'}
            {step === 2 && 'Enter the verification code and choose a new password'}
            {step === 3 && 'Your account security has been updated'}
          </p>
        </div>

        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        {step === 1 && (
          <form onSubmit={handleRequestOtp}>
            <div className="mb-3">
              <label className="form-label fw-semibold">Registered Email Address</label>
              <input
                type="email"
                className="form-control form-control-lg rounded-3"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-auth-submit"
              disabled={loading}
            >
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
          <form onSubmit={handleResetPassword}>
            <div className="alert alert-success py-2 px-3 mb-3 small">
              <i className="fa-solid fa-envelope-circle-check me-1" /> Verification code sent to{' '}
              <strong>{email}</strong>
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold">Verification Code (OTP)</label>
              <input
                type="text"
                className="form-control form-control-lg rounded-3"
                placeholder="Enter 6-digit code"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold">New Password</label>
              <div className="input-group">
                <input
                  type={showNewPass ? 'text' : 'password'}
                  className="form-control form-control-lg"
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowNewPass((v) => !v)}
                >
                  <i className={`fa-solid ${showNewPass ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold">Confirm New Password</label>
              <div className="input-group">
                <input
                  type={showConfirmPass ? 'text' : 'password'}
                  className="form-control form-control-lg"
                  placeholder="Re-enter new password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowConfirmPass((v) => !v)}
                >
                  <i className={`fa-solid ${showConfirmPass ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-auth-submit mb-3" disabled={loading}>
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin me-2" /> Updating Password...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-check me-2" /> Update Password
                </>
              )}
            </button>

            <div className="d-flex justify-content-between align-items-center">
              <button
                type="button"
                className="btn btn-link btn-sm text-decoration-none p-0"
                onClick={() => {
                  setStep(1);
                  setToken('');
                  setNewPassword('');
                  setConfirmNewPassword('');
                  setAlert(null);
                }}
              >
                <i className="fa-solid fa-arrow-left me-1" /> Change Email
              </button>

              <button
                type="button"
                className="btn btn-outline-primary btn-sm rounded-pill px-3"
                disabled={resendSeconds > 0 || loading}
                onClick={handleResend}
              >
                {resendSeconds > 0 ? (
                  <>
                    <i className="fa-solid fa-clock me-1" /> Resend in {resendSeconds}s
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-rotate-right me-1" /> Resend Code
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="text-center py-3">
            <i className="fa-solid fa-circle-check text-success fa-3x mb-3" />
            <h4 className="fw-bold text-success mb-2">Password Reset Successful!</h4>
            <p className="text-muted mb-4">{successMessage}</p>
            <Link to="/login" className="btn btn-auth-submit d-inline-flex align-items-center justify-content-center">
              <i className="fa-solid fa-right-to-bracket me-2" /> Proceed to Login
            </Link>
          </div>
        )}

        <div className="text-center mt-4 pt-3 border-top">
          <Link to="/login" className="small text-decoration-none fw-semibold me-3">
            Back to Login
          </Link>
          <Link to="/" className="small text-muted text-decoration-none">
            Home Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
