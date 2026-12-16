import { apiRequest } from './api';

export const reviewService = {
  getForDestination: (destinationId) =>
    apiRequest(`/destinations/${destinationId}/reviews`),

  getRecentPublic: () => apiRequest('/reviews/recent'),

  getMyReviews: (token) => apiRequest('/reviews/my', { token }),

  submitBookingReview: (bookingId, payload, token) =>
    apiRequest(`/reviews/booking/${bookingId}`, {
      method: 'POST',
      token,
      body: payload,
    }),

  deleteReview: (reviewId, token) =>
    apiRequest(`/reviews/${reviewId}`, {
      method: 'DELETE',
      token,
    }),
};
