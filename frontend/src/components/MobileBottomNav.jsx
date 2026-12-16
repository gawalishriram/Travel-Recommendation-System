import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function MobileBottomNav() {
  const { isUserAuthenticated } = useAuth();

  if (!isUserAuthenticated) {
    return null;
  }

  const navItems = [
    { to: '/home', label: 'Home', icon: 'fa-house' },
    { to: '/destinations', label: 'Explore', icon: 'fa-compass' },
    { to: '/wishlist', label: 'Wishlist', icon: 'fa-heart' },
    { to: '/bookings', label: 'Bookings', icon: 'fa-suitcase-rolling' },
    { to: '/profile', label: 'Profile', icon: 'fa-user' },
  ];

  return (
    <nav className="mobile-bottom-nav d-lg-none" aria-label="Traveler Mobile Navigation">
      {navItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
        >
          <i className={`fa-solid ${item.icon}`} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
