import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import '../styles/index.css';

const POPULAR_DESTINATIONS = [
  {
    name: 'Goa',
    rating: '4.8',
    price: '18,000',
    desc: 'Beautiful beaches, nightlife and water adventures.',
    img: 'https://images.unsplash.com/photo-1518509562904-e7ef99cdcc86?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Manali',
    rating: '4.9',
    price: '25,000',
    desc: 'Snow mountains, adventure and beautiful valleys.',
    img: 'https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Kerala',
    rating: '4.7',
    price: '22,000',
    desc: 'Backwaters, nature and peaceful experiences.',
    img: 'https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Kashmir',
    rating: null,
    price: '35,000',
    desc: 'Paradise on Earth with beautiful valleys.',
    img: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Leh Ladakh',
    rating: null,
    price: '40,000',
    desc: 'Adventure roads and mountain landscapes.',
    img: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80',
  },
  {
    name: 'Rajasthan',
    rating: null,
    price: '20,000',
    desc: 'Royal culture, forts and heritage places.',
    img: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=800&q=80',
  },
];

const FAQS = [
  {
    q: 'How does Travel Recommendation work?',
    a: 'Our system recommends destinations based on your budget, preferred season, location and interests.',
  },
  {
    q: 'Can I customize my travel package?',
    a: 'Yes, users can select destinations, duration, budget and activities according to their needs.',
  },
  {
    q: 'Is online booking secure?',
    a: 'Yes, all booking information is securely managed through our platform.',
  },
  {
    q: 'Can I cancel my booking?',
    a: 'Cancellation depends on the selected package and booking policy.',
  },
];

