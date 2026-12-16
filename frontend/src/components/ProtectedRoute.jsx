import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function UserRoute({ children }) {
  const { isUserAuthenticated } = useAuth();
  const location = useLocation();

  if (!isUserAuthenticated) {
    const target = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?redirect=${target}&msg=auth_required`} replace />;
  }

  return children;
}

export function ContributorRoute({ children }) {
  const { isContributorAuthenticated } = useAuth();
  const location = useLocation();

  if (!isContributorAuthenticated) {
    const target = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?role=contributor&redirect=${target}&msg=auth_required`} replace />;
  }

  return children;
}

export function AdminRoute({ children }) {
  const { isAdminAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAdminAuthenticated) {
    const target = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/login?role=admin&redirect=${target}&msg=auth_required`} replace />;
  }

  return children;
}
