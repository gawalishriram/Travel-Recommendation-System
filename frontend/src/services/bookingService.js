import { apiRequest } from './api';

export const bookingService = {
  createBooking: (payload, token) =>
    apiRequest('/bookings', {
      method: 'POST',
      token,
      body: payload,
    }),

  getMyBookings: (token) => apiRequest('/bookings/my-bookings', { token }),

  getBookingById: (bookingId, token) =>
    apiRequest(`/bookings/${bookingId}`, { token }),

  cancelBooking: (bookingId, reason, token) =>
    apiRequest(`/bookings/${bookingId}/cancel`, {
      method: 'PUT',
      token,
      body: { reason },
    }),

  getPaymentConfig: () => apiRequest('/payments/config'),

  createPaymentOrder: (bookingId, token) =>
    apiRequest(`/payments/create-order/${bookingId}`, {
      method: 'POST',
      token,
    }),

  verifyPayment: (payload, token) =>
    apiRequest('/payments/verify', {
      method: 'POST',
      token,
      body: payload,
    }),

  recordPaymentFailure: (payload, token) =>
    apiRequest('/payments/failure', {
      method: 'POST',
      token,
      body: payload,
    }),

  getMyPayments: (token) => apiRequest('/payments/my-payments', { token }),

  getMyRefunds: (token) => apiRequest('/payments/my-refunds', { token }),
};
