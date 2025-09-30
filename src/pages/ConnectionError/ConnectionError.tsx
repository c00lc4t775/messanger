import Logo from '@assets/Logo.svg?react';
import { Button, Flex, Result } from 'antd';
import { useNavigate } from 'react-router';

import styles from './ConnectionError.module.scss';

export const ConnectionError = () => {
  const navigate = useNavigate();

  return (
    <Result
      title="404"
      subTitle="Sorry, something went wrong."
      icon={<Logo />}
      extra={
        <Button type="primary" onClick={() => navigate('/chat')}>
          Back Home
        </Button>
      }
    />
  );
};
