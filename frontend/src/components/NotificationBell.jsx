import { useCallback, useEffect, useState } from 'react';
import { userService } from '../services/userService';

export default function NotificationBell({ token }) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState([]);

  const loadUnread = useCallback(async () => {
    if (!token) return;
    try {
      const data = await userService.getUnreadCount(token);
      setUnreadCount(Number(data?.unreadCount || 0));
    } catch {
      // ignore background poll errors
    }
  }, [token]);

  const loadList = useCallback(async () => {
    if (!token) return;
    try {
      const data = await userService.getNotifications(token);
      setItems(Array.isArray(data) ? data.slice(0, 12) : []);
    } catch {
      setItems([]);
    }
  }, [token]);

  useEffect(() => {
    loadUnread();
  }, [loadUnread]);

  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      loadList();
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await userService.markAllNotificationsRead(token);
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  const handleMarkOne = async (id) => {
    try {
      await userService.markNotificationRead(id, token);
      setItems((prev) => prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  if (!token) return null;

  return (
    <div className="position-relative">
      <button
        type="button"
        className="btn btn-light border rounded-pill position-relative px-3 py-2"
        onClick={toggleOpen}
        aria-label="Notifications"
      >
        <i className="fa-regular fa-bell" />
        {unreadCount > 0 && (
          <span
            className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
            style={{ fontSize: '0.68rem' }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="card border-0 shadow-lg rounded-4 position-absolute end-0 mt-2"
          style={{ width: 'min(340px, calc(100vw - 24px))', zIndex: 1200 }}
        >
          <div className="card-header bg-white border-bottom d-flex justify-content-between align-items-center py-2 px-3">
            <span className="fw-bold small">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none"
                onClick={handleMarkAllRead}
              >
                Mark all read
              </button>
            )}
          </div>
          <div style={{ maxHeight: 320, overflowY: 'auto' }}>
            {items.length === 0 ? (
              <div className="p-4 text-center text-muted small">No notifications yet.</div>
            ) : (
              items.map((n) => (
                <div
                  key={n.notificationId}
                  className={`p-3 border-bottom ${n.isRead ? 'bg-white' : 'bg-primary-subtle bg-opacity-25'}`}
                  style={{ cursor: n.isRead ? 'default' : 'pointer' }}
                  onClick={() => !n.isRead && handleMarkOne(n.notificationId)}
                >
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div className="fw-semibold small text-dark">{n.title}</div>
                    {!n.isRead && <span className="badge bg-primary rounded-pill">New</span>}
                  </div>
                  <div className="text-muted small mt-1">{n.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
