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
const GET_RECOVERY_WINDOW_MS = 65000;
const GET_ATTEMPT_TIMEOUT_MS = 18000;
const BASE_RETRY_DELAY_MS = 1500;
const MAX_RETRY_DELAY_MS = 12000;
const TRANSIENT_STATUSES = new Set([408, 502, 503, 504]);

function createAbortError() {
  if (typeof DOMException !== 'undefined') {
    return new DOMException('The operation was aborted.', 'AbortError');
  }
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function delay(ms, signal) {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) return Promise.reject(createAbortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function computeBackoffWithJitter(attempt, maxAllowedMs) {
  const exponential = Math.min(MAX_RETRY_DELAY_MS, BASE_RETRY_DELAY_MS * Math.pow(2, Math.max(0, attempt - 1)));
  const jitterFactor = 0.85 + Math.random() * 0.3;
  return Math.min(Math.round(exponential * jitterFactor), Math.max(0, maxAllowedMs));
}

export function isRetryableError(err) {
  if (!err || err.name === 'AbortError') return false;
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
    timeoutMs,
    skipCacheInvalidation = false,
    retries,
    signal,
    onRetry,
  } = options;

  if (signal?.aborted) {
    throw createAbortError();
  }

  const upperMethod = String(method || 'GET').toUpperCase();
  const isIdempotentGet = upperMethod === 'GET';
  // Never automatically retry mutating requests (POST, PUT, PATCH, DELETE)
  const canRetry = isIdempotentGet && retries !== 0;
  const maxRetries = canRetry ? (typeof retries === 'number' ? Math.max(0, retries) : 6) : 0;
  const recoveryWindowMs =
    typeof timeoutMs === 'number' && timeoutMs > 0
      ? timeoutMs
      : isIdempotentGet && canRetry
      ? GET_RECOVERY_WINDOW_MS
      : DEFAULT_TIMEOUT_MS;
  const requestKey = `${token ? token.slice(-12) : 'anon'}:${path}`;
  const cacheKey = isIdempotentGet && cacheTtlMs > 0 ? requestKey : null;

  if (cacheKey && GET_CACHE.has(cacheKey)) {
    const entry = GET_CACHE.get(cacheKey);
    if (entry.expiresAt > Date.now()) {
      return entry.data;
    }
    GET_CACHE.delete(cacheKey);
  }

  // Deduplicate concurrent identical GET requests (e.g., StrictMode / shared widgets)
  if (isIdempotentGet && IN_FLIGHT_GET.has(requestKey)) {
    const shared = IN_FLIGHT_GET.get(requestKey);
    if (typeof onRetry === 'function') {
      shared.retryListeners.add(onRetry);
    }
    if (!signal) {
      shared.retain();
      return shared.promise.finally(() => shared.release(false));
    }
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(createAbortError());
        return;
      }
      shared.retain();
      const onAbort = () => {
        shared.release(true);
        reject(createAbortError());
      };
      signal.addEventListener('abort', onAbort, { once: true });
      shared.promise.then(
        (val) => {
          signal.removeEventListener('abort', onAbort);
          shared.release(false);
          resolve(val);
        },
        (err) => {
          signal.removeEventListener('abort', onAbort);
          shared.release(false);
          reject(err);
        }
      );
    });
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

  const executeOnce = async (attemptTimeoutMs, attemptSignal) => {
    if (attemptSignal?.aborted) {
      throw createAbortError();
    }
    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    if (attemptSignal) {
      attemptSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = attemptTimeoutMs > 0 ? setTimeout(() => controller.abort(), attemptTimeoutMs) : null;

    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      if (attemptSignal?.aborted) {
        throw createAbortError();
      }
      if (err?.name === 'AbortError') {
        throw new ApiError(
          'The server is taking longer than expected to respond (it may be waking up). Please try again in a moment.',
          408,
          null
        );
      }
      throw new ApiError(
        'Unable to reach the TravelAI server (it may be waking up from sleep). Please check your connection and try again.',
        0,
        null
      );
    } finally {
      if (timer) clearTimeout(timer);
      if (attemptSignal) attemptSignal.removeEventListener('abort', onExternalAbort);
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

  const retryListeners = new Set();
  if (typeof onRetry === 'function') {
    retryListeners.add(onRetry);
  }

  const execute = async (attemptSignal) => {
    const startedAt = Date.now();
    const deadline = startedAt + recoveryWindowMs;
    let attempt = 0;

    while (true) {
      if (attemptSignal?.aborted) {
        throw createAbortError();
      }
      const remainingMs = deadline - Date.now();
      const attemptTimeoutMs = canRetry
        ? Math.min(GET_ATTEMPT_TIMEOUT_MS, Math.max(1000, remainingMs))
        : recoveryWindowMs;

      try {
        const data = await executeOnce(attemptTimeoutMs, attemptSignal);
        if (cacheKey) {
          GET_CACHE.set(cacheKey, { data, expiresAt: Date.now() + cacheTtlMs });
        }
        return data;
      } catch (err) {
        if (attemptSignal?.aborted || err?.name === 'AbortError') {
          throw createAbortError();
        }
        const timeLeft = deadline - Date.now();
        if (!canRetry || attempt >= maxRetries || !isRetryableError(err) || timeLeft <= 1200) {
          throw err;
        }
        attempt += 1;
        const waitMs = computeBackoffWithJitter(attempt, timeLeft - 1000);
        if (waitMs <= 0) {
          throw err;
        }
        retryListeners.forEach((cb) => {
          try {
            cb({ attempt, delayMs: waitMs, elapsedMs: Date.now() - startedAt, remainingMs: timeLeft });
          } catch {
            // ignore callback errors
          }
        });
        await delay(waitMs, attemptSignal);
      }
    }
  };

  if (isIdempotentGet) {
    // Shared GETs run on a reference-counted AbortController: unmounting one widget
    // does not abort another widget's request, but if ALL callers abort/unmount,
    // the shared retry loop is cancelled immediately.
    const sharedController = new AbortController();
    let activeCallers = 1;
    let settled = false;
    const retain = () => {
      activeCallers += 1;
    };
    const release = (abortedByCaller) => {
      activeCallers = Math.max(0, activeCallers - 1);
      if (abortedByCaller && activeCallers === 0 && !settled) {
        sharedController.abort();
      }
    };

    const sharedPromise = execute(sharedController.signal).finally(() => {
      settled = true;
      IN_FLIGHT_GET.delete(requestKey);
    });
    // Prevent unhandled rejection when all callers abort synchronously before attaching .then()
    sharedPromise.catch(() => {});
    IN_FLIGHT_GET.set(requestKey, { promise: sharedPromise, retryListeners, retain, release });

    if (!signal) {
      return sharedPromise;
    }
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        release(true);
        reject(createAbortError());
        return;
      }
      const onAbort = () => {
        release(true);
        reject(createAbortError());
      };
      signal.addEventListener('abort', onAbort, { once: true });
      sharedPromise.then(
        (val) => {
          signal.removeEventListener('abort', onAbort);
          release(false);
          resolve(val);
        },
        (err) => {
          signal.removeEventListener('abort', onAbort);
          release(false);
          reject(err);
        }
      );
    });
  }

  return execute(signal);
}
