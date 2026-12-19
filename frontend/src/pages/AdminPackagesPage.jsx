import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { packageService } from '../services/packageService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function AdminPackagesPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllPackages(admin?.token);
      setPackages(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load packages.', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const toggleActive = async (pkg) => {
    try {
      await adminService.togglePackageStatus(pkg.packageId, !pkg.active, admin.token);
      showToast(`Package ${pkg.active ? 'deactivated' : 'activated'}.`, 'info');
      await loadPackages();
    } catch (err) {
      showToast(err.message || 'Action failed.', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this travel package?')) return;
    try {
      await packageService.remove(id, admin.token);
      showToast('Package deleted.', 'info');
      await loadPackages();
    } catch (err) {
      showToast(err.message || 'Unable to delete package.', 'error');
    }
  };

  return (
    <AdminLayout title="Manage Travel Packages" subtitle="Create, edit, activate or remove travel packages">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <span className="text-muted small">Total packages: {packages.length}</span>
        <Link to="/admin/packages/add" className="btn btn-primary btn-sm rounded-pill px-3">
          + Create Package Directly
        </Link>
      </div>

      {loading ? (
        <div className="bg-white rounded-4 border p-5 text-center">
          <div className="spinner-border text-primary" />
        </div>
      ) : (
        <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Destination</th>
                  <th>Price</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.map((p) => (
                  <tr key={p.packageId}>
                    <td className="fw-bold">{p.name}</td>
                    <td className="small">{p.destinationName}</td>
                    <td>₹{formatCurrency(p.pricePerPerson)}</td>
                    <td className="small">{p.days}D / {p.nights}N</td>
                    <td><span className="badge bg-light text-dark border">{p.approvalStatus}</span></td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm rounded-pill ${p.active ? 'btn-success-subtle text-success' : 'btn-secondary'}`}
                        onClick={() => toggleActive(p)}
                      >
                        {p.active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-1">
                        <Link to={`/admin/packages/edit/${p.packageId}`} className="btn btn-outline-primary btn-sm rounded-pill">
                          Edit
                        </Link>
                        <button type="button" className="btn btn-outline-danger btn-sm rounded-pill" onClick={() => handleDelete(p.packageId)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
