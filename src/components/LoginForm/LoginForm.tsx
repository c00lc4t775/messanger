import { Button, Checkbox, Form, FormProps, Input } from 'antd';
import Cookies from 'js-cookie';
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router';

import { useCheckTokenMutation, useLoginMutation } from '@/store/authApi';
import { selectIsAuthenticated } from '@/store/userSlice';
import { Login } from '@/types/login';
import { AppRoutes } from '@/utils/routes';

import styles from './LoginForm.module.scss';

export const LoginForm = () => {
  const [login, { isLoading, error }] = useLoginMutation();

  const [checkToken] = useCheckTokenMutation();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  useEffect(() => {
    const validateToken = async () => {
      try {
        await checkToken({ token: String(Cookies.get('access_token')) }).unwrap();
      } catch (error) {
        console.error('Token validation failed:', error);
      }
    };

    if (Cookies.get('access_token')) {
      validateToken();
    }
  }, [checkToken, Cookies.get('access_token')]);

  if (isAuthenticated) {
    return <Navigate to={AppRoutes.CHAT} replace />;
  }

  const onFinish: FormProps<Login>['onFinish'] = async (values) => {
    try {
      const res = await login({ username: values.username, password: values.password }).unwrap();
      console.log(res);

      Cookies.set('access_token', res.access_token);
      console.log(Cookies.get('access_token'));
    } catch (err) {
      console.error('Login failed:', err);
    }
  };

  const onFinishFailed: FormProps<Login>['onFinishFailed'] = (errorInfo) => {
    console.error('Failed:', errorInfo);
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
