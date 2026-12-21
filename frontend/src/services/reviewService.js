import { apiRequest } from './api';

export const reviewService = {
  getForDestination: (destinationId, sortBy = 'recent') =>
    apiRequest(`/destinations/${destinationId}/reviews?sortBy=${encodeURIComponent(sortBy)}`),

  getPageForDestination: (destinationId, sortBy = 'recent', page = 0, size = 6) =>
    apiRequest(
      `/destinations/${destinationId}/reviews/page?sortBy=${encodeURIComponent(sortBy)}&page=${page}&size=${size}`
    ),

  getSummaryForDestination: (destinationId) =>
    apiRequest(`/destinations/${destinationId}/reviews/summary`),

  getRecentPublic: () => apiRequest('/reviews/recent', { cacheTtlMs: 30000 }),

  getMyReviews: (token) => apiRequest('/reviews/my', { token }),

  submitDestinationReview: (destinationId, payload, token) =>
    apiRequest(`/destinations/${destinationId}/review`, {
      method: 'POST',
      token,
      body: payload,
    }),

  updateDestinationReview: (destinationId, payload, token) =>
    apiRequest(`/destinations/${destinationId}/review`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  updateReviewById: (reviewId, payload, token) =>
    apiRequest(`/reviews/${reviewId}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  submitBookingReview: (bookingId, payload, token) =>
    apiRequest(`/reviews/booking/${bookingId}`, {
      method: 'POST',
      token,
      body: payload,
    }),

  toggleHelpful: (reviewId, token) =>
    apiRequest(`/reviews/${reviewId}/helpful`, {
      method: 'POST',
      token,
    }),

  reportReview: (reviewId, reason, token) =>
    apiRequest(`/reviews/${reviewId}/report`, {
      method: 'POST',
      token,
      body: { reason },
    }),

  deleteReview: (reviewId, token) =>
    apiRequest(`/reviews/${reviewId}`, {
      method: 'DELETE',
      token,
    }),

  deleteReviewImage: (reviewId, imageId, token) =>
    apiRequest(`/reviews/${reviewId}/images/${imageId}`, {
      method: 'DELETE',
      token,
    }),

  deleteReviewImageAdmin: (reviewId, imageId, token) =>
    apiRequest(`/admin/reviews/${reviewId}/images/${imageId}`, {
      method: 'DELETE',
      token,
    }),

  dismissReportAdmin: (reviewId, token) =>
    apiRequest(`/admin/reviews/${reviewId}/dismiss-report`, {
      method: 'PUT',
      token,
    }),
};
