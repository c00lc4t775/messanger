import { Button, Checkbox, Form, FormProps, Input } from 'antd';
import { useEffect } from 'react';
import { useCookies } from 'react-cookie';
import { Link, useNavigate } from 'react-router';
import { useSelector } from 'react-redux';

import { useCheckTokenMutation, useLoginMutation } from '@/store/authApi';
import { Login } from '@/types/login';
import { selectIsAuthenticated } from '@/store/userSlice';

import styles from './LoginForm.module.scss';

export const LoginForm = () => {
  const [login, { isLoading, error }] = useLoginMutation();
  const [cookies, setCookie] = useCookies(['access_token']);
  const [checkToken] = useCheckTokenMutation();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  const navigate = useNavigate();
  
  useEffect(() => {
    // Проверяем токен только для установки данных в Redux
    const validateToken = async () => {
      try {
        await checkToken({ token: cookies.access_token }).unwrap();
        // Данные пользователя теперь сохраняются в Redux через onQueryStarted в authApi
      } catch (error) {
        console.error('Token validation failed:', error);
      }
    };
    
    if (cookies.access_token) {
      validateToken();
    }
  }, [checkToken, cookies.access_token]);
  
  // Редирект при успешной авторизации
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/chat');
    }
  }, [isAuthenticated, navigate]);

  const onFinish: FormProps<Login>['onFinish'] = async (values) => {
    try {
      const res = await login({ username: values.username, password: values.password }).unwrap();
      // Сохраняем только токен в куках
      setCookie('access_token', res.access_token, {
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
        sameSite: 'lax',
      });
      // Редирект происходит в useEffect при изменении isAuthenticated
    } catch (err) {
      console.error('Login failed:', err);
    }
  };

  const onFinishFailed: FormProps<Login>['onFinishFailed'] = (errorInfo) => {
    console.log('Failed:', errorInfo);
  };

  return (
    <Form
      name="basic"
      initialValues={{ remember: true }}
      onFinish={onFinish}
      onFinishFailed={onFinishFailed}
      autoComplete="off"
      layout="vertical"
    >
      <Form.Item label="Username" name="username" rules={[{ required: true, message: 'Please input your username!' }]}>
        <Input />
      </Form.Item>

      <Form.Item label="Password" name="password" rules={[{ required: true, message: 'Please input your password!' }]}>
        <Input.Password />
      </Form.Item>

      <Form.Item>
        <Checkbox>Remember me for 30 days</Checkbox>
      </Form.Item>

      <Form.Item>
        <Button block type="primary" htmlType="submit" loading={isLoading}>
          Login
        </Button>
      </Form.Item>

      <Form.Item className={styles.centerText}>
        Don't have an account? <Link to="/register">Sign up</Link>
      </Form.Item>

      {error ? <div className={styles.errorText}>Login failed. Check credentials.</div> : null}
    </Form>
  );
};
