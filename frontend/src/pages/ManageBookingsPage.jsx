import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, DEFAULT_TRAVEL_FALLBACK, formatCurrency, getImageUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

const PAGE_SIZE = 10;

export default function ManageBookingsPage() {
  const { admin, logoutAdmin } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [alert, setAlert] = useState(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest('/bookings/admin/all', { token: admin?.token });
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Failed to connect to backend server.' });
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const stats = useMemo(() => {
    let confirmed = 0;
    let cancelled = 0;
    let revenue = 0;
    bookings.forEach((b) => {
      const st = (b.status || '').toUpperCase();
      if (st === 'CONFIRMED') {
        confirmed++;
        revenue += Number(b.totalAmount || 0);
      } else if (st === 'CANCELLED') {
        cancelled++;
      }
    });
    return { total: bookings.length, confirmed, cancelled, revenue };
  }, [bookings]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      const st = (b.status || '').toUpperCase();
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        (b.userName || '').toLowerCase().includes(q) ||
        (b.destinationName || '').toLowerCase().includes(q) ||
        String(b.bookingId || '').includes(q) ||
        String(b.userId || '').includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const pageItems = filteredBookings.slice(startIndex, startIndex + PAGE_SIZE);

  const handleCancel = async (bookingId, customerName) => {
    if (
      !window.confirm(
        `Are you sure you want to cancel booking #${bookingId} for customer ${customerName}?`
      )
    ) {
      return;
    }
    try {
      await apiRequest(`/bookings/cancel/${bookingId}`, {
        method: 'PUT',
        token: admin?.token,
      });
      setAlert({
        type: 'success',
        text: `Booking #${bookingId} has been successfully cancelled.`,
      });
      await loadBookings();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Unable to cancel booking.' });
    }
  };

  return (
    <AdminLayout
      title="Manage Bookings"
      subtitle="Monitor customer trip reservations, revenue & cancellations"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-ticket text-primary me-2" />
            Manage Bookings
          </h2>
          <p className="text-muted mb-0">
            Review all customer reservations and manage trip cancellations.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline-primary rounded-pill px-4"
          onClick={loadBookings}
        >
          <i className="fa-solid fa-arrows-rotate me-2" /> Refresh
        </button>
      </div>

      {/* KPI STATS */}
      <div className="row g-3 mb-4">
        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <small className="text-muted fw-semibold">Total Bookings</small>
            <h3 className="fw-bold mb-0">{stats.total}</h3>
          </div>
        </div>
        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <small className="text-muted fw-semibold">Confirmed Trips</small>
            <h3 className="fw-bold text-success mb-0">{stats.confirmed}</h3>
          </div>
        </div>
        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <small className="text-muted fw-semibold">Cancelled Trips</small>
            <h3 className="fw-bold text-danger mb-0">{stats.cancelled}</h3>
          </div>
        </div>
        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <small className="text-muted fw-semibold">Confirmed Revenue</small>
            <h3 className="fw-bold text-primary mb-0">
              ₹{stats.revenue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h3>
          </div>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {/* FILTERS */}
      <div className="card border-0 shadow-sm rounded-4 p-4 mb-4">
        <div className="row g-3 align-items-center">
          <div className="col-lg-6">
            <div className="input-group">
              <span className="input-group-text bg-white">
                <i className="fa-solid fa-search text-muted" />
              </span>
              <input
                type="search"
                className="form-control"
                placeholder="Search by customer, destination, booking ID..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
          <div className="col-lg-6 d-flex flex-wrap gap-2 justify-content-lg-end">
            {['ALL', 'CONFIRMED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-tab-btn ${statusFilter === st ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter(st);
                  setCurrentPage(1);
                }}
              >
                {st === 'ALL' ? 'All' : st === 'CONFIRMED' ? 'Confirmed' : 'Cancelled'}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-light btn-sm rounded-pill px-3"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setCurrentPage(1);
              }}
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* BOOKINGS TABLE */}
      <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="p-4 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div>
            <h5 className="fw-bold mb-0">Customer Reservations</h5>
            <small className="text-muted">
              {filteredBookings.length === 0
                ? 'Showing 0 bookings'
                : `Showing ${startIndex + 1}-${Math.min(
                    startIndex + PAGE_SIZE,
                    filteredBookings.length
                  )} of ${filteredBookings.length} bookings`}
            </small>
          </div>
          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
            {filteredBookings.length} Bookings
          </span>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>ID</th>
                <th>Customer</th>
                <th>Destination</th>
                <th>Travel Date</th>
                <th>Travelers</th>
                <th>Total</th>
                <th>Status</th>
                <th>Booked On</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    <i className="fa-solid fa-spinner fa-spin fa-2x text-primary mb-2 d-block" />
                    Loading customer bookings...
                  </td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    <i className="fa-solid fa-ticket-simple fa-2x mb-2 d-block" />
                    No bookings found
                  </td>
                </tr>
              ) : (
                pageItems.map((b) => {
                  const status = (b.status || 'CONFIRMED').toUpperCase();
                  const badgeClass =
                    status === 'CANCELLED'
                      ? 'bg-danger'
                      : status === 'PENDING'
                      ? 'bg-warning text-dark'
                      : 'bg-success';
                  const travelDateStr = b.travelDate
                    ? new Date(b.travelDate).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—';
                  const bookedOnStr = b.bookingDate
                    ? new Date(b.bookingDate).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—';
                  const travelers = b.numberOfTravelers || b.numberOfPeople || 1;
                  const canCancel = status !== 'CANCELLED';

                  return (
                    <tr key={b.bookingId}>
                      <td>
                        <span className="badge bg-light text-dark border">#{b.bookingId}</span>
                      </td>
                      <td>
                        <div className="fw-semibold text-dark">{b.userName || 'Customer'}</div>
                        <small className="text-muted">User ID: #{b.userId}</small>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <img
                            src={getImageUrl(b.destinationImage)}
                            alt={b.destinationName || 'Destination'}
                            style={{ width: 44, height: 34, borderRadius: 8, objectFit: 'cover' }}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = DEFAULT_TRAVEL_FALLBACK;
                            }}
                          />
                          <span className="fw-semibold">{b.destinationName || 'Destination'}</span>
                        </div>
                      </td>
                      <td>
                        <i className="fa-regular fa-calendar me-1 text-primary" />
                        {travelDateStr}
                      </td>
                      <td>
                        <i className="fa-solid fa-user-group me-1 text-secondary" />
                        {travelers}
                      </td>
                      <td>
                        <span className="fw-bold text-primary">
                          ₹{formatCurrency(b.totalAmount)}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${badgeClass} px-3 py-2 rounded-pill`}>
                          {status}
                        </span>
                      </td>
                      <td>
                        <small className="text-muted">{bookedOnStr}</small>
                      </td>
                      <td className="text-center">
                        {canCancel ? (
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm rounded-pill px-3"
                            onClick={() => handleCancel(b.bookingId, b.userName || 'Customer')}
                          >
                            <i className="fa-solid fa-ban me-1" /> Cancel
                          </button>
                        ) : (
                          <span className="text-muted small">None</span>
                        )}
                      </td>
                    </tr>
                  );
                })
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
    </AdminLayout>
  );
}