export default function HomePage() {
  const { user, isUserAuthenticated, isAdminAuthenticated, logoutAll } = useAuth();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalTarget, setAuthModalTarget] = useState(null);
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const [searchDestination, setSearchDestination] = useState('');
  const [searchBudget, setSearchBudget] = useState('');
  const [searchSeason, setSearchSeason] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubscribed, setNewsletterSubscribed] = useState(false);

  const isAuthenticated = isUserAuthenticated || isAdminAuthenticated;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 50);
      setShowTopBtn(window.scrollY > 300);
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleProtectedNav = (targetPath) => {
    if (!isAuthenticated) {
      setAuthModalTarget(targetPath);
      return;
    }
    navigate(targetPath);
  };

  const handleHeroSearchSubmit = (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setAuthModalTarget('/recommendations');
      return;
    }
    sessionStorage.setItem(
      'homeSearch',
      JSON.stringify({
        destination: searchDestination.trim(),
        budget: searchBudget,
        season: searchSeason,
      })
    );
    navigate('/recommendations');
  };

  return (
    <div className="landing-page">
      {/* NAVBAR */}
      <nav className={`navbar navbar-expand-lg ${scrolled ? 'scrolled' : ''}`}>
        <div className="container">
          <Link className="navbar-brand" to="/">
            <i className="fa-solid fa-earth-americas me-2" />
            TravelAI
          </Link>

          <button
            className="navbar-toggler"
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            <span className="navbar-toggler-icon" />
          </button>

          <div className={`collapse navbar-collapse ${mobileMenuOpen ? 'show' : ''}`}>
            <ul className="navbar-nav ms-auto align-items-lg-center gap-2">
              <li className="nav-item">
                <a className="nav-link" href="#home" onClick={() => setMobileMenuOpen(false)}>
                  Home
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#popular" onClick={() => setMobileMenuOpen(false)}>
                  Destinations
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#about" onClick={() => setMobileMenuOpen(false)}>
                  About
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#faq" onClick={() => setMobileMenuOpen(false)}>
                  FAQ
                </a>
              </li>
              <li className="nav-item">
                <a className="nav-link" href="#contact" onClick={() => setMobileMenuOpen(false)}>
                  Contact
                </a>
              </li>

              <li className="nav-item d-flex align-items-center gap-2 ms-lg-2 mt-2 mt-lg-0">
                {isUserAuthenticated ? (
                  <>
                    <span className="nav-link text-primary fw-semibold me-1 d-none d-lg-inline">
                      <i className="fa-regular fa-circle-user me-1" /> Hi, {user?.name || 'User'}
                    </span>
                    <Link to="/dashboard" className="btn btn-primary px-3 rounded-pill">
                      <i className="fa-solid fa-gauge me-1" /> Dashboard
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline-danger px-3 rounded-pill"
                      onClick={logoutAll}
                    >
                      <i className="fa-solid fa-right-from-bracket me-1" /> Logout
                    </button>
                  </>
                ) : isAdminAuthenticated ? (
                  <>
                    <Link to="/admin/dashboard" className="btn btn-primary px-3 rounded-pill">
                      <i className="fa-solid fa-shield-halved me-1" /> Admin Dashboard
                    </Link>
                    <button
                      type="button"
                      className="btn btn-outline-danger px-3 rounded-pill"
                      onClick={logoutAll}
                    >
                      <i className="fa-solid fa-right-from-bracket me-1" /> Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="btn btn-outline-primary rounded-pill px-4">
                      Login
                    </Link>
                    <Link to="/register" className="btn btn-primary rounded-pill px-4">
                      Register
                    </Link>
                  </>
                )}
              </li>
            </ul>
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="hero" id="home">
        <div className="container position-relative">
          <div className="row align-items-center">
            <div className="col-lg-7">
              <div className="hero-content">
                <h1>
                  Discover Your Next <span>Dream Vacation</span>
                </h1>
                <p>
                  Explore thousands of destinations with AI-powered travel recommendations. Find the
                  perfect trip based on your budget, interests, season, and travel style.
                </p>

                <div className="hero-btn">
                  <button
                    type="button"
                    className="btn btn-warning btn-lg"
                    onClick={() => handleProtectedNav('/recommendations')}
                  >
                    <i className="fa-solid fa-magnifying-glass me-2" />
                    Explore Now
                  </button>
                  <a href="#popular" className="btn btn-outline-light btn-lg">
                    View Destinations
                  </a>
                </div>

                {/* Search Card */}
                <div className="search-card mt-4">
                  <form onSubmit={handleHeroSearchSubmit}>
                    <div className="row g-3">
                      <div className="col-md-4">
                        <label className="form-label">Destination</label>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Goa"
                          value={searchDestination}
                          onChange={(e) => setSearchDestination(e.target.value)}
                        />
                      </div>

                      <div className="col-md-4">
                        <label className="form-label">Budget</label>
                        <select
                          className="form-select"
                          value={searchBudget}
                          onChange={(e) => setSearchBudget(e.target.value)}
                        >
                          <option value="">Select Budget</option>
                          <option value="₹5,000 - ₹10,000">₹5,000 - ₹10,000</option>
                          <option value="₹10,000 - ₹25,000">₹10,000 - ₹25,000</option>
                          <option value="₹25,000 - ₹50,000">₹25,000 - ₹50,000</option>
                          <option value="Above ₹50,000">Above ₹50,000</option>
                        </select>
                      </div>

                      <div className="col-md-4">
                        <label className="form-label">Season</label>
                        <select
                          className="form-select"
                          value={searchSeason}
                          onChange={(e) => setSearchSeason(e.target.value)}
                        >
                          <option value="">Select Season</option>
                          <option value="Summer">Summer</option>
                          <option value="Winter">Winter</option>
                          <option value="Monsoon">Monsoon</option>
                        </select>
                      </div>

                      <div className="col-md-12 mt-3">
                        <button type="submit" className="btn btn-primary search-btn w-100">
                          <i className="fa-solid fa-plane-departure me-2" />
                          Find My Perfect Trip
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>

          <div className="float-card card1">
            <i className="fa-solid fa-location-dot" />
            <h5>500+ Places</h5>
            <p>Explore worldwide destinations</p>
          </div>

          <div className="float-card card2">
            <i className="fa-solid fa-star" />
            <h5>4.9 Rating</h5>
            <p>Loved by travelers</p>
          </div>
        </div>
      </section>

      {/* STATISTICS */}
      <section className="py-5">
        <div className="container">
          <div className="row text-center g-4">
            {[
              ['10K+', 'Happy Travelers'],
              ['500+', 'Amazing Destinations'],
              ['150+', 'Travel Packages'],
              ['4.9★', 'Customer Rating'],
            ].map(([val, label]) => (
              <div className="col-lg-3 col-md-6" key={label}>
                <div className="p-4">
                  <h1 className="fw-bold text-primary">{val}</h1>
                  <p className="mb-0">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="py-5 bg-light" id="about">
        <div className="container">
          <div className="section-title">
            <h2>Why Choose TravelAI?</h2>
            <p>We make your journey simple, smart and memorable</p>
          </div>

          <div className="row g-4">
            {[
              ['fa-brain', 'Smart Recommendations', 'Our intelligent system suggests destinations according to your budget, season and interests.'],
              ['fa-shield-halved', 'Safe & Secure', 'Enjoy secure booking, trusted places and verified travel information.'],
              ['fa-clock', 'Save Your Time', 'Get personalized travel plans without spending hours searching.'],
              ['fa-map-location-dot', 'Hidden Locations', 'Discover beautiful places that are less crowded and unique.'],
              ['fa-comments', 'Travel Support', 'Get assistance before, during and after your trip.'],
              ['fa-earth-americas', 'Worldwide Experience', 'Explore destinations from mountains to beaches worldwide.'],
            ].map(([icon, title, text]) => (
              <div className="col-lg-4 col-md-6" key={title}>
                <div className="card border-0 shadow-sm p-4 text-center h-100 rounded-4">
                  <div className="mb-3">
                    <i className={`fa-solid ${icon} fa-3x text-primary`} />
                  </div>
                  <h4>{title}</h4>
                  <p className="text-muted mb-0">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CATEGORY */}
      <section className="py-5">
        <div className="container">
          <div className="section-title">
            <h2>Explore By Category</h2>
            <p>Choose your travel style</p>
          </div>

          <div className="row g-4">
            {[
              ['fa-umbrella-beach text-warning', 'Beach', 'Relax near oceans'],
              ['fa-mountain-sun text-success', 'Adventure', 'Mountains & trekking'],
              ['fa-city text-danger', 'City Tours', 'Explore modern cities'],
              ['fa-camera text-info', 'Photography', 'Beautiful landscapes'],
            ].map(([iconClass, title, sub]) => (
              <div className="col-md-3 col-sm-6" key={title}>
                <div className="card text-center shadow-sm border-0 p-4 rounded-4 h-100">
                  <i className={`fa-solid ${iconClass} fa-3x mb-3`} />
                  <h5>{title}</h5>
                  <p className="text-muted mb-0">{sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR DESTINATIONS */}
      <section className="py-5" id="popular">
        <div className="container">
          <div className="section-title">
            <h2>Popular Destinations</h2>
            <p>Explore the most loved places by travelers</p>
          </div>

          <div className="row g-4">
            {POPULAR_DESTINATIONS.map((dest) => (
              <div className="col-lg-4 col-md-6" key={dest.name}>
                <div className="card border-0 shadow-lg overflow-hidden rounded-4 h-100">
                  <div className="position-relative">
                    <img
                      src={dest.img}
                      alt={dest.name}
                      className="img-fluid w-100"
                      style={{ height: 260, objectFit: 'cover' }}
                    />
                    {dest.rating && (
                      <div className="position-absolute top-0 end-0 m-3">
                        <span className="badge bg-warning text-dark p-2">⭐ {dest.rating}</span>
                      </div>
                    )}
                  </div>
                  <div className="card-body d-flex flex-column">
                    <h4>{dest.name}</h4>
                    <p className="text-muted flex-grow-1">{dest.desc}</p>
                    <div className="d-flex justify-content-between align-items-center">
                      <strong className="fs-5 text-success">₹{dest.price}</strong>
                      <button
                        type="button"
                        className="btn btn-primary rounded-pill px-4"
                        onClick={() => handleProtectedNav('/recommendations')}
                      >
                        Explore
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PACKAGES */}
      <section className="py-5 bg-light">
        <div className="container">
          <div className="section-title">
            <h2>Trending Packages</h2>
            <p>Best travel packages selected for you</p>
          </div>

          <div className="row g-4">
            {[
              {
                name: 'Goa Premium Trip',
                price: '₹18,999',
                items: [
                  ['fa-calendar', '4 Days / 3 Nights'],
                  ['fa-hotel', 'Luxury Hotel'],
                  ['fa-utensils', 'Food Included'],
                  ['fa-car', 'Transport Included'],
                ],
              },
              {
                name: 'Manali Adventure',
                price: '₹26,999',
                items: [
                  ['fa-calendar', '5 Days / 4 Nights'],
                  ['fa-person-hiking', 'Adventure Activities'],
                  ['fa-hotel', 'Mountain Resort'],
                  ['fa-camera', 'Sightseeing'],
                ],
              },
              {
                name: 'Kerala Relax Tour',
                price: '₹30,999',
                items: [
                  ['fa-calendar', '6 Days / 5 Nights'],
                  ['fa-water', 'House Boat Stay'],
                  ['fa-camera', 'Nature Tour'],
                  ['fa-utensils', 'Traditional Food'],
                ],
              },
            ].map((pkg) => (
              <div className="col-lg-4" key={pkg.name}>
                <div className="card border-0 shadow h-100 rounded-4">
                  <div className="card-body p-4 d-flex flex-column">
                    <h3>{pkg.name}</h3>
                    <div className="text-warning mb-3">★★★★★</div>
                    <ul className="list-unstyled flex-grow-1">
                      {pkg.items.map(([ic, txt]) => (
                        <li className="mb-2" key={txt}>
                          <i className={`fa-solid ${ic} text-primary me-2`} />
                          {txt}
                        </li>
                      ))}
                    </ul>
                    <h4 className="text-primary mb-3">{pkg.price}</h4>
                    <button
                      type="button"
                      className="btn btn-primary rounded-pill w-100"
                      onClick={() => handleProtectedNav('/booking')}
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REVIEWS */}
      <section className="py-5">
        <div className="container">
          <div className="section-title">
            <h2>What Our Travelers Say</h2>
            <p>Thousands of happy travelers trust us</p>
          </div>
          <div className="row g-4">
            {[
              ['Rahul Sharma', 'Mumbai, India', 'https://randomuser.me/api/portraits/men/32.jpg', '"TravelAI made my vacation planning extremely easy. The recommendation was perfect according to my budget."'],
              ['Priya Patel', 'Pune, India', 'https://randomuser.me/api/portraits/women/44.jpg', '"I found amazing destinations which I never knew before. The personalized suggestions were awesome."'],
              ['Amit Verma', 'Delhi, India', 'https://randomuser.me/api/portraits/men/76.jpg', '"The booking process was simple and the travel package was worth every penny."'],
            ].map(([name, city, avatar, quote]) => (
              <div className="col-lg-4 col-md-6" key={name}>
                <div className="card border-0 shadow p-4 h-100 rounded-4">
                  <div className="text-warning mb-3">★★★★★</div>
                  <p className="flex-grow-1">{quote}</p>
                  <div className="d-flex align-items-center mt-3">
                    <img src={avatar} width="55" height="55" className="rounded-circle" alt={name} />
                    <div className="ms-3">
                      <h6 className="mb-0">{name}</h6>
                      <small className="text-muted">{city}</small>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* GALLERY */}
      <section className="py-5 bg-light">
        <div className="container">
          <div className="section-title">
            <h2>Travel Gallery</h2>
            <p>Explore beautiful moments from around the world</p>
          </div>
          <div className="row g-3">
            {[
              'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee',
              'https://images.unsplash.com/photo-1501785888041-af3ef285b470',
              'https://images.unsplash.com/photo-1526778548025-fa2f459cd5c1',
              'https://images.unsplash.com/photo-1548013146-72479768bada',
              'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1',
              'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b',
            ].map((src) => (
              <div className="col-lg-4 col-md-6" key={src}>
                <img
                  src={src}
                  alt="Travel Gallery"
                  className="img-fluid rounded shadow"
                  style={{ height: 280, width: '100%', objectFit: 'cover' }}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-5" id="faq">
        <div className="container">
          <div className="section-title">
            <h2>Frequently Asked Questions</h2>
            <p>Everything you need to know before travelling</p>
          </div>

          <div className="accordion">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div className="accordion-item" key={item.q}>
                  <h2 className="accordion-header">
                    <button
                      type="button"
                      className={`accordion-button ${isOpen ? '' : 'collapsed'}`}
                      onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    >
                      {item.q}
                    </button>
                  </h2>
                  {isOpen && (
                    <div className="accordion-collapse collapse show">
                      <div className="accordion-body">{item.a}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* NEWSLETTER */}
      <section className="py-5 bg-primary text-white" id="contact">
        <div className="container text-center">
          <h2 className="fw-bold">Subscribe For Travel Updates</h2>
          <p className="mb-4">Get latest destinations, offers and travel packages directly in your inbox.</p>
          <div className="row justify-content-center">
            <div className="col-lg-6">
              <form
                className="input-group"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (newsletterEmail.trim()) {
                    setNewsletterSubscribed(true);
                    setNewsletterEmail('');
                  }
                }}
              >
                <input
                  type="email"
                  className="form-control form-control-lg"
                  placeholder="Enter your email"
                  value={newsletterEmail}
                  onChange={(e) => {
                    setNewsletterEmail(e.target.value);
                    setNewsletterSubscribed(false);
                  }}
                  required
                />
                <button type="submit" className="btn btn-warning px-4 fw-semibold">
                  Subscribe
                </button>
              </form>
              {newsletterSubscribed && (
                <div className="mt-3 text-warning fw-semibold">
                  <i className="fa-solid fa-circle-check me-1" /> Thank you for subscribing to TravelAI updates!
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-dark text-white pt-5 pb-3">
        <div className="container">
          <div className="row g-4">
            <div className="col-lg-4">
              <h3 className="fw-bold">
                <i className="fa-solid fa-earth-asia me-2" />
                TravelAI
              </h3>
              <p>
                Discover amazing destinations with personalized travel recommendations. Plan your perfect
                journey with us.
              </p>
            </div>
            <div className="col-lg-2 col-md-6">
              <h5 className="text-warning mb-3">Quick Links</h5>
              <ul className="list-unstyled">
                <li className="mb-2"><a href="#home" className="text-white text-decoration-none">Home</a></li>
                <li className="mb-2"><a href="#popular" className="text-white text-decoration-none">Destinations</a></li>
                <li className="mb-2"><a href="#about" className="text-white text-decoration-none">About</a></li>
                <li className="mb-2"><a href="#faq" className="text-white text-decoration-none">FAQ</a></li>
              </ul>
            </div>
            <div className="col-lg-3 col-md-6">
              <h5 className="text-warning mb-3">Services</h5>
              <ul className="list-unstyled">
                <li className="mb-2"><i className="fa-solid fa-plane me-2" />Flight Booking</li>
                <li className="mb-2"><i className="fa-solid fa-hotel me-2" />Hotel Booking</li>
                <li className="mb-2"><i className="fa-solid fa-map me-2" />Tour Packages</li>
                <li className="mb-2"><i className="fa-solid fa-headset me-2" />24/7 Support</li>
              </ul>
            </div>
            <div className="col-lg-3">
              <h5 className="text-warning mb-3">Contact Us</h5>
              <p><i className="fa-solid fa-location-dot me-2" />Pune, Maharashtra</p>
              <p><i className="fa-solid fa-phone me-2" />+91 9876543210</p>
              <p><i className="fa-solid fa-envelope me-2" />support@travelai.com</p>
            </div>
          </div>
          <hr className="mt-4" />
          <div className="text-center">
            <p className="mb-0">© 2026 TravelAI. All Rights Reserved.</p>
          </div>
        </div>
      </footer>

      {showTopBtn && (
        <button
          id="topBtn"
          type="button"
          className="btn btn-primary rounded-circle"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
        >
          <i className="fa-solid fa-arrow-up" />
        </button>
      )}

      {/* Auth Required Modal */}
      {authModalTarget && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.6)' }}
          onClick={() => setAuthModalTarget(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '20px', overflow: 'hidden' }}>
              <div className="modal-header border-0 bg-primary text-white p-4">
                <h5 className="modal-title fw-bold">
                  <i className="fa-solid fa-lock me-2 text-warning" /> Sign In to Explore
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  onClick={() => setAuthModalTarget(null)}
                />
              </div>
              <div className="modal-body p-4 text-center">
                <div
                  className="mb-3 mx-auto d-flex align-items-center justify-content-center"
                  style={{
                    width: 70,
                    height: 70,
                    background: 'rgba(13, 110, 253, 0.1)',
                    borderRadius: '50%',
                  }}
                >
                  <i className="fa-solid fa-compass fa-2x text-primary" />
                </div>
                <h5 className="fw-bold mb-2">Welcome to TravelAI</h5>
                <p className="text-muted mb-4">
                  To explore AI-powered personalized recommendations, view destinations, and book your
                  dream vacation, please log in or register a new account.
                </p>
                <div className="d-grid gap-2">
                  <Link
                    to={`/login?msg=auth_required&redirect=${encodeURIComponent(authModalTarget)}`}
                    className="btn btn-primary btn-lg rounded-pill py-2 fw-semibold"
                  >
                    <i className="fa-solid fa-right-to-bracket me-2" /> Log In
                  </Link>
                  <Link
                    to="/register"
                    className="btn btn-outline-primary btn-lg rounded-pill py-2 fw-semibold"
                  >
                    <i className="fa-solid fa-user-plus me-2" /> Register New Account
                  </Link>
                </div>
              </div>
              <div className="modal-footer border-0 bg-light justify-content-center py-3">
                <small className="text-muted">Takes less than 1 minute to create an account!</small>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
