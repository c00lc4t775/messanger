import { createApi } from '@reduxjs/toolkit/query/react';

import { CheckTokenRequest, LoginRequest, LoginResponse, RefreshTokenResponse, RegisterRequest, User } from '@/types';

import { axiosBaseQuery } from './axiosBaseQuery';
import { clearUser, setUser } from './userSlice';

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: axiosBaseQuery({ baseUrl: 'http://localhost:3000' }), // явно передаем baseUrl
  tagTypes: ['Auth'],
  endpoints: (builder) => ({
    register: builder.mutation<LoginResponse, RegisterRequest>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        data: body,
      }),
      invalidatesTags: ['Auth'],
    }),
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const checkResponse = await dispatch(authApi.endpoints.checkToken.initiate({ token: data.access_token }));

          if (checkResponse.data) {
            dispatch(setUser(checkResponse.data));
          }
        } catch (error) {
          console.error('Login failed:', error);
        }
      },
      invalidatesTags: ['Auth'],
    }),
    checkToken: builder.mutation<User, CheckTokenRequest>({
      query: (body) => ({
        url: '/auth/check',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setUser(data));
        } catch (error) {
          console.error('Token check failed:', error);
        }
      },
    }),
    refreshToken: builder.mutation<RefreshTokenResponse, { refreshToken: string }>({
      query: (body) => ({
        url: '/auth/refresh',
        method: 'POST',
        data: body,
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // Update tokens after successful refresh
          if (data.access_token) {
            // You might want to update tokens here if needed
          }
        } catch (error) {
          console.error('Token refresh failed:', error);
          // Clear user data on refresh failure
          dispatch(clearUser());
        }
      },
    }),
  }),
});

export const { useRegisterMutation, useLoginMutation, useCheckTokenMutation, useRefreshTokenMutation } = authApi;
