import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function PublicFooter() {
  const { t } = useLanguage();
  return (
    <footer
      className="text-white mt-5 pt-5 pb-4"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)' }}
    >
      <div className="container">
        <div className="row g-4 pb-4 border-bottom border-white border-opacity-10">
          <div className="col-lg-4">
            <div className="d-flex align-items-center gap-2 mb-3">
              <div
                className="rounded-3 d-flex align-items-center justify-content-center"
                style={{ width: 38, height: 38, background: 'rgba(255, 255, 255, 0.16)' }}
              >
                <i className="fa-solid fa-plane-departure" />
              </div>
              <span className="fw-bold fs-4">TravelAI</span>
            </div>
            <p className="text-white text-opacity-75 small mb-0" style={{ maxWidth: 320 }}>
              Intelligent destination discovery, curated packages, personalized recommendations, and
              verified online trip bookings powered by Spring Boot and MySQL.
            </p>
          </div>

          <div className="col-6 col-lg-2">
            <h6 className="fw-bold mb-3">Discover</h6>
            <ul className="list-unstyled d-flex flex-column gap-2 small">
              <li>
                <Link to="/" className="text-white text-opacity-75">
                  {t('nav.home', 'Home')}
                </Link>
              </li>
              <li>
                <Link to="/destinations" className="text-white text-opacity-75">
                  {t('nav.explore', 'Explore Destinations')}
                </Link>
              </li>
              <li>
                <Link to="/packages" className="text-white text-opacity-75">
                  {t('nav.packages', 'Travel Packages')}
                </Link>
              </li>
              <li>
                <Link to="/trip-finder" className="text-white text-opacity-75">
                  {t('nav.tripFinder', 'Trip Finder')}
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-6 col-lg-3">
            <h6 className="fw-bold mb-3">Platform</h6>
            <ul className="list-unstyled d-flex flex-column gap-2 small">
              <li>
                <Link to="/about" className="text-white text-opacity-75">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-white text-opacity-75">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-white text-opacity-75">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="text-white text-opacity-75">
                  Become a Contributor
                </Link>
              </li>
            </ul>
          </div>

          <div className="col-lg-3">
            <h6 className="fw-bold mb-3">Traveler Trust</h6>
            <p className="small text-white text-opacity-75 mb-2">
              <i className="fa-solid fa-shield-check me-2 text-info" />
              Verified contributor &amp; admin approvals
            </p>
            <p className="small text-white text-opacity-75 mb-0">
              <i className="fa-solid fa-lock me-2 text-info" />
              Razorpay test-mode payment verification &amp; instant booking references
            </p>
          </div>
        </div>

        <div className="d-flex flex-wrap justify-content-between align-items-center pt-3 gap-2 small text-white text-opacity-75">
          <span>© 2026 TravelAI. All rights reserved.</span>
          <span>Built with React, Spring Boot &amp; MySQL</span>
        </div>
      </div>
    </footer>
  );
}
