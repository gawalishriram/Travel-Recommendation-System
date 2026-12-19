import { apiRequest } from './api';
import { optimizeImageFiles } from '../utils/imageUtils';

export const packageService = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '' && v !== false) {
        query.set(k, String(v));
      }
    });
    const qs = query.toString();
    return apiRequest(qs ? `/packages?${qs}` : '/packages', { cacheTtlMs: 20000 });
  },

  getPaginated: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '' && v !== false) {
        query.set(k, String(v));
      }
    });
    return apiRequest(`/packages/page?${query.toString()}`, { cacheTtlMs: 15000 });
  },

  getByDestination: (destinationId) =>
    apiRequest(`/packages/destination/${destinationId}`, { cacheTtlMs: 20000 }),

  getById: (id, token) => apiRequest(`/packages/${id}`, { token }),

  create: (payload, token) =>
    apiRequest('/packages', {
      method: 'POST',
      token,
      body: payload,
    }),

  update: (id, payload, token) =>
    apiRequest(`/packages/${id}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  remove: (id, token) =>
    apiRequest(`/packages/${id}`, {
      method: 'DELETE',
      token,
    }),

  uploadImages: async (files, token) => {
    const optimized = await optimizeImageFiles(files);
    const formData = new FormData();
    optimized.forEach((f) => formData.append('files', f));
    return apiRequest('/packages/upload-images', {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    });
  },
};
