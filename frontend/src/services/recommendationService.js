import { apiRequest } from './api';

export const recommendationService = {
  findTrips: (payload, token) =>
    apiRequest('/recommendations', {
      method: 'POST',
      token,
      body: payload,
    }),

  getPersonalizedFeed: (token) =>
    apiRequest('/recommendations/personalized', { token }),

  getSections: (token) =>
    apiRequest('/recommendations/sections', { token }),
};
