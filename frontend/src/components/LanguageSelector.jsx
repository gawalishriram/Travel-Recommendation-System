import { useLanguage } from '../context/LanguageContext';

export default function LanguageSelector({ compact = false, className = '' }) {
  const { language, setLanguage, languages, t } = useLanguage();

  return (
    <div className={`d-inline-flex align-items-center gap-1 ${className}`}>
      <i className="fa-solid fa-globe text-muted small" aria-hidden="true" />
      <select
        className={`form-select form-select-sm border-0 bg-light rounded-pill fw-semibold ${compact ? 'py-1 ps-2 pe-4' : ''}`}
        style={{ width: 'auto', fontSize: '0.82rem', cursor: 'pointer' }}
        value={language}
        onChange={(e) => setLanguage(e.target.value)}
        aria-label={t('nav.language', 'Language')}
      >
        {languages.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.nativeLabel}
          </option>
        ))}
      </select>
    </div>
  );
}
