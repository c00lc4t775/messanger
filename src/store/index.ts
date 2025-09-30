import { configureStore } from '@reduxjs/toolkit';

import { authApi } from './authApi';
import { contactApi } from './contactApi';
import { messagesApi } from './messagesApi';
import networkReducer from './networkSlice';
import userReducer from './userSlice';
export const store = configureStore({
  reducer: {
    user: userReducer,
    [authApi.reducerPath]: authApi.reducer,
    [messagesApi.reducerPath]: messagesApi.reducer,
    [contactApi.reducerPath]: contactApi.reducer,
    network: networkReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(authApi.middleware, messagesApi.middleware, contactApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
