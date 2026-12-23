import { apiRequest } from './api';

export const recommendationService = {
  findTrips: (payload, token) =>
    apiRequest('/recommendations', {
      method: 'POST',
      token,
      body: payload,
    }),

  getPersonalizedFeed: (token) =>
    apiRequest('/recommendations/personalized', { token, cacheTtlMs: 30000 }),

  getSections: (token) =>
    apiRequest('/recommendations/sections', { token, cacheTtlMs: 30000 }),
};
