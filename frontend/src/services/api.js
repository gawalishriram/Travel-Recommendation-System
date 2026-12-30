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
const IN_FLIGHT_GET = new Map();
const DEFAULT_TIMEOUT_MS = 55000;
const TRANSIENT_STATUSES = new Set([408, 502, 503, 504]);

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isRetryableError(err) {
  if (!err) return false;
  return err.status === 0 || TRANSIENT_STATUSES.has(err.status);
}

export async function checkBackendHealth(timeoutMs = 12000) {
  return apiRequest('/health', {
    method: 'GET',
    skipAuthRedirect: true,
    timeoutMs,
    retries: 0,
  });
}

export function clearApiCache(prefix = '') {
  if (!prefix) {
    GET_CACHE.clear();
    return;
  }
  for (const key of GET_CACHE.keys()) {
    if (key.includes(prefix)) {
      GET_CACHE.delete(key);
    }
  }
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
    timeoutMs = DEFAULT_TIMEOUT_MS,
    skipCacheInvalidation = false,
    retries,
  } = options;

  const upperMethod = String(method || 'GET').toUpperCase();
  const maxRetries = typeof retries === 'number' ? Math.max(0, retries) : upperMethod === 'GET' ? 2 : 0;
  const requestKey = `${token ? token.slice(-12) : 'anon'}:${path}`;
  const cacheKey = upperMethod === 'GET' && cacheTtlMs > 0 ? requestKey : null;

  if (cacheKey && GET_CACHE.has(cacheKey)) {
    const entry = GET_CACHE.get(cacheKey);
    if (entry.expiresAt > Date.now()) {
      return entry.data;
    }
    GET_CACHE.delete(cacheKey);
  }

  // Deduplicate concurrent identical GET requests (e.g., StrictMode / shared widgets)
  if (upperMethod === 'GET' && IN_FLIGHT_GET.has(requestKey)) {
    return IN_FLIGHT_GET.get(requestKey);
  }

  // Only clear cached catalog data on mutations that affect visible catalog state
  if (upperMethod !== 'GET' && !skipCacheInvalidation) {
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

  const executeOnce = async () => {
    const controller = new AbortController();
    const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new ApiError(
          'The server is taking longer than expected to respond (it may be waking up). Please try again in a moment.',
          408,
          null
        );
      }
      throw new ApiError(
        'Unable to reach the TravelAI server. Please check your connection and try again.',
        0,
        null
      );
    } finally {
      if (timer) clearTimeout(timer);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const text = await response.text();
    if (response.ok && contentType.includes('text/html') && !contentType.includes('json')) {
      throw new ApiError(
        'Unable to reach the TravelAI backend API (received HTML instead of JSON). Please verify VITE_API_BASE_URL is configured.',
        502,
        null
      );
    }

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

    return data;
  };

  const execute = async () => {
    let attempt = 0;
    while (true) {
      try {
        const data = await executeOnce();
        if (cacheKey) {
          GET_CACHE.set(cacheKey, { data, expiresAt: Date.now() + cacheTtlMs });
        }
        return data;
      } catch (err) {
        if (attempt < maxRetries && isRetryableError(err)) {
          attempt += 1;
          await delay(1500 * attempt);
          continue;
        }
        throw err;
      }
    }
  };

  if (upperMethod === 'GET') {
    const promise = execute().finally(() => {
      IN_FLIGHT_GET.delete(requestKey);
    });
    IN_FLIGHT_GET.set(requestKey, promise);
    return promise;
  }

  return execute();
}
