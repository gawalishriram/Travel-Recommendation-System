export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/backend').replace(/\/+$/, '');

export const DEFAULT_TRAVEL_FALLBACK =
  'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80';

export function getImageUrl(imageUrl) {
  if (!imageUrl) {
    return DEFAULT_TRAVEL_FALLBACK;
  }

  let resolved = imageUrl;

  if (typeof resolved === 'string' && resolved.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(resolved);
      resolved = parsed.imageUrl || '';
    } catch {
      const match = resolved.match(/"imageUrl"\s*:\s*"([^"]+)"/);
      if (match) {
        resolved = match[1];
      }
    }
  }

  if (!resolved || typeof resolved !== 'string' || !resolved.trim()) {
    return DEFAULT_TRAVEL_FALLBACK;
  }

  resolved = resolved.trim();

  if (
    resolved.startsWith('http://') ||
    resolved.startsWith('https://') ||
    resolved.startsWith('data:')
  ) {
    return resolved;
  }

  return `${API_BASE_URL}${resolved.startsWith('/') ? resolved : `/${resolved}`}`;
}

export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '0';
  return Number(value).toLocaleString('en-IN');
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    token,
    isFormData = false,
    headers: customHeaders = {},
  } = options;

  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = path.startsWith('http')
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;

  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { message: text };
    }
  }

  if (!response.ok) {
    const message =
      (data && (data.message || data.error)) ||
      `Request failed with status ${response.status}`;
    throw new ApiError(message, response.status, data);
  }

  return data;
}
