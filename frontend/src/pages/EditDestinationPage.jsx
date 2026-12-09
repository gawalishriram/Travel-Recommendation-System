import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

export default function EditDestinationPage() {
  const { id } = useParams();
  const { admin, logoutAdmin } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    budget: '',
    season: '',
    category: '',
    rating: '',
    location: '',
    bestTimeToVisit: '',
    highlights: '',
    description: '',
  });
  const [existingImageUrl, setExistingImageUrl] = useState('');
  const [newImageFile, setNewImageFile] = useState(null);
  const [previewSrc, setPreviewSrc] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const d = await apiRequest(`/destinations/${id}`, { token: admin?.token });
        if (!active) return;
        setForm({
          name: d.name || '',
          budget: d.budget ?? '',
          season: d.season || '',
          category: d.category || '',
          rating: d.rating ?? '',
          location: d.location || '',
          bestTimeToVisit: d.bestTimeToVisit || '',
          highlights: d.highlights || '',
          description: d.description || '',
        });
        setExistingImageUrl(d.imageUrl || '');
        setPreviewSrc(getImageUrl(d.imageUrl));
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        if (active) {
          setAlert({ type: 'danger', text: err.message || 'Failed to load destination.' });
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, admin?.token, logoutAdmin]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setNewImageFile(null);
      setPreviewSrc(getImageUrl(existingImageUrl));
      return;
    }
    if (!file.type.startsWith('image/')) {
      setAlert({ type: 'danger', text: 'Please select a valid image file.' });
      e.target.value = '';
      return;
    }
    setNewImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setPreviewSrc(ev.target?.result || '');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);

    try {
      let finalImageUrl = existingImageUrl;

      if (newImageFile) {
        const formData = new FormData();
        formData.append('file', newImageFile);
        const uploadRes = await apiRequest('/destinations/upload-image', {
          method: 'POST',
          token: admin?.token,
          body: formData,
          isFormData: true,
        });
        finalImageUrl =
          typeof uploadRes === 'object' && uploadRes?.imageUrl
            ? uploadRes.imageUrl
            : String(uploadRes || existingImageUrl);
      }

      await apiRequest(`/destinations/${id}`, {
        method: 'PUT',
        token: admin?.token,
        body: {
          name: form.name.trim(),
          description: form.description.trim(),
          budget: Number(form.budget),
          season: form.season,
          category: form.category,
          rating: Number(form.rating),
          location: form.location.trim() || undefined,
          bestTimeToVisit: form.bestTimeToVisit.trim() || undefined,
          highlights: form.highlights.trim() || undefined,
          imageUrl: finalImageUrl,
        },
      });

      setAlert({ type: 'success', text: 'Destination updated successfully.' });
      setTimeout(() => navigate('/admin/destinations'), 900);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Failed to update destination.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout
      title="Edit Destination"
      subtitle="Update destination information"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-pen-to-square me-2 text-primary" />
            Edit Destination
          </h2>
          <p className="text-muted mb-0">Update destination information.</p>
        </div>
        <Link to="/admin/destinations" className="btn btn-outline-secondary rounded-pill px-4">
          <i className="fa-solid fa-arrow-left me-2" /> Back
        </Link>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {loading ? (
        <div className="text-center py-5">
          <i className="fa-solid fa-spinner fa-spin fa-2x text-primary" />
          <p className="mt-3 text-muted">Loading destination...</p>
        </div>
      ) : (
        <div className="card border-0 shadow-sm rounded-4 p-4">
          <form onSubmit={handleSubmit}>
            <div className="row g-4">
              <div className="col-lg-8">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Destination Name</label>
                    <input
                      type="text"
                      className="form-control"
                      maxLength={100}
                      value={form.name}
                      onChange={handleChange('name')}
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Budget (₹)</label>
                    <input
                      type="number"
                      className="form-control"
                      min="0"
                      step="0.01"
                      value={form.budget}
                      onChange={handleChange('budget')}
                      required
                    />
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Season</label>
                    <select
                      className="form-select"
                      value={form.season}
                      onChange={handleChange('season')}
                      required
                    >
                      <option value="">Select Season</option>
                      <option value="Summer">Summer</option>
                      <option value="Winter">Winter</option>
                      <option value="Monsoon">Monsoon</option>
                      <option value="Spring">Spring</option>
                      <option value="Autumn">Autumn</option>
                    </select>
                  </div>

                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Category</label>
                    <select
                      className="form-select"
                      value={form.category}
                      onChange={handleChange('category')}
                      required
                    >
                      <option value="">Select Category</option>
                      <option value="Beach">Beach</option>
                      <option value="Mountain">Mountain</option>
                      <option value="Adventure">Adventure</option>
                      <option value="Historical">Historical</option>
                      <option value="Heritage">Heritage</option>
                      <option value="Religious">Religious</option>
                      <option value="City">City</option>
                      <option value="Nature">Nature</option>
                      <option value="Wildlife">Wildlife</option>
                    </select>
                  </div>

                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Rating</label>
                    <input
                      type="number"
                      className="form-control"
                      min="0"
                      max="5"
                      step="0.1"
                      value={form.rating}
                      onChange={handleChange('rating')}
                      required
                    />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Location</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.location}
                      onChange={handleChange('location')}
                    />
                  </div>

                  <div className="col-md-4">
                    <label className="form-label fw-semibold">Best Time to Visit</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.bestTimeToVisit}
                      onChange={handleChange('bestTimeToVisit')}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Highlights</label>
                    <input
                      type="text"
                      className="form-control"
                      value={form.highlights}
                      onChange={handleChange('highlights')}
                    />
                  </div>

                  <div className="col-12">
                    <label className="form-label fw-semibold">Description</label>
                    <textarea
                      className="form-control"
                      rows={5}
                      maxLength={2000}
                      value={form.description}
                      onChange={handleChange('description')}
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="col-lg-4">
                <div className="p-3 bg-light rounded-4">
                  <label className="form-label fw-semibold">Destination Image</label>
                  <div className="image-preview mb-3">
                    {previewSrc ? (
                      <img src={previewSrc} alt="Destination" />
                    ) : (
                      <>
                        <i className="fa-solid fa-image fs-1 mb-2" />
                        <span>No image available</span>
                      </>
                    )}
                  </div>
                  <input
                    type="file"
                    className="form-control"
                    accept="image/*"
                    onChange={handleImageChange}
                  />
                  <small className="text-muted d-block mt-2">
                    Leave empty to keep current image.
                  </small>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-top">
              <button
                type="submit"
                className="btn btn-primary rounded-pill px-4 py-2 fw-semibold"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Updating...
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-save me-2" /> Update Destination
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  );
}
