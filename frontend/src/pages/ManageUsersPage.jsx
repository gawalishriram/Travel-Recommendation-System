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
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedUser, setSelectedUser] = useState(null);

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
    const actionLabel = nextActive ? 'activate' : 'suspend';
    if (!window.confirm(`Are you sure you want to ${actionLabel} ${u.name || u.email}?`)) return;
    try {
      await adminService.toggleUserStatus(u.userId, nextActive, admin.token);
      showToast(`Account ${nextActive ? 'activated' : 'suspended'}.`, 'info');
      await loadUsers();
    } catch (err) {
      showToast(err.message || 'Status update failed.', 'error');
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.mobileNo || '').toLowerCase().includes(q);
    const isActive = u.active !== false;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ACTIVE' && isActive) ||
      (statusFilter === 'SUSPENDED' && !isActive);
    return matchesQuery && matchesStatus;
  });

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

  const handleResetPassword = async (u) => {
    if (!window.confirm(`Send a password reset link to ${u.email}?`)) return;
    try {
      const res = await adminService.triggerUserPasswordReset(u.userId, admin.token);
      showToast(res?.message || `Password reset link sent to ${u.email}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to trigger password reset.', 'error');
    }
  };

  return (
    <AdminLayout
      title={isContributorView ? 'Manage Contributors' : 'Manage Travelers'}
      subtitle={isContributorView ? 'Activate, deactivate, or moderate destination contributors' : 'Inspect and manage traveler accounts'}
    >
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        <div className="row g-2 mb-3">
          <div className="col-12 col-md-6">
            <input
              type="search"
              className="form-control"
              placeholder="Search by name, email, or mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-12 col-sm-6 col-md-3">
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        </div>
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <p className="text-muted mb-0">No matching {isContributorView ? 'contributors' : 'travelers'} found.</p>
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
                {filteredUsers.map((u) => {
                  const isActive = u.active !== false;
                  return (
                    <tr key={u.userId}>
                      <td className="fw-semibold">{u.name}</td>
                      <td className="small text-break">{u.email}</td>
                      <td className="small text-nowrap">{u.mobile || u.mobileNo || '—'}</td>
                      {isContributorView && <td className="small">{u.organizationName || '—'}</td>}
                      <td className="small text-muted">{u.address}</td>
                      <td>
                        <span className={`badge rounded-pill ${isActive ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                          {isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-1" style={{ minWidth: 165 }}>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary rounded-pill"
                            onClick={() => setSelectedUser(u)}
                          >
                            View
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm rounded-pill ${isActive ? 'btn-outline-warning' : 'btn-outline-success'}`}
                            onClick={() => handleToggleActive(u)}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm rounded-pill"
                            onClick={() => handleResetPassword(u)}
                          >
                            Reset Password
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
          <div className="d-flex flex-wrap justify-content-between justify-content-sm-end align-items-center gap-2 mt-3">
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

      {selectedUser && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,0.5)' }} tabIndex="-1" onClick={() => setSelectedUser(null)}>
          <div className="modal-dialog modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content rounded-4 border-0 shadow">
              <div className="modal-header border-bottom">
                <h5 className="modal-title fw-bold">
                  {isContributorView ? 'Contributor Profile' : 'Traveler Profile'}
                </h5>
                <button type="button" className="btn-close" onClick={() => setSelectedUser(null)} />
              </div>
              <div className="modal-body">
                <dl className="row mb-0 small">
                  <dt className="col-sm-4 text-muted">Name</dt>
                  <dd className="col-sm-8 fw-semibold text-break">{selectedUser.name || '—'}</dd>
                  <dt className="col-sm-4 text-muted">Email</dt>
                  <dd className="col-sm-8 text-break">{selectedUser.email || '—'}</dd>
                  <dt className="col-sm-4 text-muted">Mobile</dt>
                  <dd className="col-sm-8">{selectedUser.mobile || selectedUser.mobileNo || '—'}</dd>
                  <dt className="col-sm-4 text-muted">Address</dt>
                  <dd className="col-sm-8 text-break">{selectedUser.address || '—'}</dd>
                  {isContributorView && (
                    <>
                      <dt className="col-sm-4 text-muted">Organization</dt>
                      <dd className="col-sm-8">{selectedUser.organizationName || '—'}</dd>
                    </>
                  )}
                  <dt className="col-sm-4 text-muted">Status</dt>
                  <dd className="col-sm-8">
                    <span className={`badge rounded-pill ${selectedUser.active !== false ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                      {selectedUser.active !== false ? 'Active' : 'Suspended'}
                    </span>
                  </dd>
                </dl>
              </div>
              <div className="modal-footer border-top">
                <button type="button" className="btn btn-secondary btn-sm rounded-pill px-3" onClick={() => setSelectedUser(null)}>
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
