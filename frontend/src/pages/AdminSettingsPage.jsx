import AdminLayout from '../components/AdminLayout';

export default function AdminSettingsPage() {
  return (
    <AdminLayout title="Platform Settings" subtitle="TravelAI security and operational configuration">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        <h6 className="fw-bold mb-3">Security &amp; Authentication</h6>
        <ul className="list-unstyled small text-muted mb-0 d-flex flex-column gap-2">
          <li><i className="fa-solid fa-check text-success me-2" />JWT stateless authentication enabled</li>
          <li><i className="fa-solid fa-check text-success me-2" />Role-based access control (ROLE_ADMIN, ROLE_CONTRIBUTOR, ROLE_USER) enforced</li>
          <li><i className="fa-solid fa-check text-success me-2" />Razorpay payment signature verification active</li>
          <li><i className="fa-solid fa-check text-success me-2" />Public admin registration disabled</li>
        </ul>
      </div>
    </AdminLayout>
  );
}
