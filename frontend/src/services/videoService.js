import { apiRequest } from './api';

export const videoService = {
  getPublicForDestination: (destinationId) =>
    apiRequest(`/destinations/${destinationId}/videos`),

  getMyVideos: (token) =>
    apiRequest('/contributor/videos', { token }),

  createVideo: (payload, token) =>
    apiRequest('/contributor/videos', {
      method: 'POST',
      token,
      body: payload,
    }),

  updateVideo: (videoId, payload, token) =>
    apiRequest(`/contributor/videos/${videoId}`, {
      method: 'PUT',
      token,
      body: payload,
    }),

  deleteVideo: (videoId, token) =>
    apiRequest(`/contributor/videos/${videoId}`, {
      method: 'DELETE',
      token,
    }),

  getAllVideosAdmin: (status = 'ALL', token) =>
    apiRequest(`/admin/videos?status=${encodeURIComponent(status)}`, { token }),

  approveVideo: (videoId, token) =>
    apiRequest(`/admin/videos/${videoId}/approve`, {
      method: 'PUT',
      token,
    }),

  rejectVideo: (videoId, reason, token) =>
    apiRequest(`/admin/videos/${videoId}/reject`, {
      method: 'PUT',
      token,
      body: { reason },
    }),

  deleteVideoAdmin: (videoId, reason, token) =>
    apiRequest(`/admin/videos/${videoId}${reason ? `?reason=${encodeURIComponent(reason)}` : ''}`, {
      method: 'DELETE',
      token,
    }),
};
