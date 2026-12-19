import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

const FALLBACK_COORDS = [
  { name: 'Pune, Maharashtra, India', city: 'Pune', state: 'Maharashtra', country: 'India', lat: 18.5204, lng: 73.8567 },
  { name: 'Mumbai, Maharashtra, India', city: 'Mumbai', state: 'Maharashtra', country: 'India', lat: 19.076, lng: 72.8777 },
  { name: 'Manali, Himachal Pradesh, India', city: 'Manali', state: 'Himachal Pradesh', country: 'India', lat: 32.2432, lng: 77.1892 },
  { name: 'Mahabaleshwar, Maharashtra, India', city: 'Mahabaleshwar', state: 'Maharashtra', country: 'India', lat: 17.9307, lng: 73.6477 },
  { name: 'Goa, India', city: 'Panaji', state: 'Goa', country: 'India', lat: 15.2993, lng: 74.124 },
  { name: 'Jaipur, Rajasthan, India', city: 'Jaipur', state: 'Rajasthan', country: 'India', lat: 26.9124, lng: 75.7873 },
  { name: 'Munnar, Kerala, India', city: 'Munnar', state: 'Kerala', country: 'India', lat: 10.0889, lng: 77.0595 },
  { name: 'Leh, Ladakh, India', city: 'Leh', state: 'Ladakh', country: 'India', lat: 34.1526, lng: 77.5771 },
  { name: 'Rishikesh, Uttarakhand, India', city: 'Rishikesh', state: 'Uttarakhand', country: 'India', lat: 30.0869, lng: 78.2676 },
  { name: 'Darjeeling, West Bengal, India', city: 'Darjeeling', state: 'West Bengal', country: 'India', lat: 27.041, lng: 88.2663 },
];

