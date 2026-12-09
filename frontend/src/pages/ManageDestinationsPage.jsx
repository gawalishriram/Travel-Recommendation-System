import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

const ITEMS_PER_PAGE = 10;

export default function ManageDestinationsPage() {
  const { admin, logoutAdmin } = useAuth();
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [hubSelectedId, setHubSelectedId] = useState('');
  const [recoSource, setRecoSource] = useState(null);
  const [alert, setAlert] = useState(null);

  const loadDestinations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/destinations', { token: admin?.token });
      setDestinations(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Failed to load destinations.' });
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin]);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.category || '').toLowerCase().includes(q) ||
        String(d.season || '').toLowerCase().includes(q)
    );
  }, [destinations, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const pageItems = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this destination?')) return;
    try {
      await apiRequest(`/destinations/${id}`, {
        method: 'DELETE',
        token: admin?.token,
      });
      setAlert({ type: 'success', text: 'Destination deleted successfully.' });
      await loadDestinations();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Failed to delete destination.' });
    }
  };

  const similarRecommendations = useMemo(() => {
    if (!recoSource) return [];
    const sourceBudget = Number(recoSource.budget || 0);
    return destinations
      .filter((d) => Number(d.destinationId) !== Number(recoSource.destinationId))
      .map((d) => {
        let score = 50;
        if (
          recoSource.category &&
          d.category &&
          recoSource.category.toLowerCase() === d.category.toLowerCase()
        ) {
          score += 30;
        }
        if (
          recoSource.season &&
          d.season &&
          recoSource.season.toLowerCase() === d.season.toLowerCase()
        ) {
          score += 20;
        }
        const dBudget = Number(d.budget || 0);
        if (sourceBudget > 0 && dBudget > 0) {
          const diffRatio = Math.abs(sourceBudget - dBudget) / sourceBudget;
          if (diffRatio <= 0.3) score += 15;
          else if (diffRatio <= 0.6) score += 8;
        }
        score += Math.round(Number(d.rating || 0) * 2);
        return {
          destination: d,
          score,
          matchPercent: Math.min(99, Math.max(70, score)),
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }, [recoSource, destinations]);

  const openSimilarityModal = (id) => {
    const found = destinations.find((d) => Number(d.destinationId) === Number(id));
    if (!found) {
      setAlert({ type: 'warning', text: 'Selected destination not found.' });
      return;
    }
    setRecoSource(found);
  };

  return (
    <AdminLayout
      title="Manage Destinations"
      subtitle="Search, update, view, and find AI recommendations"
    >
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-location-dot me-2 text-primary" />
            Manage Destinations
          </h2>
          <p className="text-muted mb-0">
            Search, update, view, and find AI recommendations based on any destination.
          </p>
        </div>
        <Link to="/admin/destinations/add" className="btn btn-primary rounded-pill px-4">
          <i className="fa-solid fa-plus me-2" /> Add Destination
        </Link>
      </div>

      {/* RECOMMENDATION QUICK HUB */}
      <div
        className="rounded-4 p-4 text-white mb-4 shadow-sm"
        style={{ background: 'linear-gradient(135deg, #1e1b4b 0%, #311042 100%)' }}
      >
        <div className="row align-items-center g-3">
          <div className="col-lg-7">
            <span className="badge bg-primary bg-opacity-25 text-info px-2 py-1 rounded-pill mb-2">
              <i className="fa-solid fa-wand-magic-sparkles me-1" /> AI Recommendation Engine
            </span>
            <h5 className="fw-bold mb-1">
              Find Recommended Destinations on the Basis of a Destination
            </h5>
            <p className="text-white-50 small mb-0">
              Select any destination to discover similar spots matching category, season, and budget
              profile.
            </p>
          </div>
          <div className="col-lg-5">
            <div className="input-group">
              <select
                className="form-select rounded-start-pill"
                value={hubSelectedId}
                onChange={(e) => {
                  const val = e.target.value;
                  setHubSelectedId(val);
                  if (val) openSimilarityModal(val);
                }}
              >
                <option value="">-- Choose a Destination to Match --</option>
                {destinations.map((d) => (
                  <option key={d.destinationId} value={d.destinationId}>
                    {d.name} ({d.category}, {d.season}, ₹{formatCurrency(d.budget)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-info text-white rounded-end-pill px-3"
                onClick={() => {
                  if (!hubSelectedId) {
                    setAlert({
                      type: 'warning',
                      text: 'Please select a destination to generate recommendations.',
                    });
                    return;
                  }
                  openSimilarityModal(hubSelectedId);
                }}
              >
                <i className="fa-solid fa-sparkles me-1" /> Match
              </button>
            </div>
          </div>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {/* TABLE CARD */}
      <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="p-4 border-bottom">
          <div className="row g-3 align-items-center">
            <div className="col-lg-6">
              <h5 className="mb-1 fw-bold text-dark">
                <i className="fa-solid fa-list me-2 text-primary" />
                All Destinations
              </h5>
              <p className="text-muted mb-0 small">
                {loading
                  ? 'Loading destinations...'
                  : filtered.length === 0
                  ? 'Showing 0 destinations'
                  : `Showing ${startIndex + 1}-${Math.min(
                      startIndex + ITEMS_PER_PAGE,
                      filtered.length
                    )} of ${filtered.length} destinations`}
              </p>
            </div>
            <div className="col-lg-6">
              <div className="d-flex flex-column flex-sm-row gap-2 justify-content-lg-end">
                <div className="input-group" style={{ maxWidth: 320 }}>
                  <span className="input-group-text">
                    <i className="fa-solid fa-search" />
                  </span>
                  <input
                    type="search"
                    className="form-control"
                    placeholder="Search by name, category, season..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={loadDestinations}
                >
                  <i className="fa-solid fa-arrows-rotate me-1" /> Refresh
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>ID</th>
                <th>Image</th>
                <th>Name</th>
                <th>Description</th>
                <th>Budget</th>
                <th>Season</th>
                <th>Category</th>
                <th>Rating</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted py-5">
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Loading destinations...
                  </td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted py-5">
                    <i className="fa-solid fa-location-dot me-2" /> No destinations found.
                  </td>
                </tr>
              ) : (
                pageItems.map((d) => (
                  <tr key={d.destinationId}>
                    <td>{d.destinationId}</td>
                    <td>
                      <img
                        src={getImageUrl(d.imageUrl)}
                        alt={d.name}
                        className="destination-table-image"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                        }}
                      />
                    </td>
                    <td>
                      <strong>{d.name}</strong>
                    </td>
                    <td>
                      <div className="description-cell">{d.description}</div>
                    </td>
                    <td>₹{formatCurrency(d.budget)}</td>
                    <td>{d.season}</td>
                    <td>
                      <span className="badge bg-primary-subtle text-primary">{d.category}</span>
                    </td>
                    <td>
                      <span className="fw-semibold">
                        <i className="fa-solid fa-star text-warning me-1" />
                        {Number(d.rating || 0).toFixed(1)}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex justify-content-center gap-1">
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{
                            background: '#ede9fe',
                            color: '#7c3aed',
                            border: '1px solid #ddd6fe',
                          }}
                          title="Recommend Similar Destinations"
                          onClick={() => openSimilarityModal(d.destinationId)}
                        >
                          <i className="fa-solid fa-wand-magic-sparkles" />
                        </button>
                        <Link
                          to={`/admin/destinations/view/${d.destinationId}`}
                          className="btn btn-sm btn-info text-white"
                          title="View"
                        >
                          <i className="fa-solid fa-eye" />
                        </Link>
                        <Link
                          to={`/admin/destinations/edit/${d.destinationId}`}
                          className="btn btn-sm btn-warning"
                          title="Edit"
                        >
                          <i className="fa-solid fa-pen" />
                        </Link>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          title="Delete"
                          onClick={() => handleDelete(d.destinationId)}
                        >
                          <i className="fa-solid fa-trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="card-footer bg-white border-top p-3 d-flex justify-content-center">
            <ul className="pagination mb-0">
              <li className={`page-item ${safePage === 1 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage(safePage - 1)}>
                  Previous
                </button>
              </li>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <li key={p} className={`page-item ${p === safePage ? 'active' : ''}`}>
                  <button className="page-link" onClick={() => setCurrentPage(p)}>
                    {p}
                  </button>
                </li>
              ))}
              <li className={`page-item ${safePage === totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => setCurrentPage(safePage + 1)}>
                  Next
                </button>
              </li>
            </ul>
          </div>
        )}
      </div>

      {/* SIMILARITY RECOMMENDATION MODAL */}
      {recoSource && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setRecoSource(null)}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content rounded-4 border-0 shadow">
              <div className="modal-header bg-dark text-white rounded-top-4 py-3">
                <div className="d-flex align-items-center gap-2">
                  <div className="bg-primary bg-opacity-25 p-2 rounded-circle text-info">
                    <i className="fa-solid fa-wand-magic-sparkles" />
                  </div>
                  <div>
                    <h5 className="modal-title fw-bold mb-0">
                      Recommendations Based on: {recoSource.name}
                    </h5>
                    <small className="text-white-50">
                      Matched using category ({recoSource.category}), season ({recoSource.season})
                      and budget (₹{formatCurrency(recoSource.budget)})
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setRecoSource(null)}
                />
              </div>

              <div className="modal-body p-4">
                <div className="card border-0 bg-light rounded-3 p-3 mb-4">
                  <div className="d-flex align-items-center gap-3 flex-wrap">
                    <img
                      src={getImageUrl(recoSource.imageUrl)}
                      alt={recoSource.name}
                      style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 12 }}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                      }}
                    />
                    <div>
                      <h6 className="fw-bold mb-1 text-dark">
                        <i className="fa-solid fa-location-dot text-primary me-1" />
                        {recoSource.name}
                      </h6>
                      <div className="small text-muted">
                        <span className="badge bg-primary bg-opacity-10 text-primary me-1">
                          {recoSource.category}
                        </span>
                        <span className="badge bg-success bg-opacity-10 text-success me-1">
                          Season: {recoSource.season}
                        </span>
                        <span className="badge bg-warning bg-opacity-10 text-dark me-1">
                          ⭐ {Number(recoSource.rating || 0).toFixed(1)}
                        </span>
                        <strong>Budget: ₹{formatCurrency(recoSource.budget)}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                <h5 className="fw-bold mb-3 text-dark">
                  <i className="fa-solid fa-gem text-primary me-2" />
                  Top Recommended Destinations Based on this Spot:
                </h5>

                {similarRecommendations.length === 0 ? (
                  <div className="text-center py-4 text-muted">
                    No other destinations available in database to recommend.
                  </div>
                ) : (
                  <div className="row g-3">
                    {similarRecommendations.map(({ destination: d, matchPercent }) => (
                      <div className="col-lg-4 col-md-6" key={d.destinationId}>
                        <div className="card h-100 border rounded-4 overflow-hidden">
                          <div className="position-relative" style={{ height: 160 }}>
                            <img
                              src={getImageUrl(d.imageUrl)}
                              alt={d.name}
                              className="w-100 h-100"
                              style={{ objectFit: 'cover' }}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                              }}
                            />
                            <span
                              className="badge rounded-pill bg-light text-primary position-absolute top-0 start-0 m-2 shadow-sm"
                            >
                              <i className="fa-solid fa-sparkles me-1" /> {matchPercent}% Match
                            </span>
                          </div>
                          <div className="p-3 d-flex flex-column flex-grow-1">
                            <h6 className="fw-bold mb-1 text-dark">{d.name}</h6>
                            <p className="small text-muted mb-2 text-truncate">{d.description}</p>
                            <div className="d-flex flex-wrap gap-1 mb-3">
                              <span className="badge bg-primary-subtle text-primary">
                                {d.category}
                              </span>
                              <span className="badge bg-success-subtle text-success">
                                {d.season}
                              </span>
                              <span className="badge bg-warning-subtle text-dark">
                                ⭐ {Number(d.rating || 0).toFixed(1)}
                              </span>
                            </div>
                            <div className="d-flex justify-content-between align-items-center mt-auto pt-2 border-top">
                              <strong className="text-success">₹{formatCurrency(d.budget)}</strong>
                              <div className="d-flex gap-1">
                                <Link
                                  to={`/admin/destinations/view/${d.destinationId}`}
                                  className="btn btn-sm btn-outline-info"
                                  title="View Details"
                                >
                                  <i className="fa-solid fa-eye" />
                                </Link>
                                <Link
                                  to={`/admin/destinations/edit/${d.destinationId}`}
                                  className="btn btn-sm btn-outline-warning"
                                  title="Edit"
                                >
                                  <i className="fa-solid fa-pen" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="modal-footer bg-light rounded-bottom-4 py-2">
                <button
                  type="button"
                  className="btn btn-secondary rounded-pill px-4 btn-sm"
                  onClick={() => setRecoSource(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
