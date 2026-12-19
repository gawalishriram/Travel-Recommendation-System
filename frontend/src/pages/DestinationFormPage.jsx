import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ContributorLayout from '../components/ContributorLayout';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

const CITY_COORDS = {
  pune: { lat: 18.5204, lng: 73.8567 },
  mumbai: { lat: 19.0760, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.2090 },
  'new delhi': { lat: 28.6139, lng: 77.2090 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  goa: { lat: 15.2993, lng: 74.1240 },
  manali: { lat: 32.2432, lng: 77.1892 },
  shimla: { lat: 31.1048, lng: 77.1734 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  udaipur: { lat: 24.5854, lng: 73.7125 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  munnar: { lat: 10.0889, lng: 77.0595 },
  shirdi: { lat: 19.7645, lng: 74.4762 },
  lonavala: { lat: 18.7546, lng: 73.4062 },
  mahabaleshwar: { lat: 17.9307, lng: 73.6477 },
  varanasi: { lat: 25.3176, lng: 82.9739 },
  rishikesh: { lat: 30.0869, lng: 78.2676 },
  leh: { lat: 34.1526, lng: 77.5771 },
  darjeeling: { lat: 27.0410, lng: 88.2663 },
  ooty: { lat: 11.4102, lng: 76.6950 },
  hyderabad: { lat: 17.3850, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  agra: { lat: 27.1767, lng: 78.0081 },
};

export default function DestinationFormPage({ mode = 'CONTRIBUTOR' }) {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const isAdmin = mode === 'ADMIN';
  const { contributor, admin } = useAuth();
  const token = isAdmin ? admin?.token : contributor?.token;
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: '',
    description: '',
    country: 'India',
    state: '',
    city: '',
    location: '',
    category: 'Adventure',
    season: 'Summer',
    bestTimeToVisit: '',
    budget: '',
    typicalDurationDays: '4',
    latitude: '',
    longitude: '',
    highlights: '',
    nearbyAttractions: '',
    rating: '',
  });
  const [imageUrls, setImageUrls] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (!isEdit || !token) return;
    destinationService
      .getById(id, token)
      .then((d) => {
        setForm({
          name: d.name || '',
          description: d.description || '',
          country: d.country || 'India',
          state: d.state || '',
          city: d.city || '',
          location: d.location || '',
          category: d.category || 'Adventure',
          season: d.season || 'Summer',
          bestTimeToVisit: d.bestTimeToVisit || '',
          budget: d.budget != null ? String(d.budget) : '',
          typicalDurationDays: d.typicalDurationDays != null ? String(d.typicalDurationDays) : '',
          latitude: d.latitude != null ? String(d.latitude) : '',
          longitude: d.longitude != null ? String(d.longitude) : '',
          highlights: d.highlights || '',
          nearbyAttractions: d.nearbyAttractions || '',
          rating: d.rating != null ? String(d.rating) : '',
        });
        const imgs = (d.images || []).map((i) => i.imageUrl).filter(Boolean);
        if (d.imageUrl && !imgs.includes(d.imageUrl)) imgs.unshift(d.imageUrl);
        setImageUrls(imgs);
      })
      .catch((err) => setAlert({ type: 'danger', text: err.message || 'Unable to load destination.' }));
  }, [id, isEdit, token]);

  const handleChange = (field) => (e) => setForm((p) => ({ ...p, [field]: e.target.value }));

  const handleFilesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const res = await destinationService.uploadImages(files, token);
      const added = Array.isArray(res?.imageUrls) ? res.imageUrls : [];
      setImageUrls((prev) => [...new Set([...prev, ...added])]);
      showToast(`${added.length} image(s) uploaded!`, 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Image upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const applyCityCoordinates = () => {
    const lookupKey = (form.city || form.name || '').trim().toLowerCase();
    const match = CITY_COORDS[lookupKey];
    if (match) {
      setForm((p) => ({
        ...p,
        latitude: String(match.lat),
        longitude: String(match.lng),
      }));
      showToast(`Coordinates filled for ${form.city || form.name}!`, 'info');
    } else {
      showToast('City not in quick presets — please enter coordinates manually.', 'info');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim(),
        country: form.country.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        location: form.location.trim() || [form.city, form.state, form.country].filter(Boolean).join(', '),
        category: form.category,
        season: form.season,
        bestTimeToVisit: form.bestTimeToVisit.trim(),
        budget: Number(form.budget),
        typicalDurationDays: form.typicalDurationDays ? Number(form.typicalDurationDays) : null,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
        highlights: form.highlights.trim(),
        nearbyAttractions: form.nearbyAttractions.trim(),
        rating: form.rating ? Number(form.rating) : null,
        imageUrls,
        imageUrl: imageUrls[0] || null,
      };

      if (isEdit) {
        await destinationService.update(id, body, token);
        showToast(
          isAdmin ? 'Destination updated!' : 'Destination updated and queued for admin review.',
          'success'
        );
      } else {
        await destinationService.create(body, token);
        showToast(
          isAdmin ? 'Destination published!' : 'Destination submitted for admin approval!',
          'success'
        );
      }

      navigate(isAdmin ? '/admin/destinations' : '/contributor/destinations');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Failed to save destination.' });
    } finally {
      setSaving(false);
    }
  };

  const Layout = isAdmin ? AdminLayout : ContributorLayout;

  return (
    <Layout
      title={isEdit ? 'Edit Destination' : 'Add New Destination'}
      subtitle={isAdmin ? 'Publish or update platform destinations directly' : 'Submissions start as PENDING until reviewed by an administrator'}
    >
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

      <form onSubmit={handleSubmit} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm" style={{ maxWidth: 920 }}>
        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Destination Name</label>
            <input type="text" className="form-control" value={form.name} onChange={handleChange('name')} required />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Category</label>
            <select className="form-select" value={form.category} onChange={handleChange('category')}>
              {[
                'Mountains',
                'Beaches',
                'Adventure',
                'Historical Places',
                'Nature',
                'Weekend Getaways',
                'Mountain',
                'Beach',
                'Heritage',
                'City',
                'Family',
                'Couple',
              ].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Primary Season</label>
            <select className="form-select" value={form.season} onChange={handleChange('season')}>
              {['Summer', 'Winter', 'Monsoon', 'Spring', 'Autumn', 'All Year'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div className="col-md-4">
            <label className="form-label small fw-semibold">Country</label>
            <input type="text" className="form-control" value={form.country} onChange={handleChange('country')} required />
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold">State / Province</label>
            <input type="text" className="form-control" value={form.state} onChange={handleChange('state')} required />
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold">City</label>
            <input type="text" className="form-control" value={form.city} onChange={handleChange('city')} required />
          </div>

          <div className="col-md-4">
            <label className="form-label small fw-semibold">Estimated Budget (₹)</label>
            <input type="number" className="form-control" min={0} value={form.budget} onChange={handleChange('budget')} required />
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold">Best Time to Visit</label>
            <input type="text" className="form-control" placeholder="e.g. Oct - Mar" value={form.bestTimeToVisit} onChange={handleChange('bestTimeToVisit')} />
          </div>
          <div className="col-md-4">
            <label className="form-label small fw-semibold">Typical Duration (Days)</label>
            <input type="number" className="form-control" min={1} value={form.typicalDurationDays} onChange={handleChange('typicalDurationDays')} />
          </div>

          <div className="col-md-5">
            <label className="form-label small fw-semibold">Latitude (Optional)</label>
            <input type="number" step="any" className="form-control" placeholder="e.g. 32.2396" value={form.latitude} onChange={handleChange('latitude')} />
          </div>
          <div className="col-md-5">
            <label className="form-label small fw-semibold">Longitude (Optional)</label>
            <input type="number" step="any" className="form-control" placeholder="e.g. 77.1887" value={form.longitude} onChange={handleChange('longitude')} />
          </div>
          <div className="col-md-2 d-flex align-items-end">
            <button
              type="button"
              className="btn btn-outline-primary w-100"
              onClick={applyCityCoordinates}
              title="Auto-fill GPS coordinates based on City"
            >
              <i className="fa-solid fa-location-crosshairs me-1" /> Auto GPS
            </button>
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold">Description</label>
            <textarea className="form-control" rows={4} value={form.description} onChange={handleChange('description')} required />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Highlights</label>
            <textarea className="form-control" rows={2} value={form.highlights} onChange={handleChange('highlights')} />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Nearby Attractions</label>
            <textarea className="form-control" rows={2} value={form.nearbyAttractions} onChange={handleChange('nearbyAttractions')} />
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold">Destination Images (Multiple allowed, max 5MB each)</label>
            <input
              type="file"
              className="form-control"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFilesUpload}
              disabled={uploading}
            />
            {imageUrls.length > 0 && (
              <div className="d-flex flex-wrap gap-3 mt-3">
                {imageUrls.map((url, idx) => (
                  <div key={url} className="position-relative">
                    <img
                      src={getImageUrl(url)}
                      alt={`Upload ${idx + 1}`}
                      style={{ width: 110, height: 80, objectFit: 'cover', borderRadius: 10 }}
                    />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0"
                      style={{ width: 24, height: 24, padding: 0, lineHeight: 1 }}
                      onClick={() => setImageUrls((prev) => prev.filter((u) => u !== url))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary rounded-pill px-4" disabled={saving || uploading}>
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : isAdmin ? 'Publish Destination' : 'Submit for Approval'}
          </button>
          <button
            type="button"
            className="btn btn-light rounded-pill px-4"
            onClick={() => navigate(isAdmin ? '/admin/destinations' : '/contributor/destinations')}
          >
            Cancel
          </button>
        </div>
      </form>
    </Layout>
  );
}
