import { apiRequest } from './api';

export const userService = {
  getProfile: (userId, token) =>
    apiRequest(`/users/userProfile/${userId}`, { token }),

  updateProfile: (userId, payload, token) =>
    apiRequest(`/users/updateUser/${userId}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  uploadProfileImage: (userId, file, token) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest(`/users/${userId}/profile-image`, {
      method: 'POST',
      token,
      body: formData,
      isFormData: true,
    });
  },

  getNotifications: (token) => apiRequest('/notifications', { token }),

  getUnreadCount: (token) =>
    apiRequest('/notifications/unread-count', { token }),

  markNotificationRead: (id, token) =>
    apiRequest(`/notifications/${id}/read`, {
      method: 'PUT',
      token,
    }),

  markAllNotificationsRead: (token) =>
    apiRequest('/notifications/read-all', {
      method: 'PUT',
      token,
    }),

  submitContactInquiry: (payload, token) =>
    apiRequest('/contact', {
      method: 'POST',
      token,
      body: payload,
    }),
};
