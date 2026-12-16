import { apiRequest } from './api';

export const wishlistService = {
  getWishlist: (token) => apiRequest('/favorites', { token }),

  addToWishlist: (destinationId, token) =>
    apiRequest(`/favorites/add/${encodeURIComponent(destinationId)}`, {
      method: 'POST',
      token,
    }),

  removeFromWishlist: (destinationId, token) =>
    apiRequest(`/favorites/remove/${encodeURIComponent(destinationId)}`, {
      method: 'DELETE',
      token,
    }),
};
