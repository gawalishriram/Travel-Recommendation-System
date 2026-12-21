import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

const ENTITY_TYPES = ['ALL', 'DESTINATION', 'PACKAGE', 'VIDEO', 'REVIEW', 'REVIEW_IMAGE'];

const ACTION_BADGE = {
  APPROVED: 'bg-success-subtle text-success',
  REJECTED: 'bg-warning-subtle text-warning-emphasis',
  REMOVED: 'bg-danger-subtle text-danger',
  DELETED: 'bg-danger-subtle text-danger',
};

export default function AdminAuditLogsPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();

  const [entityType, setEntityType] = useState('ALL');
  const [page, setPage] = useState(0);
  const [logs, setLogs] = useState([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadLogs = useCallback(async (typeFilter = entityType, pageNum = page) => {
    setLoading(true);
    try {
      const data = await adminService.getModerationLogs(typeFilter, pageNum, 20, admin?.token);
      setLogs(Array.isArray(data?.content) ? data.content : []);
      setTotalPages(Number(data?.totalPages || 0));
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load moderation audit logs.', 'error');
    } finally {
      setLoading(false);
    }
  }, [entityType, page, admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadLogs(entityType, page);
  }, [entityType, page, loadLogs]);

  return (
    <AdminLayout title="Moderation & Audit Logs" subtitle="Persistent audit trail of destination, package, video, and review actions">
      <div className="d-flex flex-wrap gap-2 mb-3">
        {ENTITY_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            className={`btn btn-sm rounded-pill px-3 ${entityType === t ? 'btn-primary' : 'btn-outline-primary'}`}
            onClick={() => {
              setEntityType(t);
              setPage(0);
            }}
          >
            {t.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : logs.length === 0 ? (
          <p className="text-muted mb-0">No moderation audit entries recorded for this filter yet.</p>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table align-middle mb-0 small">
                <thead className="table-light">
                  <tr>
                    <th>Time</th>
                    <th>Entity</th>
                    <th>Action</th>
                    <th>Reason</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <tr key={entry.logId}>
                      <td className="text-muted text-nowrap">
                        {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}
                      </td>
                      <td className="fw-semibold">
                        {entry.entityType} #{entry.entityId}
                      </td>
                      <td>
                        <span className={`badge rounded-pill ${ACTION_BADGE[entry.action] || 'bg-secondary'}`}>
                          {entry.action}
                        </span>
                      </td>
                      <td className="text-break">{entry.reason || '—'}</td>
                      <td className="text-muted text-break">{entry.details || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="d-flex justify-content-between align-items-center mt-3 pt-3 border-top">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </button>
                <span className="small text-muted">
                  Page {page + 1} of {totalPages}
                </span>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}
