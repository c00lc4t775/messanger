import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';

import { TokenService } from './tokenService';

const createAxiosInstance = (baseURL: string = 'http://localhost:3000'): AxiosInstance => {
  const axiosInstance = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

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

          TokenService.setTokens({
            accessToken: access_token,
            refreshToken: refreshToken,
          });

          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${access_token}`;
          }

          return axiosInstance(originalRequest);
        } catch (refreshError) {
          console.error('Token refresh failed:', refreshError);
          TokenService.clearTokens();

          window.dispatchEvent(new CustomEvent('auth:logout'));

          window.location.href = '/login';

          return Promise.reject(refreshError);
        }
      }

      return Promise.reject(error);
    },
  );

  return axiosInstance;
};

export const apiClient = createAxiosInstance();

export { createAxiosInstance };
