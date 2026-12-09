import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';

const PAGE_SIZE = 10;

export default function ManageUsersPage() {
  const { admin, logoutAdmin } = useAuth();
  const [users, setUsers] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGender, setSelectedGender] = useState('');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const loadUsers = useCallback(
    async (page = 0) => {
      setLoading(true);
      try {
        const data = await apiRequest(`/users/admin/all?page=${page}&size=${PAGE_SIZE}`, {
          token: admin?.token,
        });
        const list = Array.isArray(data?.users) ? data.users : [];
        setUsers(list);
        setCurrentPage(Number(data?.currentPage ?? page));
        setTotalPages(Number(data?.totalPages ?? 0));
        setTotalElements(Number(data?.totalElements ?? list.length));
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        setAlert({ type: 'danger', text: err.message || 'Unable to load users.' });
      } finally {
        setLoading(false);
      }
    },
    [admin?.token, logoutAdmin]
  );

  useEffect(() => {
    loadUsers(0);
  }, [loadUsers]);

  const genderStats = useMemo(() => {
    let male = 0;
    let female = 0;
    let other = 0;
    users.forEach((u) => {
      const g = String(u.gender || '').trim().toLowerCase();
      if (g === 'male') male++;
      else if (g === 'female') female++;
      else other++;
    });
    return { male, female, other };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        String(u.userId ?? '').toLowerCase().includes(q) ||
        String(u.name ?? '').toLowerCase().includes(q) ||
        String(u.email ?? '').toLowerCase().includes(q) ||
        String(u.mobile ?? '').toLowerCase().includes(q);
      const matchesGender =
        !selectedGender ||
        String(u.gender ?? '').trim().toLowerCase() === selectedGender.toLowerCase();
      return matchesSearch && matchesGender;
    });
  }, [users, searchQuery, selectedGender]);

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    try {
      await apiRequest(`/users/admin/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        token: admin?.token,
      });
      setAlert({ type: 'success', text: 'User deleted successfully.' });
      await loadUsers(currentPage);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      setAlert({ type: 'danger', text: err.message || 'Failed to delete user.' });
    }
  };

  return (
    <AdminLayout
      title="Manage Users"
      subtitle="View, filter, and moderate registered traveler accounts"
    >
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">
            <i className="fa-solid fa-users text-primary me-2" />
            Manage Users
          </h2>
          <p className="text-muted mb-0">
            Browse registered accounts, filter by gender, and manage user records.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-outline-primary rounded-pill px-4"
          onClick={() => loadUsers(currentPage)}
        >
          <i className="fa-solid fa-arrows-rotate me-2" /> Refresh
        </button>
      </div>

      {/* STATS */}
      <div className="row g-3 mb-4">
        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small">Total Users</div>
                <div className="fs-3 fw-bold">{totalElements}</div>
              </div>
              <div className="bg-primary-subtle text-primary p-3 rounded-3">
                <i className="fa-solid fa-users fs-5" />
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small">Male (Page)</div>
                <div className="fs-3 fw-bold">{genderStats.male}</div>
              </div>
              <div className="bg-info-subtle text-info p-3 rounded-3">
                <i className="fa-solid fa-mars fs-5" />
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small">Female (Page)</div>
                <div className="fs-3 fw-bold">{genderStats.female}</div>
              </div>
              <div className="bg-danger-subtle text-danger p-3 rounded-3">
                <i className="fa-solid fa-venus fs-5" />
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-3 col-md-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <div className="text-muted small">Other (Page)</div>
                <div className="fs-3 fw-bold">{genderStats.other}</div>
              </div>
              <div className="bg-secondary-subtle text-secondary p-3 rounded-3">
                <i className="fa-solid fa-user fs-5" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-4" />

      {/* SEARCH & FILTERS */}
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
                placeholder="Search by ID, name, email, or mobile..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="col-lg-6 d-flex flex-wrap gap-2 justify-content-lg-end">
            {[
              ['', 'All Genders'],
              ['Male', 'Male'],
              ['Female', 'Female'],
              ['Other', 'Other'],
            ].map(([val, label]) => (
              <button
                key={label}
                type="button"
                className={`btn btn-sm rounded-pill px-3 ${
                  selectedGender === val ? 'btn-primary' : 'btn-outline-secondary'
                }`}
                onClick={() => setSelectedGender(val)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* USERS TABLE */}
      <div className="card border-0 shadow-sm rounded-4 overflow-hidden">
        <div className="p-4 border-bottom d-flex justify-content-between align-items-center flex-wrap gap-2">
          <h5 className="fw-bold mb-0">Registered Users</h5>
          <span className="badge bg-primary-subtle text-primary rounded-pill px-3 py-2">
            Showing {filteredUsers.length} users
          </span>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Gender</th>
                <th>Address</th>
                <th>Joined</th>
                <th className="text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-muted">
                    <i className="fa-solid fa-spinner fa-spin me-2" /> Loading users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-muted">
                    <i className="fa-solid fa-users fa-2x mb-2 d-block" />
                    No users match your search or filter.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const initials = u.name
                    ? u.name.trim().substring(0, 2).toUpperCase()
                    : 'U';
                  const gLower = String(u.gender || '').toLowerCase();
                  const genderBadge =
                    gLower === 'male'
                      ? 'bg-primary-subtle text-primary'
                      : gLower === 'female'
                      ? 'bg-danger-subtle text-danger'
                      : 'bg-secondary-subtle text-secondary';
                  const dateStr = u.createdAt
                    ? new Date(u.createdAt).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : '—';

                  return (
                    <tr key={u.userId}>
                      <td>
                        <span className="badge bg-light text-dark border">U{u.userId}</span>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div className="user-avatar-sm">{initials}</div>
                          <span className="fw-semibold text-dark">{u.name}</span>
                        </div>
                      </td>
                      <td>
                        <a href={`mailto:${u.email}`} className="text-decoration-none">
                          {u.email}
                        </a>
                      </td>
                      <td>{u.mobile || '—'}</td>
                      <td>
                        <span className={`badge rounded-pill px-3 py-1 ${genderBadge}`}>
                          {u.gender || '—'}
                        </span>
                      </td>
                      <td>
                        <span className="text-muted small" title={u.address}>
                          {u.address && u.address.length > 35
                            ? `${u.address.slice(0, 35)}...`
                            : u.address || '—'}
                        </span>
                      </td>
                      <td>
                        <small className="text-muted">{dateStr}</small>
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          title="Delete User"
                          onClick={() => handleDeleteUser(u.userId)}
                        >
                          <i className="fa-solid fa-trash" />
                        </button>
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
              <li className={`page-item ${currentPage === 0 ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => loadUsers(currentPage - 1)}>
                  Previous
                </button>
              </li>
              {Array.from({ length: totalPages }, (_, p) => (
                <li key={p} className={`page-item ${p === currentPage ? 'active' : ''}`}>
                  <button className="page-link" onClick={() => loadUsers(p)}>
                    {p + 1}
                  </button>
                </li>
              ))}
              <li className={`page-item ${currentPage + 1 >= totalPages ? 'disabled' : ''}`}>
                <button className="page-link" onClick={() => loadUsers(currentPage + 1)}>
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
