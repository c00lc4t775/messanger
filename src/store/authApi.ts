import { createApi } from '@reduxjs/toolkit/query/react';

import { CheckTokenRequest, LoginRequest, LoginResponse, RefreshTokenResponse, RegisterRequest, User } from '@/types';

import { axiosBaseQuery } from './axiosBaseQuery';
import { setUser, clearUser } from './userSlice';

export const authApi = createApi({
  reducerPath: 'authApi',
  baseQuery: axiosBaseQuery({ baseUrl: 'http://localhost:3000' }), // явно передаем baseUrl
  tagTypes: ['Auth'],
  endpoints: (builder) => ({
    register: builder.mutation<LoginResponse, RegisterRequest>({
      query: (body) => ({
        url: '/auth/register',
        method: 'POST',
        data: body, // используем data вместо body для axios
      }),
      invalidatesTags: ['Auth'],
    }),
    login: builder.mutation<LoginResponse, LoginRequest>({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        data: body, // используем data вместо body для axios
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // После успешной авторизации получаем данные пользователя
          const checkResponse = await dispatch(
            authApi.endpoints.checkToken.initiate({ token: data.access_token })
          );
          
          if (checkResponse.data) {
            // Сохраняем данные пользователя в Redux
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
        data: body, // используем data вместо body для axios
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          // Сохраняем данные пользователя в Redux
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
        data: body, // используем data вместо body для axios
      }),
    }),
    logout: builder.mutation<void, void>({
      query: () => ({
        url: '/auth/logout',
        method: 'POST',
      }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          // Очищаем данные пользователя в Redux
          dispatch(clearUser());
        } catch (error) {
          console.error('Logout failed:', error);
        }
      },
      invalidatesTags: ['Auth'],
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useCheckTokenMutation,
  useRefreshTokenMutation,
  useLogoutMutation,
} = authApi;
