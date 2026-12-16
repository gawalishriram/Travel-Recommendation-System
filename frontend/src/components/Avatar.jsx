import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../services/api';

function resolveAvatarSrc(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return '';
  const trimmed = imageUrl.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  return `${API_BASE_URL}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
}

function getInitials(name) {
  const parts = String(name || 'User')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function Avatar({ name = 'User', imageUrl = '', size = 34, className = '' }) {
  const src = resolveAvatarSrc(imageUrl);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={`rounded-circle object-fit-cover border ${className}`}
        style={{ width: size, height: size, flexShrink: 0 }}
        onError={() => setImgFailed(true)}
      />
    );
  }

  return (
    <span
      className={`rounded-circle d-inline-flex align-items-center justify-content-center fw-bold text-white ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.38)),
        background: 'linear-gradient(135deg, #2563eb, #0284c7)',
        flexShrink: 0,
      }}
      aria-label={name}
    >
      {getInitials(name)}
    </span>
  );
}
