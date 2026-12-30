import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import { destinationService } from '../services/destinationService';

const NEARBY_CATEGORIES = [
  { id: 'restaurants', icon: 'fa-utensils', color: '#ea580c' },
  { id: 'hotels', icon: 'fa-hotel', color: '#2563eb' },
  { id: 'hostels', icon: 'fa-bed', color: '#7c3aed' },
  { id: 'attractions', icon: 'fa-camera-retro', color: '#059669' },
  { id: 'hospitals', icon: 'fa-hospital', color: '#dc2626' },
  { id: 'pharmacies', icon: 'fa-prescription-bottle-medical', color: '#16a34a' },
  { id: 'bus_stops', icon: 'fa-bus', color: '#0284c7' },
  { id: 'railway_stations', icon: 'fa-train', color: '#4f46e5' },
  { id: 'airports', icon: 'fa-plane', color: '#0f766e' },
  { id: 'parking', icon: 'fa-square-parking', color: '#475569' },
  { id: 'shopping', icon: 'fa-bag-shopping', color: '#db2777' },
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function ExploreNearbyPanel({ destination, onDirectionsToPlace }) {
  const { t } = useLanguage();
  const [category, setCategory] = useState('restaurants');
  const [places, setPlaces] = useState([]);
  const [available, setAvailable] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);

  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const leafletRef = useRef(null);

  const hasCoords =
    destination?.latitude != null &&
    destination?.longitude != null &&
    Number.isFinite(Number(destination.latitude)) &&
    Number.isFinite(Number(destination.longitude));

  const activeCategoryMeta = useMemo(
    () => NEARBY_CATEGORIES.find((c) => c.id === category) || NEARBY_CATEGORIES[0],
    [category]
  );

  const loadCategory = useCallback(
    async (cat, signal) => {
      if (!hasCoords) return;
      setLoading(true);
      setStatusMessage('');
      setSelectedPlaceId(null);
      try {
        const res = await destinationService.getNearbyPlaces(
          {
            lat: Number(destination.latitude),
            lng: Number(destination.longitude),
            category: cat,
          },
          { signal }
        );
        if (signal?.aborted) return;
        const isOk = res?.available !== false;
        setAvailable(isOk);
        setPlaces(Array.isArray(res?.places) ? res.places : []);
        if (!isOk && res?.message) {
          setStatusMessage(res.message);
        }
      } catch (err) {
        if (signal?.aborted || err?.name === 'AbortError') return;
        setAvailable(false);
        setPlaces([]);
        setStatusMessage(err?.message || t('nearby.unavailable', 'Live nearby places service is temporarily unavailable.'));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [hasCoords, destination?.latitude, destination?.longitude, t]
  );

  useEffect(() => {
    if (!hasCoords) return;
    const controller = new AbortController();
    loadCategory(category, controller.signal);
    return () => controller.abort();
  }, [category, hasCoords, loadCategory]);

  // Lazy-initialize Leaflet map only when coordinates exist
  useEffect(() => {
    if (!hasCoords || !mapContainerRef.current) return;
    let cancelled = false;

    async function syncMap() {
      if (!leafletRef.current) {
        const L = (await import('leaflet')).default;
        await import('leaflet/dist/leaflet.css');
        leafletRef.current = L;
      }
      if (cancelled || !mapContainerRef.current) return;
      const L = leafletRef.current;

      if (!mapRef.current) {
        mapRef.current = L.map(mapContainerRef.current, {
          center: [Number(destination.latitude), Number(destination.longitude)],
          zoom: 13,
          scrollWheelZoom: false,
        });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(mapRef.current);
        layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
      }

      const layer = layerGroupRef.current;
      layer.clearLayers();

      const bounds = [];
      const destLatLng = [Number(destination.latitude), Number(destination.longitude)];
      bounds.push(destLatLng);

      L.circleMarker(destLatLng, {
        radius: 9,
        color: '#1d4ed8',
        fillColor: '#2563eb',
        fillOpacity: 0.95,
        weight: 2,
      })
        .bindPopup(`<strong>${escapeHtml(destination.name)}</strong>`)
        .addTo(layer);

      places.forEach((p) => {
        if (p.latitude == null || p.longitude == null) return;
        const coords = [Number(p.latitude), Number(p.longitude)];
        bounds.push(coords);
        const isSelected = selectedPlaceId === p.id;
        L.circleMarker(coords, {
          radius: isSelected ? 9 : 7,
          color: '#ffffff',
          fillColor: activeCategoryMeta.color,
          fillOpacity: 0.9,
          weight: isSelected ? 3 : 2,
        })
          .bindPopup(
            `<div><strong>${escapeHtml(p.name)}</strong><br/><small>${escapeHtml(p.distanceKm)} km ${escapeHtml(
              t('nearby.distanceAway', 'away')
            )}</small></div>`
          )
          .on('click', () => setSelectedPlaceId(p.id))
          .addTo(layer);
      });

      if (bounds.length > 1) {
        mapRef.current.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
      } else {
        mapRef.current.setView(destLatLng, 13);
      }
    }

    syncMap();
    return () => {
      cancelled = true;
    };
  }, [hasCoords, destination?.latitude, destination?.longitude, destination?.name, places, activeCategoryMeta.color, selectedPlaceId, t]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  if (!hasCoords) {
    return null;
  }

  return (
    <section className="bg-white rounded-4 border p-4 shadow-sm mb-4" aria-label={t('nearby.title', 'Explore Nearby Places')}>
      <div className="d-flex justify-content-between align-items-end flex-wrap gap-2 mb-3">
        <div>
          <h4 className="fw-bold mb-1">
            <i className="fa-solid fa-map-pin text-primary me-2" />
            {t('nearby.title', 'Explore Nearby Places')}
          </h4>
          <p className="text-muted small mb-0">
            {t('nearby.subtitle', 'Real OpenStreetMap places around this destination with distance & directions')}
          </p>
        </div>
      </div>

      <div className="nearby-cat-scroll mb-3" role="tablist" aria-label="Nearby categories">
        {NEARBY_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={category === cat.id}
            onClick={() => setCategory(cat.id)}
            className={`nearby-cat-pill ${category === cat.id ? 'active' : ''}`}
          >
            <i className={`fa-solid ${cat.icon}`} style={{ color: category === cat.id ? '#fff' : cat.color }} />
            <span>{t(`nearby.categories.${cat.id}`, cat.id)}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-5 text-center text-muted">
          <div className="spinner-border text-primary spinner-border-sm me-2" />
          Loading nearby {t(`nearby.categories.${category}`, category)}...
        </div>
      ) : !available ? (
        <div className="alert alert-warning rounded-3 d-flex justify-content-between align-items-center flex-wrap gap-2 mb-0">
          <span className="small">
            <i className="fa-solid fa-circle-info me-2" />
            {statusMessage || t('nearby.unavailable', 'Live nearby places service is temporarily unavailable.')}
          </span>
          <button
            type="button"
            className="btn btn-outline-dark btn-sm rounded-pill px-3"
            onClick={() => loadCategory(category)}
          >
            {t('home.retry', 'Retry')}
          </button>
        </div>
      ) : (
        <div className="row g-3">
          <div className="col-lg-6">
            <div
              ref={mapContainerRef}
              className="leaflet-map-box border"
              style={{ '--map-height': '320px' }}
              aria-label="Nearby places interactive map"
            />
          </div>
          <div className="col-lg-6">
            {places.length === 0 ? (
              <div className="h-100 d-flex flex-column justify-content-center align-items-center text-center p-4 bg-light rounded-3 border text-muted small">
                <i className={`fa-solid ${activeCategoryMeta.icon} fs-3 mb-2`} />
                {t('nearby.empty', 'No mapped places found in this category within range.')}
              </div>
            ) : (
              <div className="d-flex flex-column gap-2" style={{ maxHeight: 320, overflowY: 'auto' }}>
                {places.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setSelectedPlaceId(p.id)}
                    className={`p-3 rounded-3 border bg-light d-flex justify-content-between align-items-start gap-2 ${
                      selectedPlaceId === p.id ? 'border-primary bg-primary-subtle' : ''
                    }`}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="min-w-0">
                      <div className="fw-bold small text-dark text-break">{p.name}</div>
                      {p.address && <div className="text-muted" style={{ fontSize: '0.78rem' }}>{p.address}</div>}
                      <div className="d-flex flex-wrap gap-2 mt-1" style={{ fontSize: '0.75rem' }}>
                        <span className="badge bg-white text-primary border rounded-pill">
                          {p.distanceKm} km {t('nearby.distanceAway', 'away')}
                        </span>
                        {p.stars && (
                          <span className="badge bg-warning-subtle text-dark rounded-pill">
                            ★ {p.stars}
                          </span>
                        )}
                        {p.cuisine && (
                          <span className="text-muted text-capitalize">{p.cuisine.replace(/;/g, ', ')}</span>
                        )}
                      </div>
                      {p.openingHours && (
                        <div className="text-muted mt-1" style={{ fontSize: '0.75rem' }}>
                          <i className="fa-regular fa-clock me-1" />
                          {t('nearby.openHours', 'Hours')}: {p.openingHours}
                        </div>
                      )}
                    </div>
                    <div className="d-flex flex-column gap-1 flex-shrink-0">
                      {onDirectionsToPlace && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm rounded-pill px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDirectionsToPlace(p);
                          }}
                        >
                          <i className="fa-solid fa-route me-1" />
                          {t('nearby.directions', 'Directions')}
                        </button>
                      )}
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=16/${p.latitude}/${p.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="btn btn-outline-secondary btn-sm rounded-pill px-2"
                        style={{ fontSize: '0.74rem' }}
                      >
                        OSM Map
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
