export function SkeletonCard() {
  return (
    <div className="travel-card p-0 h-100">
      <div className="skeleton-box" style={{ height: 210, borderRadius: 0 }} />
      <div className="p-3">
        <div className="skeleton-box mb-2" style={{ height: 20, width: '70%' }} />
        <div className="skeleton-box mb-2" style={{ height: 14, width: '45%' }} />
        <div className="skeleton-box mb-3" style={{ height: 38, width: '100%' }} />
        <div className="d-flex justify-content-between">
          <div className="skeleton-box" style={{ height: 28, width: '35%' }} />
          <div className="skeleton-box" style={{ height: 28, width: '35%' }} />
        </div>
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 6, colClass = 'col-md-6 col-lg-4' }) {
  return (
    <div className="row g-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className={colClass}>
          <SkeletonCard />
        </div>
      ))}
    </div>
  );
}
