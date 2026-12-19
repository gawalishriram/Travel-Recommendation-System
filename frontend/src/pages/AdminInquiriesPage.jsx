import { useCallback, useEffect, useState } from 'react';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AdminLayout from '../components/AdminLayout';

const STATUS_BADGE = {
  OPEN: 'bg-warning-subtle text-warning-emphasis',
  IN_PROGRESS: 'bg-info-subtle text-info-emphasis',
  RESOLVED: 'bg-success-subtle text-success',
};

export default function AdminInquiriesPage() {
  const { admin, logoutAdmin } = useAuth();
  const { showToast } = useToast();
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadInquiries = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllInquiries(admin?.token);
      setInquiries(Array.isArray(data) ? data : []);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logoutAdmin();
        return;
      }
      showToast(err.message || 'Unable to load support inquiries.', 'error');
    } finally {
      setLoading(false);
    }
  }, [admin?.token, logoutAdmin, showToast]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await adminService.updateInquiryStatus(id, nextStatus, admin.token);
      showToast(`Inquiry marked as ${nextStatus}.`, 'success');
      await loadInquiries();
    } catch (err) {
      showToast(err.message || 'Status update failed.', 'error');
    }
  };

  return (
    <AdminLayout title="Support Inquiries" subtitle="Review and resolve traveler and visitor contact inquiries">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : inquiries.length === 0 ? (
          <p className="text-muted mb-0">No support inquiries submitted yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Reference</th>
                  <th>Sender</th>
                  <th>Topic</th>
                  <th>Message</th>
                  <th>Status</th>
                  <th>Update Status</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.map((inq) => (
                  <tr key={inq.inquiryId}>
                    <td className="fw-semibold small">{inq.referenceNumber}</td>
                    <td className="small">
                      <div className="fw-semibold">{inq.name}</div>
                      <div className="text-muted text-break">{inq.email}</div>
                    </td>
                    <td className="small">{inq.topic}</td>
                    <td className="small text-break" style={{ minWidth: 180, maxWidth: 320 }}>{inq.message}</td>
                    <td>
                      <span className={`badge rounded-pill ${STATUS_BADGE[inq.status] || 'bg-secondary'}`}>
                        {inq.status}
                      </span>
                    </td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ minWidth: 145 }}
                        value={inq.status}
                        onChange={(e) => handleStatusChange(inq.inquiryId, e.target.value)}
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN_PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                      </select>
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