export default function InteractiveMapPicker({
  latitude,
  longitude,
  onSelectLocation,
  defaultSearch = '',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;

  const [searchQuery, setSearchQuery] = useState(defaultSearch);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [resolvedAddress, setResolvedAddress] = useState('');
  const [searchNote, setSearchNote] = useState('');

  const reverseGeocode = async (lat, lng, shouldEmitAddress = true) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&addressdetails=1`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return;
      const data = await res.json();
      const addr = data?.address || {};
      const city = addr.city || addr.town || addr.village || addr.county || '';
      const state = addr.state || '';
      const country = addr.country || '';
      const displayName = data?.display_name || [city, state, country].filter(Boolean).join(', ');
      setResolvedAddress(displayName);
      if (shouldEmitAddress && onSelectRef.current) {
        onSelectRef.current({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          city,
          state,
          country,
          location: displayName,
        });
      }
    } catch {
      // Ignore offline/rate-limit reverse geocoding errors; coordinates remain valid
    }
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = latitude !== '' && latitude != null && !Number.isNaN(Number(latitude)) ? Number(latitude) : 20.5937;
    const initialLng = longitude !== '' && longitude != null && !Number.isNaN(Number(longitude)) ? Number(longitude) : 78.9629;
    const hasCoords = latitude !== '' && latitude != null && longitude !== '' && longitude != null;

    const map = L.map(containerRef.current, { scrollWheelZoom: true }).setView(
      [initialLat, initialLng],
      hasCoords ? 12 : 5
    );
    mapRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18,
    }).addTo(map);

    const placeOrMoveMarker = (lat, lng, shouldReverse = true) => {
      if (!markerRef.current) {
        const pinIcon = L.divIcon({
          className: 'travelai-picker-pin',
          html: '<div style="width:30px;height:30px;border-radius:50%;background:#ef4444;color:#fff;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 12px rgba(239,68,68,0.45);font-size:13px;"><i class="fa-solid fa-location-dot"></i></div>',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        markerRef.current = L.marker([lat, lng], { draggable: true, icon: pinIcon }).addTo(map);
        markerRef.current.on('dragend', () => {
          const pos = markerRef.current.getLatLng();
          if (onSelectRef.current) {
            onSelectRef.current({
              latitude: Number(pos.lat.toFixed(6)),
              longitude: Number(pos.lng.toFixed(6)),
            });
          }
          reverseGeocode(pos.lat, pos.lng, true);
        });
      } else {
        markerRef.current.setLatLng([lat, lng]);
      }

      if (onSelectRef.current) {
        onSelectRef.current({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
        });
      }
      if (shouldReverse) {
        reverseGeocode(lat, lng, true);
      }
    };

    if (hasCoords) {
      placeOrMoveMarker(initialLat, initialLng, false);
    }

    map.on('click', (e) => {
      placeOrMoveMarker(e.latlng.lat, e.latlng.lng, true);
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

  // Sync external manual coordinate edits onto the map marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (latitude === '' || longitude === '' || latitude == null || longitude == null) return;
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;

    if (!markerRef.current) {
      const pinIcon = L.divIcon({
        className: 'travelai-picker-pin',
        html: '<div style="width:30px;height:30px;border-radius:50%;background:#ef4444;color:#fff;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 12px rgba(239,68,68,0.45);font-size:13px;"><i class="fa-solid fa-location-dot"></i></div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });
      markerRef.current = L.marker([lat, lng], { draggable: true, icon: pinIcon }).addTo(map);
      markerRef.current.on('dragend', () => {
        const pos = markerRef.current.getLatLng();
        if (onSelectRef.current) {
          onSelectRef.current({
            latitude: Number(pos.lat.toFixed(6)),
            longitude: Number(pos.lng.toFixed(6)),
          });
        }
        reverseGeocode(pos.lat, pos.lng, true);
      });
      map.setView([lat, lng], 12);
    } else {
      const cur = markerRef.current.getLatLng();
      if (Math.abs(cur.lat - lat) > 0.0001 || Math.abs(cur.lng - lng) > 0.0001) {
        markerRef.current.setLatLng([lat, lng]);
        map.panTo([lat, lng]);
      }
    }
  }, [latitude, longitude]);

  const handleSearch = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearching(true);
    setSearchNote('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&q=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          setSuggestions(
            list.map((item) => ({
              label: item.display_name,
              lat: Number(item.lat),
              lng: Number(item.lon),
              city: item.address?.city || item.address?.town || item.address?.village || item.address?.county || '',
              state: item.address?.state || '',
              country: item.address?.country || '',
            }))
          );
          setSearching(false);
          return;
        }
      }
      throw new Error('Fallback');
    } catch {
      const lower = q.toLowerCase();
      const localMatches = FALLBACK_COORDS.filter((c) => c.name.toLowerCase().includes(lower));
      setSuggestions(
        localMatches.map((c) => ({
          label: c.name,
          lat: c.lat,
          lng: c.lng,
          city: c.city,
          state: c.state,
          country: c.country,
        }))
      );
      if (localMatches.length === 0) {
        setSearchNote('No matching places found. Try clicking directly on the map to pin your location.');
      }
    } finally {
      setSearching(false);
    }
  };

  const chooseSuggestion = (item) => {
    setSuggestions([]);
    setResolvedAddress(item.label);
    const map = mapRef.current;
    if (map) {
      map.setView([item.lat, item.lng], 13);
      if (!markerRef.current) {
        const pinIcon = L.divIcon({
          className: 'travelai-picker-pin',
          html: '<div style="width:30px;height:30px;border-radius:50%;background:#ef4444;color:#fff;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 4px 12px rgba(239,68,68,0.45);font-size:13px;"><i class="fa-solid fa-location-dot"></i></div>',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        markerRef.current = L.marker([item.lat, item.lng], { draggable: true, icon: pinIcon }).addTo(map);
      } else {
        markerRef.current.setLatLng([item.lat, item.lng]);
      }
    }
    if (onSelectRef.current) {
      onSelectRef.current({
        latitude: Number(item.lat.toFixed(6)),
        longitude: Number(item.lng.toFixed(6)),
        city: item.city,
        state: item.state,
        country: item.country,
        location: item.label,
      });
    }
  };

  return (
    <div className="p-3 rounded-4 border bg-light">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
        <div className="fw-bold small text-dark">
          <i className="fa-solid fa-map-location-dot text-primary me-2" />
          Interactive Map Location Picker
        </div>
        <small className="text-muted">
          Search a place, click anywhere on the map, or drag the red pin to set exact coordinates.
        </small>
      </div>

      <div className="position-relative mb-3">
        <div className="input-group">
          <input
            type="text"
            className="form-control"
            placeholder="Search destination, city, village, or landmark (e.g. Mahabaleshwar, Mapro Garden)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary px-3 fw-semibold"
            onClick={handleSearch}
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
          <div className="search-suggestions-dropdown">
            {suggestions.map((item, idx) => (
              <button
                key={idx}
                type="button"
                className="search-suggestion-item"
                onClick={() => chooseSuggestion(item)}
              >
                <span className="small fw-semibold text-dark text-break">{item.label}</span>
                <span className="badge bg-primary-subtle text-primary rounded-pill flex-shrink-0">
                  Select
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {searchNote && <div className="small text-muted mb-2">{searchNote}</div>}

      <div
        ref={containerRef}
        className="leaflet-map-box mb-2"
        style={{ '--map-height': '320px' }}
        aria-label="Interactive Location Picker Map"
      />

      {resolvedAddress && (
        <div className="small text-secondary bg-white border rounded-3 px-3 py-2 text-break">
          <i className="fa-solid fa-pin text-danger me-1" />
          <strong>Selected Location:</strong> {resolvedAddress}
        </div>
      )}
    </div>
  );
}
