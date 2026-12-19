export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/backend').replace(/\/+$/, '');

export const DEFAULT_TRAVEL_FALLBACK =
  'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=800&q=80';

let unauthorizedHandler = null;

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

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
    resolved.startsWith('data:') ||
    resolved.startsWith('blob:')
  ) {
    return resolved;
  }

  return `${API_BASE_URL}${resolved.startsWith('/') ? resolved : `/${resolved}`}`;
}

export function formatCurrency(value) {
  if (value === null || value === undefined || value === '') return '0';
  const num = Number(value);
  if (Number.isNaN(num)) return '0';
  return num.toLocaleString('en-IN');
}

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

const GET_CACHE = new Map();

export function clearApiCache() {
  GET_CACHE.clear();
}

export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    token,
    isFormData = false,
    headers: customHeaders = {},
    skipAuthRedirect = false,
    cacheTtlMs = 0,
  } = options;

  const upperMethod = String(method || 'GET').toUpperCase();
  const cacheKey = upperMethod === 'GET' && cacheTtlMs > 0
    ? `${token ? token.slice(-12) : 'anon'}:${path}`
    : null;

  if (cacheKey && GET_CACHE.has(cacheKey)) {
    const entry = GET_CACHE.get(cacheKey);
    if (entry.expiresAt > Date.now()) {
      return entry.data;
    }
    GET_CACHE.delete(cacheKey);
  }

  if (upperMethod !== 'GET') {
    GET_CACHE.clear();
  }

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

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach the TravelAI server. Please check your connection and try again.',
      0,
      null
    );
  }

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
    if (response.status === 401 && token && !skipAuthRedirect && unauthorizedHandler) {
      unauthorizedHandler();
    }
    let message = data && (data.message || data.error);
    if (!message) {
      message =
        response.status >= 500
          ? 'Something went wrong on the server. Please verify the backend is running and try again.'
          : `Request failed with status ${response.status}`;
    }
    throw new ApiError(message, response.status, data);
  }

  if (cacheKey) {
    GET_CACHE.set(cacheKey, { data, expiresAt: Date.now() + cacheTtlMs });
  }

  return data;
}
