import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';

export default function ViewDestinationPage() {
  const { id } = useParams();
  const { admin, logoutAdmin } = useAuth();
  const [destination, setDestination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await destinationService.getById(id, admin?.token);
        if (active) setDestination(data);
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        if (active) setError(err.message || 'Destination not found.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, admin?.token, logoutAdmin]);

  return (
    <AdminLayout
      title="View Destination"
      subtitle="Detailed destination inspection"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-eye me-2 text-primary" />
            Destination Details
          </h2>
          <p className="text-muted mb-0">Inspect destination metadata and media.</p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/admin/destinations" className="btn btn-outline-secondary rounded-pill px-4">
            <i className="fa-solid fa-arrow-left me-2" /> Back
          </Link>
          {destination && (
            <Link
              to={`/admin/destinations/edit/${destination.destinationId}`}
              className="btn btn-warning rounded-pill px-4"
            >
              <i className="fa-solid fa-pen me-2" /> Edit Destination
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <i className="fa-solid fa-spinner fa-spin fa-2x text-primary" />
          <p className="mt-3 text-muted">Loading destination...</p>
        </div>
      ) : error || !destination ? (
        <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
          <i className="fa-solid fa-circle-exclamation fa-2x text-danger mb-3" />
          <p className="text-danger fw-semibold">{error || 'Destination not found.'}</p>
          <div>
            <Link to="/admin/destinations" className="btn btn-primary rounded-pill px-4">
              Back to Destinations
            </Link>
          </div>
        </div>
      ) : (
        <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="row g-0">
            <div className="col-lg-5 bg-light">
              <img
                src={getImageUrl(destination.imageUrl)}
                alt={destination.name}
                className="w-100 h-100"
                style={{ minHeight: 380, objectFit: 'cover' }}
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                }}
              />
            </div>

            <div className="col-lg-7 p-4 p-lg-5">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                <div>
                  <span className="badge bg-light text-dark border mb-2">
                    ID #{destination.destinationId}
                  </span>
                  <h2 className="fw-bold text-dark mb-0">{destination.name}</h2>
                </div>
                <span className="badge bg-warning-subtle text-dark px-3 py-2 rounded-pill fs-6">
                  <i className="fa-solid fa-star text-warning me-1" />
                  {Number(destination.rating || 0).toFixed(2)}
                </span>
              </div>

              <p className="text-muted mb-4" style={{ lineHeight: 1.7 }}>
                {destination.description}
              </p>

              <div className="row g-3">
                <div className="col-sm-4">
                  <div className="p-3 bg-light rounded-3">
                    <small className="text-muted d-block">Budget</small>
                    <strong className="fs-5 text-success">
                      ₹{formatCurrency(destination.budget)}
                    </strong>
                  </div>
                </div>
                <div className="col-sm-4">
                  <div className="p-3 bg-light rounded-3">
                    <small className="text-muted d-block">Category</small>
                    <strong className="text-primary">{destination.category}</strong>
                  </div>
                </div>
                <div className="col-sm-4">
                  <div className="p-3 bg-light rounded-3">
                    <small className="text-muted d-block">Season</small>
                    <strong className="text-dark">{destination.season}</strong>
                  </div>
                </div>
                {destination.location && (
                  <div className="col-sm-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Location</small>
                      <strong className="text-dark">{destination.location}</strong>
                    </div>
                  </div>
                )}
                {destination.bestTimeToVisit && (
                  <div className="col-sm-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Best Time to Visit</small>
                      <strong className="text-dark">{destination.bestTimeToVisit}</strong>
                    </div>
                  </div>
                )}
                {destination.highlights && (
                  <div className="col-12">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Highlights</small>
                      <strong className="text-dark">{destination.highlights}</strong>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
