import { useLanguage } from '../context/LanguageContext';

export default function LanguageSelector({ compact = false, className = '' }) {
  const { language, setLanguage, languages, t } = useLanguage();

  return (
    <div className={`lang-selector-wrap d-inline-flex align-items-center gap-1 flex-shrink-0 ${className}`}>
      <i className="fa-solid fa-globe text-muted small d-none d-sm-inline" aria-hidden="true" />
      <select
        className={`form-select form-select-sm border-0 bg-light rounded-pill fw-semibold lang-selector-select ${compact ? 'lang-selector-compact' : ''}`}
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
