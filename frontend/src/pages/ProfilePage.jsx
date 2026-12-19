import { useEffect, useState } from 'react';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import UserLayout from '../components/UserLayout';
import ContributorLayout from '../components/ContributorLayout';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';
import Avatar from '../components/Avatar';

export default function ProfilePage({ mode = 'USER' }) {
  const { user, contributor, admin, updateUserSession, updateContributorSession } = useAuth();
  const { showToast } = useToast();

  const isAdminMode = mode === 'ADMIN';
  const isContributorMode = mode === 'CONTRIBUTOR';
  const activeAuth = isAdminMode ? admin : isContributorMode ? contributor : user;
  const userId = isContributorMode ? contributor?.userId : user?.userId;

  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    gender: 'Male',
    address: '',
    password: '',
    bio: '',
    organizationName: '',
    preferredCategory: '',
    preferredSeason: '',
    preferredBudget: '',
    preferredLocation: '',
    preferredDurationDays: '',
    profileImageUrl: '',
    authProvider: 'LOCAL',
  });
  const [loading, setLoading] = useState(!isAdminMode);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (isAdminMode || !userId || !activeAuth?.token) return;
    let active = true;
    setLoading(true);
    userService
      .getProfile(userId, activeAuth.token)
      .then((data) => {
        if (!active) return;
        setForm({
          name: data.name || '',
          email: data.email || '',
          mobile: data.mobile || '',
          gender: data.gender || 'Male',
          address: data.address || '',
          password: '',
          bio: data.bio || '',
          organizationName: data.organizationName || '',
          preferredCategory: data.preferredCategory || '',
          preferredSeason: data.preferredSeason || '',
          preferredBudget: data.preferredBudget != null ? String(data.preferredBudget) : '',
          preferredLocation: data.preferredLocation || '',
          preferredDurationDays: data.preferredDurationDays != null ? String(data.preferredDurationDays) : '',
          profileImageUrl: data.profileImageUrl || activeAuth?.profileImageUrl || '',
          authProvider: data.authProvider || activeAuth?.authProvider || 'LOCAL',
        });
      })
      .catch((err) => {
        if (active) setAlert({ type: 'danger', text: err.message || 'Unable to load profile.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdminMode, userId, activeAuth?.token]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingPhoto(true);
    setAlert(null);
    try {
      const res = await userService.uploadProfileImage(userId, file, activeAuth.token);
      const nextUrl = res?.imageUrl || res?.profile?.profileImageUrl || '';
      setForm((prev) => ({ ...prev, profileImageUrl: nextUrl }));
      if (isContributorMode) {
        updateContributorSession({ profileImageUrl: nextUrl });
      } else {
        updateUserSession({ profileImageUrl: nextUrl });
      }
      showToast('Profile photo updated!', 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to upload profile image.' });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.mobile.trim() && !/^[6-9][0-9]{9}$/.test(form.mobile.trim())) {
      setAlert({ type: 'danger', text: 'Mobile number must be a valid 10-digit Indian number.' });
      return;
    }
    setSaving(true);
    setAlert(null);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        gender: form.gender,
        address: form.address.trim(),
        bio: form.bio.trim() || null,
        organizationName: form.organizationName.trim() || null,
        preferredCategory: form.preferredCategory || null,
        preferredSeason: form.preferredSeason || null,
        preferredBudget: form.preferredBudget ? Number(form.preferredBudget) : null,
        preferredLocation: form.preferredLocation.trim() || null,
        preferredDurationDays: form.preferredDurationDays ? Number(form.preferredDurationDays) : null,
        ...(form.profileImageUrl ? { profileImageUrl: form.profileImageUrl } : {}),
        ...(form.password.trim() ? { password: form.password.trim() } : {}),
      };
      const updated = await userService.updateProfile(userId, payload, activeAuth.token);
      const nextAvatar = updated.profileImageUrl || form.profileImageUrl;
      if (isContributorMode) {
        updateContributorSession({ name: updated.name, email: updated.email, profileImageUrl: nextAvatar });
      } else {
        updateUserSession({ name: updated.name, email: updated.email, profileImageUrl: nextAvatar });
      }
      setForm((prev) => ({ ...prev, password: '' }));
      showToast('Profile saved successfully!', 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const Layout = isAdminMode ? AdminLayout : isContributorMode ? ContributorLayout : UserLayout;

  if (isAdminMode) {
    return (
      <Layout title="Administrator Profile" subtitle="Account details & role permissions">
        <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm" style={{ maxWidth: 640 }}>
          <h5 className="fw-bold mb-3">Administrator Account</h5>
          <div className="mb-2 text-break"><strong>Email:</strong> {admin?.email}</div>
          <div className="mb-2"><strong>Role:</strong> {admin?.role || 'ROLE_ADMIN'}</div>
          <p className="text-muted small mb-0 mt-3">
            Administrator credentials are managed securely via backend configuration and password reset flows.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="My Profile" subtitle="Manage personal details and travel preferences">
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm" style={{ maxWidth: 820 }}>
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 pb-4 mb-4 border-bottom">
            <div className="d-flex align-items-center gap-3 min-w-0">
              <Avatar
                name={form.name || activeAuth?.name || 'User'}
                imageUrl={form.profileImageUrl || activeAuth?.profileImageUrl || ''}
                size={76}
              />
              <div className="min-w-0">
                <h5 className="fw-bold mb-1 text-break">{form.name || 'Your Profile'}</h5>
                <div className="small text-muted mb-1 text-break">{form.email}</div>
                <span className={`badge rounded-pill ${form.authProvider === 'GOOGLE' ? 'bg-primary-subtle text-primary' : 'bg-light text-secondary border'}`}>
                  <i className={`fa-brands ${form.authProvider === 'GOOGLE' ? 'fa-google me-1' : ''}`} />
                  {form.authProvider === 'GOOGLE' ? 'Google Account' : 'Email & Password Account'}
                </span>
              </div>
            </div>
            <label className={`btn btn-outline-primary btn-sm rounded-pill px-3 ${uploadingPhoto ? 'disabled' : ''}`}>
              <i className={`fa-solid ${uploadingPhoto ? 'fa-spinner fa-spin' : 'fa-camera'} me-2`} />
              {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="d-none"
                disabled={uploadingPhoto}
                onChange={handlePhotoUpload}
              />
            </label>
          </div>

          <h5 className="fw-bold mb-3">Account Details</h5>
          <div className="row g-3 mb-4">
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Full Name</label>
              <input type="text" className="form-control" value={form.name} onChange={handleChange('name')} required />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Email</label>
              <input
                type="email"
                className="form-control"
                value={form.email}
                onChange={handleChange('email')}
                disabled={form.authProvider === 'GOOGLE'}
                required
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">
                Mobile {form.authProvider === 'GOOGLE' ? '(Optional)' : ''}
              </label>
              <input
                type="tel"
                className="form-control"
                placeholder="10-digit mobile number"
                value={form.mobile}
                onChange={handleChange('mobile')}
                required={form.authProvider !== 'GOOGLE'}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Gender</label>
              <select className="form-select" value={form.gender} onChange={handleChange('gender')}>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small fw-semibold">New Password (Optional)</label>
              <input
                type="password"
                className="form-control"
                placeholder={form.authProvider === 'GOOGLE' ? 'Optional local password' : 'Leave blank to keep current'}
                value={form.password}
                onChange={handleChange('password')}
              />
            </div>
            <div className="col-12">
              <label className="form-label small fw-semibold">
                Address {form.authProvider === 'GOOGLE' ? '(Optional)' : ''}
              </label>
              <input
                type="text"
                className="form-control"
                placeholder="City, State"
                value={form.address}
                onChange={handleChange('address')}
                required={form.authProvider !== 'GOOGLE'}
              />
            </div>
          </div>

          {isContributorMode ? (
            <>
              <h5 className="fw-bold mb-3">Contributor Studio Details</h5>
              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Organization / Brand Name</label>
                  <input type="text" className="form-control" value={form.organizationName} onChange={handleChange('organizationName')} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Bio</label>
                  <input type="text" className="form-control" value={form.bio} onChange={handleChange('bio')} />
                </div>
              </div>
            </>
          ) : (
            <>
              <h5 className="fw-bold mb-3">Personalized Travel Preferences</h5>
              <div className="row g-3 mb-4">
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Preferred Category</label>
                  <select className="form-select" value={form.preferredCategory} onChange={handleChange('preferredCategory')}>
                    <option value="">Any</option>
                    <option value="Adventure">Adventure</option>
                    <option value="Beach">Beach</option>
                    <option value="Mountain">Mountain</option>
                    <option value="Heritage">Heritage</option>
                    <option value="Nature">Nature</option>
                    <option value="City">City</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Preferred Season</label>
                  <select className="form-select" value={form.preferredSeason} onChange={handleChange('preferredSeason')}>
                    <option value="">Any</option>
                    <option value="Summer">Summer</option>
                    <option value="Winter">Winter</option>
                    <option value="Monsoon">Monsoon</option>
                    <option value="Spring">Spring</option>
                    <option value="Autumn">Autumn</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold">Preferred Max Budget (₹)</label>
                  <input type="number" className="form-control" value={form.preferredBudget} onChange={handleChange('preferredBudget')} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Preferred Region / State</label>
                  <input type="text" className="form-control" placeholder="e.g. Kerala, Himachal" value={form.preferredLocation} onChange={handleChange('preferredLocation')} />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold">Preferred Trip Duration (Days)</label>
                  <input type="number" min={1} className="form-control" value={form.preferredDurationDays} onChange={handleChange('preferredDurationDays')} />
                </div>
              </div>
            </>
          )}

          <button type="submit" className="btn btn-primary rounded-pill px-4" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}
    </Layout>
  );
}
