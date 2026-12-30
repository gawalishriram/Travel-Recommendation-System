import { apiRequest } from './api';

export const reviewService = {
  getForDestination: (destinationId, sortBy = 'recent') =>
    apiRequest(`/destinations/${destinationId}/reviews?sortBy=${encodeURIComponent(sortBy)}`),

  getPageForDestination: (destinationId, sortOrOptions = 'recent', page = 0, size = 6, token = null) => {
    const opts =
      typeof sortOrOptions === 'object' && sortOrOptions !== null
        ? sortOrOptions
        : { sortBy: sortOrOptions, page, size, token };
    const query = new URLSearchParams({
      sortBy: opts.sortBy || 'recent',
      page: String(opts.page ?? 0),
      size: String(opts.size ?? 6),
    });
    if (opts.rating != null && opts.rating !== '') query.set('rating', String(opts.rating));
    if (opts.recommended !== null && opts.recommended !== undefined && opts.recommended !== '') {
      query.set('recommended', String(opts.recommended));
    }
    if (opts.withPhotos) query.set('withPhotos', 'true');
    return apiRequest(`/destinations/${destinationId}/reviews/page?${query.toString()}`, {
      token: opts.token || undefined,
    });
  },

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
