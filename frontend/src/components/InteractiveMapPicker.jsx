import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { destinationService } from '../services/destinationService';

function createPinIcon() {
  return L.divIcon({
    className: 'travelai-picker-pin',
    html: '<div style="width:30px;height:30px;border-radius:50%;background:#ef4444;color:#fff;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 12px rgba(239,68,68,0.45);font-size:13px;"><i class="fa-solid fa-location-dot"></i></div>',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function isValidCoordPair(lat, lng) {
  if (lat === '' || lng === '' || lat == null || lng == null) return false;
  const latNum = Number(lat);
  const lngNum = Number(lng);
  return (
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180
  );
}

export default function InteractiveMapPicker({
  latitude,
  longitude,
  locationLabel = '',
  fullAddress = '',
  onSelectLocation,
  defaultSearch = '',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const autoFillRef = useRef(true);
  const skipNextAutocompleteRef = useRef(false);
  const searchSeqRef = useRef(0);

  const [searchQuery, setSearchQuery] = useState(defaultSearch);
  const [searching, setSearching] = useState(false);
  const [reversing, setReversing] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [resolvedAddress, setResolvedAddress] = useState(fullAddress || '');
  const [resolvedLabel, setResolvedLabel] = useState(locationLabel || '');
  const [searchError, setSearchError] = useState('');
  const [autoFillAdminFields, setAutoFillAdminFields] = useState(true);

  useEffect(() => {
    autoFillRef.current = autoFillAdminFields;
  }, [autoFillAdminFields]);

  useEffect(() => {
    if (fullAddress) setResolvedAddress(fullAddress);
  }, [fullAddress]);

  useEffect(() => {
    if (locationLabel) setResolvedLabel(locationLabel);
  }, [locationLabel]);

  const emitSelection = useCallback((payload, forceAdminFields = false) => {
    if (onSelectRef.current) {
      onSelectRef.current({
        ...payload,
        overwriteAdminFields: forceAdminFields || autoFillRef.current,
      });
    }
  }, []);

  const performReverseGeocode = useCallback(
    async (lat, lng, emitFields = true) => {
      if (!isValidCoordPair(lat, lng)) return;
      setReversing(true);
      try {
        const res = await destinationService.reverseGeocode(lat, lng);
        const label = res?.shortLabel || [res?.city, res?.state, res?.country].filter(Boolean).join(', ');
        const address = res?.fullAddress || res?.displayName || label;
        setResolvedAddress(address || '');
        if (label) setResolvedLabel(label);
        if (emitFields) {
          emitSelection(
            {
              latitude: Number(Number(lat).toFixed(6)),
              longitude: Number(Number(lng).toFixed(6)),
              city: res?.city || '',
              state: res?.state || '',
              country: res?.country || '',
              location: label || address || '',
              fullAddress: address || '',
            },
            false
          );
        }
      } catch {
        // Coordinates remain valid even if reverse lookup is unavailable
      } finally {
        setReversing(false);
      }
    },
    [emitSelection]
  );

  const attachOrMoveMarker = useCallback(
    (map, lat, lng, { shouldReverse = true, zoomTo = null } = {}) => {
      if (!map || !isValidCoordPair(lat, lng)) return;
      const numLat = Number(lat);
      const numLng = Number(lng);

      if (!markerRef.current) {
        markerRef.current = L.marker([numLat, numLng], {
          draggable: true,
          icon: createPinIcon(),
        }).addTo(map);
        markerRef.current.on('dragend', () => {
          const pos = markerRef.current.getLatLng();
          emitSelection({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
          performReverseGeocode(pos.lat, pos.lng, true);
        });
      } else {
        markerRef.current.setLatLng([numLat, numLng]);
      }

      if (zoomTo != null) {
        map.setView([numLat, numLng], zoomTo);
      }

      if (shouldReverse) {
        emitSelection({
          latitude: Number(numLat.toFixed(6)),
          longitude: Number(numLng.toFixed(6)),
        });
        performReverseGeocode(numLat, numLng, true);
      }
    },
    [emitSelection, performReverseGeocode]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const hasCoords = isValidCoordPair(latitude, longitude);
    const initialLat = hasCoords ? Number(latitude) : 20.5937;
    const initialLng = hasCoords ? Number(longitude) : 78.9629;

    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(
      [initialLat, initialLng],
      hasCoords ? 12 : 5
    );
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    if (hasCoords) {
      attachOrMoveMarker(map, initialLat, initialLng, { shouldReverse: false });
    }

    map.on('click', (e) => {
      setSuggestions([]);
      setSearchError('');
      attachOrMoveMarker(map, e.latlng.lat, e.latlng.lng, { shouldReverse: true });
    });

    const resizeTimer = setTimeout(() => {
      if (mapRef.current === map && containerRef.current) {
        map.invalidateSize();
      }
    }, 200);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync manual coordinate edits onto the Leaflet marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isValidCoordPair(latitude, longitude)) return;
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!markerRef.current) {
      attachOrMoveMarker(map, lat, lng, { shouldReverse: false, zoomTo: 12 });
    } else {
      const cur = markerRef.current.getLatLng();
      if (Math.abs(cur.lat - lat) > 0.0001 || Math.abs(cur.lng - lng) > 0.0001) {
        markerRef.current.setLatLng([lat, lng]);
        map.panTo([lat, lng]);
      }
    }
  }, [latitude, longitude, attachOrMoveMarker]);

  const runPlaceSearch = useCallback(async (rawQuery) => {
    const q = (rawQuery || '').trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const seq = ++searchSeqRef.current;
    setSearching(true);
    setSearchError('');
    try {
      const list = await destinationService.searchLocations(q);
      if (seq !== searchSeqRef.current) return;
      const items = Array.isArray(list) ? list : [];
      setSuggestions(items);
      if (items.length === 0) {
        setSearchError('No matching places found. Try another keyword or click directly on the map.');
      }
    } catch (err) {
      if (seq !== searchSeqRef.current) return;
      setSuggestions([]);
      setSearchError(err.message || 'Location search failed. You can click directly on the map to pin.');
    } finally {
      if (seq === searchSeqRef.current) {
        setSearching(false);
      }
    }
  }, []);

  // Debounced autocomplete when Contributor types >= 3 chars
  useEffect(() => {
    if (skipNextAutocompleteRef.current) {
      skipNextAutocompleteRef.current = false;
      return undefined;
    }
    const q = searchQuery.trim();
    if (q.length < 3) {
      setSuggestions([]);
      return undefined;
    }
    const timer = setTimeout(() => {
      runPlaceSearch(q);
    }, 380);
    return () => clearTimeout(timer);
  }, [searchQuery, runPlaceSearch]);

  const chooseSuggestion = (item) => {
    skipNextAutocompleteRef.current = true;
    setSuggestions([]);
    setSearchError('');
    setSearchQuery(item.shortLabel || item.displayName || '');
    const address = item.fullAddress || item.displayName || '';
    const label = item.shortLabel || [item.city, item.state, item.country].filter(Boolean).join(', ');
    setResolvedAddress(address);
    setResolvedLabel(label);

    const map = mapRef.current;
    if (map) {
      attachOrMoveMarker(map, item.latitude, item.longitude, { shouldReverse: false, zoomTo: 13 });
    }

    emitSelection(
      {
        latitude: Number(Number(item.latitude).toFixed(6)),
        longitude: Number(Number(item.longitude).toFixed(6)),
        city: item.city || '',
        state: item.state || '',
        country: item.country || '',
        location: label || address,
        fullAddress: address,
      },
      true
    );
  };

  const hasValidSelection = isValidCoordPair(latitude, longitude);

  return (
    <div className="p-3 rounded-4 border bg-light">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="fw-bold small text-dark">
          <i className="fa-solid fa-map-location-dot text-primary me-2" />
          Interactive Destination Location *
        </div>
        <div className="form-check form-switch m-0">
          <input
            id="autoFillLocationSwitch"
            className="form-check-input"
            type="checkbox"
            checked={autoFillAdminFields}
            onChange={(e) => setAutoFillAdminFields(e.target.checked)}
          />
          <label className="form-check-label small text-muted" htmlFor="autoFillLocationSwitch">
            Auto-fill city, state &amp; country
          </label>
        </div>
      </div>

      <small className="text-muted d-block mb-2">
        Search and select a place, click on the map, or drag the red pin to set exact coordinates.
      </small>

      <div className="position-relative mb-3">
        <div className="input-group">
          <input
            type="text"
            className="form-control"
            placeholder="Search destination, city, landmark, or village (e.g. Mahabaleshwar)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                runPlaceSearch(searchQuery);
              }
            }}
            aria-label="Search destination location"
          />
          <button
            type="button"
            className="btn btn-primary px-3 fw-semibold"
            onClick={() => runPlaceSearch(searchQuery)}
            disabled={searching}
          >
            {searching ? (
              <span className="spinner-border spinner-border-sm" />
            ) : (
              <>
                <i className="fa-solid fa-magnifying-glass me-1" /> Search Map
              </>
            )}
          </button>
        </div>

        {suggestions.length > 0 && (
          <div className="search-suggestions-dropdown" role="listbox" aria-label="Location suggestions">
            {suggestions.map((item, idx) => (
              <button
                key={`${item.latitude}-${item.longitude}-${idx}`}
                type="button"
                role="option"
                className="search-suggestion-item"
                onClick={() => chooseSuggestion(item)}
              >
                <div className="text-start min-w-0">
                  <div className="small fw-semibold text-dark text-break">
                    {item.shortLabel || item.displayName}
                  </div>
                  {item.fullAddress && (
                    <div className="text-muted text-break" style={{ fontSize: '0.75rem' }}>
                      {item.fullAddress}
                    </div>
                  )}
                </div>
                <span className="badge bg-primary-subtle text-primary rounded-pill flex-shrink-0">
                  Pin
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {searchError && (
        <div className="small text-warning-emphasis bg-warning-subtle border border-warning-subtle rounded-3 px-3 py-2 mb-2">
          <i className="fa-solid fa-triangle-exclamation me-1" />
          {searchError}
        </div>
      )}

      <div
        ref={containerRef}
        className="leaflet-map-box mb-2"
        style={{ '--map-height': '320px' }}
        aria-label="Interactive Location Picker Map"
      />

      <div className="bg-white border rounded-3 p-3 d-flex justify-content-between align-items-start flex-wrap gap-2">
        <div className="min-w-0 flex-grow-1">
          <div className="d-flex align-items-center flex-wrap gap-2 mb-1">
            <span className={`badge rounded-pill ${hasValidSelection ? 'bg-success-subtle text-success' : 'bg-secondary-subtle text-secondary'}`}>
              <i className={`fa-solid ${hasValidSelection ? 'fa-circle-check' : 'fa-location-crosshairs'} me-1`} />
              {hasValidSelection ? 'Location Pinned' : 'No Location Selected Yet'}
            </span>
            {hasValidSelection && (
              <span className="badge bg-light text-dark border rounded-pill">
                {Number(latitude).toFixed(6)}, {Number(longitude).toFixed(6)}
              </span>
            )}
            {reversing && (
              <span className="small text-primary">
                <span className="spinner-border spinner-border-sm me-1" />
                Resolving address...
              </span>
            )}
          </div>

          {resolvedLabel && (
            <div className="small fw-semibold text-dark text-break">
              {resolvedLabel}
            </div>
          )}
          <div className="small text-muted text-break">
            {resolvedAddress || (hasValidSelection ? 'Coordinates selected cleanly. You can also type or lookup an address.' : 'Search a place above or click anywhere on the map to pin coordinates.')}
          </div>
        </div>

        {hasValidSelection && (
          <button
            type="button"
            className="btn btn-outline-primary btn-sm rounded-pill px-3 flex-shrink-0"
            onClick={() => performReverseGeocode(Number(latitude), Number(longitude), true)}
            disabled={reversing}
          >
            <i className="fa-solid fa-rotate me-1" /> Verify Address
          </button>
        )}
      </div>
    </div>
  );
}
