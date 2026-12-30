import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getImageUrl } from '../services/api';
import { adminService } from '../services/adminService';
import { contributorService } from '../services/contributorService';
import { packageService } from '../services/packageService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import ContributorLayout from '../components/ContributorLayout';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

export default function PackageFormPage({ mode = 'CONTRIBUTOR' }) {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const isAdmin = mode === 'ADMIN';
  const { contributor, admin } = useAuth();
  const token = isAdmin ? admin?.token : contributor?.token;
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [destinations, setDestinations] = useState([]);
  const [form, setForm] = useState({
    destinationId: '',
    name: '',
    description: '',
    pricePerPerson: '',
    days: '3',
    nights: '2',
    maxTravelers: '10',
    accommodationDetails: '',
    includedServices: '',
    excludedServices: '',
    cancellationPolicy: '',
  });
  const [imageUrls, setImageUrls] = useState([]);
  const [itineraries, setItineraries] = useState([
    { dayNumber: 1, title: 'Arrival & Local Exploration', description: '', activities: '', mealsIncluded: 'Dinner', stayLocation: '' },
  ]);
  const [departures, setDepartures] = useState([
    { departureDate: '', totalCapacity: '10', priceOverride: '' },
  ]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    if (!token) return;
    const destPromise = isAdmin
      ? adminService.getAllDestinations(token)
      : contributorService.getMyDestinations(token);
    destPromise
      .then((list) => {
        const approved = (Array.isArray(list) ? list : []).filter((d) => d.approvalStatus === 'APPROVED');
        setDestinations(approved);
      })
      .catch(() => {});

    if (isEdit) {
      packageService
        .getById(id, token)
        .then((pkg) => {
          setForm({
            destinationId: String(pkg.destinationId || ''),
            name: pkg.name || '',
            description: pkg.description || '',
            pricePerPerson: pkg.pricePerPerson != null ? String(pkg.pricePerPerson) : '',
            days: String(pkg.days || 3),
            nights: String(pkg.nights ?? 2),
            maxTravelers: String(pkg.maxTravelers || 10),
            accommodationDetails: pkg.accommodationDetails || '',
            includedServices: pkg.includedServices || '',
            excludedServices: pkg.excludedServices || '',
            cancellationPolicy: pkg.cancellationPolicy || '',
          });
          setImageUrls((pkg.images || []).map((i) => i.imageUrl).filter(Boolean));
          if ((pkg.itineraries || []).length > 0) {
            setItineraries(
              pkg.itineraries.map((it) => ({
                dayNumber: it.dayNumber,
                title: it.title || '',
                description: it.description || '',
                activities: it.activities || '',
                mealsIncluded: it.mealsIncluded || '',
                stayLocation: it.stayLocation || '',
              }))
            );
          }
          if ((pkg.departures || []).length > 0) {
            setDepartures(
              pkg.departures.map((d) => ({
                departureId: d.departureId,
                departureDate: d.departureDate || '',
                totalCapacity: String(d.totalCapacity || 10),
                priceOverride: d.priceOverride != null ? String(d.priceOverride) : '',
              }))
            );
          }
        })
        .catch((err) => setAlert({ type: 'danger', text: err.message || 'Failed to load package.' }));
    }
  }, [id, isEdit, isAdmin, token]);

  const handleChange = (field) => (e) => setForm((p) => ({ ...p, [field]: e.target.value }));

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const res = await packageService.uploadImages(files, token);
      const urls = Array.isArray(res?.imageUrls) ? res.imageUrls : [];
      setImageUrls((prev) => [...new Set([...prev, ...urls])]);
      showToast(`${urls.length} package image(s) uploaded!`, 'success');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Image upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAlert(null);
    try {
      const body = {
        destinationId: Number(form.destinationId),
        name: form.name.trim(),
        description: form.description.trim(),
        pricePerPerson: Number(form.pricePerPerson),
        days: Number(form.days),
        nights: Number(form.nights),
        maxTravelers: Number(form.maxTravelers),
        accommodationDetails: form.accommodationDetails.trim(),
        includedServices: form.includedServices.trim(),
        excludedServices: form.excludedServices.trim(),
        cancellationPolicy: form.cancellationPolicy.trim(),
        imageUrls,
        itineraries: itineraries
          .filter((it) => it.title.trim())
          .map((it, idx) => ({
            dayNumber: Number(it.dayNumber) || idx + 1,
            title: it.title.trim(),
            description: it.description.trim(),
            activities: it.activities.trim(),
            mealsIncluded: it.mealsIncluded.trim(),
            stayLocation: it.stayLocation.trim(),
          })),
        departures: departures
          .filter((d) => d.departureDate)
          .map((d) => ({
            departureId: d.departureId || null,
            departureDate: d.departureDate,
            totalCapacity: Number(d.totalCapacity) || Number(form.maxTravelers),
            priceOverride: d.priceOverride ? Number(d.priceOverride) : null,
            active: true,
          })),
      };

      if (isEdit) {
        await packageService.update(id, body, token);
        showToast(isAdmin ? 'Package updated!' : 'Package update submitted for review.', 'success');
      } else {
        await packageService.create(body, token);
        showToast(isAdmin ? 'Package published!' : 'Package submitted for admin approval!', 'success');
      }

      navigate(isAdmin ? '/admin/packages' : '/contributor/packages');
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Could not save package.' });
    } finally {
      setSaving(false);
    }
  };

  const Layout = isAdmin ? AdminLayout : ContributorLayout;

  return (
    <Layout
      title={isEdit ? 'Edit Travel Package' : 'Create Travel Package'}
      subtitle={isAdmin ? 'Create or edit verified packages directly' : 'Select one of your approved destinations and submit for review'}
    >
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />

      <form onSubmit={handleSubmit} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm" style={{ maxWidth: 960 }}>
        <div className="row g-3 mb-4">
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Approved Destination</label>
            <select
              className="form-select"
              value={form.destinationId}
              onChange={handleChange('destinationId')}
              required
              disabled={isEdit && !isAdmin}
            >
              <option value="">-- Select Approved Destination --</option>
              {destinations.map((d) => (
                <option key={d.destinationId} value={d.destinationId}>
                  {d.name} ({d.city || d.state || d.country})
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Package Name</label>
            <input type="text" className="form-control" value={form.name} onChange={handleChange('name')} required />
          </div>

          <div className="col-md-3">
            <label className="form-label small fw-semibold">Price / Person (₹)</label>
            <input type="number" className="form-control" min={1} value={form.pricePerPerson} onChange={handleChange('pricePerPerson')} required />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Days</label>
            <input type="number" className="form-control" min={1} value={form.days} onChange={handleChange('days')} required />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Nights</label>
            <input type="number" className="form-control" min={0} value={form.nights} onChange={handleChange('nights')} required />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Max Travelers / Booking</label>
            <input type="number" className="form-control" min={1} value={form.maxTravelers} onChange={handleChange('maxTravelers')} required />
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold">Package Description</label>
            <textarea className="form-control" rows={3} value={form.description} onChange={handleChange('description')} required />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Accommodation Details</label>
            <textarea className="form-control" rows={2} value={form.accommodationDetails} onChange={handleChange('accommodationDetails')} />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Cancellation Policy</label>
            <textarea className="form-control" rows={2} value={form.cancellationPolicy} onChange={handleChange('cancellationPolicy')} />
          </div>

          <div className="col-md-6">
            <label className="form-label small fw-semibold">Included Services</label>
            <textarea className="form-control" rows={2} value={form.includedServices} onChange={handleChange('includedServices')} />
          </div>
          <div className="col-md-6">
            <label className="form-label small fw-semibold">Excluded Services</label>
            <textarea className="form-control" rows={2} value={form.excludedServices} onChange={handleChange('excludedServices')} />
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold">Package Images</label>
            <input type="file" className="form-control" multiple accept="image/jpeg,image/png,image/webp" onChange={handleUpload} disabled={uploading} />
            {imageUrls.length > 0 && (
              <div className="d-flex flex-wrap gap-2 mt-2">
                {imageUrls.map((u) => (
                  <div key={u} className="position-relative">
                    <img src={getImageUrl(u)} alt="" style={{ width: 96, height: 70, objectFit: 'cover', borderRadius: 8 }} />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm rounded-circle position-absolute top-0 end-0"
                      style={{ width: 22, height: 22, padding: 0, lineHeight: 1 }}
                      onClick={() => setImageUrls((prev) => prev.filter((x) => x !== u))}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* DAY-WISE ITINERARY */}
        <div className="border-top pt-4 mb-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h5 className="fw-bold mb-0">Day-Wise Itinerary</h5>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm rounded-pill"
              onClick={() =>
                setItineraries((p) => [
                  ...p,
                  { dayNumber: p.length + 1, title: '', description: '', activities: '', mealsIncluded: '', stayLocation: '' },
                ])
              }
            >
              + Add Day
            </button>
          </div>
          {itineraries.map((it, idx) => (
            <div key={idx} className="p-3 rounded-3 bg-light border mb-2">
              <div className="row g-2 align-items-center">
                <div className="col-3 col-md-2">
                  <input
                    type="number"
                    min={1}
                    className="form-control form-control-sm"
                    placeholder="Day #"
                    aria-label="Day number"
                    value={it.dayNumber}
                    onChange={(e) =>
                      setItineraries((prev) => prev.map((x, i) => (i === idx ? { ...x, dayNumber: e.target.value } : x)))
                    }
                  />
                </div>
                <div className="col-9 col-md-5">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Day title"
                    value={it.title}
                    onChange={(e) =>
                      setItineraries((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                    }
                  />
                </div>
                <div className="col-10 col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Meals / Stay location"
                    value={it.stayLocation}
                    onChange={(e) =>
                      setItineraries((prev) => prev.map((x, i) => (i === idx ? { ...x, stayLocation: e.target.value } : x)))
                    }
                  />
                </div>
                <div className="col-2 col-md-1 d-grid">
                  <button
                    type="button"
                    className="btn btn-outline-danger btn-sm"
                    aria-label="Remove day"
                    onClick={() => setItineraries((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    ×
                  </button>
                </div>
                <div className="col-12">
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    placeholder="Day description & activities"
                    value={it.description}
                    onChange={(e) =>
                      setItineraries((prev) => prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* AVAILABLE DEPARTURES */}
        <div className="border-top pt-4 mb-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <h5 className="fw-bold mb-0">Available Departure Dates & Seat Capacity</h5>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm rounded-pill"
              onClick={() =>
                setDepartures((p) => [...p, { departureDate: '', totalCapacity: form.maxTravelers || '10', priceOverride: '' }])
              }
            >
              + Add Departure Date
            </button>
          </div>
          {departures.map((d, idx) => (
            <div key={idx} className="row g-2 mb-2 align-items-center">
              <div className="col-12 col-sm-6 col-md-4">
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={d.departureDate}
                  onChange={(e) =>
                    setDepartures((prev) => prev.map((x, i) => (i === idx ? { ...x, departureDate: e.target.value } : x)))
                  }
                />
              </div>
              <div className="col-6 col-md-3">
                <input
                  type="number"
                  className="form-control form-control-sm"
                  placeholder="Seat capacity"
                  min={1}
                  value={d.totalCapacity}
                  onChange={(e) =>
                    setDepartures((prev) => prev.map((x, i) => (i === idx ? { ...x, totalCapacity: e.target.value } : x)))
                  }
                />
              </div>
              <div className="col-6 col-md-4">
                <input
                  type="number"
                  className="form-control form-control-sm"
                  placeholder="Optional price override (₹)"
                  value={d.priceOverride}
                  onChange={(e) =>
                    setDepartures((prev) => prev.map((x, i) => (i === idx ? { ...x, priceOverride: e.target.value } : x)))
                  }
                />
              </div>
              <div className="col-12 col-md-1 d-grid">
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  onClick={() => setDepartures((prev) => prev.filter((_, i) => i !== idx))}
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>

        <button type="submit" className="btn btn-primary rounded-pill px-4" disabled={saving || uploading}>
          {saving ? 'Saving...' : isEdit ? 'Save Changes' : isAdmin ? 'Publish Package' : 'Submit Package for Approval'}
        </button>
      </form>
    </Layout>
  );
}
