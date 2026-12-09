import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function UserRoute({ children }) {
  const { isUserAuthenticated } = useAuth();
  const location = useLocation();

  if (!isUserAuthenticated) {
    const target = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/login?msg=auth_required&redirect=${encodeURIComponent(target)}`}
        replace
      />
    );
  }

  return children;
}

export function AdminRoute({ children }) {
  const { isAdminAuthenticated } = useAuth();

  if (!isAdminAuthenticated) {
    return <Navigate to="/login?role=admin" replace />;
  }

  return children;
}
