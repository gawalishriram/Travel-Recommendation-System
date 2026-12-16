import { apiRequest } from './api';

export const authService = {
  login: (payload) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthRedirect: true,
    }),

  googleLogin: (credential) =>
    apiRequest('/auth/google', {
      method: 'POST',
      body: { credential },
      skipAuthRedirect: true,
    }),

  getGoogleConfig: () => apiRequest('/auth/google-config'),

  registerTraveler: (payload) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: payload,
    }),

  registerContributor: (payload) =>
    apiRequest('/auth/register-contributor', {
      method: 'POST',
      body: payload,
    }),

  getCurrentSession: (token) =>
    apiRequest('/auth/me', {
      token,
      skipAuthRedirect: true,
    }),

  forgotPassword: (email) =>
    apiRequest('/users/forgot-password', {
      method: 'POST',
      body: { email },
    }),

  resetPassword: (payload) =>
    apiRequest('/users/reset-password', {
      method: 'POST',
      body: payload,
    }),
};
