import './styles/index.scss';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import { lazy, StrictMode } from 'react';
import { CookiesProvider } from 'react-cookie';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { createBrowserRouter, RouterProvider } from 'react-router';

import { Error } from '@/pages/error/Error';

import { AuthWrapper } from './components/AuthWrapper';
import ChatDetail from './components/ChatDetail/ChatDetail';
import { ProtectedRoute } from './components/ProtectedRoute/ProtectedRoute';
import { Register } from './pages/register/Register';
import { store } from './store';
import { AppRoutes } from './utils/routes';
import { themeCust } from './utils/theme';

const Messages = lazy(() => import('@/pages/messages/Messages'));
const Login = lazy(() => import('@/pages/login/Login'));
const queryClient = new QueryClient();

const router = createBrowserRouter([
  {
    path: AppRoutes.CHAT,
    element: (
      <ProtectedRoute>
        <Messages />
      </ProtectedRoute>
    ),
    children: [{ path: AppRoutes.CHAT_DETAIL, element: <ChatDetail /> }],
  },
  { path: AppRoutes.LOGIN, element: <Login /> },
  { path: AppRoutes.REGISTER, element: <Register /> },
  { path: AppRoutes.ERROR, element: <Error /> },
  { path: AppRoutes.CONNECTION_ERROR, element: <Error /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CookiesProvider>
      <ConfigProvider theme={themeCust}>
        <Provider store={store}>
          <AuthWrapper>
            <QueryClientProvider client={queryClient}>
              <RouterProvider router={router} />
            </QueryClientProvider>
          </AuthWrapper>
        </Provider>
      </ConfigProvider>
    </CookiesProvider>
  </StrictMode>,
);
