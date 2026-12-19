import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { destinationService } from '../services/destinationService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function ManageDestinationsPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDestinations = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllDestinations(admin?.token);
      setDestinations(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load destinations.', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadDestinations();
  }, [loadDestinations]);

  const toggleActive = async (d) => {
    try {
      await adminService.toggleDestinationStatus(d.destinationId, !d.active, admin.token);
      showToast(`Destination ${d.active ? 'deactivated' : 'activated'}.`, 'info');
      await loadDestinations();
    } catch (err) {
      showToast(err.message || 'Status toggle failed.', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this destination?')) return;
    try {
      await destinationService.remove(id, admin.token);
      showToast('Destination deleted.', 'info');
      await loadDestinations();
    } catch (err) {
      showToast(err.message || 'Unable to delete destination.', 'error');
    }
  };

  return (
    <AdminLayout title="Manage Destinations" subtitle="View, publish, edit, or deactivate destinations">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <span className="text-muted small">Total: {destinations.length} destination(s)</span>
        <Link to="/admin/destinations/add" className="btn btn-primary btn-sm rounded-pill px-3">
          + Add Destination Directly
        </Link>
      </div>

      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Location</th>
                  <th>Category</th>
                  <th>Budget</th>
                  <th>Status</th>
                  <th>Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {destinations.map((d) => (
                  <tr key={d.destinationId}>
                    <td className="fw-bold">{d.name}</td>
                    <td className="small">{[d.city, d.state, d.country].filter(Boolean).join(', ') || d.location || '—'}</td>
                    <td className="small">{d.category}</td>
                    <td>₹{formatCurrency(d.budget)}</td>
                    <td><span className="badge bg-light text-dark border">{d.approvalStatus}</span></td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm rounded-pill ${d.active ? 'btn-success-subtle text-success' : 'btn-secondary'}`}
                        onClick={() => toggleActive(d)}
                      >
                        {d.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1" style={{ minWidth: 150 }}>
                        <Link to={`/admin/destinations/view/${d.destinationId}`} className="btn btn-outline-secondary btn-sm rounded-pill">
                          View
                        </Link>
                        <Link to={`/admin/destinations/edit/${d.destinationId}`} className="btn btn-outline-primary btn-sm rounded-pill">
                          Edit
                        </Link>
                        <button type="button" className="btn btn-outline-danger btn-sm rounded-pill" onClick={() => handleDelete(d.destinationId)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
