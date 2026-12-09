import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import AlertBanner from '../components/AlertBanner';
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
    return { valid: false, reason: 'Please enter a valid email format (e.g. yourname@gmail.com).' };
  }
  const [localPart, domainRaw] = email.split('@');
  const domain = domainRaw.toLowerCase();
  if (localPart.length < 2) {
    return { valid: false, reason: 'Email prefix is too short. Please provide a genuine email.' };
  }
  if (DISPOSABLE_EMAIL_DOMAINS.includes(domain)) {
    return {
      valid: false,
      reason: 'Disposable or temporary email services are not accepted. Please use a genuine email.',
    };
  }
  const domainParts = domain.split('.');
  const tld = domainParts[domainParts.length - 1];
  if (tld.length < 2 || /^\d+$/.test(tld)) {
    return { valid: false, reason: 'Please enter a genuine email domain with a valid extension.' };
  }
  return { valid: true };
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    gender: '',
    password: '',
    confirmPassword: '',
    address: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState(null);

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
      setAlert({ type: 'danger', text: 'Enter a valid 10-digit mobile number.' });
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
      setAlert({ type: 'danger', text: 'Please enter your address.' });
      return;
    }

    setLoading(true);
    setAlert(null);

    try {
      const data = await apiRequest('/users/register', {
        method: 'POST',
        body: {
          name,
          email,
          mobile,
          gender: form.gender,
          password: form.password,
          address,
        },
      });
      setAlert({
        type: 'success',
        text: data?.message || 'User Registered Successfully! Redirecting to login...',
      });
      setTimeout(() => navigate('/login', { replace: true }), 1200);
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
          <i className="fa-solid fa-user-plus" />
        </div>
        <h2 className="text-center fw-bold my-3">Create Your Travel Account</h2>

        <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

        <form onSubmit={handleSubmit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label fw-semibold">Full Name</label>
              <input
                type="text"
                className="form-control form-control-lg rounded-3"
                placeholder="Enter Full Name"
                value={form.name}
                onChange={handleChange('name')}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold">Email</label>
              <input
                type="email"
                className="form-control form-control-lg rounded-3"
                placeholder="Enter Email"
                value={form.email}
                onChange={handleChange('email')}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold">Mobile Number</label>
              <input
                type="text"
                className="form-control form-control-lg rounded-3"
                placeholder="Mobile Number"
                maxLength={10}
                value={form.mobile}
                onChange={handleChange('mobile')}
                required
              />
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold">Gender</label>
              <select
                className="form-select form-select-lg rounded-3"
                value={form.gender}
                onChange={handleChange('gender')}
                required
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold">Password</label>
              <div className="input-group">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-control form-control-lg"
                  placeholder="Create Password"
                  value={form.password}
                  onChange={handleChange('password')}
                  required
                />
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowPassword((v) => !v)}
                  title="Show/Hide Password"
                >
                  <i className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <div className="col-md-6">
              <label className="form-label fw-semibold">Confirm Password</label>
              <div className="input-group">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  className="form-control form-control-lg"
                  placeholder="Confirm Password"
                  value={form.confirmPassword}
                  onChange={handleChange('confirmPassword')}
                  required
                />
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => setShowConfirm((v) => !v)}
                  title="Show/Hide Password"
                >
                  <i className={`fa-solid ${showConfirm ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold">Address</label>
              <textarea
                className="form-control rounded-3"
                rows={3}
                placeholder="Enter Address"
                value={form.address}
                onChange={handleChange('address')}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-success w-100 mt-4 py-3 rounded-pill fw-bold fs-5"
            disabled={loading}
          >
            {loading ? (
              <>
                <i className="fa-solid fa-spinner fa-spin me-2" /> Creating Account...
              </>
            ) : (
              <>
                <i className="fa-solid fa-paper-plane me-2" /> Create Account
              </>
            )}
          </button>
        </form>

        <div className="text-center mt-4">
          Already have an account?{' '}
          <Link to="/login" className="text-white fw-bold text-decoration-underline">
            Login Here
          </Link>
        </div>
        <div className="text-center mt-2">
          <Link to="/" className="text-white-50 text-decoration-none">
            Back To Home
          </Link>
        </div>
      </div>
    </div>
  );
}
