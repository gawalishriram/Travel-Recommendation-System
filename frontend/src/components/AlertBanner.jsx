export default function AlertBanner({ alert, onClose, className = '' }) {
  if (!alert || !alert.text) return null;

  const iconClass =
    alert.type === 'success'
      ? 'fa-circle-check'
      : alert.type === 'warning'
      ? 'fa-triangle-exclamation'
      : alert.type === 'info'
      ? 'fa-circle-info'
      : 'fa-circle-exclamation';

  return (
    <div
      className={`alert alert-${alert.type || 'info'} d-flex align-items-center justify-content-between gap-2 rounded-3 shadow-sm ${className}`}
      role="alert"
    >
      <div className="d-flex align-items-center gap-2">
        <i className={`fa-solid ${iconClass}`} />
        <div>{alert.text}</div>
      </div>
      {onClose && (
        <button
          type="button"
          className="btn-close btn-sm"
          aria-label="Close"
          onClick={onClose}
        />
      )}
    </div>
  );
}
