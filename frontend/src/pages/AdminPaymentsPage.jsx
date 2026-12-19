import { useEffect, useState } from 'react';
import { formatCurrency } from '../services/api';
import { adminService } from '../services/adminService';
import { useAuth } from '../context/AuthContext';
import AdminLayout from '../components/AdminLayout';

export default function AdminPaymentsPage() {
  const { admin, logoutAdmin } = useAuth();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    adminService
      .getAllPayments(admin?.token)
      .then((data) => setPayments(Array.isArray(data) ? data : []))
      .catch((err) => {
        if (err.status === 401 || err.status === 403) logoutAdmin();
      })
      .finally(() => setLoading(false));
  }, [admin?.token, logoutAdmin]);

  return (
    <AdminLayout title="Payment Transactions" subtitle="All Razorpay orders, captures, failures & refunds">
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : payments.length === 0 ? (
          <p className="text-muted mb-0">No payment transactions recorded yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Booking</th>
                  <th>Traveler</th>
                  <th>Order ID</th>
                  <th>Payment ID</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Failure Reason</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.paymentId}>
                    <td className="fw-semibold text-nowrap">{p.bookingReference}</td>
                    <td className="small">{p.userName}<br /><span className="text-muted text-break">{p.userEmail}</span></td>
                    <td className="small text-break">{p.razorpayOrderId}</td>
                    <td className="small text-break">{p.razorpayPaymentId || '—'}</td>
                    <td className="fw-bold text-nowrap">₹{formatCurrency(p.amount)}</td>
                    <td>
                      <span className={`badge rounded-pill ${p.status === 'CAPTURED' ? 'bg-success' : p.status === 'FAILED' ? 'bg-danger' : 'bg-secondary'}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="small text-danger text-break">{p.failureReason || '—'}</td>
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
