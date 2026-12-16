import { apiRequest } from './api';

export const contributorService = {
  getDashboard: (token) => apiRequest('/contributor/dashboard', { token }),

  getMyDestinations: (token) =>
    apiRequest('/contributor/destinations', { token }),

  getMyPackages: (token) => apiRequest('/contributor/packages', { token }),
};
