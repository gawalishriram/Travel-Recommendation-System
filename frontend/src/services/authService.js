import { apiRequest } from './api';

export const authService = {
  login: (payload) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuthRedirect: true,
    }),

  adminLogin: (email, password) =>
    apiRequest('/admin/login', {
      method: 'POST',
      body: { email, password },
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
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    }),

  validateOtp: (email, otp) =>
    apiRequest('/auth/validate-otp', {
      method: 'POST',
      body: { email, otp },
    }),

  validateResetToken: (token) =>
    apiRequest('/auth/validate-reset-token', {
      method: 'POST',
      body: { token },
    }),

  resetPassword: (payload) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: payload,
    }),
};
