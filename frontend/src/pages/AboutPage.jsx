import { Link } from 'react-router-dom';
import PublicFooter from '../components/PublicFooter';
import PublicNavbar from '../components/PublicNavbar';

export default function AboutPage() {
  return (
    <div className="bg-light min-vh-100 d-flex flex-column">
      <PublicNavbar />

      <section
        className="text-white py-5"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 60%, #0284c7 100%)',
        }}
      >
        <div className="container py-4">
          <span className="badge bg-white bg-opacity-25 text-white rounded-pill px-3 py-2 mb-3">
            About TravelAI
          </span>
          <h1 className="display-5 fw-bold mb-3">
            Smart, Transparent Travel Discovery & Booking
          </h1>
          <p className="lead text-white-50 mb-0" style={{ maxWidth: 720 }}>
            TravelAI connects travelers with administrator-verified destinations, multi-day travel
            packages curated by local contributors, personalized trip matching, and secure Razorpay checkout.
          </p>
        </div>
      </section>

      <main className="container py-5 flex-grow-1">
        <div className="row g-4 mb-5">
          {[
            {
              icon: 'fa-shield-halved',
              title: 'Verified Destinations & Packages',
              text: 'Every contributor-submitted destination and package goes through structured administrator review before appearing to travelers.',
            },
            {
              icon: 'fa-wand-magic-sparkles',
              title: 'Explainable Trip Matching',
              text: 'Recommendations weigh budget, travel interests, preferred season, duration, wishlist history, and past ratings transparently.',
            },
            {
              icon: 'fa-credit-card',
              title: 'Server-Verified Checkout & Seat Safety',
              text: 'Atomic departure seat locking prevents overbooking, and Razorpay signatures are verified on our Spring Boot backend.',
            },
          ].map((item) => (
            <div key={item.title} className="col-md-4">
              <div className="bg-white rounded-4 border p-4 h-100 shadow-sm">
                <div className="text-primary fs-3 mb-3">
                  <i className={`fa-solid ${item.icon}`} />
                </div>
                <h5 className="fw-bold mb-2">{item.title}</h5>
                <p className="text-muted small mb-0 lh-lg">{item.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-4 border p-4 p-lg-5 shadow-sm d-flex justify-content-between align-items-center flex-wrap gap-3">
          <div>
            <h4 className="fw-bold mb-1">Ready to find your next destination?</h4>
            <p className="text-muted mb-0">
              Explore approved destinations, compare packages, or run our personalized Trip Finder.
            </p>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            <Link to="/destinations" className="btn btn-primary rounded-pill px-4">
              Explore Destinations
            </Link>
            <Link to="/trip-finder" className="btn btn-outline-primary rounded-pill px-4">
              Open Trip Finder
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
