import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';

export default function ProfilePage() {
  const { user, updateUserSession, logoutUser } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    gender: 'Male',
    address: '',
    password: '',
    confirmPassword: '',
  });
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!user?.userId) return;
      setLoading(true);
      try {
        const data = await apiRequest(`/users/userProfile/${encodeURIComponent(user.userId)}`, {
          token: user.token,
        });
        if (!active) return;
        setForm({
          name: data.name || '',
          email: data.email || '',
          mobile: data.mobile || '',
          gender: data.gender || 'Male',
          address: data.address || '',
          password: '',
          confirmPassword: '',
        });
        updateUserSession({ name: data.name || 'User', email: data.email || '' });
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          logoutUser();
          return;
        }
        if (active) {
          setAlert({ type: 'danger', text: err.message || 'Unable to load profile.' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProfile();
    return () => {
      active = false;
    };
  }, [user?.userId, user?.token, updateUserSession, logoutUser]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setAlert(null);

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      mobile: form.mobile.trim(),
      gender: form.gender,
      address: form.address.trim(),
    };

    if (!payload.name || !payload.email || !payload.mobile || !payload.gender || !payload.address) {
      setAlert({ type: 'danger', text: 'All profile fields are required.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      setAlert({ type: 'danger', text: 'Please enter a valid email address.' });
      return;
    }
    if (!/^[6-9]\d{9}$/.test(payload.mobile)) {
      setAlert({ type: 'danger', text: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (form.password && form.password.length < 6) {
      setAlert({ type: 'danger', text: 'Password must be at least 6 characters long.' });
      return;
    }
    if (form.password && form.password !== form.confirmPassword) {
      setAlert({ type: 'danger', text: 'New password and confirm password do not match.' });
      return;
    }
    if (form.password) {
      payload.password = form.password;
    }

    setSaving(true);
    try {
      const data = await apiRequest(`/users/updateUser/${encodeURIComponent(user.userId)}`, {
        method: 'PUT',
        token: user.token,
        body: payload,
      });
      updateUserSession({
        name: data?.name || payload.name,
        email: data?.email || payload.email,
      });
      setForm((prev) => ({ ...prev, password: '', confirmPassword: '' }));
      setAlert({
        type: 'success',
        text: 'Profile updated successfully! All changes have been saved.',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Profile update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const initials = (() => {
    const parts = (form.name || user?.name || 'U').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.substring(0, 2) || 'U').toUpperCase();
  })();

  return (
    <UserLayout
      title="My Profile"
      subtitle="Manage your personal account details and security"
    >
      {/* HERO */}
      <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
        <div className="d-flex flex-column flex-sm-row align-items-center gap-4 text-center text-sm-start">
          <div
            className="d-flex align-items-center justify-content-center text-white fw-bold"
            style={{
              width: 82,
              height: 82,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #2563eb, #60a5fa)',
              fontSize: '1.8rem',
              flexShrink: 0,
            }}
          >
            {initials}
          </div>
          <div>
            <div className="d-flex align-items-center gap-2 flex-wrap justify-content-center justify-content-sm-start mb-1">
              <h3 className="fw-bold mb-0">{form.name || 'My Profile'}</h3>
              <span className="badge bg-success-subtle text-success rounded-pill px-3 py-1">
                <i className="fa-solid fa-circle-check me-1" /> Registered Traveler
              </span>
            </div>
            <p className="text-muted mb-2">
              {form.email || 'Manage your personal account details, preferences, and password'}
            </p>
            <div className="d-flex gap-2 flex-wrap justify-content-center justify-content-sm-start">
              <span className="badge bg-light text-secondary border rounded-pill px-3 py-1">
                <i className="fa-solid fa-shield-halved text-primary me-1" /> Secure JWT Session
              </span>
              <span className="badge bg-light text-secondary border rounded-pill px-3 py-1">
                <i className="fa-solid fa-location-dot text-danger me-1" /> TravelAI Member
              </span>
            </div>
          </div>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" />
          <p className="mt-3 text-muted fw-semibold">Loading your profile...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
            <h5 className="fw-bold mb-4 pb-2 border-bottom">
              <i className="fa-solid fa-id-card text-primary me-2" />
              Personal Information
            </h5>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold small">Full Name</label>
                <input
                  type="text"
                  className="form-control rounded-3"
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
                  value={form.email}
                  onChange={handleChange('email')}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold small">Mobile Number</label>
                <input
                  type="text"
                  maxLength={10}
                  className="form-control rounded-3"
                  value={form.mobile}
                  onChange={handleChange('mobile')}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold small">Gender</label>
                <select
                  className="form-select rounded-3"
                  value={form.gender}
                  onChange={handleChange('gender')}
                  required
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="col-12">
                <label className="form-label fw-semibold small">Address</label>
                <textarea
                  rows={3}
                  className="form-control rounded-3"
                  value={form.address}
                  onChange={handleChange('address')}
                  required
                />
              </div>
            </div>
          </div>

          <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
            <h5 className="fw-bold mb-2 pb-2 border-bottom">
              <i className="fa-solid fa-lock text-primary me-2" />
              Change Password (Optional)
            </h5>
            <p className="text-muted small mb-3">
              Leave blank if you wish to keep your current password.
            </p>

            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label fw-semibold small">New Password</label>
                <div className="input-group">
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="form-control"
                    placeholder="Min 6 characters"
                    value={form.password}
                    onChange={handleChange('password')}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowPass((v) => !v)}
                  >
                    <i className={`fa-solid ${showPass ? 'fa-eye-slash' : 'fa-eye'}`} />
                  </button>
                </div>
              </div>

              <div className="col-md-6">
                <label className="form-label fw-semibold small">Confirm New Password</label>
                <div className="input-group">
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    className="form-control"
                    placeholder="Re-enter password"
                    value={form.confirmPassword}
                    onChange={handleChange('confirmPassword')}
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
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary rounded-pill px-5 py-2 fw-bold"
            disabled={saving}
          >
            {saving ? (
              <>
                <i className="fa-solid fa-spinner fa-spin me-2" /> Saving Changes...
              </>
            ) : (
              <>
                <i className="fa-solid fa-floppy-disk me-2" /> Save Profile Changes
              </>
            )}
          </button>
        </form>
      )}
    </UserLayout>
  );
}
