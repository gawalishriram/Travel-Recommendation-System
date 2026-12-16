import { apiRequest } from './api';

export const destinationService = {
  getAll: () => apiRequest('/destinations'),

  getPaginated: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        query.set(k, String(v));
      }
    });
    return apiRequest(`/destinations/page?${query.toString()}`);
  },

  getFilters: () => apiRequest('/destinations/filters'),

  getSuggestions: (q) =>
    apiRequest(`/destinations/suggestions?q=${encodeURIComponent(q || '')}`),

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
    }),

  getSimilar: (id) => apiRequest(`/destinations/${id}/similar`),

  getById: (id, token) => apiRequest(`/destinations/${id}`, { token }),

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

  uploadImages: (files, token) => {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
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
