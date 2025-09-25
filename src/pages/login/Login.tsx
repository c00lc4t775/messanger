import { Flex } from 'antd';

import { LoginForm } from '@/components/LoginForm';
import { LoginTittle } from '@/components/LoginTittle';

import styles from './Login.module.scss';
export default function Login() {
  return (
    <div>
      <Flex gap={16} justify="center" align="center" className={styles.fullHeight} vertical>
        <LoginTittle />
        <LoginForm />
      </Flex>
    </div>
  );
}
