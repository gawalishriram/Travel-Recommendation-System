import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import ContributorLayout from '../components/ContributorLayout';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';
import InteractiveMapPicker from '../components/InteractiveMapPicker';

const FORM_STEPS = [
  { id: 'basic', code: 'A', key: 'form.steps.basic', fallback: 'Basic Info', icon: 'fa-pen-to-square' },
  { id: 'location', code: 'B', key: 'form.steps.location', fallback: 'Location', icon: 'fa-map-location-dot' },
  { id: 'travel', code: 'C', key: 'form.steps.travel', fallback: 'Travel Info', icon: 'fa-wallet' },
  { id: 'experience', code: 'D', key: 'form.steps.experience', fallback: 'Experience', icon: 'fa-compass' },
  { id: 'visitor', code: 'E', key: 'form.steps.visitor', fallback: 'Visitor Info', icon: 'fa-circle-info' },
  { id: 'photos', code: 'F', key: 'form.steps.photos', fallback: 'Photographs', icon: 'fa-images' },
  { id: 'publish', code: 'G', key: 'form.steps.publish', fallback: 'Publication', icon: 'fa-rocket' },
];

export default function DestinationFormPage({ mode = 'CONTRIBUTOR' }) {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const isAdmin = mode === 'ADMIN';
  const { contributor, admin } = useAuth();
  const { t } = useLanguage();
  const token = isAdmin ? admin?.token : contributor?.token;
  const navigate = useNavigate();
  const { showToast } = useToast();
  const replaceInputRef = useRef(null);
  const [replaceIndex, setReplaceIndex] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const draftKey = `travelai_dest_draft_${mode.toLowerCase()}`;
  const [hasSavedDraft, setHasSavedDraft] = useState(() => {
    if (isEdit) return false;
    try {
      return Boolean(localStorage.getItem(`travelai_dest_draft_${mode.toLowerCase()}`));
    } catch {
      return false;
    }
  });

  const [form, setForm] = useState({
    name: '',
    shortDescription: '',
    description: '',
    country: 'India',
    state: '',
    city: '',
    location: '',
    fullAddress: '',
    category: 'Adventure',
    season: 'Summer',
    bestTimeToVisit: '',
    budget: '',
    typicalDurationDays: '4',
    latitude: '',
    longitude: '',
    highlights: '',
    nearbyAttractions: '',
    activities: '',
    accommodationInfo: '',
    travelTips: '',
    safetyInfo: '',
    entryFee: '',
    openingHours: '',
    transportationInfo: '',
    parkingInfo: '',
    accessibilityInfo: '',
    rating: '',
  });
  const [imageUrls, setImageUrls] = useState([]);
  const [coverUrl, setCoverUrl] = useState('');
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
          shortDescription: d.shortDescription || '',
          description: d.description || '',
          country: d.country || 'India',
          state: d.state || '',
          city: d.city || '',
          location: d.location || '',
          fullAddress: d.fullAddress || '',
          category: d.category || 'Adventure',
          season: d.season || 'Summer',
          bestTimeToVisit: d.bestTimeToVisit || '',
          budget: d.budget != null ? String(d.budget) : '',
          typicalDurationDays: d.typicalDurationDays != null ? String(d.typicalDurationDays) : '',
          latitude: d.latitude != null ? String(d.latitude) : '',
          longitude: d.longitude != null ? String(d.longitude) : '',
          highlights: d.highlights || '',
          nearbyAttractions: d.nearbyAttractions || '',
          activities: d.activities || '',
          accommodationInfo: d.accommodationInfo || '',
          travelTips: d.travelTips || '',
          safetyInfo: d.safetyInfo || '',
          entryFee: d.entryFee || '',
          openingHours: d.openingHours || '',
          transportationInfo: d.transportationInfo || '',
          parkingInfo: d.parkingInfo || '',
          accessibilityInfo: d.accessibilityInfo || '',
          rating: d.rating != null ? String(d.rating) : '',
        });
        const imgs = (d.images || []).map((i) => i.imageUrl).filter(Boolean);
        if (d.imageUrl && !imgs.includes(d.imageUrl)) imgs.unshift(d.imageUrl);
        const primary =
          d.primaryImageUrl ||
          (d.images || []).find((i) => i.isPrimary)?.imageUrl ||
          d.imageUrl ||
          imgs[0] ||
          '';
        setImageUrls(imgs);
        setCoverUrl(primary);
      })
      .catch((err) => setAlert({ type: 'danger', text: err.message || 'Unable to load destination.' }));
  }, [id, isEdit, token]);

  const handleChange = (field) => (e) => setForm((p) => ({ ...p, [field]: e.target.value }));

  const handleFilesUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setUploading(true);
    setAlert(null);
    try {
      const res = await destinationService.uploadImages(files, token);
      const added = Array.isArray(res?.imageUrls) ? res.imageUrls : [];
      setImageUrls((prev) => {
        const merged = [...new Set([...prev, ...added])];
        if (!coverUrl && merged.length > 0) {
          setCoverUrl(merged[0]);
        }
        return merged;
      });
      showToast(`${added.length} image(s) uploaded!`, 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Image upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const triggerReplaceImage = (idx) => {
    setReplaceIndex(idx);
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || replaceIndex == null) return;
    setUploading(true);
    setAlert(null);
    try {
      const res = await destinationService.uploadImages([file], token);
      const newUrl = res?.imageUrls?.[0];
      if (newUrl) {
        setImageUrls((prev) => {
          const oldUrl = prev[replaceIndex];
          const next = prev.map((u, i) => (i === replaceIndex ? newUrl : u));
          if (coverUrl === oldUrl) {
            setCoverUrl(newUrl);
          }
          return next;
        });
        showToast('Image replaced!', 'success');
      }
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Image replacement failed.' });
    } finally {
      setUploading(false);
      setReplaceIndex(null);
    }
  };

  const moveImage = (idx, direction) => {
    const target = idx + direction;
    if (target < 0 || target >= imageUrls.length) return;
    setImageUrls((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeImage = (url) => {
    setImageUrls((prev) => {
      const next = prev.filter((u) => u !== url);
      if (coverUrl === url) {
        setCoverUrl(next[0] || '');
      }
      return next;
    });
  };

  const handleMapSelect = (loc) => {
    const overwrite = loc.overwriteAdminFields !== false;
    setForm((prev) => ({
      ...prev,
      latitude: loc.latitude != null ? String(loc.latitude) : prev.latitude,
      longitude: loc.longitude != null ? String(loc.longitude) : prev.longitude,
      city: overwrite && loc.city ? loc.city : (prev.city.trim() ? prev.city : (loc.city || prev.city)),
      state: overwrite && loc.state ? loc.state : (prev.state.trim() ? prev.state : (loc.state || prev.state)),
      country: overwrite && loc.country ? loc.country : (prev.country.trim() ? prev.country : (loc.country || prev.country)),
      location: loc.location || prev.location,
      fullAddress: loc.fullAddress || prev.fullAddress,
    }));
  };

  const saveLocalDraft = () => {
    try {
      localStorage.setItem(draftKey, JSON.stringify({ form, imageUrls, coverUrl, savedAt: Date.now() }));
      setHasSavedDraft(true);
      showToast(t('form.draftSaved', 'Draft saved locally on this device.'), 'info');
    } catch {
      showToast('Unable to save draft locally.', 'warning');
    }
  };

  const restoreLocalDraft = () => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.form && typeof parsed.form === 'object' && !Array.isArray(parsed.form)) {
        setForm((prev) => ({ ...prev, ...parsed.form }));
      }
      if (Array.isArray(parsed?.imageUrls)) {
        setImageUrls(parsed.imageUrls.filter((u) => typeof u === 'string' && u.trim()));
      }
      if (typeof parsed?.coverUrl === 'string') setCoverUrl(parsed.coverUrl);
      showToast(t('form.draftRestored', 'Restored your saved local draft.'), 'success');
    } catch {
      showToast('Could not restore saved draft.', 'warning');
    }
  };

  const discardLocalDraft = () => {
    try {
      localStorage.removeItem(draftKey);
      setHasSavedDraft(false);
    } catch {
      // ignore
    }
  };

  const validateStep = (stepIdx) => {
    setAlert(null);
    if (stepIdx === 0) {
      if (!form.name.trim()) {
        setAlert({ type: 'danger', text: 'Destination name is required.' });
        return false;
      }
    } else if (stepIdx === 1) {
      if (!form.country.trim() || !form.state.trim() || !form.city.trim()) {
        setAlert({ type: 'danger', text: 'Country, state/province, and city/district are required.' });
        return false;
      }
      const latNum = Number(form.latitude);
      const lngNum = Number(form.longitude);
      const ok =
        form.latitude !== '' &&
        form.longitude !== '' &&
        Number.isFinite(latNum) &&
        Number.isFinite(lngNum) &&
        latNum >= -90 &&
        latNum <= 90 &&
        lngNum >= -180 &&
        lngNum <= 180;
      if (!ok) {
        setAlert({
          type: 'danger',
          text: 'Please select a valid destination location on the interactive map (latitude -90..90, longitude -180..180).',
        });
        return false;
      }
    } else if (stepIdx === 2) {
      if (!form.budget || Number(form.budget) < 0) {
        setAlert({ type: 'danger', text: 'Please enter a valid estimated budget.' });
        return false;
      }
    } else if (stepIdx === 3) {
      if (!form.description.trim()) {
        setAlert({ type: 'danger', text: 'Full description is required.' });
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((s) => Math.min(FORM_STEPS.length - 1, s + 1));
    }
  };

  const handlePrevStep = () => {
    setAlert(null);
    setCurrentStep((s) => Math.max(0, s - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setCurrentStep(0);
      setAlert({ type: 'danger', text: 'Destination name is required.' });
      return;
    }
    if (!form.country.trim() || !form.state.trim() || !form.city.trim()) {
      setCurrentStep(1);
      setAlert({ type: 'danger', text: 'Country, state/province, and city/district are required.' });
      return;
    }
    const latNum = Number(form.latitude);
    const lngNum = Number(form.longitude);
    const hasCoords =
      form.latitude !== '' &&
      form.longitude !== '' &&
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180;
    if (!hasCoords) {
      setCurrentStep(1);
      setAlert({
        type: 'danger',
        text: 'Please select a valid destination location on the interactive map (valid latitude -90..90 and longitude -180..180).',
      });
      return;
    }
    if (form.budget === '' || Number.isNaN(Number(form.budget)) || Number(form.budget) < 0) {
      setCurrentStep(2);
      setAlert({ type: 'danger', text: 'Please enter a valid estimated budget.' });
      return;
    }
    if (!form.description.trim()) {
      setCurrentStep(3);
      setAlert({ type: 'danger', text: 'Full description is required.' });
      return;
    }
    setSaving(true);
    setAlert(null);
    try {
      const activeCover = coverUrl && imageUrls.includes(coverUrl) ? coverUrl : (imageUrls[0] || null);
      const body = {
        name: form.name.trim(),
        shortDescription: form.shortDescription.trim(),
        description: form.description.trim(),
        country: form.country.trim(),
        state: form.state.trim(),
        city: form.city.trim(),
        location: form.location.trim() || [form.city, form.state, form.country].filter(Boolean).join(', '),
        fullAddress: form.fullAddress.trim() || null,
        category: form.category,
        season: form.season,
        bestTimeToVisit: form.bestTimeToVisit.trim(),
        budget: Number(form.budget),
        typicalDurationDays: form.typicalDurationDays ? Number(form.typicalDurationDays) : null,
        latitude: latNum,
        longitude: lngNum,
        highlights: form.highlights.trim(),
        nearbyAttractions: form.nearbyAttractions.trim(),
        activities: form.activities.trim(),
        accommodationInfo: form.accommodationInfo.trim(),
        travelTips: form.travelTips.trim(),
        safetyInfo: form.safetyInfo.trim(),
        entryFee: form.entryFee.trim() || null,
        openingHours: form.openingHours.trim() || null,
        transportationInfo: form.transportationInfo.trim() || null,
        parkingInfo: form.parkingInfo.trim() || null,
        accessibilityInfo: form.accessibilityInfo.trim() || null,
        rating: form.rating ? Number(form.rating) : null,
        imageUrls,
        imageUrl: activeCover,
        primaryImageUrl: activeCover,
      };

      if (isEdit) {
        await destinationService.update(id, body, token);
        showToast(
          isAdmin ? 'Destination updated!' : 'Destination updated and queued for admin review.',
          'success'
        );
      } else {
        await destinationService.create(body, token);
        discardLocalDraft();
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
      subtitle={isAdmin ? 'Publish or update platform destinations directly' : 'Upload multiple photos, choose a cover image, and pin the exact map location'}
    >
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

      <input
        ref={replaceInputRef}
        type="file"
        className="d-none"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleReplaceFile}
      />

      <form onSubmit={handleSubmit} noValidate className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm" style={{ maxWidth: 960 }}>
        {!isEdit && hasSavedDraft && (
          <div className="alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2 rounded-3 mb-3 py-2">
            <span className="small fw-semibold">
              <i className="fa-solid fa-floppy-disk me-2" />
              A local draft is saved on this device.
            </span>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-primary btn-sm rounded-pill px-3" onClick={restoreLocalDraft}>
                Restore Draft
              </button>
              <button type="button" className="btn btn-outline-secondary btn-sm rounded-pill px-3" onClick={discardLocalDraft}>
                {t('form.discardDraft', 'Discard')}
              </button>
            </div>
          </div>
        )}

        <div className="wizard-stepper mb-4 pb-3 border-bottom" role="tablist" aria-label="Destination form steps">
          {FORM_STEPS.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              role="tab"
              aria-selected={currentStep === idx}
              onClick={() => {
                setAlert(null);
                setCurrentStep(idx);
              }}
              className={`wizard-step-btn ${currentStep === idx ? 'active' : idx < currentStep ? 'completed' : ''}`}
            >
              <span className="badge rounded-circle bg-dark bg-opacity-10 text-current">{st.code}</span>
              <i className={`fa-solid ${st.icon}`} aria-hidden="true" />
              <span>{t(st.key, st.fallback)}</span>
            </button>
          ))}
        </div>

        <div className="row g-3">
          {currentStep === 0 && (
            <>
              <div className="col-12">
                <h5 className="fw-bold mb-1">A. {t('form.steps.basic', 'Basic Information')}</h5>
                <p className="text-muted small mb-2">Start with the destination name, category, season, and card summary.</p>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Destination Name *</label>
                <input type="text" className="form-control" value={form.name} onChange={handleChange('name')} required maxLength={120} />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Category *</label>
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
                <label className="form-label small fw-semibold">Primary Season *</label>
                <select className="form-select" value={form.season} onChange={handleChange('season')}>
                  {['Summer', 'Winter', 'Monsoon', 'Spring', 'Autumn', 'All Year'].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Short Description (Shown on cards, max 300 chars)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Misty Western Ghats hill station famous for strawberry farms, viewpoints, and lakes."
                  value={form.shortDescription}
                  onChange={handleChange('shortDescription')}
                  maxLength={300}
                />
              </div>
            </>
          )}

          {currentStep === 1 && (
            <>
              <div className="col-12">
                <h5 className="fw-bold mb-1">B. {t('form.steps.location', 'Location & Interactive Map')}</h5>
                <p className="text-muted small mb-2">Search, drag the pin, and verify coordinates and address details.</p>
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Country *</label>
                <input type="text" className="form-control" value={form.country} onChange={handleChange('country')} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">State / Province *</label>
                <input type="text" className="form-control" value={form.state} onChange={handleChange('state')} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">City / District *</label>
                <input type="text" className="form-control" value={form.city} onChange={handleChange('city')} required />
              </div>
              <div className="col-12">
                <InteractiveMapPicker
                  latitude={form.latitude}
                  longitude={form.longitude}
                  locationLabel={form.location}
                  fullAddress={form.fullAddress}
                  defaultSearch={[form.city || form.name, form.state].filter(Boolean).join(', ')}
                  onSelectLocation={handleMapSelect}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Latitude *</label>
                <input type="number" step="any" min={-90} max={90} className="form-control" placeholder="e.g. 17.9307" value={form.latitude} onChange={handleChange('latitude')} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Longitude *</label>
                <input type="number" step="any" min={-180} max={180} className="form-control" placeholder="e.g. 73.6477" value={form.longitude} onChange={handleChange('longitude')} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Display Location Label</label>
                <input type="text" className="form-control" placeholder="City, State, Country" value={form.location} onChange={handleChange('location')} />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Full Address (Auto-populated or Manual)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Complete street / area / district / postal address"
                  value={form.fullAddress}
                  onChange={handleChange('fullAddress')}
                  maxLength={500}
                />
              </div>
            </>
          )}

          {currentStep === 2 && (
            <>
              <div className="col-12">
                <h5 className="fw-bold mb-1">C. {t('form.steps.travel', 'Travel Information')}</h5>
                <p className="text-muted small mb-2">Set estimated budget, best season window, duration, and entry fee.</p>
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Estimated Budget (₹) *</label>
                <input type="number" className="form-control" min={0} value={form.budget} onChange={handleChange('budget')} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Best Time to Visit</label>
                <input type="text" className="form-control" placeholder="e.g. Oct - Mar" value={form.bestTimeToVisit} onChange={handleChange('bestTimeToVisit')} />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Recommended Duration (Days)</label>
                <input type="number" className="form-control" min={1} value={form.typicalDurationDays} onChange={handleChange('typicalDurationDays')} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Entry Fee (Optional)</label>
                <input type="text" className="form-control" placeholder="e.g. Free / ₹50 per adult" value={form.entryFee} onChange={handleChange('entryFee')} maxLength={200} />
              </div>
            </>
          )}

          {currentStep === 3 && (
            <>
              <div className="col-12">
                <h5 className="fw-bold mb-1">D. {t('form.steps.experience', 'Destination Experience')}</h5>
                <p className="text-muted small mb-2">Describe what makes this place memorable, key attractions, and activities.</p>
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Full Description *</label>
                <textarea className="form-control" rows={4} value={form.description} onChange={handleChange('description')} required />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Popular Attractions</label>
                <textarea className="form-control" rows={3} placeholder="e.g. Venna Lake, Arthur's Seat, Pratapgad Fort..." value={form.nearbyAttractions} onChange={handleChange('nearbyAttractions')} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Highlights</label>
                <textarea className="form-control" rows={3} placeholder="Key sunrise/sunset points, lakes, waterfalls..." value={form.highlights} onChange={handleChange('highlights')} />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Activities</label>
                <textarea className="form-control" rows={2} placeholder="e.g. Boating, trekking, strawberry picking, sightseeing..." value={form.activities} onChange={handleChange('activities')} />
              </div>
            </>
          )}

          {currentStep === 4 && (
            <>
              <div className="col-12">
                <h5 className="fw-bold mb-1">E. {t('form.steps.visitor', 'Visitor Information')}</h5>
                <p className="text-muted small mb-2">Optional practical details for travelers (accommodation, transport, safety, accessibility).</p>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Accommodation Information</label>
                <textarea className="form-control" rows={2} placeholder="e.g. Valley-view resorts, eco-homestays, budget cottages..." value={form.accommodationInfo} onChange={handleChange('accommodationInfo')} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Transportation Info (Optional)</label>
                <textarea className="form-control" rows={2} placeholder="Nearest railway station, airport, local buses or cabs..." value={form.transportationInfo} onChange={handleChange('transportationInfo')} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Travel Tips</label>
                <textarea className="form-control" rows={2} placeholder="Best transport routes, local passes, packing advice..." value={form.travelTips} onChange={handleChange('travelTips')} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Safety Information</label>
                <textarea className="form-control" rows={2} placeholder="Monsoon road advisories, cliff viewpoints caution..." value={form.safetyInfo} onChange={handleChange('safetyInfo')} />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Opening Hours (Optional)</label>
                <input type="text" className="form-control" placeholder="e.g. 6:00 AM – 7:00 PM Daily" value={form.openingHours} onChange={handleChange('openingHours')} maxLength={200} />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Parking Info (Optional)</label>
                <textarea className="form-control" rows={2} placeholder="On-site paid/free parking availability..." value={form.parkingInfo} onChange={handleChange('parkingInfo')} />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Accessibility Info (Optional)</label>
                <textarea className="form-control" rows={2} placeholder="Wheelchair paths, ramps, step-free access..." value={form.accessibilityInfo} onChange={handleChange('accessibilityInfo')} />
              </div>
            </>
          )}

          {currentStep === 5 && (
          <div className="col-12">
            <h5 className="fw-bold mb-1">F. {t('form.steps.photos', 'Photographs')}</h5>
            <p className="text-muted small mb-3">Upload multiple photos, set the main cover, reorder, or replace individual images.</p>
            <div className="p-3 rounded-4 border bg-light">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                <div>
                  <label className="form-label fw-bold small mb-0">
                    <i className="fa-solid fa-images text-primary me-2" />
                    Destination Photographs ({imageUrls.length})
                  </label>
                  <div className="small text-muted">
                    Upload multiple photos, reorder them, replace any slot, and choose which photo is the <strong>Main Cover</strong>.
                  </div>
                </div>
                <label className={`btn btn-primary btn-sm rounded-pill px-3 ${uploading ? 'disabled' : ''}`}>
                  <i className={`fa-solid ${uploading ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'} me-1`} />
                  {uploading ? 'Optimizing & Uploading...' : 'Upload Images'}
                  <input
                    type="file"
                    className="d-none"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFilesUpload}
                    disabled={uploading}
                  />
                </label>
              </div>

              {imageUrls.length === 0 ? (
                <div className="text-center py-4 bg-white rounded-3 border border-dashed text-muted small">
                  No images uploaded yet. Upload one or more destination photographs above.
                </div>
              ) : (
                <div className="row g-3 mt-1">
                  {imageUrls.map((url, idx) => {
                    const isCover = (coverUrl || imageUrls[0]) === url;
                    return (
                      <div key={`${url}-${idx}`} className="col-12 col-sm-6 col-md-4">
                        <div className={`bg-white rounded-4 overflow-hidden border shadow-sm h-100 d-flex flex-column ${isCover ? 'border-primary border-2' : ''}`}>
                          <div className="position-relative">
                            <img
                              src={getImageUrl(url)}
                              alt={`Destination preview ${idx + 1}`}
                              className="w-100"
                              style={{ height: 145, objectFit: 'cover' }}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                              }}
                            />
                            <span
                              className={`badge position-absolute top-0 start-0 m-2 rounded-pill ${isCover ? 'bg-primary' : 'bg-dark bg-opacity-75'}`}
                            >
                              {isCover ? '★ Main Cover' : `Gallery #${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0 m-2"
                              style={{ width: 26, height: 26, padding: 0, lineHeight: 1 }}
                              aria-label="Remove image"
                              onClick={() => removeImage(url)}
                            >
                              ×
                            </button>
                          </div>

                          <div className="p-2 d-flex flex-wrap gap-1 mt-auto">
                            <button
                              type="button"
                              className={`btn btn-sm rounded-pill flex-grow-1 ${isCover ? 'btn-primary' : 'btn-outline-primary'}`}
                              onClick={() => setCoverUrl(url)}
                              disabled={isCover}
                            >
                              {isCover ? 'Selected Cover' : 'Set as Cover'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill"
                              title="Replace image"
                              onClick={() => triggerReplaceImage(idx)}
                            >
                              <i className="fa-solid fa-arrows-rotate" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill"
                              title="Move earlier"
                              disabled={idx === 0}
                              onClick={() => moveImage(idx, -1)}
                            >
                              <i className="fa-solid fa-arrow-left" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm rounded-pill"
                              title="Move later"
                              disabled={idx === imageUrls.length - 1}
                              onClick={() => moveImage(idx, 1)}
                            >
                              <i className="fa-solid fa-arrow-right" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          )}

          {currentStep === 6 && (
            <div className="col-12">
              <h5 className="fw-bold mb-1">G. {t('form.steps.publish', 'Publication & Review')}</h5>
              <p className="text-muted small mb-3">
                {isAdmin
                  ? 'Admin-created destinations are published immediately upon confirmation.'
                  : 'Contributor submissions are reviewed by an Admin before appearing publicly.'}
              </p>
              <div className="p-3 rounded-4 border bg-light">
                <div className="row g-3 small">
                  <div className="col-md-6">
                    <div className="text-muted">Destination</div>
                    <div className="fw-bold fs-6">{form.name || '—'}</div>
                    <div className="text-muted">{form.category} · {form.season}</div>
                  </div>
                  <div className="col-md-6">
                    <div className="text-muted">Location</div>
                    <div className="fw-semibold">{[form.city, form.state, form.country].filter(Boolean).join(', ') || '—'}</div>
                    <div className="text-muted">Coords: {form.latitude || '—'}, {form.longitude || '—'}</div>
                  </div>
                  <div className="col-md-6">
                    <div className="text-muted">Budget &amp; Duration</div>
                    <div className="fw-semibold">₹{form.budget || '0'} · {form.typicalDurationDays || '—'} days</div>
                  </div>
                  <div className="col-md-6">
                    <div className="text-muted">Photographs</div>
                    <div className="fw-semibold">{imageUrls.length} uploaded</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-top d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div className="d-flex flex-wrap gap-2">
            {currentStep > 0 && (
              <button type="button" className="btn btn-outline-secondary rounded-pill px-4" onClick={handlePrevStep}>
                <i className="fa-solid fa-arrow-left me-1" /> {t('form.prev', 'Previous')}
              </button>
            )}
            {!isEdit && (
              <button type="button" className="btn btn-outline-primary rounded-pill px-3" onClick={saveLocalDraft}>
                <i className="fa-solid fa-floppy-disk me-1" /> {t('form.saveDraft', 'Save Draft')}
              </button>
            )}
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-light rounded-pill px-4"
              onClick={() => navigate(isAdmin ? '/admin/destinations' : '/contributor/destinations')}
            >
              Cancel
            </button>
            {currentStep < FORM_STEPS.length - 1 ? (
              <button type="button" className="btn btn-primary rounded-pill px-4" onClick={handleNextStep}>
                {t('form.next', 'Next Step')} <i className="fa-solid fa-arrow-right ms-1" />
              </button>
            ) : (
              <button type="submit" className="btn btn-primary rounded-pill px-4" disabled={saving || uploading}>
                {saving
                  ? 'Saving...'
                  : isEdit
                  ? t('form.saveChanges', 'Save Changes')
                  : isAdmin
                  ? t('form.publishBtn', 'Publish Destination')
                  : t('form.submitBtn', 'Submit for Approval')}
              </button>
            )}
          </div>
        </div>
      </form>
    </Layout>
  );
}
