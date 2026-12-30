import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import Avatar from './Avatar';
import LanguageSelector from './LanguageSelector';
import NotificationBell from './NotificationBell';

export default function PublicNavbar() {
  const {
    user,
    contributor,
    admin,
    isUserAuthenticated,
    isContributorAuthenticated,
    isAdminAuthenticated,
    logoutUser,
    logoutContributor,
    logoutAdmin,
  } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = (roleType) => {
    closeMenu();
    if (roleType === 'ADMIN') {
      logoutAdmin();
      navigate('/login?role=admin', { replace: true });
    } else if (roleType === 'CONTRIBUTOR') {
      logoutContributor();
      navigate('/login?role=contributor', { replace: true });
    } else {
      logoutUser();
      navigate('/', { replace: true });
    }
  };

  return (
    <header className="bg-white border-bottom sticky-top shadow-sm">
      <nav className="container py-2">
        <div className="d-flex align-items-center justify-content-between gap-3">
          <Link
            to="/"
            onClick={closeMenu}
            className="d-flex align-items-center gap-2 text-decoration-none text-dark flex-shrink-0"
          >
            <div
              className="rounded-3 d-flex align-items-center justify-content-center text-white"
              style={{
                width: 38,
                height: 38,
                background: 'linear-gradient(135deg, #2563eb, #0284c7)',
              }}
            >
              <i className="fa-solid fa-plane-departure" />
            </div>
            <span className="fw-bold fs-4" style={{ letterSpacing: '-0.3px' }}>
              Travel<span className="text-primary">AI</span>
            </span>
          </Link>

          <div className="d-none d-lg-flex align-items-center gap-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
              }
            >
              {t('nav.home', 'Home')}
            </NavLink>
            <NavLink
              to="/destinations"
              className={({ isActive }) =>
                `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
              }
            >
              {t('nav.explore', 'Explore Destinations')}
            </NavLink>
            <NavLink
              to="/packages"
              className={({ isActive }) =>
                `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
              }
            >
              {t('nav.packages', 'Travel Packages')}
            </NavLink>

            {isUserAuthenticated ? (
              <>
                <NavLink
                  to="/trip-finder"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
                  }
                >
                  Trip Finder
                </NavLink>
                <NavLink
                  to="/trip-planner"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
                  }
                >
                  Trip Planner
                </NavLink>
                <NavLink
                  to="/wishlist"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
                  }
                >
                  Wishlist
                </NavLink>
              </>
            ) : !isAdminAuthenticated ? (
              <>
                <NavLink
                  to="/about"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
                  }
                >
                  About Us
                </NavLink>
                <NavLink
                  to="/contact"
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-pill small fw-semibold ${isActive ? 'bg-primary-subtle text-primary' : 'text-dark'}`
                  }
                >
                  Contact Us
                </NavLink>
              </>
            ) : null}
          </div>

          <div className="d-none d-lg-flex align-items-center gap-2 flex-shrink-0">
            <LanguageSelector compact />
            {isUserAuthenticated ? (
              <>
                <NotificationBell token={user?.token} />
                <Link
                  to="/profile"
                  className="d-inline-flex align-items-center gap-2 px-2 py-1 rounded-pill border bg-light text-dark text-decoration-none"
                >
                  <Avatar name={user?.name || 'Traveler'} imageUrl={user?.profileImageUrl} size={30} />
                  <span className="small fw-semibold pe-1">{user?.name || 'Traveler'}</span>
                </Link>
                <Link to="/dashboard" className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold">
                  My Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => handleLogout('USER')}
                  className="btn btn-outline-danger btn-sm rounded-pill px-3 fw-semibold"
                >
                  Logout
                </button>
              </>
            ) : isContributorAuthenticated ? (
              <>
                <NotificationBell token={contributor?.token} />
                <Link
                  to="/contributor/profile"
                  className="d-inline-flex align-items-center gap-2 px-2 py-1 rounded-pill border bg-light text-dark text-decoration-none"
                >
                  <Avatar name={contributor?.name || 'Contributor'} imageUrl={contributor?.profileImageUrl} size={30} />
                  <span className="small fw-semibold pe-1">{contributor?.name || 'Contributor'}</span>
                </Link>
                <Link
                  to="/contributor/dashboard"
                  className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold"
                >
                  Contributor Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => handleLogout('CONTRIBUTOR')}
                  className="btn btn-outline-danger btn-sm rounded-pill px-3 fw-semibold"
                >
                  Logout
                </button>
              </>
            ) : isAdminAuthenticated ? (
              <>
                <NotificationBell token={admin?.token} />
                <Link
                  to="/admin/profile"
                  className="d-inline-flex align-items-center gap-2 px-2 py-1 rounded-pill border bg-light text-dark text-decoration-none"
                >
                  <Avatar name={admin?.email || 'Admin'} size={30} />
                  <span className="small fw-semibold pe-1">
                    {(admin?.email || 'Admin').split('@')[0]}
                  </span>
                </Link>
                <Link to="/admin/dashboard" className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold">
                  Admin Dashboard
                </Link>
                <button
                  type="button"
                  onClick={() => handleLogout('ADMIN')}
                  className="btn btn-outline-danger btn-sm rounded-pill px-3 fw-semibold"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-primary btn-sm rounded-pill px-3 fw-semibold">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm rounded-pill px-3 fw-semibold">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="btn btn-light border d-lg-none rounded-3"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            aria-expanded={menuOpen}
          >
            <i className={`fa-solid ${menuOpen ? 'fa-xmark' : 'fa-bars'}`} />
          </button>
        </div>

        {menuOpen && (
          <div className="d-lg-none pt-3 pb-2 border-top mt-2 d-flex flex-column gap-2">
            <div className="d-flex justify-content-between align-items-center px-1 pb-1">
              <span className="small text-muted fw-semibold">{t('nav.language', 'Language')}</span>
              <LanguageSelector compact />
            </div>
            <Link to="/" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
              {t('nav.home', 'Home')}
            </Link>
            <Link to="/destinations" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
              {t('nav.explore', 'Explore Destinations')}
            </Link>
            <Link to="/packages" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
              {t('nav.packages', 'Travel Packages')}
            </Link>

            {isUserAuthenticated ? (
              <>
                <Link to="/trip-finder" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  Trip Finder
                </Link>
                <Link to="/trip-planner" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  Trip Planner
                </Link>
                <Link to="/wishlist" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  Wishlist
                </Link>
                <Link to="/profile" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3 d-flex align-items-center gap-2">
                  <Avatar name={user?.name || 'Traveler'} imageUrl={user?.profileImageUrl} size={26} />
                  <span>{user?.name || 'My Profile'}</span>
                </Link>
                <Link to="/dashboard" onClick={closeMenu} className="btn btn-primary fw-semibold rounded-pill">
                  My Dashboard
                </Link>
                <button type="button" onClick={() => handleLogout('USER')} className="btn btn-outline-danger fw-semibold rounded-pill">
                  Logout
                </button>
              </>
            ) : isContributorAuthenticated ? (
              <>
                <Link to="/about" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  About Us
                </Link>
                <Link to="/contact" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  Contact Us
                </Link>
                <Link to="/contributor/profile" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3 d-flex align-items-center gap-2">
                  <Avatar name={contributor?.name || 'Contributor'} imageUrl={contributor?.profileImageUrl} size={26} />
                  <span>{contributor?.name || 'Contributor Profile'}</span>
                </Link>
                <Link to="/contributor/dashboard" onClick={closeMenu} className="btn btn-primary fw-semibold rounded-pill">
                  Contributor Dashboard
                </Link>
                <button type="button" onClick={() => handleLogout('CONTRIBUTOR')} className="btn btn-outline-danger fw-semibold rounded-pill">
                  Logout
                </button>
              </>
            ) : isAdminAuthenticated ? (
              <>
                <Link to="/admin/profile" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3 d-flex align-items-center gap-2">
                  <Avatar name={admin?.email || 'Admin'} size={26} />
                  <span>{(admin?.email || 'Admin Profile').split('@')[0]}</span>
                </Link>
                <Link to="/admin/dashboard" onClick={closeMenu} className="btn btn-primary fw-semibold rounded-pill">
                  Admin Dashboard
                </Link>
                <button type="button" onClick={() => handleLogout('ADMIN')} className="btn btn-outline-danger fw-semibold rounded-pill">
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/about" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  About Us
                </Link>
                <Link to="/contact" onClick={closeMenu} className="btn btn-light text-start fw-semibold rounded-3">
                  Contact Us
                </Link>
                <div className="d-flex gap-2 mt-1">
                  <Link to="/login" onClick={closeMenu} className="btn btn-outline-primary flex-fill fw-semibold rounded-pill">
                    Sign In
                  </Link>
                  <Link to="/register" onClick={closeMenu} className="btn btn-primary flex-fill fw-semibold rounded-pill">
                    Get Started
                  </Link>
                </div>
              </>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
