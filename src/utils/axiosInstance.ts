import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';

import { TokenService } from './tokenService';

// Create a standalone axios instance with interceptors for direct use
const createAxiosInstance = (baseURL: string = 'http://localhost:3000'): AxiosInstance => {
  const axiosInstance = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor to add token
  axiosInstance.interceptors.request.use(
    (config) => {
      const token = TokenService.getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    },
  );

  // Response interceptor to handle 403 errors and refresh token
  axiosInstance.interceptors.response.use(
    (response) => response,
    async (error: AxiosError) => {
      const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

      if (error.response?.status === 401 && !originalRequest._retry) {
        originalRequest._retry = true;

        try {
          const refreshToken = TokenService.getRefreshToken();

          if (!refreshToken) {
            throw new Error('No refresh token found');
          }

          // Call refresh token endpoint
          const refreshResponse = await axios.post(
            `${baseURL}/auth/refresh`,
            { refreshToken },
            {
              headers: {
                'Content-Type': 'application/json',
              },
            },
          );

          const { access_token } = refreshResponse.data;

          // Save new tokens (refresh token might not be returned every time)
          TokenService.setTokens({
            accessToken: access_token,
            refreshToken: refreshToken, // Keep the existing refresh token
          });

          // Update authorization header for the original request
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${access_token}`;
          }

          // Retry the original request
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          // Refresh failed, logout user
          console.error('Token refresh failed:', refreshError);
          TokenService.clearTokens();

          // Clear user state using custom event to avoid circular dependency
          window.dispatchEvent(new CustomEvent('auth:logout'));

          // Optionally redirect to login page
          window.location.href = '/login';

          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    },
  );

  return axiosInstance;
};

// Export a default instance
export const apiClient = createAxiosInstance();

// Export the factory function for custom instances
export { createAxiosInstance };
