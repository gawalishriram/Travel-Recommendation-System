import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

export default function ManageUsersPage({ roleFilter = 'ROLE_USER' }) {
  const isContributorView = roleFilter === 'ROLE_CONTRIBUTOR';
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getUsers(roleFilter, page, 12, admin?.token);
      setUsers(Array.isArray(data?.users) ? data.users : []);
      setTotalPages(Math.max(1, data?.totalPages || 1));
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load accounts.', 'error');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, page, admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    setPage(0);
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleActive = async (u) => {
    const nextActive = !(u.active !== false);
    try {
      await adminService.toggleUserStatus(u.userId, nextActive, admin.token);
      showToast(`Account ${nextActive ? 'activated' : 'deactivated'}.`, 'info');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Status update failed.', 'error');
    }
  };

  const handleDelete = async (userId) => {
    if (!window.confirm('Permanently delete this account?')) return;
    try {
      await adminService.deleteUser(userId, admin.token);
      showToast('Account deleted.', 'info');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Delete failed.', 'error');
    }
  };

  return (
    <AdminLayout
      title={isContributorView ? 'Manage Contributors' : 'Manage Travelers'}
      subtitle={isContributorView ? 'Activate, deactivate, or moderate destination contributors' : 'Inspect and manage traveler accounts'}
    >
      <div className="bg-white rounded-4 border p-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : users.length === 0 ? (
          <p className="text-muted mb-0">No {isContributorView ? 'contributors' : 'travelers'} registered yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  {isContributorView && <th>Organization</th>}
                  <th>Address</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isActive = u.active !== false;
                  return (
                    <tr key={u.userId}>
                      <td className="fw-semibold">{u.name}</td>
                      <td className="small">{u.email}</td>
                      <td className="small">{u.mobile}</td>
                      {isContributorView && <td className="small">{u.organizationName || '—'}</td>}
                      <td className="small text-muted">{u.address}</td>
                      <td>
                        <span className={`badge rounded-pill ${isActive ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                          {isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${isActive ? 'btn-outline-warning' : 'btn-outline-success'}`}
                            onClick={() => handleToggleActive(u)}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm rounded-pill"
                            onClick={() => handleDelete(u.userId)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="d-flex justify-content-end gap-2 mt-3">
            <button type="button" className="btn btn-sm btn-outline-secondary" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Prev
            </button>
            <span className="small align-self-center">Page {page + 1} of {totalPages}</span>
            <button type="button" className="btn btn-sm btn-outline-secondary" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
