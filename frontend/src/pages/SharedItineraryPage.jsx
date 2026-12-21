import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { itineraryService } from '../services/itineraryService';
import PublicNavbar from '../components/PublicNavbar';
import DestinationMap from '../components/DestinationMap';

export default function SharedItineraryPage() {
  const { shareToken } = useParams();
  const navigate = useNavigate();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    itineraryService
      .getShared(shareToken)
      .then((data) => {
        if (active) setTrip(data);
      })
      .catch((err) => {
        if (active) setError(err.message || 'This shared itinerary is unavailable or private.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [shareToken]);

  const mapDestinations = useMemo(() => {
    return (trip?.stops || [])
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => ({
        destinationId: s.destinationId,
        name: `${s.visitOrder}. ${s.destinationName}`,
        location: s.location,
        budget: s.destinationBudget,
        latitude: s.latitude,
        longitude: s.longitude,
      }));
  }, [trip]);

  const route = useMemo(() => {
    const coords = mapDestinations.map((d) => [Number(d.latitude), Number(d.longitude)]);
    return coords.length >= 2 ? [{ routeIndex: 0, geometry: coords }] : [];
  }, [mapDestinations]);

  return (
    <div className="min-vh-100 bg-light">
      <PublicNavbar />
      <div className="container py-4 py-lg-5">
        {loading ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <div className="spinner-border text-primary mb-2" />
            <div className="text-muted">Loading shared itinerary...</div>
          </div>
        ) : error || !trip ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <i className="fa-solid fa-lock fa-2x text-muted mb-3" />
            <h4 className="fw-bold">Shared Trip Unavailable</h4>
            <p className="text-muted">{error || 'This itinerary does not exist or is set to private.'}</p>
            <Link to="/destinations" className="btn btn-primary rounded-pill px-4">
              Explore Destinations
            </Link>
          </div>
        ) : (
          <>
            <div className="bg-white rounded-4 border p-4 shadow-sm mb-4">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
                <div>
                  <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-1 mb-2">
                    Shared Travel Itinerary
                  </span>
                  <h2 className="fw-bold mb-1">{trip.title}</h2>
                  <p className="text-muted small mb-0">
                    Planned by <strong>{trip.ownerName || 'Traveler'}</strong>
                    {trip.startDate ? ` · ${trip.startDate}` : ''}
                    {trip.endDate ? ` to ${trip.endDate}` : ''}
                  </p>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <span className="badge bg-light text-dark border rounded-pill px-3 py-2">
                    Est. Budget: ₹{formatCurrency(trip.estimatedBudget)}
                  </span>
                  {trip.estimatedDistanceKm > 0 && (
                    <span className="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2">
                      {Number(trip.estimatedDistanceKm).toFixed(1)} km total road distance
                    </span>
                  )}
                </div>
              </div>
              {trip.notes && <p className="text-secondary mt-3 mb-0">{trip.notes}</p>}
            </div>

            <div className="row g-4">
              <div className="col-lg-6">
                <div className="bg-white rounded-4 border p-4 shadow-sm h-100">
                  <h5 className="fw-bold mb-3">Itinerary Stops ({(trip.stops || []).length})</h5>
                  {(trip.stops || []).length === 0 ? (
                    <p className="text-muted small mb-0">No stops listed in this itinerary.</p>
                  ) : (
                    <div className="d-flex flex-column gap-3">
                      {trip.stops.map((stop) => (
                        <div key={stop.itemId || stop.visitOrder} className="p-3 rounded-3 bg-light border">
                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                            <span className="fw-bold">
                              <span className="badge bg-primary rounded-pill me-2">{stop.visitOrder}</span>
                              {stop.destinationName}
                            </span>
                            <Link to={`/destinations/${stop.destinationId}`} className="small fw-semibold">
                              View Destination
                            </Link>
                          </div>
                          <div className="small text-muted mt-1">
                            {stop.visitDate && <span className="me-2">Date: {stop.visitDate}</span>}
                            {stop.legDistanceKm != null && (
                              <span>
                                · Road leg: {Number(stop.legDistanceKm).toFixed(1)} km
                                {stop.legDurationMinutes ? ` (~${stop.legDurationMinutes} min)` : ''}
                              </span>
                            )}
                          </div>
                          {stop.notes && <p className="small text-secondary mt-1 mb-0">{stop.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="col-lg-6">
                <div className="bg-white rounded-4 border p-4 shadow-sm h-100">
                  <h5 className="fw-bold mb-3">Route Map</h5>
                  <DestinationMap
                    destinations={mapDestinations}
                    routes={route}
                    selectedRouteIndex={0}
                    height={360}
                    onSelectDestination={(destId) => navigate(`/destinations/${destId}`)}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
