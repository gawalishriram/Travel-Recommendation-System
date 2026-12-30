import { useEffect, useRef, useState } from 'react';
import { destinationService } from '../services/destinationService';

const TRAVEL_MODES = [
  { id: 'driving', label: 'Drive', icon: 'fa-car' },
  { id: 'walking', label: 'Walk', icon: 'fa-person-walking' },
  { id: 'cycling', label: 'Cycle', icon: 'fa-bicycle' },
];

function formatDuration(minutes) {
  const mins = Math.max(1, Number(minutes || 0));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs} hr ${rem} min` : `${hrs} hr`;
}

function getManeuverIcon(type, modifier) {
  if (type === 'depart') return 'fa-location-arrow';
  if (type === 'arrive') return 'fa-flag-checkered';
  if (type === 'roundabout' || type === 'rotary') return 'fa-rotate-right';
  if (modifier?.includes('left')) return 'fa-arrow-turn-up fa-rotate-270';
  if (modifier?.includes('right')) return 'fa-arrow-turn-up fa-rotate-90';
  return 'fa-arrow-up';
}

export default function DirectionsPanel({
  destination,
  origin,
  onOriginChange,
  routes,
  selectedRouteIndex,
  onRoutesChange,
  onSelectRoute,
}) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [mode, setMode] = useState('driving');
  const [startQuery, setStartQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [searchingStart, setSearchingStart] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [routingLoading, setRoutingLoading] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [showSteps, setShowSteps] = useState(false);

  const debounceRef = useRef(null);
  const skipNextSearchRef = useRef(false);

  const destLat = Number(destination?.latitude);
  const destLng = Number(destination?.longitude);
  const hasDestCoords =
    destination?.latitude != null &&
    destination?.longitude != null &&
    !Number.isNaN(destLat) &&
    !Number.isNaN(destLng);

  useEffect(() => {
    if (!panelOpen) return;
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const q = startQuery.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearchingStart(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setSearchingStart(true);
      try {
        const list = await destinationService.searchLocations(q);
        setSuggestions(Array.isArray(list) ? list : []);
      } catch {
        setSuggestions([]);
      } finally {
        setSearchingStart(false);
      }
    }, 400);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [startQuery, panelOpen]);

  const fetchRoute = async (originPoint, travelMode = mode) => {
    if (!hasDestCoords || !originPoint) return;
    setRoutingLoading(true);
    setRouteError('');
    try {
      const data = await destinationService.getDirections({
        originLat: originPoint.latitude,
        originLng: originPoint.longitude,
        destLat,
        destLng,
        mode: travelMode,
        alternatives: true,
      });
      const list = Array.isArray(data?.routes) ? data.routes : [];
      if (list.length === 0) {
        onRoutesChange([]);
        setRouteError('No road route was found between these points.');
        return;
      }
      onRoutesChange(list);
      onSelectRoute(0);
    } catch (err) {
      onRoutesChange([]);
      setRouteError(err.message || 'Unable to calculate route right now.');
    } finally {
      setRoutingLoading(false);
    }
  };

  const handleUseMyLocation = () => {
    setPanelOpen(true);
    setRouteError('');
    if (!navigator.geolocation) {
      setRouteError('Geolocation is not supported by your browser. Please enter a start city or address below.');
      return;
    }
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingGps(false);
        const point = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          label: 'Your Current Location',
        };
        skipNextSearchRef.current = true;
        setStartQuery('Your Current Location');
        setSuggestions([]);
        onOriginChange(point);
        fetchRoute(point, mode);
      },
      (err) => {
        setLocatingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setRouteError('Location permission was denied. Enter a starting city or landmark below instead.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setRouteError('Current GPS location is unavailable. Please enter a start location manually.');
        } else {
          setRouteError('Timed out detecting your GPS location. Please enter a start location manually.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handlePickStartSuggestion = (item) => {
    const lat = Number(item.latitude);
    const lng = Number(item.longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    const label = item.shortLabel || item.displayName || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    const point = { latitude: lat, longitude: lng, label };
    skipNextSearchRef.current = true;
    setStartQuery(label);
    setSuggestions([]);
    onOriginChange(point);
    fetchRoute(point, mode);
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (origin) {
      fetchRoute(origin, nextMode);
    }
  };

  const handleClearRoute = () => {
    onOriginChange(null);
    onRoutesChange([]);
    onSelectRoute(0);
    setStartQuery('');
    setSuggestions([]);
    setRouteError('');
    setShowSteps(false);
  };

  if (!hasDestCoords) return null;

  const activeRoute = Array.isArray(routes) && routes[selectedRouteIndex] ? routes[selectedRouteIndex] : null;
  const googleMapsUrl = origin
    ? `https://www.google.com/maps/dir/?api=1&origin=${origin.latitude},${origin.longitude}&destination=${destLat},${destLng}&travelmode=${mode}`
    : `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=${mode}`;

  return (
    <div className="mt-3 pt-3 border-top">
      <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between">
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm rounded-pill px-3"
            onClick={() => {
              if (!panelOpen) {
                setPanelOpen(true);
              } else if (origin) {
                fetchRoute(origin, mode);
              } else {
                handleUseMyLocation();
              }
            }}
          >
            <i className="fa-solid fa-route me-1" />
            Get Directions
          </button>
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline-secondary btn-sm rounded-pill px-3"
          >
            <i className="fa-solid fa-diamond-turn-right me-1" />
            Google Maps
          </a>
        </div>

        <a
          href={`https://www.openstreetmap.org/?mlat=${destLat}&mlon=${destLng}#map=12/${destLat}/${destLng}`}
          target="_blank"
          rel="noreferrer"
          className="small text-decoration-none"
        >
          OpenStreetMap <i className="fa-solid fa-arrow-up-right-from-square ms-1" />
        </a>
      </div>

      {panelOpen && (
        <div className="mt-3 p-3 bg-light rounded-4 border">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <span className="fw-semibold small text-dark">
              <i className="fa-solid fa-compass text-primary me-1" />
              Route to {destination.name}
            </span>
            {(origin || activeRoute || routeError) && (
              <button type="button" className="btn btn-link btn-sm p-0 text-muted text-decoration-none" onClick={handleClearRoute}>
                Clear
              </button>
            )}
          </div>

          <div className="d-flex flex-wrap gap-1 mb-2">
            {TRAVEL_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn btn-sm rounded-pill px-3 ${mode === m.id ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                onClick={() => handleModeChange(m.id)}
                disabled={routingLoading || locatingGps}
              >
                <i className={`fa-solid ${m.icon} me-1`} />
                {m.label}
              </button>
            ))}
          </div>

          <div className="input-group input-group-sm mb-2">
            <input
              type="text"
              className="form-control"
              placeholder="Start city, station, or address..."
              value={startQuery}
              onChange={(e) => setStartQuery(e.target.value)}
              aria-label="Start location for directions"
            />
            <button
              type="button"
              className="btn btn-outline-primary bg-white"
              onClick={handleUseMyLocation}
              disabled={locatingGps || routingLoading}
              title="Use browser GPS location"
            >
              {locatingGps ? (
                <span className="spinner-border spinner-border-sm" />
              ) : (
                <>
                  <i className="fa-solid fa-crosshairs me-1" />
                  Use GPS
                </>
              )}
            </button>
          </div>

          {searchingStart && (
            <div className="small text-muted mb-2">
              <span className="spinner-border spinner-border-sm me-1" /> Searching start locations...
            </div>
          )}

          {suggestions.length > 0 && (
            <div className="list-group mb-2 shadow-sm">
              {suggestions.slice(0, 5).map((item, idx) => (
                <button
                  key={`${item.latitude}-${item.longitude}-${idx}`}
                  type="button"
                  className="list-group-item list-group-item-action py-2 small text-start"
                  onClick={() => handlePickStartSuggestion(item)}
                >
                  <div className="fw-semibold text-dark">{item.shortLabel || item.displayName}</div>
                  {item.fullAddress && <div className="text-muted text-truncate">{item.fullAddress}</div>}
                </button>
              ))}
            </div>
          )}

          {routingLoading && (
            <div className="d-flex align-items-center gap-2 text-primary small py-2">
              <span className="spinner-border spinner-border-sm" />
              Calculating real road route...
            </div>
          )}

          {routeError && (
            <div className="alert alert-warning py-2 px-3 small mb-2 d-flex justify-content-between align-items-center gap-2">
              <span>{routeError}</span>
              {origin && (
                <button
                  type="button"
                  className="btn btn-outline-dark btn-sm rounded-pill px-2 py-0"
                  onClick={() => fetchRoute(origin, mode)}
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {activeRoute && !routingLoading && (
            <div className="bg-white rounded-3 border p-3 mt-2">
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <div className="fw-bold text-dark fs-6">
                    {Number(activeRoute.distanceKm).toFixed(1)} km{' '}
                    <span className="text-primary">• {formatDuration(activeRoute.durationMinutes)}</span>
                  </div>
                  <div className="small text-muted">
                    {activeRoute.summary || 'Recommended road route'} ({mode})
                  </div>
                </div>
                {Array.isArray(activeRoute.steps) && activeRoute.steps.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm rounded-pill px-3"
                    onClick={() => setShowSteps((prev) => !prev)}
                  >
                    <i className={`fa-solid fa-chevron-${showSteps ? 'up' : 'down'} me-1`} />
                    {showSteps ? 'Hide Steps' : `Steps (${activeRoute.steps.length})`}
                  </button>
                )}
              </div>

              {/* Ola/Uber-inspired Estimated Transport Expenses */}
              <div className="mt-3 pt-2 border-top">
                <div className="row g-2 small">
                  {mode === 'driving' ? (
                    <>
                      <div className="col-sm-6">
                        <div className="p-2 rounded-3 bg-light border">
                          <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                            <i className="fa-solid fa-taxi text-warning me-1" />
                            Est. Cab / Ride-Share
                          </div>
                          <div className="fw-bold text-dark">
                            ₹{Math.round(50 + Number(activeRoute.distanceKm) * 14).toLocaleString('en-IN')} – ₹
                            {Math.round(80 + Number(activeRoute.distanceKm) * 20).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                      <div className="col-sm-6">
                        <div className="p-2 rounded-3 bg-light border">
                          <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                            <i className="fa-solid fa-gas-pump text-primary me-1" />
                            Est. Self-Drive Fuel
                          </div>
                          <div className="fw-bold text-dark">
                            ₹{Math.round(Number(activeRoute.distanceKm) * 7.5).toLocaleString('en-IN')} – ₹
                            {Math.round(Number(activeRoute.distanceKm) * 10.5).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>
                    </>
                  ) : mode === 'cycling' ? (
                    <div className="col-12">
                      <div className="p-2 rounded-3 bg-light border">
                        <span className="text-muted me-2">
                          <i className="fa-solid fa-bicycle text-success me-1" />
                          Est. Bike / Cycle Rental:
                        </span>
                        <span className="fw-bold text-dark">₹0 (own cycle) – ₹250 / day</span>
                      </div>
                    </div>
                  ) : (
                    <div className="col-12">
                      <div className="p-2 rounded-3 bg-light border">
                        <span className="text-muted me-2">
                          <i className="fa-solid fa-person-walking text-success me-1" />
                          Walking Expense:
                        </span>
                        <span className="fw-bold text-success">₹0 (Free)</span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="text-muted mt-1" style={{ fontSize: '0.72rem' }}>
                  <i className="fa-solid fa-circle-info me-1" />
                  Estimated range based on route distance — not a live taxi booking.
                </div>
              </div>

              {routes.length > 1 && (
                <div className="d-flex flex-wrap gap-1 mt-2 pt-2 border-top">
                  {routes.map((r, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`btn btn-sm rounded-pill px-2 py-1 ${
                        idx === selectedRouteIndex ? 'btn-primary' : 'btn-outline-secondary'
                      }`}
                      style={{ fontSize: '0.75rem' }}
                      onClick={() => onSelectRoute(idx)}
                    >
                      Route {idx + 1}: {Number(r.distanceKm).toFixed(1)} km ({formatDuration(r.durationMinutes)})
                    </button>
                  ))}
                </div>
              )}

              {showSteps && Array.isArray(activeRoute.steps) && activeRoute.steps.length > 0 && (
                <ol className="list-group list-group-flush mt-2 pt-2 border-top" style={{ maxHeight: 220, overflowY: 'auto' }}>
                  {activeRoute.steps.map((step, idx) => (
                    <li key={idx} className="list-group-item px-0 py-2 small d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <i className={`fa-solid ${getManeuverIcon(step.maneuverType, step.maneuverModifier)} text-primary me-2`} />
                        <span>{step.instruction}</span>
                      </div>
                      <span className="text-muted text-nowrap">
                        {step.distanceKm > 0 ? `${Number(step.distanceKm).toFixed(1)} km` : ''}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
