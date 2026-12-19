import { useEffect, useState } from 'react';
import AdminLayout from '../components/AdminLayout';
import AlertBanner from '../components/AlertBanner';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function AdminNotificationsPage() {
  const { admin, logoutAdmin } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest('/notifications', { token: admin?.token })
      .then((res) => {
        if (active) setItems(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        if (err.status === 401 || err.status === 403) {
          logoutAdmin();
          return;
        }
        if (active) setAlert({ type: 'danger', text: err.message || 'Unable to load notifications.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [admin?.token, logoutAdmin]);

  return (
    <AdminLayout title="Notifications" subtitle="Platform alerts and approval notifications">
      <AlertBanner alert={alert} onClose={() => setAlert(null)} className="mb-3" />
      <div className="bg-white rounded-4 border p-3 p-sm-4 shadow-sm">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
          </div>
        ) : items.length === 0 ? (
          <p className="text-muted mb-0">No notifications yet.</p>
        ) : (
          <div className="list-group list-group-flush">
            {items.map((n) => (
              <div key={n.notificationId || n.id} className="list-group-item px-0 py-3">
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
                  <div className="min-w-0 flex-grow-1">
                    <div className="fw-semibold text-break">{n.title || 'Notification'}</div>
                    <div className="small text-muted text-break">{n.message}</div>
                  </div>
                  <small className="text-muted flex-shrink-0">
                    {n.createdAt ? new Date(n.createdAt).toLocaleString() : ''}
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
