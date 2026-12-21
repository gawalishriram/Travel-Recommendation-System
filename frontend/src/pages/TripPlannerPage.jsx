import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { destinationService } from '../services/destinationService';
import { itineraryService } from '../services/itineraryService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import UserLayout from '../components/UserLayout';
import AlertBanner from '../components/AlertBanner';
import DestinationMap from '../components/DestinationMap';

export default function TripPlannerPage() {
  const { user, logoutUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [destinations, setDestinations] = useState([]);
  const [itineraries, setItineraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState(null);

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [selectedDestId, setSelectedDestId] = useState('');
  const [stops, setStops] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setAlert(null);
    try {
      const [destList, tripList] = await Promise.all([
        destinationService.getAll().catch(() => []),
        itineraryService.getMyItineraries(user?.token),
      ]);
      const dests = Array.isArray(destList) ? destList : [];
      setDestinations(dests);
      setItineraries(Array.isArray(tripList) ? tripList : []);
      if (!selectedDestId && dests.length > 0) {
        setSelectedDestId(String(dests[0].destinationId));
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutUser();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to load trip planner.' });
    } finally {
      setLoading(false);
    }
  }, [user?.token, logoutUser, selectedDestId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const destMap = useMemo(() => {
    const map = new Map();
    destinations.forEach((d) => map.set(Number(d.destinationId), d));
    return map;
  }, [destinations]);

  const estimatedBudget = useMemo(() => {
    return stops.reduce((sum, s) => {
      const d = destMap.get(Number(s.destinationId));
      return sum + Number(d?.budget || 0);
    }, 0);
  }, [stops, destMap]);

  const mapDestinations = useMemo(() => {
    return stops
      .map((s) => destMap.get(Number(s.destinationId)))
      .filter((d) => d && d.latitude != null && d.longitude != null);
  }, [stops, destMap]);

  const previewRoute = useMemo(() => {
    const coords = mapDestinations.map((d) => [Number(d.latitude), Number(d.longitude)]);
    if (coords.length < 2) return [];
    return [{ routeIndex: 0, geometry: coords }];
  }, [mapDestinations]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setStartDate('');
    setEndDate('');
    setNotes('');
    setIsPublic(false);
    setStops([]);
  };

  const handleAddStop = () => {
    if (!selectedDestId) return;
    const d = destMap.get(Number(selectedDestId));
    if (!d) return;
    setStops((prev) => [
      ...prev,
      {
        destinationId: d.destinationId,
        destinationName: d.name,
        visitDate: startDate || '',
        notes: '',
      },
    ]);
  };

  const moveStop = (idx, delta) => {
    setStops((prev) => {
      const next = [...prev];
      const target = idx + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const removeStop = (idx) => {
    setStops((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTrip = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setAlert({ type: 'danger', text: 'Trip title is required.' });
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setAlert({ type: 'danger', text: 'End date cannot be earlier than start date.' });
      return;
    }

    setSaving(true);
    setAlert(null);
    const payload = {
      title: title.trim(),
      startDate: startDate || null,
      endDate: endDate || null,
      notes: notes.trim() || null,
      isPublic,
      stops: stops.map((s) => ({
        destinationId: Number(s.destinationId),
        visitDate: s.visitDate || null,
        notes: s.notes?.trim() || null,
      })),
    };

    try {
      if (editingId) {
        await itineraryService.update(editingId, payload, user.token);
        showToast('Trip itinerary updated!', 'success');
      } else {
        await itineraryService.create(payload, user.token);
        showToast('Trip itinerary saved!', 'success');
      }
      resetForm();
      await loadData();
    } catch (err) {
      setAlert({ type: 'danger', text: err.message || 'Unable to save trip itinerary.' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (trip) => {
    setEditingId(trip.itineraryId);
    setTitle(trip.title || '');
    setStartDate(trip.startDate || '');
    setEndDate(trip.endDate || '');
    setNotes(trip.notes || '');
    setIsPublic(Boolean(trip.isPublic));
    setStops(
      (trip.stops || []).map((s) => ({
        destinationId: s.destinationId,
        destinationName: s.destinationName,
        visitDate: s.visitDate || '',
        notes: s.notes || '',
      }))
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTrip = async (id) => {
    try {
      await itineraryService.remove(id, user.token);
      showToast('Trip itinerary deleted.', 'info');
      if (editingId === id) resetForm();
      await loadData();
    } catch (err) {
      showToast(err.message || 'Unable to delete trip.', 'error');
    }
  };

  const handleCopyShareLink = async (trip) => {
    const shareUrl = `${window.location.origin}/trips/share/${trip.shareToken}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Share link copied to clipboard!', 'success');
    } catch {
      showToast(shareUrl, 'info');
    }
  };

  return (
    <UserLayout
      title="Smart Trip Planner"
      subtitle="Build custom multi-destination itineraries, estimate budgets, and share trips"
    >
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      <div className="row g-4 mb-5">
        <div className="col-lg-6">
          <form onSubmit={handleSaveTrip} className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">{editingId ? 'Edit Trip Itinerary' : 'Plan a New Trip'}</h5>
              {editingId && (
                <button type="button" className="btn btn-link btn-sm p-0" onClick={resetForm}>
                  New Trip
                </button>
              )}
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Trip Title *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Western Ghats Monsoon Escape"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                required
              />
            </div>

            <div className="row g-2 mb-3">
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">Start Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="col-sm-6">
                <label className="form-label small fw-semibold">End Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Trip Notes</label>
              <textarea
                className="form-control"
                rows={2}
                placeholder="Packing checklist, transport preferences, group notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="p-3 rounded-4 bg-light border mb-3">
              <label className="form-label small fw-bold d-block mb-2">
                Add Destinations to Itinerary ({stops.length} stops)
              </label>
              <div className="input-group input-group-sm mb-3">
                <select
                  className="form-select"
                  value={selectedDestId}
                  onChange={(e) => setSelectedDestId(e.target.value)}
                >
                  <option value="">Choose approved destination...</option>
                  {destinations.map((d) => (
                    <option key={d.destinationId} value={d.destinationId}>
                      {d.name} ({d.city || d.location || 'India'}) — ₹{formatCurrency(d.budget)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleAddStop}
                  disabled={!selectedDestId}
                >
                  + Add Stop
                </button>
              </div>

              {stops.length === 0 ? (
                <p className="text-muted small mb-0">No destinations added yet. Add stops in your preferred visit order.</p>
              ) : (
                <div className="d-flex flex-column gap-2">
                  {stops.map((stop, idx) => (
                    <div key={`${stop.destinationId}-${idx}`} className="bg-white rounded-3 border p-2">
                      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                        <span className="fw-semibold small">
                          <span className="badge bg-primary rounded-pill me-2">{idx + 1}</span>
                          {stop.destinationName || destMap.get(Number(stop.destinationId))?.name}
                        </span>
                        <div className="btn-group btn-group-sm">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            disabled={idx === 0}
                            onClick={() => moveStop(idx, -1)}
                            title="Move up"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            disabled={idx === stops.length - 1}
                            onClick={() => moveStop(idx, 1)}
                            title="Move down"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger"
                            onClick={() => removeStop(idx)}
                            title="Remove stop"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                      <div className="row g-2">
                        <div className="col-sm-5">
                          <input
                            type="date"
                            className="form-control form-control-sm"
                            value={stop.visitDate}
                            onChange={(e) =>
                              setStops((prev) =>
                                prev.map((s, sIdx) => (sIdx === idx ? { ...s, visitDate: e.target.value } : s))
                              )
                            }
                          />
                        </div>
                        <div className="col-sm-7">
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="Stop note (e.g. Morning trek)..."
                            value={stop.notes}
                            maxLength={500}
                            onChange={(e) =>
                              setStops((prev) =>
                                prev.map((s, sIdx) => (sIdx === idx ? { ...s, notes: e.target.value } : s))
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
              <div className="form-check form-switch">
                <input
                  id="tripPublicToggle"
                  type="checkbox"
                  className="form-check-input"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <label htmlFor="tripPublicToggle" className="form-check-label small fw-semibold">
                  Enable Public Read-Only Share Link
                </label>
              </div>
              <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
                Est. Budget: ₹{formatCurrency(estimatedBudget)}
              </span>
            </div>

            <button type="submit" className="btn btn-primary rounded-pill px-4 w-100" disabled={saving}>
              {saving ? 'Calculating Legs & Saving...' : editingId ? 'Save Updated Itinerary' : 'Save Trip Itinerary'}
            </button>
          </form>
        </div>

        <div className="col-lg-6">
          <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm h-100">
            <h5 className="fw-bold mb-2">
              <i className="fa-solid fa-map-location-dot text-primary me-2" />
              Multi-Stop Route Preview
            </h5>
            <p className="text-muted small mb-3">
              Live visual preview of your stops. Exact road distances per leg are computed on save.
            </p>
            <DestinationMap
              destinations={mapDestinations}
              routes={previewRoute}
              selectedRouteIndex={0}
              height={360}
              onSelectDestination={(destId) => navigate(`/destinations/${destId}`)}
            />
          </div>
        </div>
      </div>

      {/* SAVED ITINERARIES */}
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        <h5 className="fw-bold mb-3">My Saved Trip Itineraries ({itineraries.length})</h5>
        {loading ? (
          <div className="text-center py-4">
            <div className="spinner-border text-primary" />
          </div>
        ) : itineraries.length === 0 ? (
          <p className="text-muted small mb-0">
            You haven&apos;t planned any custom trips yet. Use the planner above to organize your next route!
          </p>
        ) : (
          <div className="row g-3">
            {itineraries.map((trip) => (
              <div key={trip.itineraryId} className="col-md-6">
                <div className="p-3 rounded-4 border bg-light h-100 d-flex flex-column">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <h6 className="fw-bold mb-1 text-break">{trip.title}</h6>
                      <small className="text-muted d-block">
                        {trip.startDate || 'Flexible'} {trip.endDate ? `→ ${trip.endDate}` : ''}
                      </small>
                    </div>
                    <span className={`badge rounded-pill ${trip.isPublic ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-dark'}`}>
                      {trip.isPublic ? 'Shared Publicly' : 'Private'}
                    </span>
                  </div>

                  <div className="d-flex flex-wrap gap-2 small mb-2">
                    <span className="badge bg-white text-dark border">
                      {(trip.stops || []).length} Stop(s)
                    </span>
                    <span className="badge bg-white text-primary border">
                      Est. ₹{formatCurrency(trip.estimatedBudget)}
                    </span>
                    {trip.estimatedDistanceKm > 0 && (
                      <span className="badge bg-white text-info-emphasis border">
                        {Number(trip.estimatedDistanceKm).toFixed(1)} km road distance
                      </span>
                    )}
                  </div>

                  {(trip.stops || []).length > 0 && (
                    <ol className="small ps-3 mb-2 text-secondary">
                      {trip.stops.map((s) => (
                        <li key={s.itemId || s.visitOrder}>
                          <strong>{s.destinationName}</strong>
                          {s.legDistanceKm != null && (
                            <span className="text-muted"> ({Number(s.legDistanceKm).toFixed(1)} km leg)</span>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}

                  <div className="mt-auto d-flex flex-wrap gap-2 pt-2 border-top">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm rounded-pill px-3"
                      onClick={() => startEdit(trip)}
                    >
                      Edit
                    </button>
                    {trip.isPublic && trip.shareToken && (
                      <button
                        type="button"
                        className="btn btn-outline-success btn-sm rounded-pill px-3"
                        onClick={() => handleCopyShareLink(trip)}
                      >
                        <i className="fa-solid fa-share-nodes me-1" /> Copy Share Link
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline-danger btn-sm rounded-pill px-3 ms-auto"
                      onClick={() => handleDeleteTrip(trip.itineraryId)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UserLayout>
  );
}
