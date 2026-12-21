import { apiRequest } from './api';

export const itineraryService = {
  getMyItineraries: (token) => apiRequest('/itineraries', { token }),

  getById: (id, token) => apiRequest(`/itineraries/${id}`, { token }),

  create: (payload, token) =>
    apiRequest('/itineraries', {
      method: 'POST',
      token,
      body: payload,
    }),

  update: (id, payload, token) =>
    apiRequest(`/itineraries/${id}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  remove: (id, token) =>
    apiRequest(`/itineraries/${id}`, {
      method: 'DELETE',
      token,
    }),

  getShared: (shareToken) =>
    apiRequest(`/itineraries/share/${encodeURIComponent(shareToken)}`),
};
