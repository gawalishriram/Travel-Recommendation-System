import AdminLayout from '../components/AdminLayout';

export default function AdminAuditLogsPage() {
  return (
    <AdminLayout title="Admin Activity Logs" subtitle="Audit trail of administrative actions">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        <p className="text-muted mb-0">
          Administrative actions (account suspension/reactivation, destination &amp; package approvals/rejections,
          booking updates, and refund processing) are recorded in the backend audit log.
        </p>
      </div>
    </AdminLayout>
  );
}
