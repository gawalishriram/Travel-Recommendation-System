import { apiRequest } from './api';
import { optimizeImageFiles } from '../utils/imageUtils';

export const destinationService = {
  getAll: () => apiRequest('/destinations', { cacheTtlMs: 30000 }),

  getPaginated: (params = {}, requestOptions = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        query.set(k, String(v));
      }
    });
    return apiRequest(`/destinations/page?${query.toString()}`, {
      cacheTtlMs: 15000,
      ...requestOptions,
    });
  },

  getFilters: () => apiRequest('/destinations/filters', { cacheTtlMs: 60000 }),

  searchLocations: (q) =>
    apiRequest(`/location/search?q=${encodeURIComponent((q || '').trim())}`, { cacheTtlMs: 60000 }),

  reverseGeocode: (lat, lng) =>
    apiRequest(`/location/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`, {
      cacheTtlMs: 60000,
    }),

  getWeather: (lat, lng) =>
    apiRequest(`/weather?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`, {
      cacheTtlMs: 300000,
    }),

  getNearbyPlaces: ({ lat, lng, category = 'restaurants', radiusMeters }, requestOptions = {}) => {
    const query = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      category: String(category),
    });
    if (radiusMeters) query.set('radiusMeters', String(radiusMeters));
    return apiRequest(`/nearby-places?${query.toString()}`, {
      cacheTtlMs: 300000,
      ...requestOptions,
    });
  },

  getDirections: ({ originLat, originLng, destLat, destLng, mode = 'driving', alternatives = true }) => {
    const query = new URLSearchParams({
      originLat: String(originLat),
      originLng: String(originLng),
      destLat: String(destLat),
      destLng: String(destLng),
      mode: String(mode),
      alternatives: String(Boolean(alternatives)),
    });
    return apiRequest(`/routes?${query.toString()}`, { cacheTtlMs: 30000 });
  },

  getSuggestions: (q) =>
    apiRequest(`/destinations/suggestions?q=${encodeURIComponent(q || '')}`, { cacheTtlMs: 20000 }),

  getNearby: ({ lat, lng, city, radiusKm } = {}) => {
    const query = new URLSearchParams();
    if (lat != null && lng != null) {
      query.set('lat', String(lat));
      query.set('lng', String(lng));
    }
    if (city) query.set('city', city);
    if (radiusKm) query.set('radiusKm', String(radiusKm));
    return apiRequest(`/destinations/nearby?${query.toString()}`);
  },

  getRecentlyViewed: (token) =>
    apiRequest('/destinations/recently-viewed', { token }),

  recordView: (id, token) =>
    apiRequest(`/destinations/${id}/view`, {
      method: 'POST',
      token,
      skipCacheInvalidation: true,
    }),

  getSimilar: (id) => apiRequest(`/destinations/${id}/similar`, { cacheTtlMs: 30000 }),

  getById: (id, token, requestOptions = {}) =>
    apiRequest(`/destinations/${id}`, { token, ...requestOptions }),

  create: (payload, token) =>
    apiRequest('/destinations', {
      method: 'POST',
      token,
      body: payload,
    }),

  update: (id, payload, token) =>
    apiRequest(`/destinations/${id}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  remove: (id, token) =>
    apiRequest(`/destinations/${id}`, {
      method: 'DELETE',
      token,
    }),

  uploadImages: async (files, token) => {
    const optimized = await optimizeImageFiles(files);
    const formData = new FormData();
    optimized.forEach((f) => formData.append('files', f));
    return apiRequest('/destinations/upload-images', {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    });
  },

  rate: (id, rating, token) =>
    apiRequest(`/destinations/${id}/rate`, {
      method: 'POST',
      token,
      body: { rating },
    }),
};
