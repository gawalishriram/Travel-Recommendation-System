import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import DestinationMap from '../components/DestinationMap';

export default function ViewDestinationPage() {
  const { id } = useParams();
  const { admin, logoutAdmin } = useAuth();
  const [destination, setDestination] = useState(null);
  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await destinationService.getById(id, admin?.token);
        if (active) {
          setDestination(data);
          setActiveImgIdx(0);
        }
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

  const galleryImages = useMemo(() => {
    if (!destination) return [];
    const imgs = (destination.images || []).map((i) => i.imageUrl).filter(Boolean);
    const cover = destination.primaryImageUrl || destination.imageUrl;
    if (cover && !imgs.includes(cover)) imgs.unshift(cover);
    return imgs.length > 0 ? imgs : [DEFAULT_TRAVEL_FALLBACK];
  }, [destination]);

  const coverUrl = destination?.primaryImageUrl || destination?.imageUrl || galleryImages[0];

  return (
    <AdminLayout
      title="View Destination"
      subtitle="Detailed destination inspection, gallery, and map coordinates"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-eye me-2 text-primary" />
            Destination Details
          </h2>
          <p className="text-muted mb-0">Inspect destination metadata, cover photo, gallery, and map pin.</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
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
            <div className="col-lg-5 bg-light p-3 d-flex flex-column">
              <div className="position-relative">
                <img
                  src={getImageUrl(galleryImages[activeImgIdx])}
                  alt={destination.name}
                  className="w-100 rounded-3 view-dest-hero-img"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                  }}
                />
                {galleryImages[activeImgIdx] === coverUrl && (
                  <span className="badge bg-primary position-absolute top-0 start-0 m-2 rounded-pill">
                    ★ Main Cover
                  </span>
                )}
              </div>
              {galleryImages.length > 1 && (
                <div className="d-flex gap-2 mt-2 overflow-auto pb-1">
                  {galleryImages.map((imgUrl, idx) => (
                    <img
                      key={idx}
                      src={getImageUrl(imgUrl)}
                      alt=""
                      className={`gallery-thumb ${activeImgIdx === idx ? 'active' : ''}`}
                      onClick={() => setActiveImgIdx(idx)}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="col-lg-7 p-3 p-sm-4 p-lg-5">
              <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-3">
                <div>
                  <span className="badge bg-light text-dark border mb-2 me-2">
                    ID #{destination.destinationId}
                  </span>
                  <span className="badge bg-primary-subtle text-primary border mb-2">
                    {destination.approvalStatus}
                  </span>
                  <h2 className="fw-bold text-dark mb-0">{destination.name}</h2>
                  {destination.shortDescription && (
                    <p className="text-primary small fw-semibold mt-1 mb-0">{destination.shortDescription}</p>
                  )}
                </div>
                <span className="badge bg-warning-subtle text-dark px-3 py-2 rounded-pill fs-6">
                  <i className="fa-solid fa-star text-warning me-1" />
                  {Number(destination.rating || 0).toFixed(2)}
                </span>
              </div>

              <p className="text-muted mb-4" style={{ lineHeight: 1.7 }}>
                {destination.description}
              </p>

              <div className="row g-3 mb-4">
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
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Highlights</small>
                      <strong className="text-dark">{destination.highlights}</strong>
                    </div>
                  </div>
                )}
                {destination.nearbyAttractions && (
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Popular Attractions</small>
                      <strong className="text-dark">{destination.nearbyAttractions}</strong>
                    </div>
                  </div>
                )}
                {destination.activities && (
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Activities</small>
                      <strong className="text-dark">{destination.activities}</strong>
                    </div>
                  </div>
                )}
                {destination.accommodationInfo && (
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Accommodation</small>
                      <strong className="text-dark">{destination.accommodationInfo}</strong>
                    </div>
                  </div>
                )}
                {destination.travelTips && (
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Travel Tips</small>
                      <strong className="text-dark">{destination.travelTips}</strong>
                    </div>
                  </div>
                )}
                {destination.safetyInfo && (
                  <div className="col-md-6">
                    <div className="p-3 bg-light rounded-3">
                      <small className="text-muted d-block">Safety Information</small>
                      <strong className="text-dark">{destination.safetyInfo}</strong>
                    </div>
                  </div>
                )}
              </div>

              {destination.latitude != null && destination.longitude != null && (
                <div>
                  <h6 className="fw-bold mb-2">
                    <i className="fa-solid fa-map-location-dot text-primary me-2" />
                    Interactive Map Location ({destination.latitude}, {destination.longitude})
                  </h6>
                  <DestinationMap destinations={[destination]} height={260} />
                  {destination.fullAddress && (
                    <div className="small text-muted mt-2 text-break">
                      <i className="fa-solid fa-location-dot text-primary me-1" />
                      {destination.fullAddress}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
