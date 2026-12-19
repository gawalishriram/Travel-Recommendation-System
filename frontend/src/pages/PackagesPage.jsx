import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../services/api';
import { destinationService } from '../services/destinationService';
import { packageService } from '../services/packageService';
import { useToast } from '../context/ToastContext';
import { SkeletonGrid } from '../components/SkeletonCard';
import TravelerAdaptiveShell from '../components/TravelerAdaptiveShell';

const PACKAGE_CATEGORIES = ['Mountains', 'Beaches', 'Adventure', 'Historical Places', 'Nature', 'Weekend Getaways'];

export default function PackagesPage() {
  const { showToast } = useToast();

  const [destinations, setDestinations] = useState([]);
  const [data, setData] = useState({ content: [], totalPages: 1, totalElements: 0 });
  const [q, setQ] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [category, setCategory] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [maxDays, setMaxDays] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState('price_asc');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);

  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  useEffect(() => {
    destinationService
      .getAll()
      .then((list) => setDestinations(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await packageService.getPaginated({
        q: q.trim(),
        destinationId,
        category,
        minPrice,
        maxPrice,
        maxDays,
        availableOnly,
        sortBy,
        page,
        size: 9,
      });
      if (Array.isArray(res)) {
        setData({ content: res, totalPages: 1, totalElements: res.length });
      } else {
        setData({
          content: Array.isArray(res?.content) ? res.content : [],
          totalPages: res?.totalPages || 1,
          totalElements: res?.totalElements ?? 0,
        });
      }
    } catch (err) {
      showToast(err.message || 'Unable to load travel packages.', 'error');
    } finally {
      setLoading(false);
    }
  }, [q, destinationId, category, minPrice, maxPrice, maxDays, availableOnly, sortBy, page, showToast]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const packages = data.content || [];
  const comparePackages = packages.filter((p) => compareIds.includes(p.packageId));

  const toggleCompare = (pkgId) => {
    setCompareIds((prev) => {
      if (prev.includes(pkgId)) {
        return prev.filter((id) => id !== pkgId);
      }
      if (prev.length >= 3) {
        showToast('You can compare up to 3 packages side by side.', 'warning');
        return prev;
      }
      return [...prev, pkgId];
    });
  };

  const resetFilters = () => {
    setQ('');
    setDestinationId('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setMaxDays('');
    setAvailableOnly(false);
    setSortBy('price_asc');
    setPage(0);
  };

  return (
    <TravelerAdaptiveShell
      title="Travel Packages"
      subtitle="Compare curated itineraries, accommodation, inclusions & departure dates"
    >
      <div className="container py-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
          <div>
            <h2 className="fw-bold mb-1">Travel Packages</h2>
            <p className="text-muted mb-0">
              Showing {data.totalElements || packages.length} approved packages with live seat availability
            </p>
          </div>

          {compareIds.length > 0 && (
            <div className="d-flex align-items-center flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold"
                onClick={() => setCompareOpen(true)}
              >
                <i className="fa-solid fa-scale-balanced me-1" />
                Compare Selected ({compareIds.length})
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                onClick={() => setCompareIds([])}
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* FILTER BAR */}
        <div className="bg-white rounded-4 border p-3 p-lg-4 mb-4 shadow-sm">
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small fw-semibold">Search Package or Destination</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Himalayan, Goa, Heritage..."
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Destination</label>
              <select
                className="form-select"
                value={destinationId}
                onChange={(e) => {
                  setDestinationId(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All Destinations</option>
                {destinations.map((d) => (
                  <option key={d.destinationId} value={d.destinationId}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Category</label>
              <select
                className="form-select"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All Categories</option>
                {PACKAGE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="col-md-2">
              <label className="form-label small fw-semibold">Sort By</label>
              <select
                className="form-select"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(0);
                }}
              >
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="duration_asc">Duration: Shortest</option>
                <option value="duration_desc">Duration: Longest</option>
                <option value="newest">Newest</option>
              </select>
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Min Price / Person (₹)</label>
              <input
                type="number"
                className="form-control"
                placeholder="e.g. 5000"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="col-md-3">
              <label className="form-label small fw-semibold">Max Price / Person (₹)</label>
              <input
                type="number"
                className="form-control"
                placeholder="e.g. 35000"
                min={0}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="col-md-2">
              <label className="form-label small fw-semibold">Max Days</label>
              <input
                type="number"
                className="form-control"
                placeholder="e.g. 7"
                min={1}
                value={maxDays}
                onChange={(e) => {
                  setMaxDays(e.target.value);
                  setPage(0);
                }}
              />
            </div>

            <div className="col-md-2 d-flex align-items-end">
              <div className="form-check mb-2">
                <input
                  id="availableOnlyCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={availableOnly}
                  onChange={(e) => {
                    setAvailableOnly(e.target.checked);
                    setPage(0);
                  }}
                />
                <label className="form-check-label small fw-semibold" htmlFor="availableOnlyCheck">
                  Available Dates Only
                </label>
              </div>
            </div>

            <div className="col-md-2 d-flex align-items-end">
              <button type="button" className="btn btn-outline-secondary w-100" onClick={resetFilters}>
                Reset
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <SkeletonGrid count={6} />
        ) : packages.length === 0 ? (
          <div className="bg-white rounded-4 border p-5 text-center">
            <i className="fa-solid fa-suitcase-rolling fa-3x text-muted mb-3" />
            <h5 className="fw-bold">No approved travel packages found</h5>
            <p className="text-muted mb-3">
              Try loosening your price, duration, or departure availability filters, or explore destinations directly.
            </p>
            <div className="d-flex justify-content-center gap-2 flex-wrap">
              <button type="button" className="btn btn-primary rounded-pill px-4" onClick={resetFilters}>
                Clear Filters
              </button>
              <Link to="/destinations" className="btn btn-outline-primary rounded-pill px-4">
                Explore Destinations
              </Link>
            </div>
          </div>
        ) : (
          <div className="row g-4">
            {packages.map((pkg) => {
              const isCompared = compareIds.includes(pkg.packageId);
              const activeDepartures = (pkg.departures || []).filter((d) => d.active && d.availableSeats > 0);
              return (
                <div key={pkg.packageId} className="col-md-6 col-lg-4">
                  <div className="travel-card h-100 d-flex flex-column">
                    <div className="position-relative">
                      <img
                        src={getImageUrl(pkg.primaryImageUrl)}
                        alt={pkg.name}
                        loading="lazy"
                        decoding="async"
                        className="travel-card-img"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                        }}
                      />
                      <span className="badge bg-white text-primary position-absolute top-0 start-0 m-3 rounded-pill px-3 py-2 shadow-sm fw-bold">
                        {pkg.days}D / {pkg.nights}N
                      </span>
                      <button
                        type="button"
                        className={`btn btn-sm position-absolute top-0 end-0 m-3 rounded-pill shadow-sm ${
                          isCompared ? 'btn-primary' : 'btn-light'
                        }`}
                        onClick={() => toggleCompare(pkg.packageId)}
                      >
                        <i className={`fa-solid ${isCompared ? 'fa-check' : 'fa-scale-balanced'} me-1`} />
                        {isCompared ? 'Comparing' : 'Compare'}
                      </button>
                    </div>

                    <div className="p-3 d-flex flex-column flex-grow-1">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <small className="text-primary fw-semibold">
                          <i className="fa-solid fa-location-dot me-1" />
                          {pkg.destinationName}
                        </small>
                        <small className="text-muted">Max {pkg.maxTravelers} guests</small>
                      </div>
                      <h5 className="fw-bold mb-2">{pkg.name}</h5>
                      <p className="text-muted small mb-2">
                        {pkg.description?.length > 95 ? `${pkg.description.slice(0, 95)}...` : pkg.description}
                      </p>

                      <div className="small text-secondary mb-2 d-flex flex-column gap-1">
                        {pkg.accommodationDetails && (
                          <div className="text-truncate" title={pkg.accommodationDetails}>
                            <i className="fa-solid fa-hotel text-primary me-1" />
                            {pkg.accommodationDetails}
                          </div>
                        )}
                        {pkg.includedServices && (
                          <div className="text-truncate" title={pkg.includedServices}>
                            <i className="fa-solid fa-circle-check text-success me-1" />
                            {pkg.includedServices}
                          </div>
                        )}
                        <div>
                          <i className="fa-solid fa-list-check text-primary me-1" />
                          {(pkg.itineraries || []).length} day(s) planned
                          {pkg.cancellationPolicy ? ' · Cancellation policy included' : ''}
                        </div>
                      </div>

                      {/* UPCOMING DEPARTURES */}
                      <div className="mb-3">
                        {activeDepartures.length > 0 ? (
                          <div className="d-flex flex-wrap gap-1">
                            {activeDepartures.slice(0, 2).map((dep) => (
                              <span
                                key={dep.departureId}
                                className="badge bg-success-subtle text-success rounded-pill"
                                style={{ fontSize: '0.72rem' }}
                              >
                                {dep.departureDate} ({dep.availableSeats} left)
                              </span>
                            ))}
                            {activeDepartures.length > 2 && (
                              <span className="badge bg-light text-muted border rounded-pill" style={{ fontSize: '0.72rem' }}>
                                +{activeDepartures.length - 2} more
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="badge bg-secondary-subtle text-secondary rounded-pill" style={{ fontSize: '0.72rem' }}>
                            Check details for upcoming dates
                          </span>
                        )}
                      </div>

                      <div className="d-flex justify-content-between align-items-center mt-auto pt-2 border-top gap-2 flex-wrap">
                        <div>
                          <small className="text-muted d-block" style={{ fontSize: '0.72rem' }}>
                            Per person
                          </small>
                          <span className="fw-bold fs-6">₹{formatCurrency(pkg.pricePerPerson)}</span>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          <Link
                            to={`/packages/${pkg.packageId}`}
                            className="btn btn-outline-primary btn-sm rounded-pill px-3"
                          >
                            View Details
                          </Link>
                          <Link
                            to={`/packages/${pkg.packageId}#bookSection`}
                            className="btn btn-primary btn-sm rounded-pill px-3"
                          >
                            Book Now
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* PAGINATION */}
        {data.totalPages > 1 && (
          <nav className="mt-4 d-flex justify-content-center">
            <ul className="pagination flex-wrap justify-content-center gap-1">
              <li className={`page-item ${page === 0 ? 'disabled' : ''}`}>
                <button type="button" className="page-link" onClick={() => setPage((p) => Math.max(0, p - 1))}>
                  Previous
                </button>
              </li>
              {Array.from({ length: data.totalPages }).map((_, idx) => (
                <li key={idx} className={`page-item ${page === idx ? 'active' : ''}`}>
                  <button type="button" className="page-link" onClick={() => setPage(idx)}>
                    {idx + 1}
                  </button>
                </li>
              ))}
              <li className={`page-item ${page >= data.totalPages - 1 ? 'disabled' : ''}`}>
                <button
                  type="button"
                  className="page-link"
                  onClick={() => setPage((p) => Math.min(data.totalPages - 1, p + 1))}
                >
                  Next
                </button>
              </li>
            </ul>
          </nav>
        )}
      </div>

      {/* PACKAGE COMPARISON MODAL */}
      {compareOpen && comparePackages.length > 0 && (
        <div
          className="modal show d-block"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setCompareOpen(false)}
        >
          <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content rounded-4 border-0 shadow-lg">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  <i className="fa-solid fa-scale-balanced text-primary me-2" />
                  Compare Travel Packages ({comparePackages.length})
                </h5>
                <button type="button" className="btn-close" onClick={() => setCompareOpen(false)} />
              </div>
              <div className="modal-body">
                <div className="table-responsive">
                  <table className="table table-bordered align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th style={{ minWidth: 120 }}>Attribute</th>
                        {comparePackages.map((p) => (
                          <th key={p.packageId}>{p.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="fw-semibold">Destination</td>
                        {comparePackages.map((p) => <td key={p.packageId}>{p.destinationName}</td>)}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Price / Person</td>
                        {comparePackages.map((p) => (
                          <td key={p.packageId} className="fw-bold text-primary">
                            ₹{formatCurrency(p.pricePerPerson)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Duration</td>
                        {comparePackages.map((p) => <td key={p.packageId}>{p.days}D / {p.nights}N</td>)}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Accommodation</td>
                        {comparePackages.map((p) => (
                          <td key={p.packageId} className="small">{p.accommodationDetails || 'Standard stay'}</td>
                        ))}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Included Services</td>
                        {comparePackages.map((p) => (
                          <td key={p.packageId} className="small text-success">{p.includedServices || '—'}</td>
                        ))}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Excluded Services</td>
                        {comparePackages.map((p) => (
                          <td key={p.packageId} className="small text-danger">{p.excludedServices || '—'}</td>
                        ))}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Cancellation Policy</td>
                        {comparePackages.map((p) => (
                          <td key={p.packageId} className="small">{p.cancellationPolicy || 'Standard policy'}</td>
                        ))}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Next Departure</td>
                        {comparePackages.map((p) => {
                          const dep = (p.departures || []).find((d) => d.active && d.availableSeats > 0);
                          return (
                            <td key={p.packageId} className="small">
                              {dep ? `${dep.departureDate} (${dep.availableSeats} seats)` : 'Check package page'}
                            </td>
                          );
                        })}
                      </tr>
                      <tr>
                        <td className="fw-semibold">Action</td>
                        {comparePackages.map((p) => (
                          <td key={p.packageId}>
                            <Link
                              to={`/packages/${p.packageId}`}
                              className="btn btn-primary btn-sm rounded-pill px-3"
                              onClick={() => setCompareOpen(false)}
                            >
                              Select & Book
                            </Link>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </TravelerAdaptiveShell>
  );
}
