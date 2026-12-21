import { apiRequest } from './api';

export const adminService = {
  getDashboardSummary: (token) => apiRequest('/admin/dashboard', { token }),

  getUsers: (role, page = 0, size = 12, token) =>
    apiRequest(
      `/users/admin/all?role=${encodeURIComponent(role)}&page=${page}&size=${size}`,
      { token }
    ),

  toggleUserStatus: (userId, active, token) =>
    apiRequest(`/users/admin/${userId}/status`, {
      method: 'PATCH',
      token,
      body: { active },
    }),

  deleteUser: (userId, token) =>
    apiRequest(`/users/admin/${userId}`, {
      method: 'DELETE',
      token,
    }),

  triggerUserPasswordReset: (userId, token) =>
    apiRequest(`/users/admin/${userId}/reset-password`, {
      method: 'POST',
      token,
    }),

  getAllDestinations: (token) => apiRequest('/admin/destinations', { token }),

  getPendingDestinations: (token) =>
    apiRequest('/admin/destinations/pending', { token }),

  approveDestination: (id, token) =>
    apiRequest(`/admin/destinations/${id}/approve`, {
      method: 'PUT',
      token,
    }),

  rejectDestination: (id, reason, token) =>
    apiRequest(`/admin/destinations/${id}/reject`, {
      method: 'PUT',
      token,
      body: { reason },
    }),

  toggleDestinationStatus: (id, active, token) =>
    apiRequest(`/admin/destinations/${id}/status`, {
      method: 'PATCH',
      token,
      body: { active },
    }),

  getAllPackages: (token) => apiRequest('/admin/packages', { token }),

  getPendingPackages: (token) =>
    apiRequest('/admin/packages/pending', { token }),

  approvePackage: (id, token) =>
    apiRequest(`/admin/packages/${id}/approve`, {
      method: 'PUT',
      token,
    }),

  rejectPackage: (id, reason, token) =>
    apiRequest(`/admin/packages/${id}/reject`, {
      method: 'PUT',
      token,
      body: { reason },
    }),

  togglePackageStatus: (id, active, token) =>
    apiRequest(`/admin/packages/${id}/status`, {
      method: 'PATCH',
      token,
      body: { active },
    }),

  getAllBookings: (token) => apiRequest('/admin/bookings', { token }),

  completeBooking: (bookingId, token) =>
    apiRequest(`/admin/bookings/${bookingId}/complete`, {
      method: 'PUT',
      token,
    }),

  cancelBooking: (bookingId, reason, token) =>
    apiRequest(`/admin/bookings/${bookingId}/cancel`, {
      method: 'PUT',
      token,
      body: { reason },
    }),

  getAllPayments: (token) => apiRequest('/admin/payments', { token }),

  getAllRefunds: (token) => apiRequest('/admin/refunds', { token }),

  processRefund: (refundId, adminNotes, token) =>
    apiRequest(`/admin/refunds/${refundId}/process`, {
      method: 'POST',
      token,
      body: { adminNotes },
    }),

  rejectRefund: (refundId, adminNotes, token) =>
    apiRequest(`/admin/refunds/${refundId}/reject`, {
      method: 'POST',
      token,
      body: { adminNotes },
    }),

  getAllReviews: (token) => apiRequest('/admin/reviews', { token }),

  deleteReview: (reviewId, token) =>
    apiRequest(`/admin/reviews/${reviewId}`, {
      method: 'DELETE',
      token,
    }),

  getAllInquiries: (token) => apiRequest('/admin/inquiries', { token }),

  updateInquiryStatus: (id, status, token) =>
    apiRequest(`/admin/inquiries/${id}/status`, {
      method: 'PATCH',
      token,
      body: { status },
    }),

  getModerationLogs: (entityType = 'ALL', page = 0, size = 20, token) =>
    apiRequest(
      `/admin/moderation-logs?entityType=${encodeURIComponent(entityType)}&page=${page}&size=${size}`,
      { token }
    ),
};
