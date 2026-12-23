import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function DestinationMap({
  destinations = [],
  origin = null,
  routes = [],
  selectedRouteIndex = 0,
  height = 360,
  onSelectDestination,
  onSelectRoute,
}) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(containerRef.current, {
        scrollWheelZoom: false,
      }).setView([20.5937, 78.9629], 5);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapInstanceRef.current);
    }

    const map = mapInstanceRef.current;

    // Clear existing markers & route polylines before re-rendering
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.CircleMarker || layer instanceof L.Polyline) {
        map.removeLayer(layer);
      }
    });

    const bounds = [];

    // Draw inactive route alternatives first so the active route renders on top
    if (Array.isArray(routes) && routes.length > 0) {
      const renderOrder = routes
        .map((r, idx) => ({ route: r, idx }))
        .sort((a, b) => (a.idx === selectedRouteIndex ? 1 : b.idx === selectedRouteIndex ? -1 : 0));

      renderOrder.forEach(({ route, idx }) => {
        if (!Array.isArray(route?.geometry) || route.geometry.length < 2) return;
        const isActive = idx === selectedRouteIndex;
        const line = L.polyline(route.geometry, {
          color: isActive ? '#2563eb' : '#64748b',
          weight: isActive ? 5 : 4,
          opacity: isActive ? 0.92 : 0.55,
          dashArray: isActive ? null : '8 6',
        }).addTo(map);

        if (!isActive && onSelectRoute) {
          line.on('click', () => onSelectRoute(idx));
        }

        if (isActive) {
          route.geometry.forEach((pt) => {
            if (Array.isArray(pt) && pt.length >= 2) bounds.push([pt[0], pt[1]]);
          });
        }
      });
    }

    if (origin && origin.latitude != null && origin.longitude != null) {
      const originIcon = L.divIcon({
        className: 'travelai-origin-pin',
        html: '<div style="width:18px;height:18px;border-radius:50%;background:#10b981;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      L.marker([origin.latitude, origin.longitude], { icon: originIcon })
        .addTo(map)
        .bindPopup(`<strong>${escapeHtml(origin.label || 'Your Start Location')}</strong>`);
      bounds.push([origin.latitude, origin.longitude]);
    }

    destinations.forEach((d) => {
      if (d?.latitude == null || d?.longitude == null) return;
      const lat = Number(d.latitude);
      const lng = Number(d.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) return;

      const destIcon = L.divIcon({
        className: 'travelai-dest-pin',
        html: '<div style="width:28px;height:28px;border-radius:50%;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 3px 10px rgba(37,99,235,0.45);font-size:12px;"><i class="fa-solid fa-location-dot"></i></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const marker = L.marker([lat, lng], { icon: destIcon }).addTo(map);
      const distanceLine =
        d.distanceKm != null
          ? `<div style="color:#0284c7;font-weight:600;margin-top:2px;">${Number(d.distanceKm).toFixed(1)} km away</div>`
          : '';
      const budgetLine =
        d.budget != null ? `<div>Est. ₹${Number(d.budget).toLocaleString('en-IN')}</div>` : '';

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '170px';
      popupEl.innerHTML = `
        <div style="font-weight:700;font-size:14px;color:#0f172a;">${escapeHtml(d.name)}</div>
        <div style="font-size:12px;color:#64748b;">${escapeHtml(d.location || d.city || d.category || '')}</div>
        ${budgetLine}
        ${distanceLine}
      `;

      if (onSelectDestination) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'View Details';
        btn.style.cssText =
          'margin-top:8px;padding:4px 10px;border:none;border-radius:999px;background:#2563eb;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
        btn.onclick = () => onSelectDestination(d.destinationId);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      bounds.push([lat, lng]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 11);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    }

    const resizeTimer = setTimeout(() => {
      if (mapInstanceRef.current === map && containerRef.current) {
        map.invalidateSize();
      }
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
    };
  }, [destinations, origin, routes, selectedRouteIndex, onSelectDestination, onSelectRoute]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="leaflet-map-box"
      style={{ '--map-height': `${height}px` }}
      aria-label="Interactive Destination Map"
    />
  );
}
